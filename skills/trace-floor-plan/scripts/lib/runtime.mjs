// Finds PlanDL's compiler and the picture decoder its CLI brings along, so that these scripts need nothing installed. They are looked for
// beside the scripts, then in the folder npx unpacked plandl in; with neither, the script starts itself again under npx.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { delimiter, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

/** The plandl this skill was tested with. `npm run release` keeps it at the version of the skill beside it. */
export const PLANDL = "plandl@0.16.0";

/** A mistake of the input, not of the program: printed without a stack. */
export class InputError extends Error {}

const has = (folder) => existsSync(join(folder, "@plandl/core/package.json")) && existsSync(join(folder, "@resvg/resvg-js/package.json"));

function modules() {
  for (let folder = import.meta.dirname; ; folder = dirname(folder)) {
    if (has(join(folder, "node_modules"))) return join(folder, "node_modules");
    if (dirname(folder) === folder) break;
  }
  for (const entry of (process.env.PATH ?? "").split(delimiter)) if (/node_modules[\\/]\.bin$/.test(entry) && has(dirname(entry))) return dirname(entry);
  return undefined;
}

const folder = modules();

/** Runs this same command again under npx, which fetches plandl once and keeps it. Does nothing when plandl is found. */
export function ensurePlandl() {
  if (folder) return;
  if (process.env.TRACE_UNDER_NPX) throw new InputError(`npx ran, but ${PLANDL} was not found in it. Install it with "npm install ${PLANDL}" in a folder above the skill.`);
  const run = spawnSync("npx", ["-y", "-p", PLANDL, "node", ...process.argv.slice(1)], { stdio: "inherit", env: { ...process.env, TRACE_UNDER_NPX: "1", npm_config_loglevel: "error" }, shell: process.platform === "win32" });
  if (run.error) throw new InputError(`cannot run npx (${run.error.message}). Node.js 20 or newer with npm is needed.`);
  process.exit(run.status ?? 1);
}

export const loadCore = () => import(pathToFileURL(join(folder, "@plandl/core/dist/index.js")).href);
export const loadGeometry = () => import(pathToFileURL(join(folder, "@plandl/core/dist/geometry.js")).href);
export const loadResvg = () => createRequire(join(folder, "x.js"))("@resvg/resvg-js").Resvg;
export const readJsonFile = (file) => {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    throw new InputError(`${file}: no such file.`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new InputError(`${file} is not JSON: ${error.message}`);
  }
};
