// node --test modules/viewer/test/*.test.mjs (after npm run build) — what a page that embeds the viewer gives it and
// gets back: a figure's data-view for plandl-viewer.js, and the words in place of the 3D view without WebGL.
import assert from "node:assert/strict";
import { test } from "node:test";
import { figureView } from "../dist/figure-view.js";
import { NO_WEBGL, threeFailure } from "../dist/three-failure.js";

test("data-view opens a figure on nothing, on Outside, or on a view link's query", () => {
  assert.equal(figureView(undefined), undefined);
  assert.equal(figureView(" "), undefined);
  assert.deepEqual(figureView("outside"), { mode: "3d", look: "outside" });
  assert.equal(figureView("3d").mode, "3d");
  assert.equal(figureView("3d").look, "top");
  assert.deepEqual(figureView("3d&roof").look, "outside");
  const turned = figureView("2d&rot=90&ft&clear=1");
  assert.equal(turned.mode, "2d");
  assert.equal(turned.rotate, 90);
  assert.equal(turned.units, "us");
  assert.equal(turned.clearances, true);
  assert.deepEqual(figureView("3d&sun=51.5,-0.13,06-21,15:00,0").sun, { latitude: 51.5, longitude: -0.13, dayOfYear: 172, minutes: 900, north: 0 });
});

test("data-view leaves the page's shared toggles alone unless it names them", () => {
  const view = figureView("3d");
  for (const key of ["grid", "labels", "clearances", "units"]) assert.equal(key in view, false, key);
  assert.deepEqual(
    (({ grid, labels, clearances, units }) => ({ grid, labels, clearances, units }))(figureView("2d&grid=0&labels=0&clear=1&ft")),
    { grid: false, labels: false, clearances: true, units: "us" }
  );
});

test("a browser without WebGL is told so; other failures keep their own words", () => {
  assert.equal(threeFailure(new Error("THREE.WebGLRenderer: Error creating WebGL context.")), NO_WEBGL);
  assert.equal(threeFailure(new Error("The 3D view did not load.")), "The 3D view did not load.");
  assert.equal(threeFailure("offline"), "offline");
});
