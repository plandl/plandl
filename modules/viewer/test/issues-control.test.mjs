// node --test modules/viewer/test/*.test.mjs (after npm run build) — the Issues icon: in the playground only, and remembered.
import assert from "node:assert/strict";
import { test } from "node:test";
import { controlsMarkup } from "../dist/controls-template.js";
import { issuesPreference, setIssuesPreference } from "../dist/issues-preference.js";
import { useStorage } from "../dist/storage.js";

test("the viewers' controls have no Issues icon, the playground's have", () => {
  assert.equal(controlsMarkup().includes("plandl-issues-toggle"), false);
  assert.equal(controlsMarkup({ issues: true }).split("plandl-issues-toggle").length, 2);
});

test("the warnings are marked until the reader turns them off, which is remembered", () => {
  useStorage("memory");
  assert.equal(issuesPreference(), true);
  setIssuesPreference(false);
  assert.equal(issuesPreference(), false);
  setIssuesPreference(true);
  assert.equal(issuesPreference(), true);
});
