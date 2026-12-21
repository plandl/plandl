// Prepares a release of every PlanDL npm package at one version: @plandl/core, @plandl/svg, @plandl/3d, @plandl/viewer
// and plandl. They are released together (lockstep): one language change touches all of them, and each depends on the
// others at exactly the same version. This script does everything but publish:
//   1. sets the version in every workspace and in packages/plandl, and their @plandl/* dependencies to it and in the
//      commands of the skill, and writes the agent-host plugin manifests that carry it (scripts/gen-manifests.mjs);
//   2. refreshes package-lock.json, builds, runs the tests and checks every example with --strict;
//   3. builds the plandl package and packs all five into release/<version>/;
//   4. installs those tarballs into an empty project and checks them (scripts/check-packages.mjs);
//   5. prints the commands that publish them, in dependency order. A maintainer runs those.
//   npm run release -- 0.7.0
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { PACKAGES } from "./check-packages.mjs";

const root = resolve(import.meta.dirname, "..");
const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
  console.error("Usage: npm run release -- <version>, e.g. 0.7.0 or 0.7.1-next.1");
  process.exit(1);
}
const step = (text) => console.log(`\n== ${text}`);
const run = (command, args, cwd = root) => execFileSync(command, args, { cwd, stdio: "inherit" });

step(`Setting every package to ${version}`);
const manifests = [...PACKAGES.map(({ dir }) => dir), "modules/cli", "modules/playground"];
for (const dir of manifests) {
  const path = join(root, dir, "package.json");
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  manifest.version = version;
  for (const field of ["dependencies", "peerDependencies"]) {
    for (const name of Object.keys(manifest[field] ?? {})) if (name.startsWith("@plandl/")) manifest[field][name] = version;
  }
  writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`${manifest.name} ${version}`);
}
// The skill runs the CLI at the version it was written for.
const skill = join(root, "skills/plandl/SKILL.md");
writeFileSync(skill, readFileSync(skill, "utf8").replace(/\bplandl@\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/g, `plandl@${version}`));
run(process.execPath, ["scripts/gen-manifests.mjs"]);

step("Building and testing");
run("npm", ["install", "--no-audit", "--no-fund"]);
run("npm", ["test"]);
const examples = readdirSync(join(root, "examples")).filter((file) => file.endsWith(".plandl.json"));
if (examples.length === 0) throw new Error("No examples to check in examples/");
for (const file of examples) run(process.execPath, ["modules/cli/dist/cli.js", "check", join("examples", file), "--strict", "--quiet"]);
console.log(`${examples.length} examples check with --strict`);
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
