// Every plan plandl.org shows is also stored on plandl.com, so its viewer can link to the editor there.
// A plan's plandl.com id is base58(SHA-256(bytes)) of the exact bytes uploaded, so the site computes ids offline at build
// time; npm run site:plans uploads the plans (scripts/upload-plans.mjs) and records which ids plandl.com confirmed it holds.
// scripts/generate-site.mjs then writes docs/static/examples/plans.json, which the plan viewers read for their
// "Open in editor" links: only plans whose id is recorded as stored get one.
// The hashing and upload logic lives in @plandl/cli (modules/cli/src/plandl-com.ts), shared with plandl publish; build the
// workspaces (npm run build) before running these scripts.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { base58, EDITOR_URL, planBytesOf, planId, saveUrl, sha256Hex, uploadPlan } from "@plandl/cli";

export { base58, planId, saveUrl, sha256Hex, uploadPlan };
export const editorUrl = EDITOR_URL;

// Ids plandl.com confirmed it holds, written by the last upload. Not committed: a build without an upload links only
// the plans an earlier upload on this machine stored, and a fresh checkout links none.
export const storedRecord = ".cache/plandl-com-stored.json";

// The examples shown on the site, in examples/<name>.plandl; the tutorial steps are every examples/step-by-step/*.plandl.
export const examples = ["open-plan", "terrace", "auto-extend", "three-bedroom-house", "headline-house", "two-storey", "stair-shapes", "shower-shapes", "table-shapes", "carport", "sauna-pool-garage", "diagonal-walls", "site-three-houses", "chat-flat"];
export const stepsDirectory = "examples/step-by-step";

/** Every plan the site shows: { name (as plandl-view names it), path }. */
export function sitePlans() {
  const steps = readdirSync(stepsDirectory).filter((file) => file.endsWith(".plandl")).sort();
  return [
    ...examples.map((name) => ({ name, path: `examples/${name}.plandl` })),
    ...steps.map((file) => ({ name: `step-by-step/${file.replace(/\.plandl$/, "")}`, path: `${stepsDirectory}/${file}` }))
  ];
}

/** The bytes uploaded for a plan file: UTF-8 with LF line endings (plandl.com does no normalisation). */
export function planBytes(path) {
  return planBytesOf(readFileSync(path, "utf8"));
}

/** The ids recorded as stored on plandl.com by the last upload, or none. */
export function readStoredIds() {
  try {
    return new Set(JSON.parse(readFileSync(storedRecord, "utf8")).stored ?? []);
  } catch {
    return new Set();
  }
}

export function writeStoredIds(ids) {
  mkdirSync(dirname(storedRecord), { recursive: true });
  writeFileSync(storedRecord, `${JSON.stringify({ updated: new Date().toISOString(), stored: [...ids].sort() }, null, 2)}\n`);
}
