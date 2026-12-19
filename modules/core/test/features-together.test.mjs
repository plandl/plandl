// node --test modules/core/test/*.test.mjs (after npm run build) — named grid lines, options and changesets on one plan:
// checking, changing, turning, inferring, placing on a site, highlighting, and where diagnostics point.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { hashOf } from "@plandl/cli";
import { applyChanges, locateChanged, roomTable } from "@plandl/core";
import { checkedSelections, inferSource, optionSetup, orientSource, parsePlan, resolvePlan, resolveSource, tokenizePlandl } from "@plandl/core/internal";
import { PORCH_CHANGES, SPLIT_HOUSE } from "./fixtures-features.mjs";

const lines = (text) => text.split("\n");
const resolve = (source, selection) => {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics, selection ? { selection } : {});
};
const selectionsOf = (source) => checkedSelections(optionSetup(parsePlan(source).document), parsePlan(source).document);
const where = (diagnostics) => diagnostics.map((diagnostic) => `${diagnostic.code}@${diagnostic.file ?? "plan"}:${diagnostic.location.line}`);
// Each space's name and area, m² to the cm², in name order: what turning a plan must keep.
const areas = (resolved) => [...resolved.rooms, ...resolved.terraces].map((space) => `${space.name} ${(space.area / 1e6).toFixed(2)}`).sort();
const withPorch = applyChanges(SPLIT_HOUSE, PORCH_CHANGES).source;

test("rooms in different options may stand on one GRIDLINE, and every selection checks without warnings", () => {
  assert.deepEqual(selectionsOf(SPLIT_HOUSE), [["Open"], ["Study"]]);
  assert.deepEqual(resolve(SPLIT_HOUSE).diagnostics, [], "check resolves the defaults, then Study");
  const open = resolve(SPLIT_HOUSE, ["Open"]);
  const study = resolve(SPLIT_HOUSE, ["Study"]);
  assert.deepEqual(open.grid.names.x, [undefined, "Split", undefined, undefined, undefined]);
  assert.deepEqual(study.grid, open.grid, "every option shares the grid and its named lines");
  const bounds = (resolved, name) => resolved.rooms.find((room) => room.name === name).bounds;
  assert.deepEqual([bounds(open, "Living").minX, open.rooms.some((room) => room.name === "Study")], [0, false]);
  assert.equal(bounds(study, "Living").minX, 2500);
  assert.equal(bounds(study, "Study").maxX, 2500);
  // Only Study uses Split, but it is a used line in the defaults too.
  assert.deepEqual(open.diagnostics, []);
});

test("a changeset adds a GRIDLINE, a GROUP and an option's lines, each in its place, and the changed plan checks", () => {
  const result = applyChanges(SPLIT_HOUSE, PORCH_CHANGES);
  assert.deepEqual(result.diagnostics, []);
  assert.deepEqual(result.removed, [8]);
  const out = lines(result.source);
  assert.equal(out[3], "GRIDLINE NAME=Front Y=-1.2m", "after the grid's lines");
  assert.equal(out[8], "DOOR WALL=Hall_BOTTOM OFFSET=100mm WIDTH=1m", "where the line it replaces was");
  assert.deepEqual(out.slice(-3), ["GROUP NAME=Outside PICK=ANY", "TERRACE NAME=Porch X=[1,2] Y=[Front,0] OPTION=Porch GROUP=Outside", ""]);
  assert.deepEqual(selectionsOf(result.source), [["Open"], ["Study"], ["Open", "Porch"]]);
  assert.deepEqual(resolve(result.source).diagnostics, []);
  const porch = resolve(result.source, ["Study", "Porch"]);
  assert.deepEqual(porch.diagnostics, []);
  assert.deepEqual(porch.terraces.map(({ name, bounds }) => [name, bounds.minY, bounds.maxY]), [["Porch", -1200, 0]]);
});

test("a changeset moves a GRIDLINE, changes a GROUP's default and deletes an option's line, picking each by NAME or OPTION", () => {
  const moved = applyChanges(SPLIT_HOUSE, "REPLACE GRIDLINE NAME=Split\nGRIDLINE NAME=Split X=2.4m\n");
  assert.deepEqual([moved.diagnostics, moved.removed], [[], [3]]);
  assert.deepEqual(resolve(moved.source).diagnostics, []);
  assert.equal(resolve(moved.source, ["Study"]).rooms.find((room) => room.name === "Study").bounds.maxX, 2400);

  const study = applyChanges(SPLIT_HOUSE, "REPLACE GROUP NAME=Layout\nGROUP NAME=Layout LABEL=\"Living room\" DEFAULT=Study\n");
  assert.deepEqual(study.diagnostics, []);
  const picked = resolve(study.source);
  assert.deepEqual([picked.options.picked, picked.diagnostics], [["Study"], []]);

  const ambiguous = applyChanges(SPLIT_HOUSE, "DELETE ROOM NAME=Living");
  assert.deepEqual(where(ambiguous.diagnostics), ["CHANGE_AMBIGUOUS@plan:1"]);
  assert.match(ambiguous.diagnostics[0].message, /line 27 .*line 30 .*such as DELETE ROOM OPTION=Open for line 27/);
  assert.deepEqual(applyChanges(SPLIT_HOUSE, "DELETE ROOM NAME=Living OPTION=Study").removed, [30]);
});

