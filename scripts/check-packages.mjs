// Checks the npm packages as someone outside this repo gets them: packs @plandl/core, @plandl/svg, @plandl/3d,
// @plandl/viewer and plandl (or takes the tarballs in --from <folder>), installs them into an empty temporary project
// with three, and then
//   - imports every Node entry point and compiles, draws and models an example plan through the stable APIs;
//   - runs the installed `plandl check` on an example;
//   - bundles every browser entry point with esbuild, as an app would;
//   - typechecks a TypeScript file that uses the stable APIs against the published .d.ts files.
// It needs the network (or npm's cache) for three and resvg. Run `npm run build` first; npm run packages:check does.
//   node scripts/check-packages.mjs [--from release/0.7.0] [--keep]
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build } from "esbuild";
import { PACKAGES } from "./packages.mjs";

const root = resolve(import.meta.dirname, "..");

const args = process.argv.slice(2);
const from = args.includes("--from") ? resolve(args[args.indexOf("--from") + 1]) : undefined;
const keep = args.includes("--keep");
const run = (command, commandArgs, options = {}) => execFileSync(command, commandArgs, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], ...options });

const project = mkdtempSync(join(tmpdir(), "plandl-packages-"));
try {
  // The tarballs: given, or packed now from the built workspaces.
  let tarballs;
  if (from) {
    tarballs = readdirSync(from).filter((file) => file.endsWith(".tgz")).map((file) => join(from, file));
  } else {
    const packed = join(project, "tarballs");
    mkdirSync(packed);
    tarballs = PACKAGES.map(({ dir }) => join(packed, run("npm", ["pack", "--silent", "--pack-destination", packed], { cwd: join(root, dir) }).trim().split("\n").pop()));
  }
  if (tarballs.length !== PACKAGES.length) throw new Error(`expected ${PACKAGES.length} tarballs, found ${tarballs.length}`);

  // Nothing private in a tarball: only dist, src, fonts, style (the viewer's CSS), README, LICENSE and package.json.
  for (const tarball of tarballs) {
    const files = run("tar", ["-tzf", tarball]).trim().split("\n");
    const stray = files.filter((file) => !/^package\/(dist|src|fonts|style)\/|^package\/(package\.json|README\.md|LICENSE)$/.test(file) || /\.tsbuildinfo$|\.test\./.test(file));
    if (stray.length > 0) throw new Error(`${tarball} holds files it should not: ${stray.join(", ")}`);
  }

  const app = join(project, "app");
  mkdirSync(app);
  writeFileSync(join(app, "package.json"), JSON.stringify({ name: "plandl-packages-check", private: true, type: "module" }));
  const three = JSON.parse(readFileSync(join(root, "modules/renderer-3d/package.json"), "utf8")).devDependencies;
  run("npm", ["install", "--no-audit", "--no-fund", "--prefer-offline", "--loglevel=error", ...tarballs, `three@${three.three}`, `@types/three@${three["@types/three"]}`], { cwd: app });

  const example = readFileSync(join(root, "examples/two-storey.plandl.json"), "utf8");
  writeFileSync(join(app, "example.plandl.json"), example);

  // Node: the stable APIs end to end.
  writeFileSync(join(app, "node.mjs"), `
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parsePlan, resolvePlan, resolveSource, summarizePlan, formatArea, planId, roomTable, FURNITURE_DEFAULT_WIDTHS, SPEC_VERSION } from "@plandl/core";
import { PLANDL_SPEC, specSection } from "@plandl/core/spec";
import { highlightPlandl } from "@plandl/core/highlight";
import { spaceOutline, wallPoints } from "@plandl/core/geometry";
import { hashOf, planFinder } from "plandl/node";
import { renderSvg } from "@plandl/svg";
import { renderPng } from "@plandl/svg/png";
import { buildScene, sunPosition } from "@plandl/3d";
import { viewLink, parseViewLink } from "@plandl/viewer/link";
import { walkerFigure } from "@plandl/viewer/walker";
const source = readFileSync("example.plandl.json", "utf8");
const { plan } = resolveSource(source);
assert.equal(plan.diagnostics.filter((d) => d.severity === "error").length, 0);
assert.ok(summarizePlan(plan).rooms.length > 3);
assert.match(formatArea(summarizePlan(plan).netArea, "us"), /ft²/);
assert.match(await planId(source), /^[1-9A-HJ-NP-Za-km-z]{43,44}$/);
assert.equal(hashOf(source), await planId(source));
assert.equal(await planFinder("example.plandl.json", parsePlan(source).document, { offline: true }), undefined);
assert.equal(typeof spaceOutline, "function");
assert.equal(typeof wallPoints, "function");
assert.match(roomTable(plan, "metric"), /^STOREY +ROOM/);
assert.ok(FURNITURE_DEFAULT_WIDTHS.BED > 0);
assert.match(SPEC_VERSION, /^\\d/);
assert.ok(PLANDL_SPEC.length > 1000 && specSection("furniture"));
assert.match(highlightPlandl('{"room:A":{}}'), /<span class="k">room<\\/span>/);
const parsed = parsePlan(source);
assert.equal(resolvePlan(parsed.document, parsed.diagnostics).rooms.length, plan.rooms.length);
const svg = renderSvg(plan);
assert.match(svg, /^<svg/);
assert.ok(renderPng(svg, { width: 400 }).png.length > 1000);
assert.ok(buildScene(plan).solids.length > 10);
assert.ok(Number.isFinite(sunPosition({ latitude: 51.5, longitude: 0, utcOffset: 0, dayOfYear: 172, minutes: 12 * 60 }).altitude));
const state = { mode: "3d", rotate: 90, mirror: false, grid: true, labels: true, clearances: false, units: "metric" };
const id = await planId(source);
assert.equal(parseViewLink(viewLink(id, state))?.state?.rotate, 90);
assert.match(walkerFigure({ point: { x: 1000, y: 1000 }, heading: 0, frame: { x: 0, y: 5000 }, scale: 0.1 }), /^<g class="plandl-walker"/);
console.log("node: ok");
`);
  process.stdout.write(run(process.execPath, ["node.mjs"], { cwd: app }));
  process.stdout.write(run(join(app, "node_modules/.bin/plandl"), ["check", "example.plandl.json", "--strict", "--quiet"], { cwd: app }) || "plandl check: ok\n");

  // Browser: every entry bundles, as an app's bundler sees the packages.
  for (const entry of ["@plandl/core", "@plandl/svg", "@plandl/3d/viewer", "@plandl/viewer", "@plandl/viewer/element"]) {
    const result = await build({ stdin: { contents: `export * from "${entry}";`, resolveDir: app }, bundle: true, write: false, format: "esm", platform: "browser", logLevel: "error", minify: true });
    console.log(`browser: ${entry} bundles (${Math.round(result.outputFiles[0].contents.length / 1024)} KB minified)`);
  }
  for (const file of ["dist/plandl-viewer.js", "dist/plandl-3d.js", "dist/viewer.css"]) {
    readFileSync(join(app, "node_modules/@plandl/viewer", file));
  }

  // Types: a consumer's TypeScript against the published declarations.
  writeFileSync(join(app, "tsconfig.json"), JSON.stringify({ compilerOptions: { target: "ES2022", module: "NodeNext", moduleResolution: "NodeNext", strict: true, noEmit: true, skipLibCheck: false, lib: ["ES2022", "DOM"], types: [] }, files: ["app.ts"] }));
  writeFileSync(join(app, "app.ts"), `
import { resolveSource, type ResolvedPlan, type Diagnostic, type Units } from "@plandl/core";
import { renderSvg, type RenderOptions } from "@plandl/svg";
import { roofShape } from "@plandl/core/geometry";
import { planFinder } from "plandl/node";
import { buildScene, type Scene3D } from "@plandl/3d";
import { PlanViewer3D } from "@plandl/3d/viewer";
import { mountViewer, type PlanViewState, type ViewerHandle } from "@plandl/viewer";
const { plan }: { plan: ResolvedPlan } = resolveSource('{"version":"1.0","plan:Flat":{"grid":{"lines_x":[9000],"lines_y":[6000]},"room:Living":{"type":"living","x":[0,1],"y":[0,1]}}}');
const errors: Diagnostic[] = plan.diagnostics;
const units: Units = "us";
const options: RenderOptions = { units };
const svg: string = renderSvg(plan, options);
const scene: Scene3D = buildScene(plan);
declare const element: HTMLElement;
const viewer: ViewerHandle = mountViewer(element, { source: "", controls: { sun: false } });
const state: PlanViewState = viewer.state();
export { errors, svg, scene, state, PlanViewer3D, planFinder, roofShape };
`);
  run(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "."], { cwd: app });
  console.log("types: ok");
  console.log(`check-packages: ${tarballs.length} packages install, import, bundle and typecheck${keep ? ` (kept in ${project})` : ""}`);
} finally {
  if (!keep) rmSync(project, { recursive: true, force: true });
}
