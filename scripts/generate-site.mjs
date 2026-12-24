import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { build } from "esbuild";
import { browserBundle, viewerCss } from "./build-viewer.mjs";
import { checkImageReferences, resetImages, writeBlogImages, writeExampleImage } from "./og-images.mjs";
import { FURNITURE_TYPES, PLANDL_ADDONS, PLANDL_CHECKS, PLANDL_CORE, PLANDL_GUIDE, PLANDL_MAIN, PLANDL_SPEC, SPEC_SECTIONS, resolvePlan } from "@plandl/core/internal";
import { applyPatch, formatPlan, highlightGrammar, parsePlan, placementOptions } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { checkList, patchBetween, planTree } from "./plan-tree.mjs";
import { asReadDirectory, asWrittenDirectory, editorUrl, examples, placedPlanPaths, planBytes, planId, readStoredIds, sitePlans, stepsDirectory } from "./plandl-com.mjs";

const cli = "modules/cli/dist/cli.js";
const outputDirectory = "docs/static/examples";
// Generated output only (gitignored): start clean so removed examples are not published.
rmSync(outputDirectory, { recursive: true, force: true });
mkdirSync(`${outputDirectory}/chats`, { recursive: true });
resetImages();

// The plandl.com ids of every plan npm run site:plans uploads (sitePlans: the examples, the steps and the plans they place).
const uploadedIds = new Set(sitePlans().map(({ path }) => planId(planBytes(path))));

function checkAndCompile(source, output, { strict = true } = {}) {
  // Examples must pass with no warnings; tutorial steps may have warnings, which the page shows.
  execFileSync(process.execPath, [cli, "check", source, "--quiet", ...(strict ? ["--strict"] : [])], { stdio: "inherit" });
  execFileSync(process.execPath, [cli, "compile", source, "--output", output], { stdio: "inherit" });
}

/**
 * Everything a plan's Source panel shows (layouts/_partials/plandl-source-tabs.html), beside <base>.plandl.json, the file
 * itself, which the figure draws and the Copy button copies:
 * - <base>.tree.html, the file as a collapsible tree (scripts/plan-tree.mjs);
 * - <base>.inferred.tree.html, the tree of the plan with every computed value in its "inferred", as plandl infer writes it;
 * - <base>.check.html, what plandl check reports, each diagnostic with its line:column and JSON Pointer.
 * plandl infer and check find the plans a plot's buildings name by "hash" in the plan's folder, as they do for anyone.
 */
