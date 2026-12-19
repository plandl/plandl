// node --test modules/core/test/*.test.mjs (after npm run build) — changesets: DELETE, REPLACE and APPEND.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { applyChanges, isChangeset } from "@plandl/core";
import { CORE_EXAMPLE, parsePlan, resolvePlan, specSection } from "@plandl/core/internal";

const storeys = readFileSync("examples/storeys.plandl", "utf8");
const lines = (text) => text.split("\n");
const errorsOf = (source) => {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics).diagnostics.filter((diagnostic) => diagnostic.severity === "error");
};
const apply = (base, ...changes) => applyChanges(base, changes.join("\n"));
const codes = (result) => result.diagnostics.map((diagnostic) => `${diagnostic.code}@${diagnostic.location.line}`);

test("DELETE removes the one line its command and parameters pick out, and keeps every other line as written", () => {
  const result = apply(CORE_EXAMPLE, "DELETE TV_STAND IN=Living");
  assert.deepEqual(result.diagnostics, []);
  assert.deepEqual(result.removed, [19]);
  assert.equal(result.source, CORE_EXAMPLE.replace("TV_STAND WALL=Living_RIGHT OFFSET=1.4m WIDTH=1.4m\n", ""));
  assert.deepEqual(errorsOf(result.source), []);
});

test("lengths match in any unit, and BETWEEN in either order", () => {
  assert.deepEqual(apply(CORE_EXAMPLE, "DELETE BED WALL=Bedroom_LEFT OFFSET=0.65m").removed, [16]);
  assert.deepEqual(apply(CORE_EXAMPLE, "DELETE DOOR BETWEEN=[Bath,Hall]").removed, [10]);
  assert.deepEqual(apply(CORE_EXAMPLE, "DELETE WINDOW WALL=Kitchen_RIGHT OFFSET=100cm WIDTH=1000").removed, [15]);
});

test("REPLACE puts the lines after it where the line it picks out was", () => {
  const result = apply(CORE_EXAMPLE, "REPLACE DOOR BETWEEN=[Hall,Bath]", "DOOR BETWEEN=[Hall,Bath] WIDTH=900mm AT=END");
  assert.deepEqual(result.diagnostics, []);
  assert.equal(lines(result.source)[9], "DOOR BETWEEN=[Hall,Bath] WIDTH=900mm AT=END");
  assert.deepEqual(result.added, [{ line: 10, from: 2 }]);
  assert.equal(lines(result.source).length, lines(CORE_EXAMPLE).length);
});

test("a plan line with no APPEND goes after the last line about the room it names", () => {
  const result = apply(CORE_EXAMPLE, "ARMCHAIR WALL=Bedroom_BOTTOM OFFSET=1m WIDTH=800mm");
  assert.deepEqual(result.diagnostics, []);
  const at = lines(result.source).indexOf("ARMCHAIR WALL=Bedroom_BOTTOM OFFSET=1m WIDTH=800mm");
  assert.equal(lines(result.source)[at - 1], "WARDROBE WALL=Bedroom_RIGHT OFFSET=0mm WIDTH=1.6m");
});

test("on a plan with storeys, a line goes on the storey of the room it names, or where APPEND says", () => {
  const upper = lines(storeys).indexOf("STOREY NAME=Upper LABEL=\"First floor\" HEIGHT=2.8m");
  const result = apply(storeys, "DESK WALL=Bedroom_BOTTOM OFFSET=2m WIDTH=1m", "ARMCHAIR WALL=Living_LEFT OFFSET=3.4m WIDTH=800mm");
  assert.deepEqual(result.diagnostics, []);
  const out = lines(result.source);
  assert.ok(out.indexOf("DESK WALL=Bedroom_BOTTOM OFFSET=2m WIDTH=1m") > upper);
  assert.ok(out.indexOf("ARMCHAIR WALL=Living_LEFT OFFSET=3.4m WIDTH=800mm") < upper);
  assert.deepEqual(errorsOf(result.source), []);

  const appended = apply(storeys, "APPEND IN=Upper", "ROOM NAME=Den X=[3,4] Y=[2,3]");
  assert.deepEqual(appended.diagnostics, []);
  const den = lines(appended.source).indexOf("ROOM NAME=Den X=[3,4] Y=[2,3]");
  assert.equal(lines(appended.source)[den - 1], "TOILET WALL=Bath_TOP OFFSET=2.4m WIDTH=500mm");

  const unplaced = apply(storeys, "ROOM NAME=Den X=[3,4] Y=[2,3]");
  assert.deepEqual(codes(unplaced), ["CHANGE_WHERE@1"]);
  assert.match(unplaced.diagnostics[0].message, /APPEND IN=<storey>.*Ground, Upper/);
});

