// How the drawings show what modules/core/test/plot.test.mjs checks.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { hashOf } from "@plandl/cli";
import { renderSvg } from "@plandl/svg";
import { parseAny, resolveAny } from "../../core/test/plans.mjs";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

// An 8 x 5m house, 8.7 x 5.7m outside its 350mm outer walls, its front door in its bottom wall, with no warnings: the
// open-plan example as it was written in lines, before 1.0.
const house = readFileSync(new URL("../../core/test/lines/open-plan.plandl", import.meta.url), "utf8");
const houseHash = hashOf(house);
// A studio with no door: valid, with warnings.
const studio = plan("GRID LINES_X=[4m] LINES_Y=[3m]", "ROOM NAME=Studio TYPE=LIVING X=[0,1] Y=[0,1]");
// A plan with an error on its line 3.
const broken = plan("GRID LINES_X=[4m] LINES_Y=[3m]", "ROOM NAME=Studio X=[0,5] Y=[0,1]");
// A plot spec, which may not be plugged into a socket.
const nested = plan("PLOT NAME=Inner POINTS=[(0m,0m),(10m,0m),(10m,10m)]");

const library = new Map([house, studio, broken, nested].map((text, index) => [hashOf(text), { source: text, origin: `house-${index}.plandl` }]));
const find = (hash) => (hash === undefined ? undefined : library.get(hash) ?? { missing: "in the test library" });

/** A 30 x 24m plot with a road along its bottom; the lines after it. */
const lot = (...lines) => plan("PLOT NAME=Lot POINTS=[(0m,0m),(30m,0m),(30m,24m),(0m,24m)] BEYOND=NEIGHBOUR", "FENCE EDGE=1 TYPE=OPEN BEYOND=ROAD", ...lines);

function resolve(source, finder = find) {
  return resolveAny(source, finder).plan;
}
const errors = (resolved) => resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => [diagnostic.code, diagnostic.message]);
const socket = (resolved, name) => resolved.sockets.find((candidate) => candidate.name === name);
const box = ({ minX, minY, maxX, maxY }) => [minX, minY, maxX, maxY];

test("a plot spec is drawn: its land, the fence with its gates, the paths, empty sockets dashed with their size, and each building", () => {
  const svg = renderSvg(resolve(lot("GATE NAME=Front EDGE=1", `BUILDING NAME=House SIZE=[10m,8m] AT=(10m,8m) HASH=${houseHash}`, "BUILDING NAME=Shed SIZE=[3m,2m] AT=(24m,16m)", "PATH FROM=Front TO=House", "PATH FROM=Front TO=Shed", "TREE AT=(3m,20m) WIDTH=4m")));
  assert.match(svg, /<svg/);
  assert.match(svg, /3 m × 2 m/);
  assert.doesNotMatch(svg, /NaN/);
});

// A plot spec that holds its building's plan: the house written after the plot's lines, under PLAN NAME=House.
const withPlan = (building = "BUILDING NAME=House AT=(10m,6m) PLAN=House", ...after) =>
  lot("GATE NAME=Front EDGE=1 OFFSET=14m WIDTH=1m", building, "PATH FROM=Front TO=House", ...after, "", "PLAN NAME=House", ...house.split("\n").filter((line) => !line.startsWith("VERSION")));

test("a BUILDING takes the plan written in the same file, in its PLAN section, and its size with it", () => {
  const source = withPlan();
  const resolved = resolveAny(source).plan;
  assert.deepEqual(errors(resolved), []);
  const placed = resolved.plans.find((placement) => placement.name === "House");
  assert.equal(placed.source, "plan:House");
  // Its hash is the hash of the plan as a file of its own: VERSION, then the section's lines.
  const section = parseAny(source).document.plans[0];
  assert.equal(placed.hash, hashOf(section.source));
  assert.equal(section.source, `VERSION 1.0\n${house.split("\n").filter((line) => !line.startsWith("VERSION")).join("\n").trimEnd()}\n`);
  // The same house placed by HASH stands in the same place.
  const byHash = resolve(lot("GATE NAME=Front EDGE=1 OFFSET=14m WIDTH=1m", `BUILDING NAME=House SIZE=[5m,5m] AT=(10m,6m) HASH=${houseHash}`, "PATH FROM=Front TO=House"));
  assert.deepEqual(box(socket(resolved, "House").bounds), box(socket(byHash, "House").bounds));
  assert.ok(renderSvg(resolved).includes("Living"));
});