function writePlanFiles(source, base) {
  const text = readFileSync(source, "utf8");
  if (source !== `${base}.plandl.json`) copyFileSync(source, `${base}.plandl.json`);
  writeFileSync(`${base}.tree.html`, planTree(JSON.parse(text), { label: "Source" }));
  const inferred = execFileSync(process.execPath, [cli, "infer", source], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 64 * 1024 * 1024 });
  writeFileSync(`${base}.inferred.tree.html`, planTree(JSON.parse(inferred), { label: "Inferred" }));
  // check exits 1 on errors; the site's plans have none, but a failed check still prints its JSON.
  let report;
  try {
    report = execFileSync(process.execPath, [cli, "check", source, "--json"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  } catch (error) {
    report = error.stdout;
  }
  writeFileSync(`${base}.check.html`, checkList(JSON.parse(report).diagnostics));
}

for (const example of examples) {
  const source = `examples/${example}.plandl.json`;
  checkAndCompile(source, `${outputDirectory}/${example}.svg`);
  // The source is embedded in the page and rendered in the browser; the SVG is the no-JavaScript fallback.
  writePlanFiles(source, `${outputDirectory}/${example}`);
  writeViewSvg(source, `${outputDirectory}/${example}`, writePlaced(example));
  // The page's social preview (og:image), docs/static/og/examples/<example>.png.
  writeExampleImage(example, source, `${outputDirectory}/${example}.svg`);
}

// The changeset example (docs/content/examples/changeset.md): examples/changeset/patch.json, a JSON Merge Patch, applied
// to examples/changeset.plandl.json with applyPatch, as plandl apply does, so the plan after the change is always what
// the two files make. The page shows the plan before, the patch, which it must quote as the file has it, and the plan
// after as changeset/after. Beside it: changeset/patch.tree.html, the patch as a tree; changeset/after.diff, the lines of
// the plan the patch changed; and changeset/after.changes, what it added, changed and removed, object by object, as
// plandl apply lists it.
{
  const patchFile = "examples/changeset/patch.json";
  const patch = readFileSync(patchFile, "utf8");
  const page = readFileSync("docs/content/examples/changeset.md", "utf8");
  if (!page.includes(patch.trimEnd())) {
    throw new Error(`docs/content/examples/changeset.md must quote ${patchFile} as it is; copy the file into its json block`);
  }
  const output = `${outputDirectory}/changeset`;
  mkdirSync(output, { recursive: true });
  const before = readFileSync("examples/changeset.plandl.json", "utf8");
  const applied = applyPatch(before, patch);
  if (applied.source === undefined) {
    throw new Error(`${patchFile} does not apply to examples/changeset.plandl.json:\n${applied.diagnostics.map((diagnostic) => diagnostic.message).join("\n")}`);
  }
  const after = `${output}/after.plandl.json`;
  writeFileSync(after, applied.source);
  checkAndCompile(after, `${output}/after.svg`);
  writePlanFiles(after, `${output}/after`);
  writeViewSvg(after, `${output}/after`);
  copyFileSync(patchFile, `${output}/patch.json`);
  writeFileSync(`${output}/patch.tree.html`, planTree(JSON.parse(patch), { open: Infinity, label: "Patch" }));
  writeFileSync(`${output}/after.diff`, changedLines(before, applied.source));
  writeFileSync(`${output}/after.changes`, `${applied.changes.map(({ change, pointer, fields }) => `${change.padEnd(7)} ${pointer}${fields ? `: ${fields.join(", ")}` : ""}`).join("\n")}\n`);
}

// The basement garage's page (docs/content/examples/basement-garage.md) shows the plot, whose drawing has the ground floor
// alone, and then the house of the same file by itself, with its basement, as basement-garage/house.
{
  const output = `${outputDirectory}/basement-garage`;
  mkdirSync(output, { recursive: true });
  const { version, "plan:House": house } = JSON.parse(readFileSync("examples/basement-garage.plandl.json", "utf8"));
  const alone = `${output}/house.plandl.json`;
  writeFileSync(alone, formatPlan({ version, "plan:House": house }));
  checkAndCompile(alone, `${output}/house.svg`);
  writePlanFiles(alone, `${output}/house`);
  writeViewSvg(alone, `${output}/house`);
}

// A plot's buildings may take their plans by hash. The viewer cannot look for them, so the texts of the plans an example places go in
// <example>.placed.json ({ hash: { source, origin } }), which plandl-view puts on the figure for viewer.js. A plan in
// the plot's own file needs none.
// Every placed plan must also be among the plans uploaded to plandl.com (uploadedIds), or plandl check on the site file
// alone, as in the plandl.com editor, cannot find it: the build stops if one is not.
function writePlaced(example) {
  // Every plan a building names by hash, in any option: a reader may pick an option whose building the defaults leave out.
  const paths = placedPlanPaths(`examples/${example}.plandl.json`);
  if (paths.length === 0) return undefined;
  const placed = {};
  for (const path of paths) {
    const hash = planId(planBytes(path));
    const origin = relative("examples", path);
    if (!uploadedIds.has(hash)) {
      throw new Error(`examples/${example}.plandl.json places ${path} (${hash}), which npm run site:plans would not upload to plandl.com; see sitePlans in scripts/plandl-com.mjs`);
    }
    placed[hash] = { source: readFileSync(path, "utf8"), origin };
  }
  writeFileSync(`${outputDirectory}/${example}.placed.json`, `${JSON.stringify(placed)}\n`);
  return placed;
}

// <base>.view.svg: the plan as viewer.js first draws it (modules/viewer/src/mount.ts), with the grid and its band
// kept on every side, its lines numbered as plandl-view asks of viewer.js on this site (data-grid-labels). plandl-view
// shows it in the figure at its own size until viewer.js draws over it, so the page does not move when the viewer
// starts and the picture does not change.
function writeViewSvg(source, base, placed) {
  const parsed = parsePlan(readFileSync(source, "utf8"));
  const find = (hash) => placed?.[hash] ?? { missing: "among the plans this page carries" };
  const plan = resolvePlan(parsed.document, parsed.diagnostics, placed ? placementOptions(find) : {});
  writeFileSync(`${base}.view.svg`, renderSvg(plan, { grid: true, gridLabels: "numbers", keepGridSpace: true }));
}

// Line diff (LCS) listing only removed and added lines.
function changedLines(before, after) {
  const a = before.split("\n").filter((line) => line.trim() !== "");
  const b = after.split("\n").filter((line) => line.trim() !== "");
  const lengths = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      lengths[i][j] = a[i] === b[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  const lines = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i += 1;
      j += 1;
    } else if (i < a.length && (j === b.length || lengths[i + 1][j] >= lengths[i][j + 1])) {
      lines.push(`- ${a[i]}`);
      i += 1;
    } else {
      lines.push(`+ ${b[j]}`);
      j += 1;
    }
  }
  return `${lines.join("\n")}\n`;
}

