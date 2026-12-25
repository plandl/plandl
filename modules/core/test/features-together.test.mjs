// node --test modules/core/test/*.test.mjs (after npm run build) — named grid lines and options on one plan: checking,
// turning, inferring, and plugging into a plot spec's socket.
import assert from "node:assert/strict";
import { test } from "node:test";
import { hashOf } from "@plandl/cli";
import { roomTable } from "@plandl/core/internal";
import { checkedSelections, inferSource, optionSetup, orientSource, parseLines, resolvePlan, resolveLines } from "@plandl/core/internal";
import { SPLIT_HOUSE, SPLIT_HOUSE_WITH_PORCH } from "./fixtures-features.mjs";
import { buildingOf, parseAny, resolveAny } from "./plans.mjs";

const resolve = (source, selection) => {
  const parsed = parseAny(source);
  return resolvePlan(parsed.document, parsed.diagnostics, selection ? { selection } : {});
};
const selectionsOf = (source) => checkedSelections(optionSetup(parseAny(source).document), parseLines(source).document);
// Each space's name and area, m² to the cm², in name order: what turning a plan must keep.
const areas = (resolved) => [...resolved.rooms, ...resolved.terraces].map((space) => `${space.name} ${(space.area / 1e6).toFixed(2)}`).sort();
const withPorch = SPLIT_HOUSE_WITH_PORCH;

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
    const parsed = parseAny(source);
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

test("a plot spec plugs in a house with GRIDLINE lines and options, turned and mirrored, as the house's defaults pick it", () => {
  const hash = hashOf(withPorch);
  const library = new Map([[hash, { source: withPorch, origin: "houses/split.plandl" }]]);
  const site = [
    "VERSION 1.0",
    "PLOT NAME=Lot POINTS=[(0m,0m),(30m,0m),(30m,22m),(0m,22m)]",
    `BUILDING NAME=Home LABEL="Split house" WIDTH=8m DEPTH=8m AT=(2m,3m) HASH=${hash}`,
    `BUILDING NAME=Turned WIDTH=8m DEPTH=8m AT=(15m,12m) ROTATE=90 MIRROR=TRUE HASH=${hash}`,
    ""
  ].join("\n");
  const { plan } = resolveAny(site, (hash) => (hash ? library.get(hash) ?? { missing: "in the test library" } : undefined));
  assert.deepEqual(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  const [home, turned] = plan.plans;
  assert.deepEqual([home.bounds.minX, home.bounds.minY, turned.bounds.minX, turned.bounds.minY], [2000, 3000, 15000, 12000]);
  for (const placed of [home, turned]) {
    assert.deepEqual(placed.plan.options.picked, ["Open"]);
    assert.ok(!placed.plan.rooms.some((room) => room.name === "Study"));
    assert.ok(placed.plan.grid.names.x.includes("Split") || placed.plan.grid.names.y.includes("Split"));
  }
  assert.deepEqual(areas(home.plan), areas(resolve(withPorch)));
  assert.deepEqual(areas(turned.plan), areas(resolve(withPorch)));
  // The table of sockets names each building's file and turn.
  const table = roomTable(plan, "metric");
  assert.match(table, /^Split house \(Home\) +building +houses\/split\.plandl /m);
  assert.match(table, /^Turned +building +houses\/split\.plandl /m);
});
