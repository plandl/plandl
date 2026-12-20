// node --test modules/renderer/test/*.test.mjs (after npm run build) — chimneys and vent channels drawn on every storey
// they pass.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

const parsed = parseAny(readFileSync(new URL("../../../examples/three-storey-house.plandl.json", import.meta.url), "utf8"));
const plan = resolvePlan(parsed.document, parsed.diagnostics);
const count = (svg, type) => svg.split(`data-shaft="${type}"`).length - 1;

test("a chimney or vent channel is drawn on its own storey and on every storey it rises through", () => {
  const drawn = (storey) => {
    const svg = renderSvg(plan, { storey });
    return [count(svg, "CHIMNEY"), count(svg, "VENT")];
  };
  assert.deepEqual(drawn("Ground"), [1, 1]);
  assert.deepEqual(drawn("Upper"), [1, 2]);
  assert.deepEqual(drawn("Top"), [1, 3]);
});
