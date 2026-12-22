// node --test scripts/examples.test.mjs — the examples section of plandl.org (docs/content/examples/): every page is on
// the index, every plan the index shows is built, and the furniture pages show every piece of furniture PlanDL has, in
// every TYPE and shape, so a new one cannot be left out. Needs the workspaces built (npm test builds them first).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { BATH_SHAPES, BUSH_TYPES, DESK_TYPES, FURNITURE_TYPES, POTTED_PLANT_TYPES, SHOWER_SHAPES, TABLE_SHAPES, TABLE_TYPES, TOILET_TYPES, TREE_TYPES } from "@plandl/core";
import { parsePlan } from "@plandl/core/internal";
import { examples } from "./plandl-com.mjs";

const pagesDirectory = "docs/content/examples";
const index = readFileSync(`${pagesDirectory}/_index.md`, "utf8");

/** The index's sections, by heading: the pages each links to and the plans each shows. */
function sections() {
  const found = new Map();
  for (const part of index.split(/^## /m).slice(1)) {
    const heading = part.slice(0, part.indexOf("\n")).trim();
    const cards = [...part.matchAll(/\{\{< plandl-example href="([^"]+)\/" plan="([^"]+)"/g)].map(([, href, plan]) => ({ href, plan }));
    found.set(heading, cards);
  }
  return found;
}

test("the examples index has three sections: the language, furniture, and complete plans", () => {
  assert.deepEqual([...sections().keys()], ["Language constructs", "Furniture and equipment", "Complete plans"]);
});

test("every example page is on the examples index, once, and every plan the index shows is built", () => {
  const cards = [...sections().values()].flat();
  // A page with sidebar.separator is a heading in the sidebar, not a page.
  const pages = readdirSync(pagesDirectory)
    .filter((file) => file.endsWith(".md") && file !== "_index.md" && !/^\s+separator: true$/m.test(readFileSync(`${pagesDirectory}/${file}`, "utf8")))
    .map((file) => file.replace(/\.md$/, ""))
    .sort();
  assert.deepEqual(cards.map(({ href }) => href).sort(), pages, "docs/content/examples/_index.md links to each page in docs/content/examples/ once");
  for (const { plan } of cards) {
    assert.ok(examples.includes(plan) || plan.startsWith("step-by-step/"), `the index shows ${plan}, which is not in examples in scripts/plandl-com.mjs, so the site does not build it`);
  }
});

test("the furniture pages show every furniture type, in every TYPE and shape", () => {
  const plans = sections().get("Furniture and equipment").map(({ plan }) => plan);
  const shown = new Set();
  for (const plan of plans) {
    const { document } = parsePlan(readFileSync(`examples/${plan}.plandl.json`, "utf8"));
    for (const piece of document.definitions) {
      // A plot spec's CARPORT holds a car and its POOL the pool, which core builds.
      if (piece.kind === "socket" && piece.socketType === "CARPORT") shown.add("CAR");
      if (piece.kind === "socket" && piece.socketType === "POOL") shown.add("POOL").add(`POOL ${piece.steps ? "with STEPS" : "with a ladder"}`);
      if (piece.kind !== "furniture" && piece.kind !== "land") continue;
      const type = piece.furnitureType;
      shown.add(type);
      if (type === "TOILET") shown.add(`TOILET TYPE=${piece.toiletType ?? "SEATED"}`);
      if (type === "TREE" || type === "BUSH") shown.add(`${type} TYPE=${piece.plantType ?? "DECIDUOUS"}`);
      if (type === "PLANT") shown.add(`PLANT TYPE=${piece.plantType ?? "LEAFY"}`);
      if (type === "TABLE" && piece.flowers) shown.add("TABLE with FLOWERS");
      if (type === "SHOWER") shown.add(`SHOWER ${piece.enclosure?.shape ?? "tray"}`);
      if (type === "BATHTUB") shown.add(`BATHTUB ${piece.corner?.shape ?? "plain"}`);
      if (type === "TABLE") shown.add(`TABLE SHAPE=${piece.shape ?? "RECTANGLE"}`);
      if (type === "TABLE" && piece.tableType) shown.add(`TABLE TYPE=${piece.tableType}`);
      if (type === "DESK") shown.add(`DESK ${piece.deskType ?? "plain"}`);
      if (type === "SOFA") shown.add(`SOFA ${piece.wing?.shape ?? "plain"}`);
      if (type === "MIRROR") shown.add(`MIRROR ${piece.tall ? "TALL" : "over a basin"}`);
      if (type === "POOL") shown.add(`POOL ${piece.steps ? "with STEPS" : "with a ladder"}`);
      if (type === "ISLAND" && piece.stools) shown.add("ISLAND with STOOLS");
      if (type === "BED" && piece.nightstands) shown.add("BED with NIGHTSTANDS");
      if (type === "FIREPLACE") shown.add(`FIREPLACE ${piece.fireplace?.type === "CORNER" ? "CORNER" : piece.fireplace?.type ?? "against a wall"}`);
    }
  }
  const expected = [
    ...FURNITURE_TYPES,
    ...TOILET_TYPES.map((kind) => `TOILET TYPE=${kind}`),
    ...TREE_TYPES.map((kind) => `TREE TYPE=${kind}`),
    ...BUSH_TYPES.map((kind) => `BUSH TYPE=${kind}`),
    ...POTTED_PLANT_TYPES.map((kind) => `PLANT TYPE=${kind}`),
    "TABLE with FLOWERS",
    "SHOWER tray",
    ...SHOWER_SHAPES.map((shape) => `SHOWER ${shape}`),
    "BATHTUB plain",
    ...BATH_SHAPES.map((shape) => `BATHTUB ${shape}`),
    "TABLE SHAPE=RECTANGLE",
    ...TABLE_SHAPES.map((shape) => `TABLE SHAPE=${shape}`),
    ...TABLE_TYPES.map((kind) => `TABLE TYPE=${kind}`),
    "DESK plain",
    ...DESK_TYPES.map((kind) => `DESK ${kind}`),
    "SOFA plain",
    "SOFA CORNER",
    "SOFA CHAISE",
    "MIRROR over a basin",
    "MIRROR TALL",
    "POOL with STEPS",
    "POOL with a ladder",
    "ISLAND with STOOLS",
    "BED with NIGHTSTANDS",
    "FIREPLACE against a wall",
    "FIREPLACE CORNER",
    "FIREPLACE FREESTANDING"
  ];
  const missing = expected.filter((piece) => !shown.has(piece));
  assert.deepEqual(missing, [], `no furniture page (the "Furniture and equipment" section of ${pagesDirectory}/_index.md) shows ${missing.join(", ")}: add it to the plan of the page for its room`);
});
