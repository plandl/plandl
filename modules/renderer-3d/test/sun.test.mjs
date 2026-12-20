// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — the sun's position and the sunlit floor.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { readFileSync } from "node:fs";
import { resolvePlan, spaceContains, WINDOW_HEAD, WINDOW_SILL } from "@plandl/core/internal";
import { area, CITIES, daylight, nightToNight, NIGHT_DEPTH, solarPosition, sunInstant, sunPatches, sunPosition, sunVector } from "@plandl/3d";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

const close = (actual, expected, tolerance, label) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} is not within ${tolerance} of ${expected}`);

test("matches NREL's Solar Position Algorithm example (Reda and Andreas, 2008)", () => {
  // 17 October 2003, 12:30:30 local time (UTC-7), Golden, Colorado: zenith 50.11162°, azimuth 194.34024°.
  const position = solarPosition(new Date(Date.UTC(2003, 9, 17, 19, 30, 30)), 39.742476, -105.1786);
  close(90 - position.altitude, 50.11162, 0.01, "zenith");
  close(position.azimuth, 194.34024, 0.01, "azimuth");
});

test("matches Meeus's example 25.a for the declination", () => {
  // 13 October 1992, 0h dynamical time (about 59 s ahead of UT): apparent declination -7.78507°.
  close(solarPosition(new Date(Date.UTC(1992, 9, 13) - 59000), 0, 0).declination, -7.78507, 0.001, "declination");
});

test("noon, midnight and the seasons", () => {
  const london = CITIES.find((city) => city.name === "London");
  // Midsummer in London: high at noon, from the south; below the horizon at midnight.
  const noon = sunPosition({ ...london, dayOfYear: 172, minutes: 12 * 60 + 2 });
  close(noon.altitude, 90 - 51.507 + 23.44, 0.3, "midsummer noon altitude");
  close(noon.azimuth, 180, 2, "midsummer noon azimuth");
  assert.ok(sunPosition({ ...london, dayOfYear: 172, minutes: 0 }).altitude < -10);
  // Midwinter noon in Sydney is from the north.
  const sydney = CITIES.find((city) => city.name === "Sydney");
  const winter = sunPosition({ ...sydney, dayOfYear: 172, minutes: 12 * 60 });
  assert.ok(winter.azimuth < 10 || winter.azimuth > 350, `azimuth ${winter.azimuth}`);
  // Morning sun is in the east, evening sun in the west.
  assert.ok(Math.abs(sunPosition({ ...london, dayOfYear: 80, minutes: 8 * 60 }).azimuth - 120) < 15);
  assert.ok(Math.abs(sunPosition({ ...london, dayOfYear: 80, minutes: 16 * 60 }).azimuth - 240) < 15);
});

test("a day and a clock time in a place's standard time name one instant", () => {
  assert.equal(sunInstant({ latitude: 0, longitude: 0, utcOffset: 5.5, dayOfYear: 172, minutes: 12 * 60 }).toISOString(), "2026-06-21T06:30:00.000Z");
  assert.equal(sunInstant({ latitude: 0, longitude: 0, utcOffset: -8, dayOfYear: 1, minutes: 0, year: 2027 }).toISOString(), "2027-01-01T08:00:00.000Z");
});

test("north turns the sun on the drawing", () => {
  const up = sunVector({ azimuth: 180, altitude: 0 }, 0);
  close(up.y, -1, 1e-9, "south is down when north is up");
  const right = sunVector({ azimuth: 180, altitude: 0 }, 90);
  close(right.x, -1, 1e-9, "south is left when north is right");
  close(sunVector({ azimuth: 0, altitude: 90 }, 0).z, 1, 1e-9, "overhead");
});

function room(window) {
  const source = ["VERSION 1.0", "GRID LINES_X=[4m] LINES_Y=[3m]", "ROOM NAME=Room X=[0,1] Y=[0,1]", window].join("\n") + "\n";
  const parsed = parseAny(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("sunlight through a window: the overlap of its two faces cast on the floor", () => {
  const plan = room("WINDOW WALL=Room_TOP OFFSET=1000mm WIDTH=1200mm");
  const window = plan.openings[0];
  const thickness = window.faces.inside + window.faces.outside;
  // The top of the drawing faces north and the sun is due north, 45° up: the light runs straight down the drawing.
  const patches = sunPatches(plan, { azimuth: 0, altitude: 45 }, 0);
  assert.equal(patches.length, 1);
  const [patch] = patches;
  assert.equal(patch.room, "Room");
  assert.equal(patch.line, 4);
  const xs = patch.polygon.map((point) => point.x);
  const ys = patch.polygon.map((point) => point.y);
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [1000 + window.faces.inside, 2200 + window.faces.inside]);
  // At 45° light drops as far as it travels: the glass, sill to head, less the wall's thickness.
  close(Math.max(...ys), 3000 - window.faces.inside - WINDOW_SILL, 0.1, "near edge");
  close(Math.min(...ys), 3000 + window.faces.outside - WINDOW_HEAD, 0.1, "far edge");
  close(area(patch.polygon), 1200 * (WINDOW_HEAD - WINDOW_SILL - thickness), 1, "area");
});

test("no sunlight from behind the wall, or below the horizon", () => {
  const plan = room("WINDOW WALL=Room_TOP OFFSET=1000mm WIDTH=1200mm");
  assert.deepEqual(sunPatches(plan, { azimuth: 180, altitude: 45 }, 0), []);
  assert.deepEqual(sunPatches(plan, { azimuth: 0, altitude: -1 }, 0), []);
  assert.deepEqual(sunPatches(plan, { azimuth: 0, altitude: 0 }, 0), []);
  // Turn north to the bottom of the drawing: now the southern sun shines in through the top wall.
  assert.equal(sunPatches(plan, { azimuth: 180, altitude: 45 }, 180).length, 1);
});

test("lower sun at a slant: the patch is cut where it reaches the far wall", () => {
  const plan = room("WINDOW WALL=Room_TOP OFFSET=1000mm WIDTH=1200mm");
  const [patch] = sunPatches(plan, { azimuth: 30, altitude: 25 }, 0);
  assert.ok(patch);
  for (const point of patch.polygon) {
    assert.ok(point.x >= 0 && point.x <= 4000 && point.y >= 0 && point.y <= 3000, JSON.stringify(point));
  }
});

test("a window in a diagonal wall lights the half room behind it, and nothing past the diagonal", () => {
  const parsed = parseAny(readFileSync("examples/diagonal-walls.plandl.json", "utf8"));
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  const bay = plan.rooms.find((room) => room.name === "Bay");
  const living = plan.rooms.find((room) => room.name === "Living");
  // The Bay's diagonal faces up and right on the drawing: a sun from the north-east shines through it.
  const patches = sunPatches(plan, { azimuth: 60, altitude: 35 }, 0).filter((patch) => patch.line === 35);
  assert.ok(patches.length > 0 && patches.every((patch) => patch.room === "Living"));
  assert.ok(patches.reduce((sum, patch) => sum + area(patch.polygon), 0) > 1e6);
  for (const point of patches.flatMap((patch) => patch.polygon)) {
    assert.ok(spaceContains(bay, point) || spaceContains(living, point), `(${point.x}, ${point.y}) is outside`);
  }
  // From the south-west the same window gets no sun.
  assert.equal(sunPatches(plan, { azimuth: 240, altitude: 35 }, 0).filter((patch) => patch.line === 35).length, 0);
});

test("daylight runs from sunrise to sunset, all day in the midnight sun and not at all in the polar night", () => {
  const at = (name) => CITIES.find((city) => city.name === name);
  const clock = (minutes) => {
    const whole = Math.round(minutes);
    return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
  };
  const span = (place, dayOfYear) => {
    const light = daylight({ ...place, dayOfYear });
    return light && `${clock(light.sunrise)}-${clock(light.sunset)}`;
  };
  // London in standard time (GMT), at the equinox and the solstices.
  assert.equal(span(at("London"), 80), "06:03-18:13");
  assert.equal(span(at("London"), 172), "03:46-20:19");
  assert.equal(span(at("London"), 355), "08:07-15:51");
  // Sydney's long summer day, in its standard time (UTC+10).
  assert.equal(span(at("Sydney"), 355), "04:43-19:03");
  // Tromsø, 69.65° N: the sun never sets in June and never rises in December.
  const tromso = { latitude: 69.65, longitude: 18.96, utcOffset: 1 };
  assert.deepEqual(daylight({ ...tromso, dayOfYear: 172 }), { sunrise: 0, sunset: 1440 });
  assert.equal(daylight({ ...tromso, dayOfYear: 355 }), undefined);
  // The sun is up at the ends of the span, and down just outside them.
  const london = { ...at("London"), dayOfYear: 80 };
  const light = daylight(london);
  assert.ok(sunPosition({ ...london, minutes: light.sunrise + 2 }).altitude > 0);
  assert.ok(sunPosition({ ...london, minutes: light.sunrise - 2 }).altitude < 0);
  assert.ok(sunPosition({ ...london, minutes: light.sunset - 2 }).altitude > 0);
  assert.ok(sunPosition({ ...london, minutes: light.sunset + 2 }).altitude < 0);
});

test("a played day runs from deep night to deep night", () => {
  const at = (name) => CITIES.find((city) => city.name === name);
  // London at the equinox: from before the sun climbs past 12° down to after it sinks below it again.
  const london = { ...at("London"), dayOfYear: 80 };
  const { start, end } = nightToNight(london);
  const light = daylight(london);
  assert.ok(start < light.sunrise - 60 && end > light.sunset + 60, `${start}-${end}`);
  assert.ok(sunPosition({ ...london, minutes: start }).altitude < -NIGHT_DEPTH);
  assert.ok(sunPosition({ ...london, minutes: end }).altitude < -NIGHT_DEPTH);
  assert.ok(sunPosition({ ...london, minutes: start + 30 }).altitude > -NIGHT_DEPTH, "not much more night than that");
  // Edinburgh in June never gets that dark: from the darkest moment before sunrise to the darkest after sunset.
  const edinburgh = { latitude: 55.95, longitude: -3.19, utcOffset: 0, dayOfYear: 172 };
  const summer = nightToNight(edinburgh);
  const low = (minutes) => sunPosition({ ...edinburgh, minutes }).altitude;
  assert.ok(low(summer.start) <= low(summer.start + 10) && low(summer.start) <= low(Math.max(0, summer.start - 10)) + 1e-9);
  assert.ok(summer.end > daylight(edinburgh).sunset && low(summer.end) <= low(summer.end - 10));
  // The midnight sun and the polar night play the whole day.
  const tromso = { latitude: 69.65, longitude: 18.96, utcOffset: 1 };
  assert.deepEqual(nightToNight({ ...tromso, dayOfYear: 172 }), { start: 0, end: 1440 });
  assert.deepEqual(nightToNight({ ...tromso, dayOfYear: 355 }), { start: 0, end: 1440 });
});
