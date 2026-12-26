// node --test modules/core/test/options.test.mjs (after npm run build) — options: OPTION= and GROUP= on lines, GROUP
// lines, the selections a plan is resolved and checked in, and how infer, orient and the CLI treat them.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  applySelection, checkedSelections, defaultSelection, inferSource, normalizeSelection, optionSetup, orientSource, parseLines, pickOption, resolvePlan
} from "../dist/internal.js";
import { buildingOf, parseAny, resolveAny } from "./plans.mjs";

const cli = new URL("../../cli/dist/cli.js", import.meta.url).pathname;
// The options example as it was written in lines, before 1.0, for the compiler's own tests; the CLI reads it as JSON.
const example = readFileSync(new URL("./lines/options.plandl", import.meta.url), "utf8");
const exampleJson = readFileSync(new URL("./plans/options.plandl.json", import.meta.url), "utf8");

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";
// One bedroom, 5m x 4m, with a door at the left and a window.
const room = (...lines) => plan("GRID LINES_X=[5m] LINES_Y=[4m]", "ROOM NAME=Bed TYPE=BEDROOM X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Bed] SIDE=LEFT WIDTH=900mm AT=START", "WINDOW WALL=Bed_BOTTOM OFFSET=2m WIDTH=1.2m", ...lines);
const resolve = (source, options) => {
  const parsed = parseAny(source);
  return resolvePlan(parsed.document, parsed.diagnostics, options);
};
const codes = (diagnostics) => diagnostics.map(({ code }) => code);
const errors = (resolved) => resolved.diagnostics.filter(({ severity }) => severity === "error");

test("OPTION and GROUP are read apart from what a line is, and GROUP lines apart from the plan's lines", () => {
  const { document, diagnostics } = parseAny(room(
    "GROUP NAME=Use LABEL=\"Who sleeps here\" PICK=ONE DEFAULT=Kid",
    "BED WALL=Bed_TOP OFFSET=1m WIDTH=1.6m NIGHTSTANDS=BOTH OPTION=Couple GROUP=Use",
    "BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm OPTION=Kid GROUP=Use",
    "DESK WALL=Bed_RIGHT OFFSET=0mm WIDTH=1.2m OPTION=[Kid,Study]"
  ));
  assert.deepEqual(diagnostics, []);
  const furniture = document.definitions.filter((definition) => definition.kind === "furniture");
  assert.deepEqual(furniture.map(({ options, group }) => [options, group]), [[["Couple"], "Use"], [["Kid"], "Use"], [["Kid", "Study"], undefined]]);
  assert.deepEqual(document.groups, [{ kind: "group", name: "Use", label: "Who sleeps here", pick: "ONE", defaults: ["Kid"], location: { line: 6, column: 1 } }]);
  assert.ok(!document.definitions.some((definition) => definition.kind === "group"));
});

