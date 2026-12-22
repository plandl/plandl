// node --test modules/renderer/test/under-stair.test.mjs (after npm run build) — rooms under a stair, as drawn.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const source = readFileSync(new URL("../../../examples/wc-under-stairs.plandl.json", import.meta.url), "utf8");
const draw = (text, storey) => {
  const { plan } = resolveSource(text);
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return { plan, svg: renderSvg(plan, { storey }) };
};
const group = (svg, name) => new RegExp(`<g class="${name}">(.*?)</g>`, "s").exec(svg)?.[1];
const lines = (text) => [...text.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/g)].map((match) => match.slice(1).map(Number));

test("the first flight and landing are drawn as ever, and the flight over the WC dashed inside its walls", () => {
  const { svg } = draw(source, "Ground");
  const stair = lines(group(svg, "plandl-stair"));
  const overhead = lines(group(svg, "plandl-stair-overhead"));
  assert.ok(stair.length >= 8 && overhead.length >= 8, `${stair.length} lines, ${overhead.length} overhead`);
  // Every tread of the first flight ends at the wall's face, before the wall's middle, where the first of the upper flight's lines begins.
  const right = Math.max(...stair.flatMap(([x1, , x2]) => [x1, x2]));
  const left = Math.min(...overhead.flatMap(([x1, , x2]) => [x1, x2]));
  assert.ok(left - right >= 50, `${right} and ${left}`);
  assert.ok(group(svg, "plandl-stair-overhead").includes("stroke-dasharray"));
  assert.match(group(svg, "plandl-stair"), />UP</);
});

test("the storey above draws the whole stairwell, nothing dashed", () => {
  const { svg } = draw(source, "Upper");
  assert.equal(group(svg, "plandl-stair-overhead"), undefined);
  assert.match(group(svg, "plandl-stair"), />DN</);
});

test("a cupboard door from the floor inside an L is not taken for the way onto the stair", () => {
  const plan = (door) => JSON.stringify({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [4000, 6200, 7200], lines_y: [1200, 2200, 5200] },
      "storey:Ground": {
        height: 3000,
        "room:Hall": { type: "circulation", x: [0, 3], y: [0, 1] },
        "stair:Stair": { x: [1, 3], y: [1, 3], up: "right", shape: "l", turn: "left" },
        "room:Store": { type: "storage", x: [2, 3], y: [2, 3] },
        "door:outside-Hall": { between: ["outside", "Hall"], side: "left", width: 900 },
        "opening:Hall-Stair": { between: ["Hall", "Stair"], width: 800, at: "start" },
        ...door
      },
      "storey:Upper": { height: 2700, "room:Landing": { type: "circulation", x: [0, 3], y: [0, 1] } }
    }
  });
  const route = (svg) => /<polyline points="([^"]*)"/.exec(group(svg, "plandl-stair"))[1];
  const without = draw(plan({}), "Ground");
  const withDoor = draw(plan({ "door:Store": { between: ["Stair", "Store"], width: 700, opening: "outward", at: "center" } }), "Ground");
  assert.equal(route(withDoor.svg), route(without.svg));
});
