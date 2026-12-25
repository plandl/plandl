// How the drawings show what modules/core/test/squat-toilet.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SQUAT_TOILET, furnitureHeight, parseLines, resolvePlan } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/**
 * A WC 1.8m wide and 1.5m deep inside (grid 1.9 x 1.6m), entered from a hall below through a door that opens out of
 * it, with its toilet on the top wall.
 */
const wc = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[1.9m] LINES_Y=[1.6m,3.2m]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
  "ROOM NAME=WC TYPE=WC X=[0,1] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm AT=CENTER",
  "DOOR WALL=WC_BOTTOM OFFSET=950mm WIDTH=800mm OPENING=OUTWARD",
  ...lines
].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("the 2D plan draws a squat pan, not a seated toilet", () => {
  const svg = renderSvg(resolve(wc("TOILET WALL=WC_TOP OFFSET=200mm WIDTH=450mm TYPE=SQUAT", "TOILET WALL=WC_TOP OFFSET=1.1m WIDTH=500mm")));
  const groups = [...svg.matchAll(/<g data-furniture="TOILET"(?: data-type="([A-Z]+)")? transform="[^"]*">(.*?)<\/g>/g)].map((match) => ({ type: match[1] ?? "SEATED", body: match[2] }));
  assert.deepEqual(groups.map((group) => group.type), ["SQUAT", "SEATED"]);
  const [squat, seated] = groups;
  // The cistern hangs on the wall, dashed; a seated toilet's stands on the floor.
  assert.match(squat.body, /stroke-dasharray/);
  assert.doesNotMatch(seated.body, /stroke-dasharray/);
  // The bowl and hood are paths, and a footrest each side has three ridges.
  assert.equal((squat.body.match(/<path /g) ?? []).length, 2);
  assert.equal((squat.body.match(/<line /g) ?? []).length, 7);
  assert.notEqual(squat.body, seated.body);
});

test("the 3D model sets the pan in the floor under a cistern high on the wall", () => {
  const plan = resolve(wc("TOILET WALL=WC_TOP OFFSET=675mm WIDTH=450mm TYPE=SQUAT"));
  assert.equal(furnitureHeight(plan.furniture[0]), 20);
  assert.equal(furnitureHeight({ type: "TOILET" }), 400);
  const solid = buildScene(plan).solids.find((candidate) => candidate.id.startsWith("furniture@") && candidate.material === "sanitary");
  assert.ok(solid, "the toilet is in the scene");
  // Its solid reaches up to the cistern.
  assert.equal(solid.top - solid.bottom, SQUAT_TOILET.cistern.top);
  const parts = solid.parts;
  assert.ok(parts.length <= 10, `${parts.length} parts`);
  // The pan stays below 120mm: plate, rim, hood and footrests.
  const low = parts.filter((part) => part.top - solid.bottom <= 120 && part.material !== "metal");
  assert.ok(low.length >= 6 && low.every((part) => part.material === "sanitary" || part.material === "dark"), JSON.stringify(low.map((part) => part.material)));
  // The cistern: white, 1.5 to 1.85m up.
  assert.ok(parts.some((part) => part.material === "sanitary" && part.bottom - solid.bottom === SQUAT_TOILET.cistern.bottom && part.top - solid.bottom === SQUAT_TOILET.cistern.top));
  // Everything stays inside the footprint, 450 x 700mm on the wall.
  const xs = parts.flatMap((part) => part.footprint.map((point) => point.x));
  const ys = parts.flatMap((part) => part.footprint.map((point) => point.y));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  assert.ok(x0 >= 725 - 1 && x1 <= 1175 + 1 && y0 >= 2450 - 1 && y1 <= 3150 + 1, JSON.stringify([x0, x1, y0, y1]));
});
