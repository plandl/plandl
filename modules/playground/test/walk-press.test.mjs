// node --test modules/playground/test/*.test.mjs (after npm run build) — how a press on the drawing starts walking in.
import assert from "node:assert/strict";
import { test } from "node:test";

const { pressStart, touchCapable } = await import("../dist/walk-press.js");

test("a mouse or a pen puts the person down at once, armed or not", () => {
  for (const type of ["mouse", "pen"]) {
    assert.equal(pressStart(type, false), "begin");
    assert.equal(pressStart(type, true), "begin");
  }
});

test("a touch waits for the finger to rest, unless walk-in is armed", () => {
  assert.equal(pressStart("touch", false), "wait");
  assert.equal(pressStart("touch", true), "begin");
});

test("the person button shows on any device a finger can touch", () => {
  assert.equal(touchCapable(true, 5), true, "a phone");
  assert.equal(touchCapable(false, 10), true, "a laptop with a touch screen, used with its trackpad");
  assert.equal(touchCapable(true, 0), true, "a coarse pointer with no touch points reported");
  assert.equal(touchCapable(false, 0), false, "a mouse only");
});