test("OPTION is refused where it means nothing, and GROUP needs one OPTION", () => {
  const cases = [
    [plan("GRID LINES_X=[5m] LINES_Y=[4m] OPTION=Big"), "OPTION_NOT_ALLOWED", /GRID takes no OPTION: every option shares the grid/],
    [plan("GRID LINES_X=[5m] LINES_Y=[4m]", "STOREY NAME=Ground OPTION=Big"), "OPTION_NOT_ALLOWED", /STOREY takes no OPTION/],
    [plan("GRID LINES_X=[5m] LINES_Y=[4m]", "DEFAULT OUTER_THICKNESS=300mm OPTION=Thick"), "OPTION_NOT_ALLOWED", /DEFAULT takes no OPTION/],
    [plan("GROUP NAME=Use OPTION=Kid"), "OPTION_NOT_ALLOWED", /GROUP takes no OPTION/],
    [plan("GRID LINES_X=[5m] LINES_Y=[4m]", "GRIDLINE NAME=Bay X=2m OPTION=Big"), "OPTION_NOT_ALLOWED", /GRIDLINE takes no OPTION: every option shares the grid, named lines too/],
    [room("BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm GROUP=Use"), "MISSING_PARAMETER", /GROUP=Use names the group of the line's option: write OPTION=name with it/],
    [room("BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm OPTION=[Kid,Study] GROUP=Use"), "INVALID_PARAMETER", /GROUP names the group of each option in OPTION, in their order/],
    [room("BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm OPTION=[Kid,Kid]"), "INVALID_PARAMETER", /names Kid twice/],
    [room("BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm OPTION=Kid OPTION=Study"), "DUPLICATE_PARAMETER", /Duplicate parameter OPTION/],
    [room("BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm INFER DEPTH=2000mm OPTION=Kid"), "UNKNOWN_PARAMETER", /OPTION goes before INFER/],
    [plan("GROUP NAME=Use PICK=SOME"), "INVALID_PARAMETER", /PICK must be ONE, radio buttons/]
  ];
  for (const [source, code, message] of cases) {
    const { diagnostics } = parseAny(source);
    const found = diagnostics.find((diagnostic) => diagnostic.code === code);
    assert.ok(found, `${code} for ${source}`);
    assert.match(found.message, message);
  }
});

test("groups, their kinds and their defaults, in the order the plan first mentions them", () => {
  const setup = optionSetup(parseAny(example).document);
  assert.deepEqual(setup.diagnostics, []);
  assert.deepEqual(setup.groups, [
    { name: "Bedroom", label: "The bedroom", pick: "ONE", options: ["Couple", "Kid", "Guest"], defaults: ["Couple"] },
    { name: "Outside", label: "Outdoor spaces", pick: "ANY", options: ["Porch", "Back_terrace"], defaults: [] },
    { pick: "ANY", options: ["Porch_roof"], defaults: [] }
  ]);
  assert.deepEqual(defaultSelection(setup), ["Couple"]);
  // A radio button replaces its group's pick; a checkbox goes on and off; a selection is put in the plan's order.
  assert.deepEqual(pickOption(setup, ["Couple"], "Kid"), ["Kid"]);
  assert.deepEqual(pickOption(setup, ["Kid"], "Porch_roof"), ["Kid", "Porch_roof"]);
  assert.deepEqual(pickOption(setup, ["Kid", "Porch"], "Porch", false), ["Kid"]);
  assert.deepEqual(pickOption(setup, ["Kid"], "Kid", false), ["Kid"], "a radio button cannot be cleared");
  assert.deepEqual(normalizeSelection(setup, ["Porch", "Nowhere", "Guest", "Kid"]), ["Guest", "Porch"]);
  assert.deepEqual(normalizeSelection(setup, []), ["Couple"]);
});

test("DEFAULT picks a group's options when nobody chooses, and an option in no group is a checkbox", () => {
  const setup = optionSetup(parseAny(room(
    "GROUP NAME=Out PICK=ANY DEFAULT=[Back]",
    "TABLE WALL=Bed_TOP OFFSET=1m WIDTH=1m OPTION=Front GROUP=Out",
    "TABLE WALL=Bed_TOP OFFSET=3m WIDTH=1m OPTION=Back GROUP=Out",
    "DESK WALL=Bed_RIGHT OFFSET=0mm WIDTH=1.2m OPTION=Desk"
  )).document);
  assert.deepEqual(setup.groups.map(({ name, pick, defaults }) => [name, pick, defaults]), [["Out", "ANY", ["Back"]], [undefined, "ANY", []]]);
  assert.deepEqual(defaultSelection(setup), ["Back"]);
});

test("a selection keeps the lines it picks, where they were written", () => {
  const { document } = parseAny(example);
  const picked = applySelection(document, ["Kid", "Porch"]);
  const lines = picked.definitions.filter((definition) => definition.options).map(({ location, options }) => [location.line, options.join("+")]);
  assert.deepEqual(lines, [[31, "Kid"], [32, "Kid"], [38, "Porch"]]);
  assert.ok(picked.unpicked.some((definition) => definition.kind === "roof"), "the porch's roof needs Porch_roof too");
});

test("check resolves the defaults, then each set of options a line names, so every line is checked", () => {
  const { document } = parseAny(example);
  assert.deepEqual(checkedSelections(optionSetup(document), document), [["Couple"], ["Kid"], ["Guest"], ["Couple", "Porch"], ["Couple", "Back_terrace"], ["Couple", "Porch", "Porch_roof"]]);
  const resolved = resolvePlan(document);
  assert.deepEqual(resolved.diagnostics, []);
  assert.deepEqual(resolved.options.picked, ["Couple"]);
  assert.equal(resolved.terraces.length, 0, "the plan as it opens has no terraces");
  assert.equal(resolvePlan(document, [], { selection: ["Porch"] }).terraces[0].roof, undefined, "the porch alone has no roof");
  const all = resolvePlan(document, [], { selection: ["Guest", "Porch", "Back_terrace", "Porch_roof"] });
  assert.deepEqual(all.diagnostics, []);
  assert.deepEqual(all.terraces.map(({ name }) => name), ["Porch", "Back"]);
  assert.equal(all.terraces[0].roof?.type, "SHED", "the porch has its roof");
  assert.deepEqual(all.furniture.filter(({ room }) => room === "Bedroom").map(({ type }) => type), ["BED", "TV_STAND"]);
});

test("a problem only another selection has says which options it was found with", () => {
  const source = example.replace("ROOF OVER=Porch", "ROOF OVER=Stoop").replace("DESK WALL=Bedroom_RIGHT OFFSET=0mm WIDTH=1.2m", "DESK WALL=Bedroom_LEFT OFFSET=0mm WIDTH=1.2m");
  const resolved = resolve(source);
  const roof = resolved.diagnostics.find(({ code }) => code === "UNKNOWN_ROOF_TERRACE");
  assert.match(roof.message, /^With options Porch and Porch_roof picked: ROOF OVER=Stoop/);
  assert.deepEqual(roof.options, ["Porch", "Porch_roof"]);
  assert.equal(roof.severity, "error");
  const overlap = resolved.diagnostics.find(({ code }) => code === "FURNITURE_OVERLAP");
  assert.match(overlap.message, /^With option Kid picked: /);
  assert.deepEqual(overlap.options, ["Kid"]);
  // Read with one selection alone, the plan has only that selection's problems, unprefixed.
  const kid = resolve(source, { selection: ["Kid"] });
  assert.deepEqual(codes(kid.diagnostics), ["FURNITURE_OVERLAP"]);
  assert.equal(kid.diagnostics[0].options, undefined);
});

test("while the defaults have errors, the other selections add only their own errors", () => {
  const resolved = resolve(room(
    "BED WALL=Bed_TOP OFFSET=1m WIDTH=1.6m NIGHTSTANDS=BOTH OPTION=Couple GROUP=Use",
    "BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm OPTION=Kid GROUP=Use",
    "DOOR BETWEEN=[Bed,Nowhere] WIDTH=800mm"
  ));
  assert.ok(errors(resolved).length > 0);
  assert.ok(resolved.diagnostics.every((diagnostic) => !diagnostic.options || diagnostic.severity === "error"));
});

test("a grid line only some options stand on is used, in every selection", () => {
  for (const selection of [undefined, ["Kid"], ["Guest"], ["Couple", "Porch"], ["Couple", "Back_terrace"]]) {
    assert.deepEqual(codes(resolve(example, selection ? { selection } : {}).diagnostics), [], JSON.stringify(selection));
  }
  const unused = resolve(example.replace("LINES_Y=[2m,5.5m,9m,11.5m]", "LINES_Y=[2m,5.5m,9m,11.5m,13m]"));
  assert.deepEqual(codes(unused.diagnostics), ["UNUSED_GRID_LINE"]);
});

test("a GRIDLINE only some options stand on is used, and one no option uses is not", () => {
  const source = room(
    "GRIDLINE NAME=Spare X=2.5m",
    "GRIDLINE NAME=Nook Y=2m",
    "ROOM NAME=Bay TYPE=STORAGE X=[1,2] Y=[0,Nook] OPTION=Store",
    "DOOR BETWEEN=[Bed,Bay] WIDTH=800mm OPTION=Store"
  ).replace("GRID LINES_X=[5m]", "GRID LINES_X=[5m,7m]");
  for (const options of [{}, { selection: [] }, { selection: ["Store"] }]) {
    const found = resolve(source, options).diagnostics.filter(({ code }) => code === "UNUSED_GRID_LINE");
    assert.deepEqual(found.map(({ message }) => message.match(/line \w+/)?.[0]), ["line Spare"], JSON.stringify(options));
  }
});

test("the setup's errors and the warning for a group that cannot change", () => {
  const cases = [
    [room("GROUP NAME=Use", "GROUP NAME=Use PICK=ANY", "BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm OPTION=Kid GROUP=Use", "DESK WALL=Bed_RIGHT OFFSET=0mm WIDTH=1m OPTION=Study GROUP=Use"), "DUPLICATE_GROUP"],
    [room("GROUP NAME=Spare", "BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm OPTION=Kid"), "EMPTY_GROUP"],
    [room("BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm OPTION=Kid GROUP=Use", "DESK WALL=Bed_RIGHT OFFSET=0mm WIDTH=1m OPTION=Kid GROUP=Other"), "OPTION_GROUP"],
    [room("GROUP NAME=Use DEFAULT=Teen", "BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm OPTION=Kid GROUP=Use", "DESK WALL=Bed_RIGHT OFFSET=0mm WIDTH=1m OPTION=Study GROUP=Use"), "UNKNOWN_OPTION"],
    [room("GROUP NAME=Use DEFAULT=[Kid,Study]", "BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm OPTION=Kid GROUP=Use", "DESK WALL=Bed_RIGHT OFFSET=0mm WIDTH=1m OPTION=Study GROUP=Use"), "INVALID_PARAMETER"],
    [room("BED WALL=Bed_TOP OFFSET=1m WIDTH=900mm OPTION=Kid GROUP=Use", "DESK WALL=Bed_RIGHT OFFSET=0mm WIDTH=1m OPTION=Study GROUP=Use", "MIRROR WALL=Bed_LEFT OFFSET=2m WIDTH=500mm OPTION=[Kid,Study]"), "OPTIONS_EXCLUSIVE"]
  ];
  for (const [source, code] of cases) assert.ok(codes(errors(resolve(source))).includes(code), code);
  const always = resolve(room("WARDROBE WALL=Bed_TOP OFFSET=1m WIDTH=1.6m OPTION=Wardrobe GROUP=Storage"));
  const warning = always.diagnostics.find(({ code }) => code === "OPTION_ALWAYS_PICKED");
  assert.equal(warning.severity, "warning");
  assert.match(warning.message, /write GROUP NAME=Storage PICK=ANY so it can be switched off/);
});

test("infer writes each line's facts from a selection that picks it, and check holds INFER to the same", () => {
  const { document } = parseAny(example);
  const resolved = resolvePlan(document);
  const inferred = inferSource(example, document, resolved);
  assert.match(inferred, /TERRACE NAME=Porch X=\[1,2\] Y=\[0,1\] OPTION=Porch GROUP=Outside INFER INNER_DIMENSIONS=\[2m,2m\] AREA=4sqm ACCESS=\[Hall\]/);
  assert.match(inferred, /ROOM NAME=Hall .* ACCESS=\[OUTSIDE,Bedroom,Bath,Living\]/, "the hall's line is in the defaults, where its door leads outside");
  assert.deepEqual(resolve(inferred).diagnostics, []);
});

test("check --option holds INFER to the facts infer wrote, whichever options are picked", () => {
  const { document } = parseAny(example);
  const inferred = inferSource(example, document, resolvePlan(document));
  // With the porch, the hall's door leads onto it, but the hall's INFER holds the defaults' facts, as infer wrote them.
  for (const selection of [["Porch"], ["Kid"], ["Guest", "Porch", "Back_terrace", "Porch_roof"]]) {
    assert.deepEqual(resolve(inferred, { selection }).diagnostics, [], selection.join(", "));
  }
  // A wrong INFER is still found with any selection, held to the selection infer would have written it from.
  const wrong = inferred.replace("CONNECTS=[Hall,OUTSIDE]", "CONNECTS=[Hall,Bath]");
  assert.notEqual(wrong, inferred);
  for (const selection of [undefined, ["Kid"], ["Porch"]]) {
    const mismatches = resolve(wrong, selection && { selection }).diagnostics.filter(({ code }) => code === "INFER_MISMATCH");
    assert.deepEqual(mismatches.map(({ message }) => message), ['DOOR on Hall_BOTTOM: "inferred" says CONNECTS=[Hall,Bath], but the compiler computes [Hall,OUTSIDE]. Run plandl infer to write it again, or remove it.'], String(selection));
  }
});

test("orient turns the lines of every option, and keeps OPTION and GROUP", () => {
  const turned = orientSource(example, 1);
  assert.notEqual(turned, example);
  assert.match(turned, /TERRACE NAME=Porch X=\[0,1\] Y=\[\d,\d\] OPTION=Porch GROUP=Outside/);
  assert.match(turned, /^GROUP NAME=Outside LABEL="Outdoor spaces" PICK=ANY$/m);
  assert.deepEqual(resolve(turned).diagnostics, []);
});

test("the CLI picks options with --option and clears a checkbox with --no-option", () => {
  const directory = mkdtempSync(join(tmpdir(), "plandl-options-"));
  const file = join(directory, "options.plandl.json");
  writeFileSync(file, exampleJson);
  const run = (...args) => execFileSync(process.execPath, [cli, ...args], { encoding: "utf8", stdio: "pipe" });
  const described = (...args) => JSON.parse(run("describe", file, ...args));
  assert.deepEqual(described().options.picked, ["Couple"]);
  assert.deepEqual(described("--option", "Kid", "--option", "Porch").options.picked, ["Kid", "Porch"]);
  assert.deepEqual(described("--option", "Porch", "--no-option", "Porch").options.picked, ["Couple"]);
  const fails = (...args) => {
    try {
      run(...args);
    } catch (error) {
      return { status: error.status, stderr: error.stderr };
    }
    assert.fail("expected a failure");
  };
  assert.deepEqual(fails("check", file, "--option", "Nowhere"), { status: 2, stderr: "plandl: --option needs one of the plan's options: Couple, Kid, Guest, Porch, Back_terrace, Porch_roof.\n" });
  assert.match(fails("check", file, "--no-option", "Kid").stderr, /Kid is one of group Bedroom's radio buttons/);
});

test("an option that only keys with two pairs name keeps its group", () => {
  const building = (group) => JSON.stringify({ version: "1.0", "plan:House": {
    grid: { lines_x: [4000], lines_y: [2000, 6000] },
    ...group,
    "room:Living": { x: [0, 1], y: [1, 2], door: { wall: "bottom", offset: 2000, width: 1000 } },
    "terrace:Porch:Outside:Porch": { x: [0, 1], y: [0, 1] },
    "roof:1:Outside:Porch:Outside:Porch_roof": { over: "Porch" }
  } });
  const { document, diagnostics } = parseAny(building({ "group:Outside": { pick: "any", default: ["Porch", "Porch_roof"] } }));
  assert.deepEqual(errors({ diagnostics }), []);
  const setup = optionSetup(document);
  assert.deepEqual(setup.diagnostics, []);
  assert.deepEqual(setup.groups.map(({ name, pick, options, defaults }) => ({ name, pick, options, defaults })), [
    { name: "Outside", pick: "ANY", options: ["Porch", "Porch_roof"], defaults: ["Porch", "Porch_roof"] }
  ]);
});
