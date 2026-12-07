// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — the Shading choice: Auto, On or Off.
import assert from "node:assert/strict";
import { test } from "node:test";
import { deviceWantsOcclusion, occlusionFor, OCCLUSION_QUERY, parseShading, SHADINGS } from "@plandl/renderer-3d";

test("reads the stored shading, and nothing else", () => {
  assert.deepEqual(SHADINGS, ["auto", "on", "off"]);
  for (const shading of SHADINGS) assert.equal(parseShading(shading), shading);
  assert.equal(parseShading(" On "), "on");
  assert.equal(parseShading("OFF"), "off");
  for (const value of [null, undefined, "", "yes", "true", "1", "automatic"]) assert.equal(parseShading(value), undefined);
});

test("Auto follows the device; On and Off do not", () => {
  assert.equal(occlusionFor("auto", true), true);
  assert.equal(occlusionFor("auto", false), false);
  for (const device of [true, false]) {
    assert.equal(occlusionFor("on", device), true);
    assert.equal(occlusionFor("off", device), false);
  }
});

test("Auto is on for a wide screen with a fine pointer, and off without a window", () => {
  assert.equal(OCCLUSION_QUERY, "(min-width: 768px) and (pointer: fine)");
  assert.equal(typeof globalThis.matchMedia, "undefined");
  assert.equal(deviceWantsOcclusion(), false);
  assert.equal(occlusionFor("auto"), false);
  const queries = [];
  globalThis.matchMedia = (query) => {
    queries.push(query);
    return { matches: true };
  };
  try {
    assert.equal(deviceWantsOcclusion(), true);
    assert.equal(occlusionFor("auto"), true);
    assert.equal(occlusionFor("off"), false);
    assert.deepEqual(queries, [OCCLUSION_QUERY, OCCLUSION_QUERY]);
  } finally {
    delete globalThis.matchMedia;
  }
});
