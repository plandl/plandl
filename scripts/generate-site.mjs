import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import { browserBundle, viewerCss } from "./build-viewer.mjs";
import { checkImageReferences, resetImages, writeBlogImages, writeExampleImage } from "./og-images.mjs";
import { PLANDL_ADDONS, PLANDL_CORE, PLANDL_GUIDE, PLANDL_MAIN, PLANDL_SPEC, SPEC_SECTIONS, resolvePlan } from "@plandl/core/internal";
import { highlightGrammar, parsePlan, placementOptions } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { asReadDirectory, asWrittenDirectory, editorUrl, examples, needsNewerPlandlCom, planBytes, planId, readStoredIds, sitePlans, stepsDirectory } from "./plandl-com.mjs";

const cli = "modules/cli/dist/cli.js";
const outputDirectory = "docs/static/examples";
// Generated output only (gitignored): start clean so removed examples are not published.
rmSync(outputDirectory, { recursive: true, force: true });
mkdirSync(outputDirectory, { recursive: true });
resetImages();

// The plandl.com ids of every plan npm run site:plans uploads (sitePlans: the examples, the steps and the plans they place).
const uploadedIds = new Set(sitePlans().map(({ path }) => planId(planBytes(path))));

function checkAndCompile(source, output, { strict = true } = {}) {
  // Examples must pass with no warnings; tutorial steps may have warnings, which the page shows.
  execFileSync(process.execPath, [cli, "check", source, "--quiet", ...(strict ? ["--strict"] : [])], { stdio: "inherit" });
  execFileSync(process.execPath, [cli, "compile", source, "--output", output], { stdio: "inherit" });
}

function checkReport(source) {
  const result = JSON.parse(execFileSync(process.execPath, [cli, "check", source, "--json"], { encoding: "utf8" }));
  const warnings = result.diagnostics.filter((diagnostic) => diagnostic.severity === "warning");
  if (warnings.length === 0) return "valid, no warnings\n";
  return warnings.map((warning) => `line ${warning.location?.line ?? "-"}: ${warning.code} ${warning.message}`).join("\n") + "\n";
}

// Writes <base>.check (what plandl check reports) and <base>.inferred.plandl (the plan with every computed value written
// after INFER, as plandl infer writes it), shown in the Check and Inferred tabs of a step or an example's Source panel.
function writeInferredAndCheck(source, base) {
  writeFileSync(`${base}.check`, checkReport(source));
  execFileSync(process.execPath, [cli, "infer", source, "--output", `${base}.inferred.plandl`], { stdio: ["ignore", "ignore", "inherit"] });
}

for (const example of examples) {
  checkAndCompile(`examples/${example}.plandl`, `${outputDirectory}/${example}.svg`);
  // The source is embedded in the page and rendered in the browser; the SVG is the no-JavaScript fallback.
  copyFileSync(`examples/${example}.plandl`, `${outputDirectory}/${example}.plandl`);
  // The Inferred and Check tabs of the example's Source panel (plandl-view with source=true).
  writeInferredAndCheck(`examples/${example}.plandl`, `${outputDirectory}/${example}`);
  writeViewSvg(`examples/${example}.plandl`, `${outputDirectory}/${example}`, writePlaced(example));
  // The page's social preview (og:image), docs/static/og/examples/<example>.png.
  writeExampleImage(example, `examples/${example}.plandl`, `${outputDirectory}/${example}.svg`);
}

// The changeset example (docs/content/examples/changeset.md): examples/changeset/changes.txt applied to
// examples/changeset.plandl with plandl apply, so the plan after the change is always what apply makes of the two files.
// The page shows the plan before, the changeset, which it must quote as the file has it, and the plan after as
// changeset/after, with what the change did to the plan's lines as changeset/after.diff.
{
  const changes = "examples/changeset/changes.txt";
  const page = readFileSync("docs/content/examples/changeset.md", "utf8");
  if (!page.includes(readFileSync(changes, "utf8").trimEnd())) {
    throw new Error(`docs/content/examples/changeset.md must quote ${changes} as it is; copy the file into its plandl block`);
  }
  const output = `${outputDirectory}/changeset`;
  mkdirSync(output, { recursive: true });
  const after = `${output}/after.plandl`;
  execFileSync(process.execPath, [cli, "apply", "examples/changeset.plandl", changes, "-o", after], { stdio: "inherit" });
  checkAndCompile(after, `${output}/after.svg`);
  writeInferredAndCheck(after, `${output}/after`);
  writeViewSvg(after, `${output}/after`);
  copyFileSync(changes, `${output}/changes.txt`);
  writeFileSync(`${output}/after.diff`, changedLines(readFileSync("examples/changeset.plandl", "utf8"), readFileSync(after, "utf8")));
}