test("a changeset can take an option out of a plan altogether: its lines, its GROUP and the GRIDLINE only it used", () => {
  const result = applyChanges(SPLIT_HOUSE, [
    "DELETE GRIDLINE NAME=Split",
    "DELETE GROUP NAME=Layout",
    "REPLACE ROOM NAME=Living OPTION=Open",
    "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[1,2]",
    "REPLACE WINDOW WALL=Living_TOP OPTION=Open",
    "WINDOW WALL=Living_TOP OFFSET=1.5m WIDTH=2m",
    "REPLACE SOFA OPTION=Open",
    "SOFA WALL=Living_LEFT OFFSET=200mm PADDING=100mm WIDTH=2.2m",
    "DELETE ROOM NAME=Living OPTION=Study",
    "DELETE ROOM NAME=Study",
    "DELETE DOOR BETWEEN=[Study,Living]",
    "DELETE WINDOW WALL=Living_TOP OPTION=Study",
    "DELETE WINDOW WALL=Study_TOP",
    "DELETE DESK",
    "DELETE SOFA OPTION=Study"
  ].join("\n"));
  assert.deepEqual(result.diagnostics, []);
  assert.deepEqual(lines(result.source).filter((line) => !line.startsWith("#") && /OPTION=|GROUP|GRIDLINE|Split|Study/.test(line)), []);
  const plain = resolve(result.source);
  assert.deepEqual(plain.diagnostics, []);
  assert.equal(plain.options, undefined);
  assert.deepEqual(areas(plain), areas(resolve(SPLIT_HOUSE, ["Open"])));
});

test("an X or Y that names a GRIDLINE picks a line by that name, never by an index", () => {
  assert.deepEqual(applyChanges(withPorch, "DELETE TERRACE Y=[Front,0]").removed, [39]);
  assert.deepEqual(applyChanges(withPorch, "DELETE TERRACE X=[1,2] Y=[Front,0.0]").removed, [39]);
  assert.deepEqual(applyChanges(SPLIT_HOUSE, "DELETE ROOM X=[0,Split]").removed, [31]);
  assert.deepEqual(applyChanges(SPLIT_HOUSE, "DELETE ROOM X=[Split,2] Y=[1,2]").removed, [30]);
  // Split stands between X lines 0 and 1, but X=[1,2] is GRID's lines 1 and 2, which no room spans.
  const index = applyChanges(SPLIT_HOUSE, "DELETE ROOM X=[1,2] Y=[1,2]");
  assert.deepEqual(where(index.diagnostics), ["CHANGE_NOT_FOUND@plan:1"]);
  assert.deepEqual(where(applyChanges(withPorch, "DELETE TERRACE Y=[Split,0]").diagnostics), ["CHANGE_NOT_FOUND@plan:1"]);
});

test("a changeset that fails applies nothing, not even its GRIDLINE, GROUP or OPTION lines", () => {
  const result = applyChanges(SPLIT_HOUSE, `${PORCH_CHANGES}DELETE WINDOW OPTION=Study\n`);
  assert.equal(result.source, undefined);
  assert.deepEqual([result.added, result.removed], [[], []]);
  assert.deepEqual(where(result.diagnostics), ["CHANGE_AMBIGUOUS@plan:6"]);
  // A bad line to add fails the whole changeset too, at its own line.
  const bad = applyChanges(SPLIT_HOUSE, "GRIDLINE NAME=Back Y=8m\nGROUP NAME=Extras PICK=SOME\nDESK WALL=Study_TOP OFFSET=0mm WIDTH=1m OPTION=[Study,Study]\n");
  assert.equal(bad.source, undefined);
  assert.deepEqual(where(bad.diagnostics), ["INVALID_PARAMETER@plan:2", "INVALID_PARAMETER@plan:3"]);
});