test("a line naming a room the changeset adds goes with that room", () => {
  const result = apply(storeys, "APPEND IN=Upper", "ROOM NAME=Den X=[3,4] Y=[2,3]", "DELETE WINDOW WALL=Bath_RIGHT", "DOOR BETWEEN=[Bath,Den] WIDTH=700mm");
  assert.deepEqual(result.diagnostics, []);
  const out = lines(result.source);
  assert.equal(out[out.indexOf("ROOM NAME=Den X=[3,4] Y=[2,3]") + 1], "DOOR BETWEEN=[Bath,Den] WIDTH=700mm");
});

test("APPEND IN=<room> adds after the room's last line; IN takes in the rooms it merges", () => {
  const result = apply(storeys, "APPEND IN=Kitchen", "DISHWASHER WALL=Kitchen_RIGHT OFFSET=2.7m WIDTH=600mm");
  const out = lines(result.source);
  assert.equal(out[out.indexOf("DISHWASHER WALL=Kitchen_RIGHT OFFSET=2.7m WIDTH=600mm") - 1], "FRIDGE WALL=Kitchen_RIGHT OFFSET=2m WIDTH=700mm");
  // Living merges Front: a door into Front is in the living room.
  assert.deepEqual(apply(storeys, "DELETE DOOR IN=Living").removed, [16]);
});

test("DELETE STOREY removes the storey and every line on it", () => {
  const result = apply(storeys, "DELETE STOREY NAME=Upper", "DELETE STAIR");
  assert.deepEqual(result.diagnostics, []);
  assert.ok(!result.source.includes("STOREY NAME=Upper"));
  assert.ok(!result.source.includes("Landing"));
  assert.ok(result.source.includes("FRIDGE WALL=Kitchen_RIGHT"));
});

test("a DELETE that picks out several lines says which parameters tell them apart", () => {
  const result = apply(storeys, "DELETE WINDOW IN=Bedroom");
  assert.deepEqual(codes(result), ["CHANGE_AMBIGUOUS@1"]);
  assert.equal(result.source, undefined);
  assert.match(result.diagnostics[0].message, /line 48 \(WINDOW WALL=Bedroom_LEFT OFFSET=1\.2m WIDTH=1\.4m\), line 49/);
  assert.match(result.diagnostics[0].message, /such as DELETE WINDOW IN=Bedroom WALL=Bedroom_LEFT for line 48/);
});

test("a DELETE that picks out nothing lists the lines it might have meant", () => {
  const missing = apply(CORE_EXAMPLE, "DELETE SINK IN=Bath WIDTH=800mm");
  assert.deepEqual(codes(missing), ["CHANGE_NOT_FOUND@1"]);
  assert.match(missing.diagnostics[0].message, /Its SINK lines in Bath: line 24 \(SINK WALL=Bath_RIGHT OFFSET=1\.2m WIDTH=600mm\)/);
  assert.match(apply(CORE_EXAMPLE, "DELETE TABLE").diagnostics[0].message, /the plan has no TABLE line/);
  assert.match(apply(CORE_EXAMPLE, "DELETE BED IN=Bedrom").diagnostics[0].message, /IN=Bedrom names no storey, room or plot of the plan\. Did you mean Bedroom\?/);
  assert.match(apply(CORE_EXAMPLE, "DELETE COUCH IN=Living").diagnostics[0].message, /COUCH is not a command/);
});

