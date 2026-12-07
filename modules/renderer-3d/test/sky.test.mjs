// node --test modules/renderer-3d/test/*.test.mjs (after npm run build): the sky is lit by the scene's sun.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sunVector } from "@plandl/renderer-3d";
import { afterglow, antitwilight, SkyDome, twilight } from "../dist/sky.js";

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

test("an afterglow lasts through twilight, after sunset and before sunrise", () => {
  assert.equal(afterglow(10).strength, 0);
  assert.equal(afterglow(1).strength, 0);
  for (const altitude of [-2, -3, -4]) assert.equal(afterglow(altitude).strength, 1, `${altitude}°`);
  assert.ok(afterglow(-8).strength > 0.3 && afterglow(-8).strength < 0.7);
  assert.equal(afterglow(-12).strength, 0);
  assert.equal(afterglow(-40).strength, 0);
  assert.equal(afterglow(0).colour, "#ff9650");
  assert.equal(afterglow(-10).colour, "#5c3670");
  const red = (hex) => parseInt(hex.slice(1, 3), 16);
  assert.ok(red(afterglow(-2).colour) > red(afterglow(-7).colour), "it reddens and darkens as the sun sinks");
});

test("away from the sun, the Earth's shadow and the Belt of Venus come and go round sunset", () => {
  assert.equal(antitwilight(30).strength, 0);
  assert.equal(antitwilight(6).strength, 0);
  for (const altitude of [1, 0, -2, -4]) assert.equal(antitwilight(altitude).strength, 1, `${altitude}°`);
  assert.equal(antitwilight(-9).strength, 0);
  assert.equal(antitwilight(-30).strength, 0);
  // The shadow sits on the horizon until sunset, then rises as the sun sinks; the colours dim.
  assert.equal(antitwilight(2).shadow, 0);
  assert.ok(antitwilight(-3).shadow > 0 && antitwilight(-3).shadow < antitwilight(-6).shadow);
  assert.ok(antitwilight(-6).light < antitwilight(0).light);
});
