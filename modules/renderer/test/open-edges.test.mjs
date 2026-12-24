// node --test modules/renderer/test/open-edges.test.mjs (after npm run build) — the railing in an opening over a drop, as drawn.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveSource } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const RAILING = /<polygon points="[^"]*" fill="white" stroke="#4a5568" stroke-width="12"\/>/g;

test("the opening onto the void is drawn with its railing, once, and the opening at the head of the stair without", () => {
  const { plan } = resolveSource(readFileSync(new URL("../../../examples/storeys.plandl.json", import.meta.url), "utf8"));
  assert.equal([...renderSvg(plan, { storey: "Upper" }).matchAll(RAILING)].length, 1);
  assert.equal([...renderSvg(plan, { storey: "Ground" }).matchAll(RAILING)].length, 0);
});
