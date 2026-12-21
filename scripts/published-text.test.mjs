// node --test scripts/published-text.test.mjs: what people and agents read about PlanDL (the READMEs, which npm shows,
// the skill, llms.txt, the docs) has its plans in JSON. The blog keeps its history.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as core from "@plandl/core";

const files = execFileSync("git", ["ls-files", "--", "*.md", "*.txt", "*.html"], { encoding: "utf8" })
  .split("\n")
  .filter((file) => /^(README\.md|skills\/|packages\/|modules\/[^/]+\/README\.md|docs\/layouts\/|docs\/content\/(?!blog\/)|tools\/)/.test(file));

/** The lines PlanDL was written in before it was JSON, and the changesets of them. */
const OLD = /\bVERSION \d|\bLINES_[XY]=|\b(?:NAME|WALL|OFFSET|BETWEEN|OPTION|HASH)=(?!["'])|\b(?:DELETE|REPLACE|APPEND)`|\borientSource\b|\b[\w-]+\.plandl(?![.\w-])(?=[`\s)])/;

test("no published text has the old line syntax", () => {
  assert.ok(files.includes("docs/layouts/llms.txt") && files.includes("packages/plandl/README.md"));
  const found = files.flatMap((file) =>
    readFileSync(file, "utf8").split("\n").flatMap((line, index) => (OLD.test(line) ? [`${file}:${index + 1}: ${OLD.exec(line)[0]}`] : []))
  );
  assert.deepEqual(found, []);
});

test("the package READMEs' plans have no errors", () => {
  for (const file of ["packages/plandl/README.md", "modules/core/README.md"]) {
    const plan = /^\{\n {2}"version"[\s\S]*?^\}/m.exec(readFileSync(file, "utf8").replace("resolveSource(`{", "resolveSource(`\n{"))?.[0];
    assert.ok(plan, `${file} has a plan`);
    const { diagnostics } = core.resolveSource(plan).plan;
    assert.deepEqual(diagnostics.filter(({ severity }) => severity === "error").map(({ code }) => code), [], file);
  }
});

test("the core README names functions the package has", () => {
  const row = readFileSync("modules/core/README.md", "utf8").split("\n").find((line) => line.startsWith("| `@plandl/core` |"));
  for (const [, name] of row.matchAll(/`([a-z]\w+)`/g)) if (!name.startsWith("plandl")) assert.equal(typeof core[name], "function", name);
});
