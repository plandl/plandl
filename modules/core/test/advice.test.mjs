// node --test modules/core/test/*.test.mjs (after npm run build) — advice: a third severity, after the warnings.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ADVICE, countIssues, diagnosticsInOrder, issuesOf, numberWarnings, parsePlan, resolvePlan, WARNING_CODES } from "@plandl/core/internal";
import { PLANDL_GUIDE } from "@plandl/core/spec";
import { PLACED } from "./fixtures-issues.mjs";

const at = (code, severity, line) => ({ code, message: code, severity, location: { line, column: 1 } });

test("PRIVATE_THROUGH_DAY_ROOM and BEDROOM_SMALL_FOR_BED are advice, and every advice code is a check's", () => {
  const resolve = (source) => {
    const parsed = parsePlan(source);
    return resolvePlan(parsed.document, parsed.diagnostics);
  };
  assert.deepEqual(resolve(PLACED.BEDROOM_SMALL_FOR_BED).diagnostics.filter(({ code }) => code === "BEDROOM_SMALL_FOR_BED").map(({ severity }) => severity), ["advice"]);
  const plan = resolve(PLACED.PRIVATE_THROUGH_DAY_ROOM);
  assert.deepEqual(plan.diagnostics.map(({ code, severity }) => [code, severity]), [["PRIVATE_THROUGH_DAY_ROOM", "advice"]]);
  // Placed by its line, as a warning is.
  assert.ok(plan.diagnostics[0].place);
  for (const code of ADVICE) assert.ok(WARNING_CODES[code], code);
});

test("advice comes after the warnings, each in source order, and is counted apart", () => {
  const diagnostics = [at("A", "advice", 2), at("W", "warning", 9), at("E", "error", 5), at("B", "advice", 1), at("V", "warning", 3)];
  assert.deepEqual(diagnosticsInOrder(diagnostics).map(({ code }) => code), ["E", "V", "W", "B", "A"]);
  assert.deepEqual(issuesOf(diagnostics).map(({ code }) => code), ["V", "W", "B", "A"]);
  assert.equal(countIssues(diagnostics), "2 warnings, 2 pieces of advice");
  assert.equal(countIssues([at("A", "advice", 2)]), "1 piece of advice");
  assert.equal(countIssues([at("W", "warning", 2)]), "1 warning");
  assert.equal(countIssues([]), "");
  // On one line, a warning and a piece of advice are two problems; two warnings are one.
  const numbered = numberWarnings([at("A", "advice", 4), at("W", "warning", 4), at("V", "warning", 4)]);
  assert.deepEqual(numbered.map(({ code, number, problem }) => [code, number, problem]), [["W", 1, 1], ["V", 2, 1], ["A", 3, 2]]);
});

test("the guide marks advice in its list of warnings", () => {
  assert.match(PLANDL_GUIDE, /PRIVATE_THROUGH_DAY_ROOM \(advice\) /);
  assert.match(PLANDL_GUIDE, /advice, listed after them, never does/);
});
