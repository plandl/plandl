// node --test modules/renderer/test/stacked-stairs.test.mjs (after npm run build) — a stair over a stair, as drawn.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const { plan } = resolveSource(readFileSync(new URL("../../../examples/townhouse.plandl.json", import.meta.url), "utf8"));
const groups = (storey) => [...renderSvg(plan, { storey }).matchAll(/<g class="plandl-stair">(.*?)<\/g>/gs)].map(([, text]) => text);
const treads = (text) => [...text.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/g)].map((match) => Number(match[2]));

test("the storey between draws the stair going up as far as a break line, and past it the one going down", () => {
  const drawn = groups("First");
  const [up] = drawn.filter((text) => />UP</.test(text));
  const [down] = drawn.filter((text) => />DN</.test(text));
  assert.equal(drawn.length, 2);
  // Up starts at the front, lower in the drawing, and none of its treads is among the other's but the one they meet at.
  assert.ok(Math.min(...treads(up)) >= Math.max(...treads(down)));
  assert.equal(treads(up).length + treads(down).length <= 17, true);
});

test("the storeys below and above draw one whole stair each", () => {
  assert.deepEqual(groups("Ground").map((text) => [/>UP</.test(text), />DN</.test(text)]), [[true, false]]);
  assert.deepEqual(groups("Second").map((text) => [/>UP</.test(text), />DN</.test(text)]), [[false, true]]);
});