test("the changes apply all or not at all, each error at the changeset's own line", () => {
  const result = apply(CORE_EXAMPLE,
    "# a comment",
    "DELETE TV_STAND",
    "REPLACE BED",
    "APPEND IN=Living",
    "ARMCHAIR WALL=Living_TOP OFFSET=1m",
    "DELETE TV_STAND",
    "VERSION 1.0");
  assert.equal(result.source, undefined);
  assert.deepEqual(result.added, []);
  assert.deepEqual(result.removed, []);
  assert.deepEqual(codes(result), ["CHANGE_EMPTY@3", "MISSING_PARAMETER@5", "INVALID_PARAMETER@5", "CHANGE_CONFLICT@6", "CHANGE_SYNTAX@7"]);
  assert.deepEqual(codes(apply(CORE_EXAMPLE, "APPEND IN=Living")), ["CHANGE_EMPTY@1"]);
  assert.deepEqual(codes(apply(CORE_EXAMPLE, "", "# nothing")), ["CHANGE_EMPTY@1"]);
});

test("comments and line endings are kept, and an added line keeps its comment", () => {
  const crlf = storeys.replace(/\n/g, "\r\n");
  const result = applyChanges(crlf, "DELETE TOILET\r\nAPPEND IN=Ground\r\nARMCHAIR WALL=Kitchen_TOP OFFSET=0mm WIDTH=800mm # by the window\r\n");
  assert.deepEqual(result.diagnostics, []);
  assert.ok(!result.source.replace(/\r\n/g, "").includes("\n"));
  assert.ok(result.source.includes("# Each STOREY starts a floor"));
  assert.ok(result.source.includes("ARMCHAIR WALL=Kitchen_TOP OFFSET=0mm WIDTH=800mm # by the window\r\n"));
});

test("isChangeset tells a changeset from a plan", () => {
  assert.equal(isChangeset(CORE_EXAMPLE), false);
  assert.equal(isChangeset("# move the bed\nDELETE BED IN=Bedroom\n"), true);
  assert.equal(isChangeset("  APPEND IN=Upper"), true);
  assert.equal(isChangeset("ROOM NAME=Deleted X=[0,1] Y=[0,1]"), false);
});

const cli = new URL("../../cli/dist/cli.js", import.meta.url).pathname;
const run = (args, input) => spawnSync(process.execPath, [cli, ...args], { input, encoding: "utf8" });

test("plandl apply prints the changed plan, and refuses one with errors unless --force", () => {
  const applied = run(["apply", "examples/storeys.plandl", "-"], "DELETE SOFA IN=Living\nARMCHAIR WALL=Living_LEFT OFFSET=3.4m WIDTH=800mm\n");
  assert.equal(applied.status, 0, applied.stderr);
  assert.ok(applied.stdout.includes("ARMCHAIR WALL=Living_LEFT") && !applied.stdout.includes("SOFA WALL"));

  const broken = run(["apply", "examples/storeys.plandl", "-"], "APPEND IN=Upper\nARMCHAIR WALL=Living_LEFT OFFSET=3.4m WIDTH=800mm\n");
  assert.equal(broken.status, 1);
  assert.equal(broken.stdout, "");
  assert.match(broken.stderr, /^<stdin>:2:1: error WRONG_STOREY /m);
  assert.match(broken.stderr, /not applied to examples\/storeys\.plandl/);
  assert.equal(run(["apply", "examples/storeys.plandl", "-", "--force"], "APPEND IN=Upper\nARMCHAIR WALL=Living_LEFT OFFSET=3.4m WIDTH=800mm\n").stdout.includes("ARMCHAIR"), true);

  const wrong = run(["apply", "examples/storeys.plandl", "-"], "DELETE WINDOW IN=Bedroom\n");
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /^<stdin>: not applied, 1 error; nothing was changed\n<stdin>:1:1: error CHANGE_AMBIGUOUS /);
});

