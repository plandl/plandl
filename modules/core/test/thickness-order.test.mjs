// node --test modules/core/test/*.test.mjs (after npm run build) — INNER_THICKNESS <= BEARING_THICKNESS <= OUTER_THICKNESS.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";

function orderErrors(defaults) {
  const source = ["VERSION 1.0", "GRID LINES_X=[4m] LINES_Y=[3m]", ...(defaults ? [defaults] : []), "ROOM NAME=Room X=[0,1] Y=[0,1]"].join("\n") + "\n";
  const parsed = parseLines(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  return plan.diagnostics.filter((diagnostic) => diagnostic.code === "INVALID_THICKNESS_ORDER");
}

test("the built-in thicknesses, and equal ones, are in order", () => {
  assert.deepEqual(orderErrors(), []);
  assert.deepEqual(orderErrors("DEFAULT INNER_THICKNESS=200mm BEARING_THICKNESS=200mm OUTER_THICKNESS=200mm"), []);
});

test("bearing thicker than outer: both numbers and both fixes, on the DEFAULT line", () => {
  const [error, ...rest] = orderErrors("DEFAULT BEARING_THICKNESS=440mm");
  assert.equal(rest.length, 0);
  assert.equal(
    error.message,
    "BEARING_THICKNESS 440mm is thicker than OUTER_THICKNESS 400mm (the default), but walls must not get thinner from inner to bearing to outer (INNER_THICKNESS <= BEARING_THICKNESS <= OUTER_THICKNESS). Make BEARING_THICKNESS at most 400mm, or OUTER_THICKNESS at least 440mm."
  );
  assert.equal(error.severity, "error");
  assert.equal(error.location.line, 3);
});

test("a thin outer wall needs a thin bearing wall too, even with no bearing lines", () => {
  const [error] = orderErrors("DEFAULT OUTER_THICKNESS=200mm");
  assert.match(error.message, /^BEARING_THICKNESS 250mm \(the default\) is thicker than OUTER_THICKNESS 200mm,/);
  assert.deepEqual(orderErrors("DEFAULT BEARING_THICKNESS=200mm OUTER_THICKNESS=200mm"), []);
});

test("inner thicker than bearing is reported on its own", () => {
  const errors = orderErrors("DEFAULT INNER_THICKNESS=300mm");
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /^INNER_THICKNESS 300mm is thicker than BEARING_THICKNESS 250mm \(the default\),.*Make INNER_THICKNESS at most 250mm, or BEARING_THICKNESS at least 300mm\.$/);
});
