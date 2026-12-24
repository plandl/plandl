// node --test modules/renderer/test/*.test.mjs (after npm run build) — the ramp down to a garage in a basement.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { renderSvg } from "@plandl/svg";
import { buildingOf, resolveAny } from "../../core/test/plans.mjs";

const garage = new URL("../../../examples/basement-garage.plandl.json", import.meta.url);
const labels = (svg) => [...svg.matchAll(/>(UP|DN)</g)].map(([, label]) => label).sort();
const rendered = (text, options) => renderSvg(resolveAny(text).plan, options);

test("the ramp goes up from the basement, and down from the ground storey and on a plot", () => {
  const house = buildingOf(garage);
  // Each storey also has the stair's own label.
  assert.deepEqual(labels(rendered(house, { storey: "Basement" })), ["UP", "UP"]);
  assert.deepEqual(labels(rendered(house, { storey: "Ground" })), ["DN", "DN"]);
  assert.deepEqual(labels(rendered(readFileSync(garage, "utf8"))), ["DN", "DN"]);
});

test("a plan with a ramp is drawn the same each time", () => {
  const text = readFileSync(garage, "utf8");
  assert.equal(rendered(text), rendered(text));
});