test("--changes checks the changed plan, naming the plan's lines and the changeset's", () => {
  const checked = run(["check", "examples/storeys.plandl", "--changes", "-", "--json"], "DELETE DESK IN=Study\nAPPEND IN=Upper\nBED WALL=Study_TOP OFFSET=0mm WIDTH=900mm\n");
  const report = JSON.parse(checked.stdout);
  assert.equal(report.valid, true);
  assert.ok(report.diagnostics.some((diagnostic) => diagnostic.file === "<stdin>" && diagnostic.location.line === 3));
  const missing = run(["check", "examples/storeys.plandl", "--changes"]);
  assert.equal(missing.status, 2);
});

test("the guide's example changeset applies to the core's example, which stays without warnings", () => {
  const example = specSection("changes").text.split("For example:\n")[1];
  const result = applyChanges(CORE_EXAMPLE, example);
  assert.deepEqual(result.diagnostics, []);
  const parsed = parsePlan(result.source);
  assert.deepEqual(resolvePlan(parsed.document, parsed.diagnostics).diagnostics, []);
  assert.deepEqual(result.removed, [10, 18]);
  assert.equal(result.added.length, 4);
});

// A grid with a named line: rooms meet on Mid, which GRIDLINE adds without renumbering GRID's lines.
const named = ["VERSION 1.0", "GRID LINES_X=[4m,8m] LINES_Y=[3m]", "GRIDLINE NAME=Mid X=6m", "ROOM NAME=Left X=[0,Mid] Y=[0,1]",
  "ROOM NAME=Right X=[Mid,2] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Left] SIDE=BOTTOM WIDTH=900mm", "DOOR BETWEEN=[Left,Right] WIDTH=800mm", ""].join("\n");

test("GRIDLINE lines are picked by NAME, and added after the grid's lines, above the first STOREY", () => {
  const moved = apply(named, "REPLACE GRIDLINE NAME=Mid", "GRIDLINE NAME=Mid X=5.5m");
  assert.deepEqual(moved.diagnostics, []);
  assert.equal(lines(moved.source)[2], "GRIDLINE NAME=Mid X=5.5m");
  assert.deepEqual(errorsOf(moved.source), []);

  const added = apply(named, "GRIDLINE NAME=Back Y=-1m FROM=1");
  assert.equal(lines(added.source)[3], "GRIDLINE NAME=Back Y=-1m FROM=1");
  const ambiguous = apply(added.source, "DELETE GRIDLINE");
  assert.deepEqual(codes(ambiguous), ["CHANGE_AMBIGUOUS@1"]);
  assert.match(ambiguous.diagnostics[0].message, /such as DELETE GRIDLINE NAME=Mid for line 3/);
  assert.deepEqual(apply(added.source, "DELETE GRIDLINE NAME=Back").removed, [4]);

  const upper = lines(storeys).findIndex((line) => line.startsWith("STOREY"));
  const placed = apply(storeys, "GRIDLINE NAME=Mid X=6m");
  assert.equal(lines(placed.source).indexOf("GRIDLINE NAME=Mid X=6m"), 3);
  assert.ok(upper > 3);
});

test("an X or Y that names a grid line matches the name, and an index its index", () => {
  assert.deepEqual(apply(named, "DELETE ROOM X=[Mid,2]").removed, [5]);
  assert.deepEqual(apply(named, "DELETE ROOM X=[0,Mid] Y=[0,1.0]").removed, [4]);
  assert.deepEqual(codes(apply(named, "DELETE ROOM X=[1,2]")), ["CHANGE_NOT_FOUND@1"]);
  const widened = apply(named, "REPLACE ROOM NAME=Right", "ROOM NAME=Right TYPE=LIVING X=[Mid,2] Y=[0,1]");
  assert.deepEqual(widened.diagnostics, []);
  assert.deepEqual(errorsOf(widened.source), []);
});

const optioned = readFileSync("examples/options.plandl", "utf8");

