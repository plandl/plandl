// node --test modules/core/test/*.test.mjs (after npm run build) — a grid line closer to a wall's line than the wall is thick.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSource } from "@plandl/core";

const plan = (parts) => JSON.stringify({ version: "1.0", "plan:House": parts });
const errorsOf = (source) => resolveSource(source).plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
const roomOf = (source, name) => resolveSource(source).plan.rooms.find((room) => room.name === name);

/** B is 4m wide beside a bearing wall, and a line of its own grid stands `close` mm past that wall's line. */
const beside = (close, axis = "x") => {
  const other = axis === "x" ? "y" : "x";
  return plan({
    grid: { [`lines_${axis}`]: [4000, 4000 + close, 8000], [`lines_${other}`]: [4000] },
    "bearing:1": { [axis]: [1] },
    "room:A": { [axis]: [0, 1], [other]: [0, 1] },
    "room:B": {
      [axis]: [1, 3],
      [other]: [0, 1],
      "window:1": { wall: axis === "x" ? "top" : "right", offset: 20, width: 1200 },
      "sofa:1": { wall: axis === "x" ? "bottom" : "left", offset: 0, width: 2000 }
    },
    "door:A-B": { between: ["A", "B"], width: 900 }
  });
};

for (const axis of ["x", "y"]) {
  test(`a room keeps its floor when a ${axis} line stands inside its bearing wall`, () => {
    const near = beside(80, axis);
    const far = beside(400, axis);
    assert.deepEqual(errorsOf(near), []);
    const [a, b] = [roomOf(near, "B"), roomOf(far, "B")];
    assert.equal(Math.round(a.area), Math.round(b.area));
    assert.deepEqual(a.innerDimensions, b.innerDimensions);
    const at = (source) => { const { furniture, openings } = resolveSource(source).plan; return [furniture[0].footprint, openings.map(({ start, end }) => [start, end])]; };
    assert.deepEqual(at(near), at(far));
  });
}

test("the floor runs on past a close line into a merged room", () => {
  const merged = (close) => plan({
    grid: { lines_x: [4000, 4000 + close, 8000], lines_y: [3000, 5000] },
    "bearing:1": { x: [1] },
    "room:A": { x: [0, 1], y: [0, 2] },
    "room:Nook": { x: [1, 3], y: [1, 2] },
    "room:B": { x: [1, 3], y: [0, 1], merge: ["Nook"] },
    "door:A-B": { between: ["A", "B"], width: 900 }
  });
  assert.deepEqual(errorsOf(merged(80)), []);
  assert.equal(Math.round(roomOf(merged(80), "B").area), Math.round(roomOf(merged(400), "B").area));
});

test("a merged room all inside a wall has no floor of its own", () => {
  const source = plan({
    grid: { lines_x: [4000, 4120, 8000], lines_y: [4000] },
    "bearing:1": { x: [1] },
    "room:A": { x: [0, 1], y: [0, 1] },
    "room:Strip": { x: [1, 2], y: [0, 1] },
    "room:B": { x: [2, 3], y: [0, 1], merge: ["Strip"] },
    "door:A-B": { between: ["A", "Strip"], width: 900 }
  });
  const [error, ...rest] = errorsOf(source);
  assert.equal(rest.length, 0);
  assert.equal(error.code, "INVALID_ROOM_INTERIOR");
  assert.match(error.message, /^Strip has no floor between X line 1 at 4000 ?mm and X line 2 at 4120 ?mm: they are 120 ?mm apart, and the walls take 125 ?mm between them\. Put the two lines more than 125 ?mm apart\.$/);
});

test("a room narrower than its walls names both lines and the distance they need", () => {
  const errors = errorsOf(plan({
    grid: { lines_x: [4000, 4080, 8000], lines_y: [4000] },
    "bearing:1": { x: [1] },
    "room:A": { x: [0, 1], y: [0, 1] },
    "room:Slot": { x: [1, 2], y: [0, 1] },
    "room:B": { x: [2, 3], y: [0, 1] }
  }));
  assert.deepEqual(errors.map(({ code }) => code), ["INVALID_ROOM_INTERIOR"]);
  assert.match(errors[0].message, /^Slot has no floor between X line 1 at 4000 ?mm and X line 2 at 4080 ?mm: they are 80 ?mm apart, and the walls take 175 ?mm between them\. Put the two lines more than 175 ?mm apart\.$/);
});
