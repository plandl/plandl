// node --test modules/core/test/*.test.mjs (after npm run build) — the house as a whole: somewhere indoors to eat,
// and bathrooms for its bedrooms.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";
const CODES = ["NO_DINING_PLACE", "NO_BATHROOM", "FEW_BATHROOMS"];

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

/** The same home, its kitchen open to the living room: a member of the living room's merge, of its own TYPE. */
const openPlan = (options, ...lines) => home(options, ...lines).replace("NAME=Living TYPE=LIVING", "NAME=Living TYPE=LIVING MERGE=[Kitchen]");

test("a kitchen merged into the living room makes a whole home", () => {
  assert.deepEqual(program(openPlan()).map(([code]) => code), ["NO_DINING_PLACE"]);
  assert.match(program(openPlan())[0][1], /Add a dining table for 4 in Living \(/);
  assert.deepEqual(program(openPlan({ bedrooms: 2, baths: [] })).map(([code]) => code), ["FEW_BATHROOMS"]);
  // A table in either part is a place to eat.
  assert.deepEqual(program(openPlan({}, "TABLE WALL=Living_BOTTOM OFFSET=2m PADDING=500mm WIDTH=1.2m")), []);
  assert.deepEqual(program(openPlan({}, "TABLE WALL=Kitchen_BOTTOM OFFSET=800mm PADDING=500mm WIDTH=1.2m")), []);
  // So is a dining room merged in.
  assert.deepEqual(program(openPlan().replace("MERGE=[Kitchen]", "MERGE=[Kitchen,Store]").replace("NAME=Store X", "NAME=Store TYPE=DINING X")), []);
});

test("a bathroom or a bedroom that is a member of a merge is counted, and the parts of one room once", () => {
  const furnished = "TABLE WALL=Living_BOTTOM OFFSET=2m PADDING=500mm WIDTH=1.2m";
  // An en-suite open to its bedroom.
  const ensuite = home({ bedrooms: 5, baths: ["Bath", "Bed5"] }, furnished).replace("NAME=Bed4 TYPE=BEDROOM", "NAME=Bed4 TYPE=BEDROOM MERGE=[Bed5]");
  assert.deepEqual(program(ensuite), []);
  // Bed3 and Bed4 are one bedroom of two parts: three bedrooms, for which one bathroom is enough.
  assert.deepEqual(program(home({ bedrooms: 4 }, furnished).replace("NAME=Bed3 TYPE=BEDROOM", "NAME=Bed3 TYPE=BEDROOM MERGE=[Bed4]")), []);
  // A bedroom merged into a dressing room without a TYPE is still a bedroom, the fourth.
  const dressing = home({ bedrooms: 4 }, furnished).replace("NAME=Bed5 X", "NAME=Bed5 MERGE=[Bed4] X");
  assert.deepEqual(program(dressing).map(([code]) => code), ["FEW_BATHROOMS"]);
});

test("a home with no bathroom, WC or toilet at all is told so, once", () => {
  const codes = (source) => program(source).map(([code]) => code);
  assert.deepEqual(program(home({ bedrooms: 1, baths: [] })), [["NO_BATHROOM",
    "This home has no bathroom and no toilet. Add a ROOM TYPE=BATHROOM, at least 2.5 m², with a TOILET, a SINK and a SHOWER or BATHTUB, off the hall if there is one. Leave it so if they are in another building."]]);
  // A bathroom, a WC, or a toilet in a room of no type is one.
  assert.deepEqual(codes(home({ bedrooms: 1 })), []);
  assert.deepEqual(codes(home({ bedrooms: 1, baths: [] }).replace("NAME=Store X", "NAME=Store TYPE=WC X")), []);
  assert.deepEqual(codes(home({ bedrooms: 1, baths: [] }, "TOILET WALL=Store_TOP OFFSET=1m WIDTH=400mm")), []);
  // Two bedrooms with none are too few bathrooms, said once.
  assert.deepEqual(codes(home({ bedrooms: 2, baths: [] })), ["FEW_BATHROOMS"]);
  // Without a kitchen, a bedroom and a living room still make a home; one of the three rooms alone does not.
  assert.deepEqual(codes(home({ bedrooms: 1, baths: [], kitchen: "" })), ["NO_BATHROOM"]);
  assert.deepEqual(codes(home({ bedrooms: 0, baths: [], kitchen: "" })), []);
});

test("a size a little short of its minimum is told to the millimetre, never as the minimum itself", () => {
  const width = (mm) => {
    const parsed = parseLines(plan(`GRID LINES_X=[${mm + 100}mm] LINES_Y=[5m]`, "ROOM NAME=Bed TYPE=BEDROOM X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Bed] SIDE=BOTTOM WIDTH=900mm"));
    return resolvePlan(parsed.document, parsed.diagnostics).diagnostics.filter(({ code }) => code === "ROOM_TOO_SMALL").map(({ message }) => message);
  };
  assert.match(width(2147)[0], /it is 2147mm wide \(at least 2\.15m\)/);
  assert.match(width(2149)[0], /it is 2149mm wide/);
  assert.match(width(2100)[0], /it is 2\.1m wide/);
  assert.deepEqual(width(2150), []);
});

test("a stair's tread less than half a millimetre short is rounding", () => {
  const steep = (length) => {
    const parsed = parseLines(plan(`STOREY NAME=Ground HEIGHT=2.8m`, `GRID LINES_X=[2m,6m] LINES_Y=[${length + 100}mm,6m]`, "STAIR NAME=Up X=[0,1] Y=[0,1] UP=TOP", "ROOM NAME=Hall X=[1,2] Y=[0,2]", "ROOM NAME=Store X=[0,1] Y=[1,2]",
      "STOREY NAME=Upper HEIGHT=2.8m", "ROOM NAME=Landing X=[0,2] Y=[1,2]", "ROOM NAME=Room X=[1,2] Y=[0,1]"));
    return resolvePlan(parsed.document, parsed.diagnostics).diagnostics.filter(({ code }) => code === "STAIR_TOO_STEEP").map(({ message }) => /treads are (\d+)mm deep/.exec(message)[1]);
  };
  // 14 risers and 13 treads of 220mm: 2860mm.
  assert.deepEqual(steep(2860), []);
  assert.deepEqual(steep(2855), []);
  assert.deepEqual(steep(2850), ["219"]);
});
