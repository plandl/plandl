// Every plan plandl.org shows is also stored on plandl.com, so its viewer can link to the editor there.
// A plan's plandl.com id is base58(SHA-256(bytes)) of the exact bytes uploaded, so the site computes ids offline at build
// time; npm run site:plans uploads the plans (scripts/upload-plans.mjs) and records which ids plandl.com confirmed it holds.
// scripts/generate-site.mjs then writes docs/static/examples/plans.json, which the plan viewers read for their
// "Open in editor" links: only plans whose id is recorded as stored get one.
// The hashing and upload logic lives in @plandl/cli (modules/cli/src/plandl-com.ts), shared with plandl publish; build the
// workspaces (npm run build) before running these scripts.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { base58, EDITOR_URL, planBytesOf, planId, saveUrl, sha256Hex, uploadPlan } from "@plandl/cli";
import { parsePlan } from "@plandl/core/internal";

export { base58, planId, saveUrl, sha256Hex, uploadPlan };
export const editorUrl = EDITOR_URL;

// Ids plandl.com confirmed it holds, written by the last upload. Not committed: a build without an upload links only
// the plans an earlier upload on this machine stored, and a fresh checkout links none.
export const storedRecord = ".cache/plandl-com-stored.json";

// The examples shown on the site, in examples/<name>.plandl; the tutorial steps are every examples/step-by-step/*.plandl.
// The plans a site example places by hash, such as the houses in examples/site-three-houses/, are uploaded with them.
export const examples = [
  "open-plan", "terrace", "auto-extend", "three-bedroom-house", "headline-house", "two-storey", "three-storey-house", "stair-shapes", "shower-shapes",
  "table-shapes", "carport", "veranda", "terrace-under-roof", "sauna-pool-garage", "diagonal-walls", "site-three-houses", "chat-flat", "ai-checked-flat",
  // The language's constructs, one page each.
  "grid-and-rooms", "doors-and-openings", "glass-doors", "windows", "walls", "storeys", "basement", "site-roofs", "garages", "plot-and-garden", "options", "changeset",
  // The furniture demos, by room.
  "kitchen-furniture", "bathroom-furniture", "bedroom-furniture", "living-room-furniture", "fireplaces", "hall-furniture",
  "outdoor-furniture", "garden-plants"
];
export const stepsDirectory = "examples/step-by-step";
// Plans as AI models read them from pictures, shown as they were written, warnings and all (the blog's reviews).
export const asReadDirectory = "examples/as-read";
// Plans AI agents wrote from a brief, shown as they were written, warnings and all (the blog's benchmarks).
export const asWrittenDirectory = "examples/as-written";

/**
 * Every plan the site shows, and every plan those place by hash: { name, path }. A shown plan is named as plandl-view
 * names it; a placed plan by its path under examples/ without .plandl, such as site-three-houses/carport-house. Placed
 * plans come before the plan that places them, so plandl.com holds them by the time it reads the placing plan, and so
 * plandl check on a site file alone finds its houses on plandl.com.
 */
export function sitePlans() {
  const steps = readdirSync(stepsDirectory).filter((file) => file.endsWith(".plandl")).sort();
  const shown = [
    ...examples.map((name) => ({ name, path: `examples/${name}.plandl` })),
    ...steps.map((file) => ({ name: `step-by-step/${file.replace(/\.plandl$/, "")}`, path: `${stepsDirectory}/${file}` })),
    ...readdirSync(asReadDirectory).filter((file) => file.endsWith(".plandl")).sort()
      .map((file) => ({ name: `as-read/${file.replace(/\.plandl$/, "")}`, path: `${asReadDirectory}/${file}` })),
    ...readdirSync(asWrittenDirectory).filter((file) => file.endsWith(".plandl")).sort()
      .map((file) => ({ name: `as-written/${file.replace(/\.plandl$/, "")}`, path: `${asWrittenDirectory}/${file}` }))
  ];
  const plans = [];
  const added = new Set();
  const add = (plan, placedBy = []) => {
    if (added.has(plan.path)) return;
    if (placedBy.includes(plan.path)) throw new Error(`${plan.path} places itself through ${placedBy.join(", ")}`);
    for (const path of placedPlanPaths(plan.path)) {
      add({ name: relative("examples", path).split(sep).join("/").replace(/\.plandl$/, ""), path }, [...placedBy, plan.path]);
    }
    added.add(plan.path);
    plans.push(plan);
  };
  for (const plan of shown) add(plan);
  return plans;
}

/**
 * The files of the buildings a plot spec plugs into its sockets by hash (BUILDING ... HASH=), found as plandl check finds them locally: among the
 * .plandl files in the plan's folder and the folders below it. A placed plan that is not there throws: the site would
 * show a plan whose houses plandl.com never receives, so plandl check on it alone could not resolve them.
 */
export function placedPlanPaths(path) {
  const hashes = [...new Set(parsePlan(readFileSync(path, "utf8")).document.definitions.flatMap((definition) => (definition.kind === "socket" && definition.hash ? [definition.hash] : [])))];
  if (hashes.length === 0) return [];
  const byId = plansById(dirname(path));
  return hashes.map((hash) => {
    const found = byId.get(hash);
    if (found === undefined || found === path) {
      throw new Error(`${path} plugs a building with HASH=${hash} into a socket, but no .plandl file in ${dirname(path)}/ or below hashes to it, so it would not be uploaded to plandl.com. Put the building's plan there, or set HASH to what plandl hash prints for it.`);
    }
    return found;
  });
}

const idIndexes = new Map();

/** Every .plandl file in `folder` and below (not hidden folders), by plandl.com id; the first in sorted order wins. */
function plansById(folder) {
  if (idIndexes.has(folder)) return idIndexes.get(folder);
  const byId = new Map();
  const walk = (directory) => {
    const entries = readdirSync(directory, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && entry.name.endsWith(".plandl")) {
        const id = planId(planBytes(path));
        if (!byId.has(id)) byId.set(id, path);
      }
    }
  };
  walk(folder);
  idIndexes.set(folder, byId);
  return byId;
}

/**
 * Whether a plan uses lines plandl.com's editor and viewer do not read yet: named grid lines (GRIDLINE) and options
 * (OPTION=, GROUP). The site gives such a plan no "Open in editor" link, which would open it with errors there. Remove
 * this once plandl.com runs a @plandl release that reads them.
 */
export function needsNewerPlandlCom(path) {
  const { document } = parsePlan(readFileSync(path, "utf8"));
  return (document.groups?.length ?? 0) > 0 || document.definitions.some((definition) => definition.kind === "gridline" || (definition.options?.length ?? 0) > 0);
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
