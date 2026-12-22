// node --test modules/renderer/test/*.test.mjs (after npm run build) — potted plants by TYPE, planters, and the flowers on a table.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const svgOf = (pieces) => {
  const parsed = parsePlan(JSON.stringify({
    version: "1.0",
    "plan:Home": { grid: { lines_x: [8000], lines_y: [6000] }, "room:Living": { x: [0, 1], y: [0, 1], ...pieces, "door:1": { wall: "bottom", offset: 200, width: 900 } } }
  }));
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return renderSvg(plan);
};
/** The markup of each piece of a kind, from its group to the next piece's. */
const pieces = (svg, type) => svg.split('<g data-furniture="').slice(1).filter((part) => part.startsWith(`${type}"`));
const plant = (offset, type) => ({ wall: "top", offset, padding: 200, width: 800, type });

test("each type of potted plant has a symbol of its own, and draws the same every time", () => {
  const plan = { "plant:1": plant(300, "leafy"), "plant:2": plant(1500, "palm"), "plant:3": plant(2700, "upright"), "plant:4": plant(3900, "flowering") };
  const drawn = pieces(svgOf(plan), "PLANT");
  assert.equal(drawn.length, 4);
  const bodies = drawn.map((part) => part.slice(part.indexOf(">") + 1).replace(/<\/g>[^]*$/, ""));
  assert.equal(new Set(bodies).size, 4);
  assert.equal(svgOf(plan), svgOf(plan));
});

test("a planter has more plants the longer it is", () => {
  const leaves = (width) => (pieces(svgOf({ planter: { wall: "top", offset: 300, width } }), "PLANTER")[0].match(/<path/g) ?? []).length;
  assert.ok(leaves(900) > 0);
  assert.ok(leaves(2400) > leaves(900));
});

test("flowers are drawn on a table of any shape, once, and only where they are written", () => {
  for (const extra of [{}, { shape: "round", width: 1000 }, { shape: "oval" }, { type: "coffee" }, { rotate: 30 }]) {
    const table = { wall: "top", offset: 2500, padding: 1500, width: 1700, ...extra };
    assert.equal(svgOf({ table: { ...table, flowers: true } }).split('data-part="flowers"').length, 2);
    assert.ok(!svgOf({ table }).includes('data-part="flowers"'));
  }
});
