// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — the flight between storeys and houses while walking.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FLIGHT_LONGEST, FLIGHT_SHORTEST, HANDOVER, handover, walkFlight } from "@plandl/renderer-3d";

const close = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-9, `${message}: ${a} is not ${b}`);
const angle = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const samples = (flight, count = 200) => Array.from({ length: count + 1 }, (_, index) => flight.at(index / count));

// Walking in one house, eyes 1.6m up; the other house 30m east, its roofs topping out at 7m.
const HERE = { x: 2, y: 3, z: 1.6, heading: Math.PI, pitch: -0.2 };
const THERE = { x: 32, y: 3, z: 1.6, heading: Math.PI / 2, pitch: 0 };

test("a flight starts at the walker's eyes and lands at the new walker's, facing their way", () => {
  const upstairs = { ...THERE, z: 4.6 };
  for (const [flight, to] of [[walkFlight(HERE, THERE, { top: 7 }), THERE], [walkFlight(HERE, upstairs), upstairs]]) {
    const first = flight.at(0);
    for (const key of ["x", "y", "z", "pitch"]) close(first[key], HERE[key], `start ${key}`);
    close(angle(first.heading, HERE.heading), 0, "start heading");
    const last = flight.at(1);
    for (const key of ["x", "y", "z", "pitch"]) close(last[key], to[key], `end ${key}`);
    close(angle(last.heading, to.heading), 0, "end heading");
  }
});

test("to another house it rises out above the roofs, higher the further it goes, and comes straight down", () => {
  const flight = walkFlight(HERE, THERE, { top: 7 });
  const path = samples(flight);
  const top = Math.max(...path.map((pose) => pose.z));
  assert.ok(top >= 7 + 4, `it tops out at ${top}m, not 4m above the 7m roofs`);
  // Crossing the middle third of the way, it is above the roofs.
  for (const pose of path) if (pose.x > 12 && pose.x < 22) assert.ok(pose.z > 7, `at x=${pose.x} it is only ${pose.z}m up`);
  // It goes up before it goes across: a tenth of the way up, it has barely moved over.
  const rising = path.find((pose) => pose.z > 1.6 + (top - 1.6) / 2);
  assert.ok(rising.x - HERE.x < (THERE.x - HERE.x) * 0.25, `half way up it is already ${rising.x - HERE.x}m across`);
  const further = walkFlight(HERE, { ...THERE, x: 92 }, { top: 7 });
  assert.ok(Math.max(...samples(further).map((pose) => pose.z)) > top + 5, "a flight three times as far does not go higher");
});

test("over the roofs it looks the way it flies, down at the house ahead, never straight down", () => {
  const flight = walkFlight(HERE, THERE, { top: 7 });
  const middle = flight.at(0.5);
  close(angle(middle.heading, 0), 0, "half way it faces east, the way it flies");
  assert.ok(middle.pitch < -0.2 && middle.pitch > -1.2, `half way it looks ${middle.pitch} rad down`);
  for (const pose of samples(flight)) assert.ok(pose.pitch > -1.2, `it looks ${pose.pitch} rad down`);
});

test("to another storey of the same house it goes up to the higher storey, across and down, without leaving the house", () => {
  const upstairs = { x: 5, y: 6, z: 4.6, heading: 0, pitch: 0 };
  for (const [from, to] of [[HERE, upstairs], [upstairs, HERE]]) {
    const path = samples(walkFlight(from, to));
    const top = Math.max(...path.map((pose) => pose.z));
    close(top, 4.6, "it does not rise above the higher storey's eyes");
    assert.ok(Math.min(...path.map((pose) => pose.z)) >= 1.6 - 1e-9, "it does not dip below the lower storey's eyes");
  }
  // Going up, it climbs before it crosses over; going down, it crosses over before it drops.
  const up = walkFlight(HERE, upstairs).at(0.3);
  assert.ok(up.z - 1.6 > ((up.x - HERE.x) / (upstairs.x - HERE.x)) * 3, "going up it crosses before it climbs");
  const down = walkFlight(upstairs, HERE).at(0.3);
  assert.ok(4.6 - down.z < ((upstairs.x - down.x) / (upstairs.x - HERE.x)) * 3, "going down it drops before it crosses");
});

