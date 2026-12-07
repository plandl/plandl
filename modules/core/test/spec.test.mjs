// node --test modules/core/test/*.test.mjs (after npm run build) — the language specification and the guide.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { FURNITURE_TYPES, PLANDL_GUIDE, PLANDL_SPEC, ROOM_TYPES, SPEC_VERSION, WARNING_CODES } from "@plandl/core";

const cli = new URL("../../cli/dist/cli.js", import.meta.url).pathname;

test("the language specification opens with its version and points to the guide", () => {
  assert.ok(PLANDL_SPEC.startsWith(`PlanDL ${SPEC_VERSION}\n\n`));
  assert.match(PLANDL_SPEC, /plandl guide, or plandl\.org\/guide\.txt/);
  assert.match(PLANDL_GUIDE, /plandl spec, or plandl\.org\/spec\.txt/);
});

test("the language names no warning code: the guide explains them all", () => {
  for (const code of Object.keys(WARNING_CODES)) {
    assert.doesNotMatch(PLANDL_SPEC, new RegExp(`\\b${code}\\b`), `${code} is a warning; the language should not name it`);
    assert.match(PLANDL_GUIDE, new RegExp(`^ {2}${code} `, "m"), `the guide's warning list lacks ${code}`);
  }
});

test("both parts list every room type and furniture type", () => {
  for (const type of ROOM_TYPES) {
    assert.match(PLANDL_SPEC, new RegExp(`\\b${type}\\b`));
    assert.match(PLANDL_GUIDE, new RegExp(`^ {2}${type} `, "m"), `the guide's room-type rules lack ${type}`);
  }
  assert.match(PLANDL_SPEC, new RegExp(`^- Furniture types: ${FURNITURE_TYPES.join(", ")}\\.$`, "m"));
  for (const type of FURNITURE_TYPES) {
    assert.match(PLANDL_GUIDE, new RegExp(`^ {2}${type} +depth `, "m"), `the guide's furniture table lacks ${type}`);
  }
});

test("plandl spec prints the language, guide the guide, and spec --all both", () => {
  const run = (...args) => execFileSync(process.execPath, [cli, ...args], { encoding: "utf8" });
  assert.equal(run("spec"), PLANDL_SPEC);
  assert.equal(run("guide"), PLANDL_GUIDE);
  assert.equal(run("spec", "--all"), `${PLANDL_SPEC}\n${PLANDL_GUIDE}`);
});
