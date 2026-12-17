// node --test modules/viewer/test/*.test.mjs (after npm run build) — zooming and moving the drawing, in the page and in full screen.
import assert from "node:assert/strict";
import { test } from "node:test";

const { FITTED, MAX_SCALE, clampView, fitContent, isFitted, panBy, viewTransform, wheelFactor, wheelZoom, zoomAt } = await import("../dist/pan-zoom.js");

const element = { width: 1000, height: 600 };
// A sheet twice as wide as tall, fitted into 1000 × 600: 1000 × 500, 50 px above and below.
const content = fitContent({ width: 20000, height: 10000 }, element);

test("the sheet is fitted in, centred, at the largest size that fits", () => {
  assert.deepEqual(content, { left: 0, top: 50, width: 1000, height: 500 });
  assert.deepEqual(fitContent({ width: 1000, height: 3000 }, element), { left: 400, top: 0, width: 200, height: 600 });
  assert.deepEqual(fitContent({ width: 0, height: 0 }, element), { left: 0, top: 0, width: 1000, height: 600 });
});

test("zooming keeps the point under the pointer where it is", () => {
  const at = { x: 300, y: 200 };
  const view = zoomAt(FITTED, 2, at, content, element);
  assert.equal(view.scale, 2);
  // The element point under the pointer, before and after.
  const before = { x: (at.x - FITTED.x) / FITTED.scale, y: (at.y - FITTED.y) / FITTED.scale };
  const after = { x: (at.x - view.x) / view.scale, y: (at.y - view.y) / view.scale };
  assert.deepEqual(after, before);
  // And zooming back out there undoes it.
  assert.deepEqual(zoomAt(view, 0.5, at, content, element), FITTED);
});

test("the scale stays between fitted and MAX_SCALE", () => {
  assert.deepEqual(zoomAt(FITTED, 0.5, { x: 10, y: 10 }, content, element), FITTED);
  assert.equal(zoomAt(FITTED, 100, { x: 500, y: 300 }, content, element).scale, MAX_SCALE);
  assert.deepEqual(clampView({ scale: Number.NaN, x: 5, y: 5 }, content, element), { scale: 1, x: 5, y: 5 });
});

test("the drawing moves at its fitted size too, and zooming all the way out puts it back", () => {
  const moved = panBy(FITTED, 120, -40, content, element);
  assert.deepEqual(moved, { scale: 1, x: 120, y: -40 });
  assert.equal(isFitted(moved), false);
  assert.equal(isFitted(FITTED), true);
  assert.deepEqual(zoomAt(moved, 0.8, { x: 10, y: 10 }, content, element), FITTED);
});

test("in the page the plain wheel is the page's; with Ctrl or \u2318, and in full screen, it zooms", () => {
  const wheel = { deltaY: -100, deltaMode: 0, ctrlKey: false, metaKey: false };
  assert.equal(wheelZoom(wheel, false), undefined);
  assert.equal(wheelZoom(wheel, true), wheelFactor(-100));
  assert.equal(wheelZoom({ ...wheel, ctrlKey: true }, false), wheelFactor(-100));
  assert.equal(wheelZoom({ ...wheel, metaKey: true }, false), wheelFactor(-100));
  // A trackpad's pinch: Ctrl, and steps of a few pixels.
  assert.equal(wheelZoom({ ...wheel, deltaY: -5, ctrlKey: true }, false), wheelFactor(-20));
});

test("panning stops where the drawing's edge reaches the middle of the screen", () => {
  const view = { scale: 2, x: -500, y: -300 };
  // Far to the right: the drawing's left edge (x + 2 × 0) may come no further than the middle, 500.
  assert.equal(panBy(view, 5000, 0, content, element).x, 500);
  // Far to the left: its right edge (x + 2 × 1000) no further than 500, so x ≥ −1500.
  assert.equal(panBy(view, -5000, 0, content, element).x, -1500);
  // Down and up: its top edge (y + 2 × 50) to 300, and its bottom (y + 2 × 550) to 300.
  assert.equal(panBy(view, 0, 5000, content, element).y, 200);
  assert.equal(panBy(view, 0, -5000, content, element).y, -800);
  // Within the bounds it moves by as much as asked.
  assert.deepEqual(panBy(view, 30, -20, content, element), { scale: 2, x: -470, y: -320 });
});

test("a wheel's notch zooms by about a sixth, and down zooms out", () => {
  assert.ok(wheelFactor(-100) > 1.15 && wheelFactor(-100) < 1.17);
  assert.ok(Math.abs(wheelFactor(100) * wheelFactor(-100) - 1) < 1e-12);
  // Lines and pages are turned into pixels; huge turns are capped.
  assert.equal(wheelFactor(3, 1), wheelFactor(48));
  assert.equal(wheelFactor(10000), wheelFactor(300));
});

test("the CSS transform shifts, then scales, and is empty when fitted", () => {
  assert.equal(viewTransform(FITTED), "");
  assert.equal(viewTransform({ scale: 2.123456, x: -10.456, y: 3 }), "translate(-10.46px, 3px) scale(2.1235)");
});
