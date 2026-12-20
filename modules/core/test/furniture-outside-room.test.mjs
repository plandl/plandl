// node --test modules/core/test/*.test.mjs (after npm run build) — FURNITURE_OUTSIDE_ROOM says how much floor there is.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";

function outsideRoom(source) {
  const parsed = parseLines(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  const errors = plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  assert.ok(errors.every((error) => error.code === "FURNITURE_OUTSIDE_ROOM"), JSON.stringify(errors));
  return errors.map((error) => error.message);
}

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

test("furniture that stays on the floor is not reported", () => {
  assert.deepEqual(outsideRoom(plan(
    "GRID LINES_X=[4m] LINES_Y=[3m]",
    "ROOM NAME=Room X=[0,1] Y=[0,1]",
    "SOFA WALL=Room_TOP OFFSET=500mm PADDING=2000mm WIDTH=2000mm"
  )), []);
});

test("too much PADDING: the floor's depth, and the most PADDING that fits", () => {
  assert.deepEqual(outsideRoom(plan(
    "GRID LINES_X=[4m] LINES_Y=[3m]",
    "ROOM NAME=Room X=[0,1] Y=[0,1]",
    "SOFA WALL=Room_TOP OFFSET=500mm PADDING=2500mm WIDTH=2000mm"
  )), [
    "SOFA on Room_TOP (OFFSET 500mm, WIDTH 2000mm) reaches 3400mm from its wall (PADDING 2500mm and DEPTH 900mm), but Room has only 2900mm of floor in front of it. Make PADDING at most 2000mm."
  ]);
});

test("the suggested PADDING fits exactly", () => {
  assert.deepEqual(outsideRoom(plan(
    "GRID LINES_X=[4m] LINES_Y=[3m]",
    "ROOM NAME=Room X=[0,1] Y=[0,1]",
    "SOFA WALL=Room_TOP OFFSET=500mm PADDING=2000mm WIDTH=2000mm"
  )), []);
});

test("a piece deeper than the room: the floor's depth, and the deepest piece that fits", () => {
  assert.deepEqual(outsideRoom(plan(
    "GRID LINES_X=[4m] LINES_Y=[800mm]",
    "ROOM NAME=Room X=[0,1] Y=[0,1]",
    "SOFA WALL=Room_TOP OFFSET=500mm WIDTH=2000mm"
  )), [
    "SOFA on Room_TOP (OFFSET 500mm, WIDTH 2000mm) is 900mm deep, but Room has only 700mm of floor in front of it. Make DEPTH at most 700mm, or put it on another wall."
  ]);
});

test("a piece running on past a compound's step: how far, and the WIDTH or OFFSET that fits", () => {
  const source = (offset, width) => plan(
    "GRID LINES_X=[4m,8m] LINES_Y=[3m,6m]",
    "ROOM NAME=Nook X=[1,2] Y=[1,2]",
    "ROOM NAME=Living X=[0,1] Y=[0,2] MERGE=[Nook]",
    `SOFA WALL=Living_BOTTOM OFFSET=${offset} WIDTH=${width}`
  );
  assert.deepEqual(outsideRoom(source("3000mm", "2000mm")), [
    "SOFA on Living_BOTTOM (OFFSET 3000mm, WIDTH 2000mm) runs 1100mm past the end of Living's floor along Living_BOTTOM. Make WIDTH at most 900mm, or OFFSET at most 1900mm."
  ]);
  assert.deepEqual(outsideRoom(source("3000mm", "900mm")), []);
  assert.deepEqual(outsideRoom(source("1900mm", "2000mm")), []);
});
