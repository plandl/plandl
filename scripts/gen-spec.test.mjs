// node --test scripts/gen-spec.test.mjs: the files in spec/ are the specification the compiler has.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SPEC_FILES, staleSpecFiles } from "./gen-spec.mjs";

test("every file in spec/ is what gen:spec writes", () => {
  assert.deepEqual(staleSpecFiles(), [], "run npm run gen:spec and commit the result");
});

test("spec/README.md lists every file", () => {
  const readme = readFileSync(new URL("../spec/README.md", import.meta.url), "utf8");
  for (const name of Object.keys(SPEC_FILES)) assert.ok(readme.includes(`[${name}](${name})`), name);
});