// Getting started (docs/content/docs/getting-started.md) has its reader save examples/first-plan.plandl.json as
// house.plandl.json and check it, then make the sofa too long for its place, read the error and move the sofa as it says.
// first-plan.check.txt and first-plan.error.txt are what plandl check prints for the plan and for the plan with the
// long sofa, so the page shows what the reader will see. The build stops if the three plans no longer check as the
// page says, or if the page no longer names the values changed here.
{
  const plan = readFileSync("examples/first-plan.plandl.json", "utf8");
  const page = readFileSync("docs/content/docs/getting-started.md", "utf8");
  const sofa = (offset, width) => `"sofa":{"wall":"left","offset":${offset},"width":${width}}`;
  if (!plan.includes(sofa(1200, 2000))) throw new Error(`examples/first-plan.plandl.json has no ${sofa(1200, 2000)}, which docs/content/docs/getting-started.md changes`);
  for (const line of [sofa(1200, 2800), sofa(900, 2800)]) {
    if (!page.includes(line)) throw new Error(`docs/content/docs/getting-started.md must show ${line}, the change scripts/generate-site.mjs checks`);
  }
  const folder = mkdtempSync(join(tmpdir(), "plandl-first-plan-"));
  const check = (source, status) => {
    writeFileSync(join(folder, "house.plandl.json"), source);
    const run = spawnSync(process.execPath, [resolve(cli), "check", "house.plandl.json", "--strict"], { cwd: folder, encoding: "utf8" });
    const text = `${run.stdout}${run.stderr}`;
    if (run.status !== status) throw new Error(`Getting started: plandl check exits with ${run.status}, not ${status}:\n${text}`);
    return text;
  };
  writeFileSync(`${outputDirectory}/first-plan.check.txt`, check(plan, 0));
  writeFileSync(`${outputDirectory}/first-plan.error.txt`, check(plan.replace(sofa(1200, 2000), sofa(1200, 2800)), 1));
  check(plan.replace(sofa(1200, 2000), sofa(900, 2800)), 0);
  rmSync(folder, { recursive: true, force: true });
}

// The step-by-step tutorial: every step is a complete plan that must validate on its own. Its Changes tab is the JSON
// Merge Patch that makes it of the step before (the first step's is the whole plan), as a tree open all the way down.
const stepsOutput = `${outputDirectory}/step-by-step`;
mkdirSync(stepsOutput, { recursive: true });
let previous = {};
let previousStep;
for (const file of readdirSync(stepsDirectory).filter((name) => name.endsWith(".plandl.json")).sort()) {
  const step = file.replace(/\.plandl\.json$/, "");
  const source = `${stepsDirectory}/${file}`;
  checkAndCompile(source, `${stepsOutput}/${step}.svg`, { strict: false });
  writePlanFiles(source, `${stepsOutput}/${step}`);
  writeViewSvg(source, `${stepsOutput}/${step}`);
  const json = JSON.parse(readFileSync(source, "utf8"));
  writeFileSync(`${stepsOutput}/${step}.patch.tree.html`, planTree(patchBetween(previous, json), { open: Infinity, label: "Changes" }));
  previous = json;
  previousStep = step;
}
// The step-by-step page's social preview is the finished house, its last step.
writeExampleImage("step-by-step", `${stepsDirectory}/${previousStep}.plandl.json`, `${stepsOutput}/${previousStep}.svg`);

// Plans as AI models read them from pictures (examples/as-read) or wrote them from a brief (examples/as-written), in the
// lines PlanDL was written in before 1.0, which PlanDL 1.0 does not read: blog reviews and benchmarks show them as text,
// as they were written, with no figure (plandl-view shows a .plandl file so).
for (const [directory, folder] of [[asReadDirectory, "as-read"], [asWrittenDirectory, "as-written"]]) {
  if (!existsSync(directory)) continue;
  const output = `${outputDirectory}/${folder}`;
  mkdirSync(output, { recursive: true });
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".plandl")).sort()) copyFileSync(`${directory}/${file}`, `${output}/${file}`);
}

