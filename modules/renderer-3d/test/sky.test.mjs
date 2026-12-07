// node --test modules/renderer-3d/test/*.test.mjs (after npm run build): the sky is lit by the scene's sun.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sunVector } from "@plandl/renderer-3d";
import { SkyDome, twilight } from "../dist/sky.js";

test("the sky's sun is the sun that lights the model", () => {
  const sky = new SkyDome();
  for (const [azimuth, altitude, north] of [[215, 48, 0], [90, 5, 30], [270, 2, -45], [180, -4, 10]]) {
    const sun = sunVector({ azimuth, altitude }, north);
    sky.update(sun, altitude, "#101a2d");
    for (const axis of ["x", "y", "z"]) assert.ok(Math.abs(sky.sun[axis] - sun[axis]) < 1e-6, `${axis} at ${azimuth}/${altitude}`);
  }
  sky.dispose();
});

test("the sky hands over to the twilight colours as the sun sets", () => {
  assert.equal(twilight(30), 0);
  assert.equal(twilight(1), 0);
  assert.equal(twilight(-2), 1);
  assert.equal(twilight(-30), 1);
  let last = 0;
  for (let altitude = 1; altitude >= -2; altitude -= 0.25) {
    assert.ok(twilight(altitude) >= last);
    last = twilight(altitude);
  }
});