test("the same changeset on the same plan gives the same plan, line for line, every time", () => {
  const first = applyChanges(SPLIT_HOUSE, PORCH_CHANGES);
  const second = applyChanges(SPLIT_HOUSE, PORCH_CHANGES);
  assert.deepEqual(second, first);
  assert.deepEqual(resolve(second.source), resolve(first.source));
  assert.equal(orientSource(second.source, 1, true), orientSource(first.source, 1, true));
  // Applied again to its own result, it finds no door to OUTSIDE left to replace, and changes nothing.
  const again = applyChanges(first.source, PORCH_CHANGES);
  assert.deepEqual(where(again.diagnostics), ["CHANGE_NOT_FOUND@plan:4"]);
  assert.equal(again.source, undefined);
});

test("after a changeset, each diagnostic names the plan's line or the changeset's line it came from", () => {
  const result = applyChanges(SPLIT_HOUSE, [
    "GRIDLINE NAME=Back Y=-1.2m",
    "DELETE WINDOW WALL=Study_TOP",
    "APPEND IN=Study",
    "ARMCHAIR WALL=Study_LEFT OFFSET=1m WIDTH=800mm OPTION=Study"
  ].join("\n"));
  assert.deepEqual(result.diagnostics, []);
  const changed = resolve(result.source);
  // In the changed plan: the new line at 4, the study's room at 32, the armchair at 36.
  assert.deepEqual(where(changed.diagnostics), ["UNUSED_GRID_LINE@plan:4", "NO_WINDOW@plan:32", "FURNITURE_OVERLAP@plan:36"]);
  const located = locateChanged(changed.diagnostics, result, "study.changes");
  assert.deepEqual(where(located), ["UNUSED_GRID_LINE@study.changes:1", "NO_WINDOW@plan:31", "FURNITURE_OVERLAP@study.changes:4"]);
  assert.match(located[1].message, /^With option Study picked: Study has no window/);
  assert.deepEqual(located[1].options, ["Study"]);
  // Read with Study alone, the same problems carry no prefix, and point at the same lines.
  const alone = locateChanged(resolve(result.source, ["Study"]).diagnostics, result, "study.changes");
  assert.deepEqual(where(alone).sort(), where(located).sort());
  assert.match(alone.find(({ code }) => code === "NO_WINDOW").message, /^Study has no window/);

  // Deleting a GRIDLINE that rooms still stand on: the errors are at the plan's lines that name it.
  const gone = applyChanges(SPLIT_HOUSE, "DELETE GRIDLINE NAME=Split");
  const errors = locateChanged(resolve(gone.source).diagnostics, gone, "gone.changes").filter(({ code }) => code === "UNKNOWN_GRID_LINE");
  assert.deepEqual(where(errors), ["UNKNOWN_GRID_LINE@plan:30", "UNKNOWN_GRID_LINE@plan:31"]);
  assert.match(errors[0].message, /^With option Study picked: Living X start Split names no X grid line/);
});

test("turned and mirrored, a plan with GRIDLINE lines, options and a changeset's porch keeps its rooms and areas in every selection", () => {
  const selections = selectionsOf(withPorch);
  assert.equal(selections.length, 3);
  for (const [turns, mirror] of [[1, false], [2, false], [3, false], [0, true], [1, true], [3, true]]) {
    const turned = orientSource(withPorch, turns, mirror);
    const label = `${turns * 90}°${mirror ? " mirrored" : ""}`;
    assert.deepEqual(resolve(turned).diagnostics, [], label);
    assert.match(turned, /^GRIDLINE NAME=Split [XY]=/m, label);
    assert.match(turned, /^GROUP NAME=Outside PICK=ANY$/m, label);
    assert.match(turned, / OPTION=Porch GROUP=Outside$/m, label);
    for (const selection of selections) assert.deepEqual(areas(resolve(turned, selection)), areas(resolve(withPorch, selection)), `${label} ${selection}`);
  }
  // A quarter turn swaps the axes: Split, an X line, becomes a Y line, and Front an X line.
  assert.match(orientSource(withPorch, 1), /^GRIDLINE NAME=Split Y=[\d.]+m\nGRIDLINE NAME=Front X=[\d.-]+m$/m);
  // Four quarter turns, or two mirrorings, are the plan again.
  const placed = (resolved) => [...resolved.rooms, ...resolved.terraces].map(({ name, bounds }) => [name, bounds]);
  for (const round of [[1, 2, 3, 4].reduce((text) => orientSource(text, 1), withPorch), orientSource(orientSource(withPorch, 0, true), 0, true)]) {
    for (const selection of selections) {
      const [back, original] = [resolve(round, selection), resolve(withPorch, selection)];
      assert.deepEqual(back.grid, original.grid);
      assert.deepEqual(placed(back), placed(original));
    }
  }
});

