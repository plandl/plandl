// Builds the publishable `plandl` npm package in packages/plandl: the CLI bundled with esbuild, and "plandl/node", which
// imports @plandl/core and @plandl/svg (whose fonts plandl png sets its text in), published from this repo at the same
// version (scripts/release.mjs). Run `npm run build` first (npm run package:build does both).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";

const packageDirectory = "packages/plandl";
const manifest = JSON.parse(readFileSync(`${packageDirectory}/package.json`, "utf8"));

// Generated output only (gitignored): start clean.
for (const directory of ["dist", "fonts"]) rmSync(`${packageDirectory}/${directory}`, { recursive: true, force: true });

await build({
  // dist/plandl.js, the command, and dist/node.js, "plandl/node", its functions for Node scripts.
  entryPoints: { plandl: "modules/cli/src/cli.ts", node: "modules/cli/src/node.ts" },
  outdir: `${packageDirectory}/dist`,
  bundle: true,
  platform: "node",
  format: "esm",
  // engines in packages/plandl/package.json says >=20, as the @plandl/* packages it imports do (their dist is ES2022,
  // tsconfig.base.json; core's planId needs the global crypto, which Node has from 20). Syntax is lowered to this
  // target, but newer runtime APIs are not polyfilled: raise every package's engines when the code needs one.
  target: "node20",
  // Native module with prebuilt binaries per platform: installed as a dependency, loaded only by plandl png.
  external: ["@resvg/resvg-js", "@plandl/*"],
  legalComments: "none",
  logLevel: "warning"
});
// The declarations of "plandl/node", which npm run build wrote.
for (const name of ["node", "library", "plandl-com"]) {
  const text = readFileSync(`modules/cli/dist/${name}.d.ts`, "utf8").replace(/\n\/\/# sourceMappingURL=.*\s*$/, "\n");
  if (text.includes("@plandl/core/internal")) throw new Error(`modules/cli/src/${name}.ts: "plandl/node" may only use types of "@plandl/core"`);
  writeFileSync(`${packageDirectory}/dist/${name}.d.ts`, text);
}

// The bundle's runtime dependencies must match the ones the CLI is built and tested with: resvg, and the @plandl/*
// packages it imports, at the CLI's own version (they are released together).
const cliManifest = JSON.parse(readFileSync("modules/cli/package.json", "utf8"));
const dependencies = Object.fromEntries(Object.entries(cliManifest.dependencies).map(([name, range]) => [name, name.startsWith("@plandl/") ? manifest.version : range]));
if (JSON.stringify(manifest.dependencies) !== JSON.stringify(dependencies)) {
  manifest.dependencies = dependencies;
  writeFileSync(`${packageDirectory}/package.json`, `${JSON.stringify(manifest, null, 2)}\n`);
}
// The example plan in the agent skill must keep checking clean with the bundle that ships beside it.
const skill = readFileSync("skills/plandl/SKILL.md", "utf8");
const example = /```json\n([\s\S]*?)```/.exec(skill)?.[1];
if (!example) throw new Error("skills/plandl/SKILL.md has no ```json example plan.");
const scratch = mkdtempSync(join(tmpdir(), "plandl-skill-"));
try {
  writeFileSync(join(scratch, "example.plandl.json"), example);
  execFileSync(process.execPath, [`${packageDirectory}/dist/plandl.js`, "check", join(scratch, "example.plandl.json"), "--strict", "--quiet"], { stdio: "inherit" });
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

console.log(`${packageDirectory}: plandl ${manifest.version} built (dist/plandl.js)`);
