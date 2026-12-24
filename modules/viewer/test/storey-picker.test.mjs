// node --test modules/viewer/test/*.test.mjs (after npm run build) — the storeys the Storey select offers.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { planFinder } from "@plandl/cli";
import { parseLines, placementOptions } from "@plandl/core/internal";
import { resolvePlan } from "@plandl/core/internal";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

const { storeyChoices, storeyIndex } = await import("../dist/storey-picker.js");

async function load(file) {
  const parsed = parseAny(readFileSync(file, "utf8"));
  const finder = await planFinder(file, parsed.document, { offline: true });
  return resolvePlan(parsed.document, parsed.diagnostics, finder ? placementOptions(finder) : undefined);
}

test("a house: its own storeys, by name", async () => {
  const plan = await load("examples/two-storey.plandl.json");
  const choices = storeyChoices(plan);
  assert.deepEqual(choices.map((choice) => choice.value), plan.storeys.map((storey) => storey.name));
  assert.equal(storeyIndex(plan, plan.storeys[1].name), 1);
  assert.equal(storeyIndex(plan, ""), undefined);
  assert.equal(storeyIndex(plan, undefined), undefined);
  assert.equal(storeyIndex(plan, "Nowhere"), undefined);
});

test("a plan without storeys offers none", async () => {
  assert.deepEqual(storeyChoices(await load("examples/site-three-houses/carport-house.plandl.json")), []);
});

test("a site: a level for each storey of its tallest house, named as its houses name them", async () => {
  const plan = await load("examples/site-three-houses.plandl.json");
  assert.deepEqual(storeyChoices(plan), [{ value: "0", label: "Ground floor" }, { value: "1", label: "First floor" }]);
  assert.equal(storeyIndex(plan, "1"), 1);
  assert.equal(storeyIndex(plan, "2"), undefined);
});

test("a site whose houses name their storeys differently: Ground floor, First floor and so on", async () => {
  const plan = await load("examples/site-three-houses.plandl.json");
  const house = plan.plans.find((placement) => placement.plan.storeys);
  const other = { ...house, name: "Other", plan: { ...house.plan, storeys: house.plan.storeys.map((storey, index) => ({ ...storey, label: `Level ${index}` })) } };
  const site = { ...plan, plans: [...plan.plans, other] };
  assert.deepEqual(storeyChoices(site).map((choice) => choice.label), ["Ground floor", "First floor"]);
  // One-storey houses alone give a site no levels.
  assert.deepEqual(storeyChoices({ ...plan, plans: plan.plans.filter((placement) => !placement.plan.storeys) }), []);
});

test("a site whose house has a basement counts its levels from the ground, as its model does", async () => {
  // A ground floor over a basement: one level, the ground floor the drawing shows.
  assert.deepEqual(storeyChoices(await load("examples/basement-garage.plandl.json")), []);
});