// A plot spec plugs buildings into its sockets by their hash. The viewer cannot look for them, so the texts of the plans an example places go in
// <example>.placed.json ({ hash: { source, origin } }), which plandl-view puts on the figure for viewer.js.
// Every placed plan must also be among the plans uploaded to plandl.com (uploadedIds), or plandl check on the site file
// alone, as in the plandl.com editor, cannot find it: the build stops if one is not.
function writePlaced(example) {
  const plan = JSON.parse(execFileSync(process.execPath, [cli, "describe", `examples/${example}.plandl`, "--offline"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
  // A CARPORT or POOL is built in, with no hash and no file of its own.
  const plugged = (plan.plans ?? []).filter(({ hash }) => hash);
  if (plugged.length === 0) return undefined;
  const placed = {};
  for (const placement of plugged) {
    if (!uploadedIds.has(placement.hash)) {
      throw new Error(`examples/${example}.plandl places examples/${placement.source} (${placement.hash}), which npm run site:plans would not upload to plandl.com; see sitePlans in scripts/plandl-com.mjs`);
    }
    placed[placement.hash] = { source: readFileSync(`examples/${placement.source}`, "utf8"), origin: placement.source };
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

// Line diff (LCS) listing only removed and added lines, used to show what each step changes.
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

// The step-by-step tutorial: every step is a complete plan that must validate on its own.
const stepsOutput = `${outputDirectory}/step-by-step`;
mkdirSync(stepsOutput, { recursive: true });
let previous;
let previousFile;
for (const file of readdirSync(stepsDirectory).filter((name) => name.endsWith(".plandl")).sort()) {
  const step = file.replace(/\.plandl$/, "");
  const source = `${stepsDirectory}/${file}`;
  checkAndCompile(source, `${stepsOutput}/${step}.svg`, { strict: false });
  copyFileSync(source, `${stepsOutput}/${file}`);
  writeInferredAndCheck(source, `${stepsOutput}/${step}`);
  writeViewSvg(source, `${stepsOutput}/${step}`);
  const text = readFileSync(source, "utf8");
  // The first step's changes are all of its lines.
  writeFileSync(`${stepsOutput}/${step}.diff`, changedLines(previous ?? "", text));
  previous = text;
  previousFile = file;
}
// The step-by-step page's social preview is the finished house, its last step.
writeExampleImage("step-by-step", `${stepsDirectory}/${previousFile}`, `${stepsOutput}/${previousFile.replace(/\.plandl$/, "")}.svg`);

// Plans as AI models read them from pictures (examples/as-read) or wrote them from a brief (examples/as-written), shown
// in blog reviews and benchmarks as they were written: they may have warnings, which their Check tab lists.
for (const [directory, folder] of [[asReadDirectory, "as-read"], [asWrittenDirectory, "as-written"]]) {
  const output = `${outputDirectory}/${folder}`;
  mkdirSync(output, { recursive: true });
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".plandl")).sort()) {
    const name = file.replace(/\.plandl$/, "");
    const source = `${directory}/${file}`;
    checkAndCompile(source, `${output}/${name}.svg`, { strict: false });
    copyFileSync(source, `${output}/${file}`);
    writeInferredAndCheck(source, `${output}/${name}`);
    writeViewSvg(source, `${output}/${name}`);
  }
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
    // A plan with lines plandl.com cannot read yet gets no editor link, even if it is stored there.
    return [name, { id, stored: storedIds.has(id) && !needsNewerPlandlCom(path) }];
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
// The PlanDL highlighter's expression and classes (modules/core/src/parser/highlight.ts), which the render hook for ```plandl
// blocks (layouts/_markup/render-codeblock-plandl.html) runs at build time: the same one the playground runs as you type.
mkdirSync("docs/data", { recursive: true });
writeFileSync("docs/data/plandl-highlight.json", `${JSON.stringify(highlightGrammar(), null, 2)}\n`);

// The plan viewers (@plandl/viewer's auto.ts, the package's plandl-viewer.js) and the playground on its parts, with
// the viewer's styles (viewer.css, as "@plandl/viewer/style.css").
await build({ ...browserBundle, entryPoints: ["modules/playground/src/index.ts"], outfile: "docs/static/playground.js" });
await build({ ...browserBundle, entryPoints: ["modules/viewer/src/auto.ts"], outfile: "docs/static/viewer.js" });
writeFileSync("docs/static/viewer.css", viewerCss());
// The 3D view with three.js, loaded by the two bundles above only when a reader turns 3D on (modules/viewer/src/stage.ts).
await build({ ...browserBundle, entryPoints: ["modules/renderer-3d/src/browser.ts"], outfile: "docs/static/plandl-3d.js", globalName: "PlanDL3D", legalComments: "eof" });
