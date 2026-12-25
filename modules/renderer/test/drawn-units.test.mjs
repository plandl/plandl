// How the drawings show what modules/core/test/units.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatArea, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { parseAny } from "../../core/test/plans.mjs";

const source = [
  "VERSION 1.0",
  "GRID LINES_X=[3.6m] LINES_Y=[4.2m]",
  "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]",
  ""
].join("\n");

function resolved(text) {
  const parsed = parseAny(text);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("the renderer is metric by default, byte for byte", () => {
  const plan = resolved(source);
  assert.equal(renderSvg(plan, { units: "metric", grid: true }), renderSvg(plan, { grid: true }));
  assert.match(renderSvg(plan), / m²</);
  assert.doesNotMatch(renderSvg(plan), /ft²/);
});

test("units: us labels room areas in ft² and grid lines in feet and inches", () => {
  const plan = resolved(source);
  const svg = renderSvg(plan, { units: "us", grid: true });
  const area = formatArea(plan.rooms[0].area, "us");
  assert.match(svg, new RegExp(`>${area}<`));
  assert.match(svg, />11′ 10″</);
  assert.match(renderSvg(plan, { units: "us", grid: true, gridLabels: "numbers" }), /X grid line 1 at 11′ 10″/);
  assert.doesNotMatch(svg, / m²| m</);
  // Only the labels change: the geometry is the same.
  const shapes = (text) => text.replace(/<text[^>]*>[^<]*<\/text>|<title>[^<]*<\/title>/g, "");
  assert.equal(shapes(svg), shapes(renderSvg(plan, { grid: true })));
});

test("units: us titles each storey with its height in feet and inches and its area in ft²", () => {
  const plan = resolved([
    "VERSION 1.0",
    "GRID LINES_X=[4m] LINES_Y=[4m]",
    "STOREY NAME=Ground HEIGHT=3m",
    "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
    "STOREY NAME=Upper HEIGHT=2.7m",
    "ROOM NAME=Den TYPE=LIVING X=[0,1] Y=[0,1]",
    ""
  ].join("\n"));
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  const svg = renderSvg(plan, { units: "us" });
  assert.match(svg, /Ground · 9′ 10″ · \d+ ft²/);
  assert.match(svg, /Upper · 8′ 10″ · \d+ ft²/);
});
