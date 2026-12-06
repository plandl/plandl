// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — the colour and strength of sunlight by altitude.
import assert from "node:assert/strict";
import { test } from "node:test";
import { kelvinColour, sunColour, sunStrength, sunTemperature } from "@plandl/renderer-3d";

test("sunlight is close to white high in the sky and orange-red at the horizon", () => {
  const noon = sunColour(60);
  assert.ok(noon.r === 1 && noon.g > 0.95 && noon.b > 0.9, `noon ${JSON.stringify(noon)}`);
  const sunset = sunColour(1);
  assert.ok(sunset.r === 1 && sunset.g < 0.65 && sunset.b < 0.25, `sunset ${JSON.stringify(sunset)}`);
  // Golden in between: less blue than noon, more than at the horizon.
  const golden = sunColour(6);
  assert.ok(golden.b > sunset.b && golden.b < noon.b);
});

test("the colour warms and the light weakens steadily as the sun goes down", () => {
  let temperature = Infinity;
  let strength = Infinity;
  for (let altitude = 90; altitude >= 0.5; altitude -= 0.5) {
    assert.ok(sunTemperature(altitude) <= temperature, `temperature rises at ${altitude}°`);
    assert.ok(sunStrength(altitude) <= strength, `strength rises at ${altitude}°`);
    temperature = sunTemperature(altitude);
    strength = sunStrength(altitude);
  }
  assert.ok(Math.abs(sunStrength(90) - 1) < 1e-9);
  assert.ok(sunStrength(2) < 0.15);
  assert.equal(sunStrength(0), 0);
  assert.equal(sunStrength(-5), 0);
});

test("black-body colours match the usual values", () => {
  const close = (colour, [r, g, b]) => Math.abs(colour.r - r) < 0.02 && Math.abs(colour.g - g) < 0.02 && Math.abs(colour.b - b) < 0.02;
  // 6600K is about white; 2000K about (255, 137, 14).
  assert.ok(close(kelvinColour(6600), [1, 1, 1]), JSON.stringify(kelvinColour(6600)));
  assert.ok(close(kelvinColour(2000), [1, 137 / 255, 14 / 255]), JSON.stringify(kelvinColour(2000)));
});
