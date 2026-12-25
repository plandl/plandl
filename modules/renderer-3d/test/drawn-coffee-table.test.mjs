// How the drawings show what modules/core/test/coffee-table.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COFFEE_TABLE_HEIGHT, FURNITURE_HEIGHTS, furnitureHeight, parseLines, resolvePlan } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/** A living room 7.9 x 5.9m inside, its inner faces at x 50 to 7950 and y 50 to 5950. */
const living = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[8m] LINES_Y=[6m]",
  "ROOM NAME=Living X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=RIGHT WIDTH=900mm AT=END",
  ...lines
].join("\n") + "\n";

const SOFA = "SOFA WALL=Living_BOTTOM OFFSET=2m WIDTH=2.2m";
const TV = "TV_STAND WALL=Living_TOP OFFSET=2m WIDTH=2m PADDING=2.2m DEPTH=400mm";
const at = (padding, rest = "") => `TABLE WALL=Living_BOTTOM OFFSET=2.5m PADDING=${padding}mm WIDTH=1.2m${rest}`;
const COFFEE = at(1300, " TYPE=COFFEE");
const ROUND = "TABLE WALL=Living_BOTTOM OFFSET=2.7m PADDING=1.3m WIDTH=750mm TYPE=COFFEE SHAPE=ROUND";
const OVAL = `${COFFEE} SHAPE=OVAL`;

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}
function warnings(source) {
  const { diagnostics } = resolve(source);
  assert.deepEqual(diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return diagnostics.filter((diagnostic) => diagnostic.code.startsWith("CLEARANCE") || diagnostic.code === "FURNITURE_OVERLAP").map((diagnostic) => [diagnostic.code, diagnostic.message]);
}
const tableOf = (source) => resolve(source).furniture.find((item) => item.type === "TABLE");
const solidsOf = (source) => buildScene(resolve(source)).solids.filter((solid) => solid.id.startsWith(`furniture@${tableOf(source).location.line}`));

test("it is 420mm high in the 3D model in every shape, with a top, legs under it and no chairs", () => {
  assert.deepEqual([COFFEE_TABLE_HEIGHT, furnitureHeight({ type: "TABLE", tableType: "COFFEE" }), furnitureHeight({ type: "TABLE" })], [420, 420, 750]);
  const small = [COFFEE.replace("WIDTH=1.2m", "WIDTH=400mm DEPTH=300mm"), ROUND.replace("WIDTH=750mm", "WIDTH=350mm"), OVAL.replace("WIDTH=1.2m", "WIDTH=500mm DEPTH=300mm")];
  for (const line of [COFFEE, ROUND, OVAL, ...small]) {
    const solids = solidsOf(living(line));
    assert.equal(solids.length, 1, "no chairs");
    const [{ bottom, top, footprint, parts }] = solids;
    assert.deepEqual([bottom, top], [0, COFFEE_TABLE_HEIGHT]);
    assert.equal(Math.max(...parts.map((part) => part.top)), COFFEE_TABLE_HEIGHT);
    const legs = parts.filter((part) => part.bottom === 0);
    assert.equal(legs.length, 4, line);
    const range = (points, axis) => [Math.min(...points.map((point) => point[axis])), Math.max(...points.map((point) => point[axis]))];
    const top4 = parts.find((part) => part.top === COFFEE_TABLE_HEIGHT);
    for (const axis of ["x", "y"]) {
      const [low, high] = range(footprint, axis);
      for (const part of parts) {
        const [a, b] = range(part.footprint, axis);
        assert.ok(a >= low - 1 && b <= high + 1, `${line}: a part stays under the top`);
      }
      // The legs stand apart, near both edges, and reach the underside of the top.
      const starts = new Set(legs.map((leg) => Math.round(range(leg.footprint, axis)[0])));
      assert.ok(Math.max(...starts) - Math.min(...starts) > (high - low) * 0.4, line);
    }
    for (const leg of legs) assert.equal(leg.top, top4.bottom);
  }
});

test("a table with CHAIRS=[] and no TYPE keeps its checks, its height and its drawing", () => {
  const plain = at(1300, " DEPTH=600mm CHAIRS=[]");
  const item = tableOf(living(plain));
  assert.deepEqual(["tableType" in item, item.chairs, furnitureHeight(item)], [false, [], 750]);
  assert.deepEqual(warnings(living(SOFA, plain, TV)), []);
  assert.match(warnings(living(SOFA, at(1100, " DEPTH=600mm CHAIRS=[]"), TV))[0][1], /^The coffee table in Living is 200mm/);
  assert.equal(tableOf(living(at(1300, " CHAIRS=[]"))).depth, 900);
  const [solid] = solidsOf(living(plain));
  assert.equal(solid.top, FURNITURE_HEIGHTS.TABLE);
  // On the plan both are the same top; only the coffee table's group says its TYPE.
  const drawn = (line) => /<g data-furniture="TABLE".*?<\/g>/.exec(renderSvg(resolve(living(line))))[0];
  assert.doesNotMatch(drawn(plain), /data-type/);
  assert.equal(drawn(COFFEE), drawn(plain).replace('data-furniture="TABLE"', 'data-furniture="TABLE" data-type="COFFEE"'));
  assert.match(drawn(ROUND), /^<g data-furniture="TABLE" data-shape="ROUND" data-type="COFFEE" [^>]*><ellipse [^>]*\/><\/g>$/);
  assert.match(drawn(OVAL), /^<g data-furniture="TABLE" data-shape="OVAL" data-type="COFFEE" [^>]*><path [^>]*\/><\/g>$/);
});