test("OPTION tells an option's line from the others', and a line added for an option goes with its lines", () => {
  const ambiguous = apply(optioned, "DELETE BED IN=Bedroom");
  assert.deepEqual(codes(ambiguous), ["CHANGE_AMBIGUOUS@1"]);
  assert.match(ambiguous.diagnostics[0].message, /such as DELETE BED IN=Bedroom OPTION=Couple for line 29/);
  assert.deepEqual(apply(optioned, "DELETE BED IN=Bedroom OPTION=Kid").removed, [31]);

  const added = apply(optioned, "ARMCHAIR WALL=Bedroom_RIGHT OFFSET=1.3m WIDTH=800mm OPTION=Kid");
  assert.deepEqual(added.diagnostics, []);
  assert.equal(lines(added.source)[32], "ARMCHAIR WALL=Bedroom_RIGHT OFFSET=1.3m WIDTH=800mm OPTION=Kid");
  assert.deepEqual(errorsOf(added.source), []);
});

test("GROUP lines are picked by NAME, and a new group and its options can be added", () => {
  assert.deepEqual(apply(optioned, "DELETE GROUP NAME=Outside").removed, [37]);
  const result = apply(optioned, "GROUP NAME=Extras PICK=ANY", "DISHWASHER WALL=Kitchen_TOP OFFSET=1.1m WIDTH=600mm OPTION=Dishwasher GROUP=Extras");
  assert.deepEqual(result.diagnostics, []);
  const out = lines(result.source);
  assert.equal(out[out.indexOf("FRIDGE WALL=Kitchen_RIGHT OFFSET=0mm WIDTH=600mm") + 1], "DISHWASHER WALL=Kitchen_TOP OFFSET=1.1m WIDTH=600mm OPTION=Dishwasher GROUP=Extras");
  assert.ok(out.includes("GROUP NAME=Extras PICK=ANY"));
  assert.deepEqual(errorsOf(result.source), []);
});

test("--changes and --option work together: the option may be one the changeset adds", () => {
  const changes = "DELETE DESK OPTION=Kid\nDISHWASHER WALL=Kitchen_TOP OFFSET=1.1m WIDTH=600mm OPTION=Dishwasher\n";
  const checked = run(["check", "examples/options.plandl", "--changes", "-", "--option", "Kid", "--option", "Dishwasher", "--quiet"], changes);
  assert.equal(checked.status, 0, checked.stderr);
  const unknown = run(["check", "examples/options.plandl", "--changes", "-", "--option", "Desk"], changes);
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /--option needs one of the plan's options: .*Dishwasher/);
});

test("a DELETE or REPLACE with no command, or a bare word after it, says how to write it, at that word", () => {
  const bare = apply(CORE_EXAMPLE, "DELETE");
  assert.deepEqual(codes(bare), ["CHANGE_SYNTAX@1"]);
  assert.match(bare.diagnostics[0].message, /^DELETE needs the command of the line to delete, then parameters that pick it out, such as DELETE SOFA IN=Living/);
  assert.match(apply(CORE_EXAMPLE, "REPLACE").diagnostics[0].message, /^REPLACE needs the command of the line to replace/);
  const word = apply(CORE_EXAMPLE, "DELETE BED Bedroom");
  assert.deepEqual(word.diagnostics.map(({ code, location }) => [code, location]), [["CHANGE_SYNTAX", { line: 1, column: 12 }]]);
  assert.match(word.diagnostics[0].message, /^DELETE takes one command, then the parameters that pick out its line: write Bedroom as KEY=value, as in DELETE BED NAME=Bedroom\./);
  assert.equal(word.source, undefined);
});

test("on a DELETE, the parameters after INFER are left out, and a parameter given twice is an error", () => {
  // INFER's values are what the compiler worked out: they do not pick a line out.
  assert.deepEqual(apply(CORE_EXAMPLE, "DELETE BED IN=Bedroom INFER DEPTH=1m AREA=99sqm").removed, [16]);
  assert.deepEqual(apply(CORE_EXAMPLE, "DELETE BED IN=Bedroom INFER IN=Living").removed, [16]);
  const twice = apply(CORE_EXAMPLE, "DELETE BED IN=Bedroom IN=Living");
  assert.deepEqual(twice.diagnostics.map(({ code, location }) => [code, location]), [["DUPLICATE_PARAMETER", { line: 1, column: 23 }]]);
  assert.equal(twice.source, undefined);
  assert.deepEqual(codes(apply(CORE_EXAMPLE, "DELETE BED IN=")), ["EXPECTED_VALUE@1"]);
});
