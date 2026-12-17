// node --test modules/viewer/test/*.test.mjs (after npm run build) — the person who walks in, as this viewer and
// plandl.com's editor draw them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { WALK_CURSOR, WALK_HALF_VIEW, WALK_HINT, WALK_TURN_DISTANCE, walkerFigure, walkTurns } from "../dist/walker.js";

const at = { point: { x: 4200, y: 3100 }, heading: Math.PI / 2, frame: { x: 500, y: 9000 }, scale: 0.08 };

test("the figure stands on its plan point, turned the way it faces", () => {
  const figure = walkerFigure(at);
  assert.match(figure, /^<g class="plandl-walker" transform="translate\(4700[ ,]5900\) rotate\(-90\)">/);
  assert.ok(figure.endsWith("</g>"));
  assert.equal(walkerFigure(at), figure, "the same every time");
});

test("the figure is life size, and no smaller on screen than a fingertip", () => {
  const shoulders = (scale) => Number(/<ellipse rx="[\d.]+" ry="([\d.]+)"/.exec(walkerFigure({ ...at, scale }))[1]);
  assert.equal(shoulders(0.2), 300, "half a person's width across the shoulders, mm");
  assert.equal(shoulders(0.01), 1100, "11 px at 100 mm a pixel");
  assert.equal(shoulders(0.01) * 0.01, 11);
});

test("the wedge opens WALK_HALF_VIEW either side", () => {
  const [, x, y] = /<path d="M0 0L([\d.]+) -([\d.]+)A/.exec(walkerFigure(at));
  assert.ok(Math.abs((Math.atan2(Number(y), Number(x)) * 180) / Math.PI - WALK_HALF_VIEW) < 0.01);
});

test("two figures on a page can name their gradients apart", () => {
  const figure = walkerFigure({ ...at, id: "second" });
  assert.match(figure, /radialGradient id="second"/);
  assert.match(figure, /url\(#second\)/);
});

test("a press turns the person once it has moved far enough to be meant", () => {
  assert.equal(walkTurns({ x: 10, y: 10 }, { x: 10, y: 10 + WALK_TURN_DISTANCE - 1 }), false);
  assert.equal(walkTurns({ x: 10, y: 10 }, { x: 10 - WALK_TURN_DISTANCE, y: 10 }), true);
});

test("the pointer is a person, and the hints say what to do with a mouse and with a finger", () => {
  assert.match(WALK_CURSOR, /^url\("data:image\/svg\+xml,.*"\) 16 29, pointer$/);
  assert.match(WALK_HINT.mouse, /^Click a floor.*Esc/);
  assert.match(WALK_HINT.touch, /^Tap a floor/);
  assert.doesNotMatch(WALK_HINT.touch, /Esc/);
});
