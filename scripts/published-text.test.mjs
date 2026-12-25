// node --test scripts/published-text.test.mjs: what people and agents read about PlanDL (the READMEs, which npm shows,
// and the skill) has its plans in JSON. plandl.org checks its own pages the same way.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as core from "@plandl/core";

const files = execFileSync("git", ["ls-files", "--", "*.md"], { encoding: "utf8" })
  .split("\n")
  .filter((file) => /^(README\.md|skills\/|packages\/|modules\/[^/]+\/README\.md)/.test(file));

/** The lines PlanDL was written in before it was JSON, and the changesets of them. */
const OLD = /\bVERSION \d|\bLINES_[XY]=|\b(?:NAME|WALL|OFFSET|BETWEEN|OPTION|HASH)=(?!["'])|\b(?:DELETE|REPLACE|APPEND)`|\borientSource\b|\b[\w-]+\.plandl(?![.\w-])(?=[`\s)])/;

test("no published text has the old line syntax", () => {
  assert.ok(files.includes("README.md") && files.includes("packages/plandl/README.md"));
  const found = files.flatMap((file) =>
    readFileSync(file, "utf8").split("\n").flatMap((line, index) => (OLD.test(line) ? [`${file}:${index + 1}: ${OLD.exec(line)[0]}`] : []))
  );
  assert.deepEqual(found, []);
});

/** The whole plans a text shows: JSON blocks that start with their version, and the one in the core README's code. */
const plansIn = (file) => [...readFileSync(file, "utf8").replace("resolveSource(`{", "resolveSource(`\n{").matchAll(/^\{\n {2}"version"[\s\S]*?^\}/gm)].map(([plan]) => plan);

test("the plans a reader copies first check without a warning", () => {
  for (const file of ["README.md", "packages/plandl/README.md", "skills/plandl/SKILL.md"]) {
    const plans = plansIn(file);
    assert.ok(plans.length > 0, `${file} has a plan`);
    for (const plan of plans) {
      const found = core.resolveSource(plan).plan.diagnostics.filter(({ severity }) => severity !== "advice");
      assert.deepEqual(found.map(({ code }) => code), [], file);
    }
  }
});

test("the core README's plan has no errors", () => {
  const [plan] = plansIn("modules/core/README.md");
  assert.ok(plan);
  assert.deepEqual(core.resolveSource(plan).plan.diagnostics.filter(({ severity }) => severity === "error"), []);
});

test("the README's patch applies to its plan", () => {
  const patch = /<!-- nocheck[^\n]*\n```json\n([\s\S]*?)```/.exec(readFileSync("README.md", "utf8"))?.[1];
  assert.ok(patch);
  const changed = core.applyPatch(plansIn("README.md")[0], patch);
  assert.deepEqual(core.resolveSource(changed.source).plan.diagnostics.filter(({ severity }) => severity !== "advice"), []);
});

test("the core README names functions the package has", () => {
  const row = readFileSync("modules/core/README.md", "utf8").split("\n").find((line) => line.startsWith("| `@plandl/core` |"));
  for (const [, name] of row.matchAll(/`([a-z]\w+)`/g)) if (!name.startsWith("plandl")) assert.equal(typeof core[name], "function", name);
});
