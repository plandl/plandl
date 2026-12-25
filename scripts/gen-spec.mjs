// Writes the PlanDL specification into spec/ as text files, the ones plandl.org serves, so the language can be read,
// linked to and compared from commit to commit without building anything:
//   npm run gen:spec
// The text is written in modules/core/src/spec.ts and addons.ts (and WARNINGS in analyze.ts, for the checks): change it
// there, never in spec/. npm test fails when the files differ. The command builds the modules first, so it never writes
// the text of an older build.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PLANDL_ADDONS, PLANDL_CORE, PLANDL_GUIDE, PLANDL_SPEC, specSection } from "../modules/core/dist/spec.js";

const folder = join(dirname(fileURLToPath(import.meta.url)), "..", "spec");

/** The files of spec/ but its README, by name. */
export const SPEC_FILES = {
  "core.txt": PLANDL_CORE,
  "spec.txt": PLANDL_SPEC,
  "guide.txt": PLANDL_GUIDE,
  "checks.txt": specSection("checks").text,
  "addons.txt": PLANDL_ADDONS
};

/** The files in spec/ that are missing, differ from what the compiler has, or are not the specification's. */
export function staleSpecFiles() {
  const stale = Object.entries(SPEC_FILES)
    .filter(([name, text]) => !existsSync(join(folder, name)) || readFileSync(join(folder, name), "utf8") !== text)
    .map(([name]) => name);
  const others = readdirSync(folder).filter((name) => name !== "README.md" && !(name in SPEC_FILES));
  return [...stale, ...others];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [name, text] of Object.entries(SPEC_FILES)) {
    writeFileSync(join(folder, name), text);
    console.log(`spec/${name}`);
  }
}
