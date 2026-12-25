// Checks every plan in a folder with the CLI built here, --strict: no errors and no warnings. Before a release, run it on
// the examples of plandl.org, whose site build checks them the same way:
//   npm run check:plans -- ../plandl.org/examples
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const folder = process.argv[2];
const files = folder ? readdirSync(folder).filter((file) => file.endsWith(".plandl.json")).sort() : [];
if (files.length === 0) {
  console.error(folder ? `${folder} has no .plandl.json files` : "Usage: npm run check:plans -- <folder>, e.g. ../plandl.org/examples");
  process.exit(2);
}
const cli = resolve(import.meta.dirname, "../modules/cli/dist/cli.js");
const failed = files.filter((file) => spawnSync(process.execPath, [cli, "check", join(folder, file), "--strict", "--quiet"], { stdio: "inherit" }).status !== 0);
console.log(`${files.length - failed.length} of ${files.length} plans check with --strict${failed.length ? `; not: ${failed.join(", ")}` : ""}`);
process.exit(failed.length ? 1 : 0);
