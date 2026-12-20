// node --test modules/core/test/*.test.mjs (after npm run build) — UNUSED_GRID_LINE.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";

function unusedLines(source) {
  const parsed = parseLines(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  const errors = plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  assert.deepEqual(errors, [], "the test plan must resolve without errors");
  return plan.diagnostics.filter((diagnostic) => diagnostic.code === "UNUSED_GRID_LINE");
}

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

test("a grid whose every line bounds a space has no unused line", () => {
  assert.deepEqual(unusedLines(plan(
    "GRID LINES_X=[4m,8m] LINES_Y=[5m]",
    "ROOM NAME=A X=[0,1] Y=[0,1]",
    "ROOM NAME=B X=[1,2] Y=[0,1]"
  )), []);
});

test("an unused line in the middle: drop it, and lower the indices above it", () => {
  const [warning, ...rest] = unusedLines(plan(
    "GRID LINES_X=[4m,6m,10m] LINES_Y=[5m]",
    "ROOM NAME=A X=[0,1] Y=[0,1]",
    "ROOM NAME=B X=[1,3] Y=[0,1]"
  ));
  assert.equal(rest.length, 0);
  assert.equal(
    warning.message,
    "X line 2 at 6m (6m in LINES_X) is the edge of no ROOM, TERRACE, STAIR or VOID. Drop it: write LINES_X=[4m,10m], and lower every X index above 2 by one."
  );
  assert.deepEqual(warning.location, { line: 2, column: 18 });
});

test("dropping a line rewrites the relative entries measured from it", () => {
  const [after] = unusedLines(plan(
    "GRID LINES_X=[+4m,+2m,+4m] LINES_Y=[5m]",
    "ROOM NAME=A X=[0,1] Y=[0,1]",
    "ROOM NAME=B X=[1,3] Y=[0,1]"
  ));
  assert.match(after.message, /^X line 2 at 6m \(\+2m in LINES_X\) .* write LINES_X=\[\+4m,\+6m\], and lower every X index above 2 by one\.$/);
  const [before] = unusedLines(plan(
    "GRID LINES_X=[-4m,-2m,10m] LINES_Y=[5m]",
    "ROOM NAME=A X=[0,1] Y=[0,1]",
    "ROOM NAME=B X=[1,3] Y=[0,1]"
  ));
  assert.match(before.message, /write LINES_X=\[-6m,10m\]/);
});

test("an unused last line after a -X entry leaves that entry absolute", () => {
  const [warning] = unusedLines(plan(
    "GRID LINES_X=[-2m,6m] LINES_Y=[5m]",
    "ROOM NAME=A X=[0,1] Y=[0,1]"
  ));
  assert.equal(
    warning.message,
    "X line 2 at 6m (6m in LINES_X) is the edge of no ROOM, TERRACE, STAIR or VOID. Drop it: write LINES_X=[4m]."
  );
});

test("an unused line 0 moves the grid down to the lowest used line", () => {
  const [warning, ...rest] = unusedLines(plan(
    "GRID LINES_X=[4m] LINES_Y=[1500mm,+3m,7.5m]",
    "ROOM NAME=A X=[0,1] Y=[1,2]",
    "ROOM NAME=B X=[0,1] Y=[2,3]"
  ));
  assert.equal(rest.length, 0);
  assert.equal(
    warning.message,
    "Y line 0 at 0m is the edge of no ROOM, TERRACE, STAIR or VOID; the lowest line used on Y is 1, at 1.5m. Line 0 always exists, so move the grid 1.5m down to start there: write LINES_Y=[+3m,6m], and lower every Y index by 1."
  );
  assert.deepEqual(warning.location, { line: 2, column: 1 });
});

test("the boundary between MERGE members counts as used", () => {
  assert.deepEqual(unusedLines(plan(
    "GRID LINES_X=[2m,4m] LINES_Y=[3m,4m]",
    "ROOM NAME=Wardrobe X=[0,1] Y=[1,2]",
    "ROOM NAME=Bedroom X=[0,2] Y=[0,1] MERGE=[Wardrobe]",
    "ROOM NAME=Store X=[1,2] Y=[1,2]"
  )), []);
});

test("a line used on any storey counts", () => {
  assert.deepEqual(unusedLines(plan(
    "GRID LINES_X=[4m,8m] LINES_Y=[5m]",
    "STOREY NAME=Ground",
    "ROOM NAME=Downstairs X=[0,2] Y=[0,1]",
    "STOREY NAME=Upper",
    "ROOM NAME=Left X=[0,1] Y=[0,1]",
    "ROOM NAME=Right X=[1,2] Y=[0,1]"
  )), []);
});

test("BEARING alone does not use a line, and the fix drops it from BEARING too", () => {
  const [warning] = unusedLines(plan(
    "GRID LINES_X=[4m,8m] LINES_Y=[5m]",
    "BEARING X=[1]",
    "ROOM NAME=A X=[0,2] Y=[0,1]"
  ));
  assert.equal(
    warning.message,
    "X line 1 at 4m (4m in LINES_X) is the edge of no ROOM, TERRACE, STAIR or VOID. Drop it: write LINES_X=[8m], drop 1 from BEARING X, and lower every X index above 1 by one."
  );
});