test("infer writes the facts of a plan with GRIDLINE lines and options, checks clean, and a second infer changes nothing", () => {
  const infer = (source) => {
    const parsed = parsePlan(source);
    return inferSource(source, parsed.document, resolvePlan(parsed.document, parsed.diagnostics));
  };
  const inferred = infer(withPorch);
  assert.match(inferred, /^ROOM NAME=Living TYPE=LIVING X=\[Split,2\] Y=\[1,2\] OPTION=Study GROUP=Layout INFER INNER_DIMENSIONS=\[2\.8m,3\.9m\] AREA=10\.92sqm ACCESS=\[Hall,Kitchen,Study\]$/m);
  assert.match(inferred, /^ROOM NAME=Study TYPE=OFFICE X=\[0,Split\] Y=\[1,2\] OPTION=Study INFER .*ACCESS=\[Living\]$/m);
  assert.match(inferred, /^TERRACE NAME=Porch X=\[1,2\] Y=\[Front,0\] OPTION=Porch GROUP=Outside INFER INNER_DIMENSIONS=\[2m,1\.2m\] AREA=2\.4sqm ACCESS=\[Hall\]$/m);
  assert.match(inferred, /^GRIDLINE NAME=Split X=2\.5m$/m, "a GRIDLINE has nothing to infer");
  assert.deepEqual(resolve(inferred).diagnostics, []);
  assert.equal(infer(inferred), inferred);
});

test("a site places a house with GRIDLINE lines and options at its own named lines, turned and mirrored, as the house's defaults pick it", () => {
  const hash = hashOf(withPorch);
  const library = new Map([[hash, { source: withPorch, origin: "houses/split.plandl" }]]);
  const site = [
    "VERSION 1.0",
    "GRID LINES_X=[15m,30m] LINES_Y=[20m]",
    "GRIDLINE NAME=Lot X=2m",
    "GRIDLINE NAME=Front Y=3m",
    "GRIDLINE NAME=Back Y=12m",
    `PLAN NAME=Home LABEL="Split house" HASH=${hash} X=Lot Y=Front`,
    `PLAN NAME=Turned HASH=${hash} X=1 Y=Back ROTATE=90 MIRROR=TRUE`,
    ""
  ].join("\n");
  const { plan } = resolveSource(site, (hash) => library.get(hash) ?? { missing: "in the test library" });
  assert.deepEqual(plan.diagnostics, []);
  const [home, turned] = plan.plans;
  assert.deepEqual([home.bounds.minX, home.bounds.minY, turned.bounds.minX, turned.bounds.minY], [2000, 3000, 15000, 12000]);
  for (const placed of [home, turned]) {
    assert.deepEqual(placed.plan.options.picked, ["Open"]);
    assert.ok(!placed.plan.rooms.some((room) => room.name === "Study"));
    assert.ok(placed.plan.grid.names.x.includes("Split") || placed.plan.grid.names.y.includes("Split"));
  }
  assert.deepEqual(areas(home.plan), areas(resolve(withPorch)));
  assert.deepEqual(areas(turned.plan), areas(resolve(withPorch)));
  // The table of placed plans names the site's lines as the site writes them.
  const table = roomTable(plan, "metric");
  assert.match(table, /^Split house \(Home\) +houses\/split\.plandl +X=Lot Y=Front +- /m);
  assert.match(table, /^Turned +houses\/split\.plandl +X=1 Y=Back +mirrored, 90° /m);
});