// Every blog post's social preview, from its plate; then every page's images front matter must name a file that exists.
writeBlogImages();
checkImageReferences();

// The plandl.com id of every plan the site shows (the hash of the bytes scripts/upload-plans.mjs uploads), and whether the
// last upload confirmed plandl.com stores it. The plan viewers (partials/plandl-view.html) link stored plans to the editor.
const storedIds = readStoredIds();
const plans = Object.fromEntries(
  sitePlans().map(({ name, path }) => {
    const id = planId(planBytes(path));
    return [name, { id, stored: storedIds.has(id) }];
  })
);
writeFileSync(`${outputDirectory}/plans.json`, `${JSON.stringify({ editor: editorUrl, plans }, null, 2)}\n`);
const storedCount = Object.values(plans).filter((plan) => plan.stored).length;
console.log(`plandl.com: ${storedCount} of ${Object.keys(plans).length} plans recorded as stored get an "Open in editor" link.`);

const defaults = execFileSync(process.execPath, [cli, "defaults", "--json"], { encoding: "utf8" });
writeFileSync("docs/static/defaults.json", defaults);
// The main specification is spec.txt (the language) and guide.txt, and addons.txt the add-ons: agents and llms.txt link
// to them. Served on their own too: the core (what plandl spec prints) as spec/core.txt, the whole main specification
// in one file (plandl spec --main) as spec/main.txt, and each section (plandl spec <section>) as spec/<section>.txt:
// the list of checks, PLANDL_CHECKS, is spec/checks.txt, with the guide's block on check before it.
writeFileSync("docs/static/spec.txt", PLANDL_SPEC);
writeFileSync("docs/static/guide.txt", PLANDL_GUIDE);
writeFileSync("docs/static/addons.txt", PLANDL_ADDONS);
rmSync("docs/static/spec", { recursive: true, force: true });
mkdirSync("docs/static/spec", { recursive: true });
writeFileSync("docs/static/spec/core.txt", PLANDL_CORE);
writeFileSync("docs/static/spec/main.txt", PLANDL_MAIN);
for (const section of SPEC_SECTIONS) writeFileSync(`docs/static/spec/${section.id}.txt`, section.text);
// The figures pages quote about the specification, filled in by the spec-figure shortcode so they cannot go out of date:
// the size in bytes and words of each text, as plandl spec prints it (all is plandl spec --all), and how many kinds of
// furniture there are.
const specTexts = { core: PLANDL_CORE, main: PLANDL_MAIN, language: PLANDL_SPEC, guide: PLANDL_GUIDE, addons: PLANDL_ADDONS, all: `${PLANDL_MAIN}\n${PLANDL_CHECKS}\n${PLANDL_ADDONS}` };
const specFigures = Object.fromEntries(Object.entries(specTexts).map(([name, text]) => [name, { bytes: Buffer.byteLength(text), words: text.split(/\s+/).filter(Boolean).length }]));
mkdirSync("docs/data", { recursive: true });
writeFileSync("docs/data/spec-figures.json", `${JSON.stringify({ texts: specFigures, furniture: FURNITURE_TYPES.length }, null, 2)}\n`);
// The PlanDL highlighter's expression and classes (modules/core/src/parser/highlight.ts), which the render hook for ```plandl
// blocks (layouts/_markup/render-codeblock-plandl.html) runs at build time: the same one the playground runs as you type.
writeFileSync("docs/data/plandl-highlight.json", `${JSON.stringify(highlightGrammar(), null, 2)}\n`);

// The plan viewers (@plandl/viewer's auto.ts, the package's plandl-viewer.js) and the playground on its parts, with
// the viewer's styles (viewer.css, as "@plandl/viewer/style.css").
await build({ ...browserBundle, entryPoints: ["modules/playground/src/index.ts"], outfile: "docs/static/playground.js" });
await build({ ...browserBundle, entryPoints: ["modules/viewer/src/auto.ts"], outfile: "docs/static/viewer.js" });
writeFileSync("docs/static/viewer.css", viewerCss());
// The 3D view with three.js, loaded by the two bundles above only when a reader turns 3D on (modules/viewer/src/stage.ts).
await build({ ...browserBundle, entryPoints: ["modules/renderer-3d/src/browser.ts"], outfile: "docs/static/plandl-3d.js", globalName: "PlanDL3D", legalComments: "eof" });
