// node --test modules/renderer/test/terrace-edges.test.mjs (after npm run build) — outside steps and railings in the drawing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const house = (terrace, door = {}) => resolveSource(JSON.stringify({ version: "1.0", "plan:House": {
  grid: { lines_x: [6000], lines_y: [2500, 7000] },
  "room:Hall": { x: [0, 1], y: [1, 2] },
  "terrace:Deck": { x: [0, 1], y: [0, 1], ...terrace },
  "door:Hall-Deck": { between: ["Hall", "Deck"], width: 1000 },
  "door:outside-Hall": { between: ["outside", "Hall"], side: "top", width: 900, ...door }
} })).plan;
const count = (svg, pattern) => (svg.match(pattern) ?? []).length;
const group = (svg, type) => new RegExp(`<g class="plandl-railing" data-type="${type}">(.*?)</g>`).exec(svg)?.[1] ?? "";

test("a plan without steps or railings draws none", () => {
  const svg = renderSvg(house({}));
  assert.equal(count(svg, /plandl-steps|plandl-railing/g), 0);
});

test("steps are drawn tread by tread, and the sheet grows to take them in", () => {
  const plain = renderSvg(house({}));
  const svg = renderSvg(house({ steps: { wall: "bottom", treads: 3 } }, { steps: 2 }));
  const [deck, door] = [...svg.matchAll(/<g class="plandl-steps">(.*?)<\/g>/g)].map(([, inner]) => count(inner, /<polygon/g));
  assert.deepEqual([deck, door], [3, 2]);
  const height = (text) => Number(/viewBox="\S+ \S+ \S+ (\S+)"/.exec(text)[1]);
  assert.ok(Math.abs(height(svg) - height(plain) - (900 + 600)) <= 2);
});

test("a landing is drawn before the treads of a door that opens outward", () => {
  const svg = renderSvg(house({}, { opening: "outward", steps: 2 }));
  assert.equal(count(/<g class="plandl-steps">(.*?)<\/g>/.exec(svg)[1], /<polygon/g), 3);
});

test("each type of railing has its own look", () => {
  const svg = renderSvg(house({ "railing:1": { wall: "left", type: "slats" }, "railing:2": { wall: "bottom", type: "solid" }, "railing:3": { wall: "right", type: "glass" } }));
  assert.match(group(svg, "solid"), /fill="#4a5568"/);
  assert.match(group(svg, "glass"), /#3182ce/);
  assert.ok(count(group(svg, "slats"), /<polygon/g) > 10);
  // Bars as the railing across an opening onto a void: white between two thin lines.
  assert.match(group(renderSvg(house({ railing: { wall: "bottom" } })), "open"), /fill="white" stroke="#4a5568"/);
});
