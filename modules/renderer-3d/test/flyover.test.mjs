import assert from "node:assert/strict";
import test from "node:test";
import { FLYOVER, flyoverAt } from "../dist/flyover.js";

const from = { distance: 30, elevation: (44 * Math.PI) / 180, azimuth: -2 };
const close = (a, b, slack = 1e-9) => Math.abs(a - b) <= slack;

test("the flyover sets off from where the camera is, and comes back to it once round", () => {
  assert.deepEqual(flyoverAt(from, 0), from);
  const round = flyoverAt(from, FLYOVER.orbit + FLYOVER.start / 2);
  assert.ok(close(round.distance, from.distance) && close(round.elevation, from.elevation));
  assert.ok(close(round.azimuth, from.azimuth + 2 * Math.PI));
});

test("the flyover sinks low behind the house and draws in beside it, never under its floor", () => {
  const half = flyoverAt(from, FLYOVER.orbit / 2 + FLYOVER.start / 2);
  assert.ok(close(half.elevation, Math.max(FLYOVER.floor, from.elevation * FLYOVER.low)));
  const quarter = flyoverAt(from, FLYOVER.orbit / 4 + FLYOVER.start / 2);
  assert.ok(close(quarter.distance, from.distance * (1 - FLYOVER.near)));
  const low = { ...from, elevation: (10 * Math.PI) / 180 };
  for (let second = 0; second < 60; second += 0.5) assert.ok(flyoverAt(low, second).elevation >= low.elevation - 1e-12);
});

test("the flyover moves smoothly: no jump from one frame to the next", () => {
  let last = flyoverAt(from, 0);
  for (let second = 1 / 60; second < 50; second += 1 / 60) {
    const now = flyoverAt(from, second);
    assert.ok(Math.abs(now.azimuth - last.azimuth) < 0.01 && Math.abs(now.elevation - last.elevation) < 0.01 && Math.abs(now.distance - last.distance) < 0.05);
    last = now;
  }
});