test("the path and the view change smoothly, with no jumps", () => {
  for (const flight of [walkFlight(HERE, THERE, { top: 7 }), walkFlight(HERE, { x: 5, y: 6, z: 4.6, heading: 0, pitch: 0 })]) {
    const path = samples(flight, 1000);
    for (let index = 1; index < path.length; index += 1) {
      const [a, b] = [path[index - 1], path[index]];
      assert.ok(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) < 0.15, `it jumps ${Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)}m at ${index / 1000}`);
      assert.ok(angle(a.heading, b.heading) < 0.03 && Math.abs(a.pitch - b.pitch) < 0.03, `the view jumps at ${index / 1000}`);
    }
    // Eased in and out: it barely moves in the first and last hundredth.
    for (const [a, b] of [[path[0], path[10]], [path[990], path[1000]]]) assert.ok(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) < 0.05);
  }
});

test("the further it flies, the longer it takes, from one to two seconds", () => {
  const storey = walkFlight(HERE, { ...HERE, x: 4, z: 4.6 }).duration;
  const near = walkFlight(HERE, THERE, { top: 7 }).duration;
  const far = walkFlight(HERE, { ...THERE, x: 92 }, { top: 7 }).duration;
  const across = walkFlight(HERE, { ...THERE, x: 1000 }, { top: 7 }).duration;
  assert.equal(storey, FLIGHT_SHORTEST);
  assert.ok(near > storey && far > near, `${storey}, ${near}, ${far}`);
  assert.equal(across, FLIGHT_LONGEST);
  assert.equal(FLIGHT_SHORTEST, 1000);
  assert.equal(FLIGHT_LONGEST, 2000);
});

test("a new flight takes over from one cut short smoothly", () => {
  assert.equal(handover(0), 0);
  assert.equal(handover(1), 1);
  assert.equal(handover(-1), 0);
  assert.equal(handover(2), 1);
  // No share at first, and its rate of change zero at both ends: the camera keeps the old flight's speed, then the new one's.
  assert.ok(handover(0.01) < 0.001 && 1 - handover(0.99) < 0.001);
});

test("chosen again mid-flight, the camera turns to the new house without a jump or a jolt", () => {
  // As viewer.ts does: the old flight goes on, and the new one, from where the old had the camera, takes over.
  const old = walkFlight(HERE, THERE, { top: 7 });
  const cut = Math.round(old.duration * 0.4);
  const oldAt = (ms) => old.at(Math.min(1, ms / old.duration));
  const fresh = walkFlight(oldAt(cut), { x: 2, y: 40, z: 1.6, heading: 0, pitch: 0 }, { top: 7 });
  const at = (ms) => {
    if (ms <= cut) return oldAt(ms);
    const next = fresh.at(Math.min(1, (ms - cut) / fresh.duration));
    const share = handover((ms - cut) / HANDOVER);
    const before = oldAt(ms);
    return { x: before.x + (next.x - before.x) * share, y: before.y + (next.y - before.y) * share, z: before.z + (next.z - before.z) * share };
  };
  const end = cut + fresh.duration;
  let last = at(0);
  let speed = 0;
  let fastest = 0;
  for (let ms = 1; ms <= end; ms += 1) {
    const now = at(ms);
    const step = Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z);
    assert.ok(Math.abs(step - speed) < 0.0005, `at ${ms}ms the camera's speed changes from ${speed * 1000} to ${step * 1000}m/s`);
    fastest = Math.max(fastest, step);
    speed = step;
    last = now;
  }
  assert.ok(fastest < 0.1, `it flies at ${fastest * 1000}m/s`);
  close(last.x, 2, "it lands at the new house");
  close(last.y, 40, "it lands at the new house");
});
