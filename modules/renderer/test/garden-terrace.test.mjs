// node --test modules/renderer/test/*.test.mjs (after npm run build) — a terrace of "type":"garden" drawn green, with its plants.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const EXAMPLE = JSON.parse(readFileSync("examples/courtyard-house.plandl.json", "utf8"));
const drawn = (json) => renderSvg(resolveSource(JSON.stringify(json)).plan);

test("a garden terrace is filled with the plot's green and a paved one is not", () => {
  const paved = structuredClone(EXAMPLE);
  delete paved["plan:House"]["terrace:Garden"].type;
  const count = (svg) => svg.split("#f0fff4").length - 1;
  assert.equal(count(drawn(EXAMPLE)) - count(drawn(paved)), 1);
});

test("a garden terrace's tree, bushes and flowers are drawn with their symbols, the tree over what stands beneath it", () => {
  const svg = drawn(EXAMPLE);
  const kinds = [...svg.matchAll(/data-furniture="(TREE|BUSH|FLOWERS)"(?: data-type="([A-Z]+)")?/g)].map(([, kind, type]) => type ? `${kind} ${type}` : kind);
  assert.deepEqual([...kinds].sort(), ["BUSH EVERGREEN", "BUSH FLOWERING", "FLOWERS", "TREE BIRCH"]);
  assert.equal(kinds.at(-1), "TREE BIRCH");
  // The same plan gives the same drawing.
  assert.equal(drawn(EXAMPLE), svg);
});
