// Prepares a release of this repository's npm packages, @plandl/core and plandl, at one version, the language's. The
// drawing packages (@plandl/svg, @plandl/3d, @plandl/viewer) have their own, in plandl/plandl-render, and accept any
// @plandl/core of the same major version. This script does everything but publish:
//   1. sets the version in every workspace and in packages/plandl, their dependency on @plandl/core and the commands of
//      the skills, and writes the agent-host plugin manifests that carry it (scripts/gen-manifests.mjs);
//   2. refreshes package-lock.json, builds and runs the tests;
//   3. builds the plandl package and packs both into release/<version>/;
//   4. installs those tarballs into an empty project and checks them (scripts/check-packages.mjs);
//   5. prints the commands that publish them, in dependency order. A maintainer runs those.
// Before it, check the examples of plandl.org: npm run check:plans -- ../plandl.org/examples
//   npm run release -- 1.0.0
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { PACKAGES } from "./packages.mjs";

const root = resolve(import.meta.dirname, "..");
const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
  console.error("Usage: npm run release -- <version>, e.g. 1.0.0 or 1.1.0-next.1");
  process.exit(1);
}
const step = (text) => console.log(`\n== ${text}`);
const run = (command, args, cwd = root) => execFileSync(command, args, { cwd, stdio: "inherit" });

step(`Setting every package to ${version}`);
const manifests = [...PACKAGES.map(({ dir }) => dir), "modules/cli"];
for (const dir of manifests) {
  const path = join(root, dir, "package.json");
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  manifest.version = version;
  for (const field of ["dependencies", "peerDependencies"]) {
    if (manifest[field]?.["@plandl/core"]) manifest[field]["@plandl/core"] = version;
  }
  writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`${manifest.name} ${version}`);
}
// The skills run the CLI at the version they were written for.
for (const name of ["plandl/SKILL.md", "trace-floor-plan/SKILL.md", "trace-floor-plan/scripts/lib/runtime.mjs"]) {
  const file = join(root, "skills", name);
  writeFileSync(file, readFileSync(file, "utf8").replace(/\bplandl@\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/g, `plandl@${version}`));
}
run(process.execPath, ["scripts/gen-manifests.mjs"]);

step("Building and testing");
run("npm", ["install", "--no-audit", "--no-fund"]);
run("npm", ["test"]);
run("npm", ["run", "package:build"]);

step(`Packing into release/${version}`);
const out = join(root, "release", version);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const tarballs = PACKAGES.map(({ dir }) => {
  const name = execFileSync("npm", ["pack", "--silent", "--pack-destination", out], { cwd: join(root, dir), encoding: "utf8" }).trim().split("\n").pop();
  console.log(`release/${version}/${name}`);
  return name;
});

step("Checking the tarballs as an outside project gets them");
run(process.execPath, ["scripts/check-packages.mjs", "--from", out]);

const tag = version.includes("-") ? " --tag next" : "";
step("Ready. To publish, signed in to npm as the owner of the @plandl scope (npm whoami), run in this order:");
for (const name of tarballs) console.log(`npm publish release/${version}/${name} --access public${tag}`);
console.log(`\nThen commit the version change ("plandl ${version}"), tag it v${version} and push: the skill on main runs this version, so publish first.`);
