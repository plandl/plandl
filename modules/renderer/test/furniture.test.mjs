import assert from "node:assert/strict";
import test from "node:test";
import { parsePlan, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

/** The drawing of each piece of furniture in one room, by its key in the plan's order. */
function symbols(furniture, type = "living") {
  const text = JSON.stringify({ version: "1.0", "plan:T": { grid: { lines_x: [9000], lines_y: [6000] }, "room:R": { type, x: [0, 1], y: [0, 1], ...furniture } } });
  const { document, diagnostics } = parsePlan(text);
  const plan = resolvePlan(document, diagnostics);
  const svg = renderSvg(plan);
  assert.equal(renderSvg(plan), svg);
  return svg.split("\n").filter((line) => line.startsWith("<g data-furniture="));
}
const count = (text, pattern) => text.split(pattern).length - 1;
const lineAt = (x) => `<line x1="${x}" y1="0" x2="${x}" y2="600"`;
const outlined = 'width="600" height="600" rx="0" fill="white" stroke="#2d3748" stroke-width="26"';

test("kitchen units that touch are drawn as one counter, and units apart keep their own outline", () => {
  const unit = (offset) => ({ wall: "top", offset, width: 600, depth: 600 });
  const [left, right] = symbols({ "cabinet:1": unit(1000), "cabinet:2": unit(1600) });
  // Neither draws the side they share, only the tick between their doors at the front.
  for (const piece of [left, right]) {
    assert.ok(!piece.includes(outlined), piece);
    assert.ok(piece.includes('stroke="none"'), piece);
  }
  assert.ok(left.includes(lineAt(0)) && !left.includes(lineAt(600)), left);
  assert.ok(right.includes(lineAt(600)) && !right.includes(lineAt(0)), right);
  for (const apart of symbols({ "cabinet:1": unit(1000), "cabinet:2": unit(1700) })) assert.ok(apart.includes(outlined), apart);
});

test("a cabinet has no line across it from corner to corner", () => {
  const [piece] = symbols({ "cabinet:1": { wall: "top", offset: 1000, width: 1800, depth: 600 } });
  const lines = [...piece.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)];
  assert.equal(lines.length, 2);
  for (const [, x1, , x2] of lines) assert.equal(x1, x2);
});

test("a cooker shows its hob's four rings and its knobs; a built-in oven has no rings", () => {
  const oven = { wall: "top", offset: 1000, width: 600, depth: 600 };
  const [cooker] = symbols({ "oven:1": oven }, "kitchen");
  assert.equal(count(cooker, "<ellipse"), 12);
  const [builtIn] = symbols({ "oven:1": oven, "cooktop:1": { wall: "top", offset: 3000, width: 600, depth: 520 } }, "kitchen");
  assert.equal(count(builtIn, "<ellipse"), 4);
});

test("the desk chair is larger than the vanity's and has arms", () => {
  const desk = { wall: "top", offset: 1000, width: 1200, depth: 600 };
  const [plain] = symbols({ "desk:1": desk }, "bedroom");
  const [vanity] = symbols({ "desk:1": { ...desk, type: "vanity" } }, "bedroom");
  // The arms stand 540mm apart, outside to outside, about the middle of the desk; the vanity's backrest is 450mm wide.
  assert.ok(plain.includes('<rect x="330" ') && plain.includes('<rect x="792" y="626" width="78"'), plain);
  assert.ok(vanity.includes('width="450" height="70"'), vanity);
});

test("a wardrobe's hangers are straight, and a narrow bed has one pillow", () => {
  const [wardrobe] = symbols({ "wardrobe:1": { wall: "top", offset: 1000, width: 2000, depth: 600 } }, "bedroom");
  const lines = [...wardrobe.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)];
  assert.ok(lines.length > 15);
  for (const [text, x1, y1, x2, y2] of lines) assert.ok(x1 === x2 || y1 === y2, text);
  const pillows = (width) => count(symbols({ "bed:1": { wall: "top", offset: 1000, width, depth: 2000 } }, "bedroom")[0], 'rx="70"');
  assert.equal(pillows(900), 1);
  assert.equal(pillows(1600), 2);
});