test("the highlighter reads changeset lines, GROUP and GRIDLINE as it reads plan lines", () => {
  const pairs = (source) => tokenizePlandl(source).filter(({ kind }) => kind !== "text").map(({ kind, text }) => `${kind}:${text}`);
  assert.deepEqual(pairs("DELETE SOFA IN=Living"), ["keyword:DELETE", "furniture:SOFA", "attribute:IN=", "name:Living"]);
  assert.deepEqual(pairs("REPLACE GRIDLINE NAME=Split"), ["keyword:REPLACE", "keyword:GRIDLINE", "attribute:NAME=", "name:Split"]);
  assert.deepEqual(pairs("  DELETE GROUP NAME=Outside"), ["keyword:DELETE", "keyword:GROUP", "attribute:NAME=", "name:Outside"]);
  assert.deepEqual(pairs("APPEND IN=Upper"), ["keyword:APPEND", "attribute:IN=", "name:Upper"]);
  assert.deepEqual(pairs("APPEND"), ["keyword:APPEND"]);
  assert.deepEqual(pairs("DELETE ROOM X=[Split,2] OPTION=Study"), [
    "keyword:DELETE", "keyword:ROOM", "attribute:X=", "punctuation:[", "name:Split", "punctuation:,", "number:2", "punctuation:]", "attribute:OPTION=", "name:Study"
  ]);
  assert.deepEqual(pairs("GRIDLINE NAME=Core X=-1.2m FROM=Split"), ["keyword:GRIDLINE", "attribute:NAME=", "name:Core", "attribute:X=", "operator:-", "number:1.2m", "attribute:FROM=", "name:Split"]);
  assert.deepEqual(pairs("GROUP NAME=Layout LABEL=\"Living room\" PICK=ANY DEFAULT=[Open,Study]"), [
    "keyword:GROUP", "attribute:NAME=", "name:Layout", "attribute:LABEL=", "string:\"Living room\"", "attribute:PICK=", "constant:ANY",
    "attribute:DEFAULT=", "punctuation:[", "name:Open", "punctuation:,", "name:Study", "punctuation:]"
  ]);
  assert.deepEqual(pairs("ROOF OVER=Porch OPTION=[Porch,Porch_roof]").slice(-5), ["punctuation:[", "name:Porch", "punctuation:,", "name:Porch_roof", "punctuation:]"]);
  // DELETE is a keyword only at the start of a line, before a command.
  assert.deepEqual(pairs("DELETED X=1"), ["name:DELETED", "attribute:X=", "number:1"]);
  assert.deepEqual(pairs("SOFA DELETE=1"), ["furniture:SOFA", "attribute:DELETE=", "number:1"]);
  // The plan and its changeset come back whole, with nothing left plain but spaces.
  for (const source of [SPLIT_HOUSE, PORCH_CHANGES, "DELETE BED IN=Bedroom INFER DEPTH=2m # gone\r\nREPLACE DOOR BETWEEN=[Hall,Bath]\n"]) {
    const tokens = tokenizePlandl(source);
    assert.equal(tokens.map(({ text }) => text).join(""), source);
    for (const { kind, text } of tokens) if (kind === "text") assert.match(text, /^\s+$/, JSON.stringify(text));
  }
});

test("on a plan with storeys, a changeset's GRIDLINE goes above the first STOREY, and one put on a storey is an error at its line", () => {
  const storeys = readFileSync("examples/storeys.plandl", "utf8");
  const first = lines(storeys).findIndex((line) => line.startsWith("STOREY"));
  const placed = applyChanges(storeys, "GRIDLINE NAME=Mid Y=1.5m\nAPPEND IN=Upper\nGROUP NAME=Extra PICK=ANY\nROOM NAME=Den X=[3,4] Y=[Mid,3] OPTION=Den GROUP=Extra\n");
  assert.deepEqual(placed.diagnostics, []);
  assert.ok(lines(placed.source).indexOf("GRIDLINE NAME=Mid Y=1.5m") < first);
  const overlap = locateChanged(resolve(placed.source).diagnostics, placed, "den.changes");
  assert.deepEqual(where(overlap), ["ROOM_OVERLAP@den.changes:4"]);
  assert.deepEqual(overlap[0].options, ["Den"]);
  assert.match(overlap[0].message, /^With option Den picked: Balcony and Den overlap\./);
  // Moved off the balcony, the den's problems are at the changeset's line, and the bathroom window it covers at the plan's.
  const den = applyChanges(storeys, "APPEND IN=Upper\nGROUP NAME=Extra PICK=ANY\nROOM NAME=Den X=[3,4] Y=[2,3] OPTION=Den GROUP=Extra\n");
  const located = locateChanged(resolve(den.source).diagnostics, den, "den.changes");
  assert.ok(located.length > 0 && located.every(({ options }) => options?.join() === "Den"), "the den's problems are its option's");
  assert.ok(where(located).includes("UNREACHABLE_ROOM@den.changes:3"));
  assert.ok(where(located).includes(`WINDOW_IN_INNER_WALL@plan:${lines(storeys).indexOf("WINDOW WALL=Bath_RIGHT OFFSET=1m WIDTH=800mm") + 1}`));

  const upstairs = applyChanges(storeys, "APPEND IN=Upper\nGRIDLINE NAME=Mid Y=1.5m\n");
  const errors = locateChanged(resolve(upstairs.source).diagnostics, upstairs, "mid.changes").filter(({ severity }) => severity === "error");
  assert.deepEqual(where(errors), ["GLOBAL_IN_STOREY@mid.changes:2"]);
  assert.match(errors[0].message, /^GRIDLINE applies to every storey\. Move it above the first STOREY line\./);
});
