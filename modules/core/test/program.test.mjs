// node --test modules/core/test/*.test.mjs (after npm run build) — the house as a whole: somewhere indoors to eat,
// and bathrooms for its bedrooms.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";
const CODES = ["NO_DINING_PLACE", "FEW_BATHROOMS"];

/** The program warnings, as [code, message] pairs; the plan must have no errors. */
function program(source) {
  const parsed = parseLines(source);
  const resolved = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => CODES.includes(diagnostic.code)).map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

/** A kitchen and a living room along the front, a bathroom and bedrooms behind, and a terrace. */
const home = ({ bedrooms = 3, baths = ["Bath"], kitchen = "TYPE=KITCHEN" } = {}, ...lines) => plan(
  "GRID LINES_X=[3m,6m,9m,12m,15m] LINES_Y=[2m,6m,10m]",
  "TERRACE NAME=Terrace X=[0,5] Y=[0,1]",
  `ROOM NAME=Kitchen ${kitchen} X=[0,1] Y=[1,2]`,
  "ROOM NAME=Living TYPE=LIVING X=[1,3] Y=[1,2]",
  "ROOM NAME=Store X=[3,5] Y=[1,2]",
  ...["Bed1", "Bed2", "Bed3", "Bed4", "Bed5"].map((name, at) => at < bedrooms ? `ROOM NAME=${name} TYPE=BEDROOM X=[${at},${at + 1}] Y=[2,3]` : `ROOM NAME=${name} X=[${at},${at + 1}] Y=[2,3]`)
    .map((line, at) => baths.includes(`Bed${at + 1}`) ? line.replace("TYPE=BEDROOM", "TYPE=BATHROOM") : line),
  baths.includes("Bath") ? "ROOM NAME=Bath TYPE=BATHROOM X=[5,6] Y=[1,3]" : "ROOM NAME=Bath X=[5,6] Y=[1,3]",
  "SOFA WALL=Living_TOP OFFSET=1m WIDTH=2m",
  ...lines
).replace("LINES_X=[3m,6m,9m,12m,15m]", "LINES_X=[3m,6m,9m,12m,15m,17m]");

test("a family home with no table indoors has nowhere to eat", () => {
  assert.deepEqual(program(home()), [[
    "NO_DINING_PLACE",
    "There is nowhere indoors to eat: no DINING room, and no TABLE (other than a coffee table) or ISLAND with STOOLS in a living room, kitchen or hall. Add a dining table for 4 in Living (23.01 m²): TABLE ... WIDTH=1200mm with CHAIRS, or a DINING room."
  ]]);
  // A table out on the terrace is said, and does not count.
  assert.match(program(home({}, "TABLE WALL=Terrace_BOTTOM OFFSET=2m PADDING=500mm WIDTH=1.2m"))[0][1], /; the only table is outdoors, on Terrace\. /);
  // A coffee table does not count; a dining table, an island with stools or a dining room does.
  assert.equal(program(home({}, "TABLE WALL=Living_BOTTOM OFFSET=1m PADDING=1m WIDTH=1m TYPE=COFFEE")).length, 1);
  assert.deepEqual(program(home({}, "TABLE WALL=Living_BOTTOM OFFSET=2m PADDING=500mm WIDTH=1.2m")), []);
  assert.deepEqual(program(home({}, "ISLAND WALL=Kitchen_BOTTOM OFFSET=500mm PADDING=1.2m WIDTH=1.8m STOOLS=FRONT")), []);
  assert.deepEqual(program(home().replace("NAME=Store X", "NAME=Store TYPE=DINING X")), []);
  // A home not yet furnished, or with fewer bedrooms, is not judged.
  assert.deepEqual(program(home().replace(/SOFA.*\n/, "")), []);
  assert.deepEqual(program(home({ bedrooms: 2 })), []);
});

test("four bedrooms with one bathroom, or a floor of bedrooms with none, are too few bathrooms", () => {
  const furnished = "TABLE WALL=Living_BOTTOM OFFSET=2m PADDING=500mm WIDTH=1.2m";
  assert.deepEqual(program(home({ bedrooms: 4 }, furnished)), [[
    "FEW_BATHROOMS",
    "4 bedrooms (Bed1, Bed2, Bed3 and Bed4) share one bathroom, Bath. A home with 4 or more bedrooms usually has a second bathroom or an en-suite (a convention, not a code): add a ROOM TYPE=BATHROOM, for example an en-suite off Bed1, the largest bedroom (11.31 m²)."
  ]]);
  // A second bathroom, an en-suite, makes enough.
  assert.deepEqual(program(home({ bedrooms: 5, baths: ["Bath", "Bed5"] }, furnished)), []);
  assert.deepEqual(program(home({ bedrooms: 2, baths: [] })), [[
    "FEW_BATHROOMS",
    "Bed1 and Bed2 have no bathroom. A floor of bedrooms usually has a bathroom of its own (a convention, not a code): add a ROOM TYPE=BATHROOM, at least 2.5 m², with a SINK and a SHOWER or BATHTUB."
  ]]);
  // A plan with no kitchen is part of a home: its bedrooms are not counted.
  assert.deepEqual(program(home({ bedrooms: 4, kitchen: "" }, furnished)), []);
});
