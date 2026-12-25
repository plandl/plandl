import assert from "node:assert/strict";
import test from "node:test";
import { formatPlan, parsePlan, resolvePlan } from "@plandl/core";
import { convertDraft } from "./convert-drafts.mjs";

const draft = (inPlan, inStorey) => ({
  version: "1.0",
  "plan:House": {
    grid: { lines_x: [5000], lines_y: [4000] },
    ...inPlan,
    "storey:Ground": {
      ...inStorey,
      "room:Second": {
        type: "bedroom", x: [0, 1], y: [0, 1], window: { wall: "left", offset: 800, width: 1800 },
        "bed:1:Bedroom:Kid": { wall: "top", offset: 200, width: 900 },
        "bed:2:Bedroom:Guest": { wall: "top", offset: 1000, width: 1600 }
      },
      "door:1": { between: ["outside", "Second"], side: "bottom", width: 900 }
    }
  }
});
const errors = (json) => {
  const { document, diagnostics } = parsePlan(formatPlan(json));
  return resolvePlan(document, diagnostics).diagnostics.filter(({ severity }) => severity === "error");
};

test("a group is given the option it starts with where it is described, in the plan or in a storey", () => {
  const group = { "group:Bedroom": { label: "Second bedroom" } };
  const started = { label: "Second bedroom", default: "Kid" };
  const inPlan = convertDraft(draft(group, {}))["plan:House"];
  assert.deepEqual(inPlan["group:Bedroom"], started);
  assert.equal(inPlan["storey:Ground"]["group:Bedroom"], undefined);
  const inStorey = convertDraft(draft({}, group))["plan:House"];
  assert.deepEqual(inStorey["storey:Ground"]["group:Bedroom"], started);
  assert.equal(inStorey["group:Bedroom"], undefined);
  // Not described at all, it is described in the plan.
  assert.deepEqual(convertDraft(draft({}, {}))["plan:House"]["group:Bedroom"], { default: "Kid" });
});

test("a converted draft has no errors, and converting it again changes nothing", () => {
  for (const object of [{ label: "Second bedroom" }, { pick: "any" }, { default: "Guest" }]) {
    for (const json of [draft({ "group:Bedroom": object }, {}), draft({}, { "group:Bedroom": object })]) {
      const converted = convertDraft(json);
      assert.deepEqual(errors(converted), []);
      assert.deepEqual(convertDraft(converted), converted);
    }
  }
});
