import assert from "node:assert/strict";
import test from "node:test";
import { applyPatch, formatPlan, inferPlan, orientPlan, parsePlan, planSchema, resolvePlan, resolveSource, validatePlan } from "@plandl/core";
import { linesToJson, resolveLines } from "@plandl/core/internal";
import { PLACED, UNPLACED } from "./fixtures-issues.mjs";

// A living room and a bedroom, the door between them the building's, a bed and a window on the bedroom's walls.
const HOUSE = {
  version: "1.0",
  "building:House": {
    grid: { lines_x: ["4m", "7.5m"], lines_y: ["4m"] },
    "room:Living": { x: [0, 1], y: [0, 1], "window:1": { wall: "bottom", offset: "1m", width: "1.2m" } },
    "room:Bedroom": { type: "bedroom", x: [1, 2], y: [0, 1], "bed:1": { wall: "top", offset: "1m", width: "1400mm" }, "window:1": { wall: "right", offset: "1m", width: "1.2m" } },
    "door:outside-Living": { between: ["outside", "Living"], side: "left", width: "900mm" },
    "door:Living-Bedroom": { between: ["Living", "Bedroom"], width: "800mm" }
  }
};
const house = (change = (json) => json) => formatPlan(change(structuredClone(HOUSE)));
const codes = (diagnostics) => diagnostics.map((diagnostic) => diagnostic.code);
const check = (source) => {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics).diagnostics;
};

test("a plan is JSON: the line syntax before 1.0 is not read, and says so", () => {
  const [error] = parsePlan("VERSION 1.0\nGRID LINES_X=[4m] LINES_Y=[4m]\n").diagnostics;
  assert.equal(error.code, "NOT_JSON");
  assert.match(error.message, /"building:House"/);
  // Nothing about the grid: the compiler did not read it.
  assert.deepEqual(codes(check("GRID LINES_X=[4m]")), ["NOT_JSON"]);
});

test("JSON's own errors are at their line and column, and a key written twice is one", () => {
  const [syntax] = parsePlan('{\n  "version":"1.0",\n  "building:House":{"grid":{}\n').diagnostics;
  assert.equal(syntax.code, "JSON_SYNTAX");
  assert.equal(syntax.location.line, 4);
  const text = house().replace('"room:Bedroom"', '"room:Living"');
  const duplicate = parsePlan(text).diagnostics.find((diagnostic) => diagnostic.code === "DUPLICATE_KEY");
  assert.equal(duplicate.location.pointer, "/building:House/room:Living");
  assert.equal(duplicate.location.line, text.split("\n").findLastIndex((line) => line.includes('"room:Living"')) + 1);
  assert.match(duplicate.message, /written twice/);
});

test("the schema refuses a parameter a kind does not take, and a wall that is no side", () => {
  const typo = check(house((json) => ((json["building:House"]["room:Living"]["window:1"].wdth = "1m"), json)));
  assert.deepEqual(codes(typo), ["SCHEMA"]);
  assert.equal(typo[0].location.pointer, "/building:House/room:Living/window:1/wdth");
  const side = check(house((json) => ((json["building:House"]["room:Living"]["window:1"].wall = "botom"), json)));
  assert.deepEqual(codes(side), ["SCHEMA"]);
  assert.match(side[0].message, /"botom" is not one of top, bottom, left, right, diagonal/);
});

test("a door between two rooms is the building's: written in a room it is refused, with where it goes", () => {
  const [error] = check(
    house((json) => {
      const door = json["building:House"]["door:Living-Bedroom"];
      delete json["building:House"]["door:Living-Bedroom"];
      json["building:House"]["room:Living"]["door:Living-Bedroom"] = door;
      return json;
    })
  );
  assert.equal(error.code, "DOOR_IN_ROOM");
  assert.match(error.message, /move it to \/building:House\/door:Living-Bedroom/);
});

test("an option's key names its group, the same group wherever it is", () => {
  const options = (json) => {
    json["building:House"]["group:Bed"] = { label: "The bed" };
    json["building:House"]["room:Bedroom"]["bed:1:Bed:Double"] = json["building:House"]["room:Bedroom"]["bed:1"];
    json["building:House"]["room:Bedroom"]["bed:2:Bed:Twin"] = { wall: "top", offset: "200mm", width: "900mm" };
    delete json["building:House"]["room:Bedroom"]["bed:1"];
    return json;
  };
  assert.deepEqual(codes(check(house(options))), []);
  const wrong = check(house((json) => ((options(json)["building:House"]["room:Living"]["sofa:1:Furniture:Twin"] = { wall: "top", offset: "1m" }), json)));
  assert.deepEqual(codes(wrong), ["OPTION_GROUP"]);
  assert.match(wrong[0].message, /Option Twin is in group (Bed|Furniture) \(\/building:House\/room:\w+\/\w+:\d:\w+:Twin\), so a key names it/);
  const odd = check(house((json) => ((json["building:House"]["room:Living"]["sofa:1:Twin"] = { wall: "top", offset: "1m" }), json)));
  assert.equal(codes(odd)[0], "OPTION_GROUP");
});

test("a plan holds one building, or a plot that places its buildings in its spots", () => {
  assert.deepEqual(codes(check('{"version":"1.0"}')), ["NO_BUILDING"]);
  const two = house((json) => ((json["building:Shed"] = structuredClone(json["building:House"])), json));
  assert.deepEqual(codes(check(two)), ["SEVERAL_BUILDINGS"]);
  const plot = house((json) => ({
    version: "1.0",
    "plot:Lot": { points: [["0m", "0m"], ["20m", "0m"], ["20m", "20m"], ["0m", "20m"]], "fence:1": { edge: 1, beyond: "road" }, "spot:Home": { building: "House", at: ["6m", "6m"] } },
    "building:House": json["building:House"]
  }));
  const { plan } = resolveSource(plot);
  assert.equal(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error").length, 0, plan.diagnostics.map((diagnostic) => diagnostic.message).join("\n"));
  const unknown = check(plot.replace('"building":"House"', '"building":"Hose"'));
  assert.ok(unknown.some((diagnostic) => diagnostic.code === "UNKNOWN_PLAN" && /no "building:Hose"/.test(diagnostic.message)));
});

test("a diagnostic is at the object it is about, its key's line, and its fix is JSON", () => {
  // The bedroom 2.4m across: the bed, 1m from its corner, does not fit on its top wall.
  const source = house((json) => ((json["building:House"].grid.lines_x[1] = "6.4m"), json));
  const [bed] = check(source);
  assert.equal(bed.code, "FURNITURE_OUTSIDE_WALL");
  assert.equal(bed.location.pointer, "/building:House/room:Bedroom/bed:1");
  assert.equal(source.split("\n")[bed.location.line - 1].slice(bed.location.column - 1, bed.location.column + 6), '"bed:1"');
  assert.match(bed.message, /does not fit on Bedroom\.top at "offset" 1m\. Bedroom\.top is 2300mm long: make "offset" at most 900mm\./);
});

test("every warning's message is written in JSON, and the plans give the codes they gave as lines", () => {
  const LINE = /\b[A-Z][A-Z_]{2,}=|\b(ROOM|DOOR|WINDOW|OPENING|STAIR|GRID|STOREY|BED|SOFA|BUILDING|PLAN) [A-Z]/;
  for (const [code, text] of [...Object.entries(PLACED), ...Object.entries(UNPLACED)]) {
    if (typeof text !== "string") continue;
    const before = codes(resolveLines(text).plan.diagnostics).sort();
    const after = resolveSource(formatPlan(linesToJson(text))).plan.diagnostics;
    assert.deepEqual(codes(after).filter((each) => each !== "MISSING_VERSION").sort(), before.filter((each) => each !== "MISSING_VERSION"), code);
    for (const diagnostic of after) assert.doesNotMatch(diagnostic.message, LINE, `${code}: ${diagnostic.message}`);
  }
});

test("infer writes each object's computed values in its inferred, and check holds the plan to them", () => {
  const { source } = inferPlan(house());
  const json = JSON.parse(source);
  assert.ok(json["building:House"]["room:Living"].inferred.area);
  assert.deepEqual(codes(check(source)), []);
  // A wrong area is a mismatch at the room.
  json["building:House"]["room:Living"].inferred.area = "99sqm";
  const [mismatch] = check(formatPlan(json));
  assert.equal(mismatch.code, "INFER_MISMATCH");
  assert.equal(mismatch.location.pointer, "/building:House/room:Living");
  assert.match(mismatch.message, /"inferred":\{"area":"99sqm"\}, but the compiler computes 15\.21sqm/);
});

test("orient turns a plan and keeps its names, notes and keys", () => {
  const source = house((json) => ((json["building:House"]["room:Living"].note = "Morning sun"), json));
  const turned = JSON.parse(orientPlan(source, 1));
  assert.deepEqual(Object.keys(turned["building:House"]), Object.keys(JSON.parse(source)["building:House"]));
  assert.equal(turned["building:House"]["room:Living"].note, "Morning sun");
  assert.equal(turned["building:House"]["room:Bedroom"]["bed:1"].wall, "right");
  assert.deepEqual(codes(check(formatPlan(turned))), codes(check(source)));
});

test("a Merge Patch changes a plan, and says what it added, changed and removed", () => {
  const result = applyPatch(house(), JSON.stringify({ "building:House": { "room:Living": { "sofa:1": { wall: "left", offset: "1m" }, "window:1": { width: "1.5m" } }, "door:Living-Bedroom": null } }));
  assert.deepEqual(result.changes, [
    { change: "changed", pointer: "/building:House/room:Living/window:1", fields: ["width"] },
    { change: "added", pointer: "/building:House/room:Living/sofa:1" },
    { change: "removed", pointer: "/building:House/door:Living-Bedroom" }
  ]);
  assert.equal(JSON.parse(result.source)["building:House"]["room:Living"]["window:1"].width, "1.5m");
  assert.equal(applyPatch(house(), "[1]").diagnostics[0].code, "NOT_A_PATCH");
});

test("plans are written with no space after a comma or colon, an element with no parts on one line", () => {
  const source = house();
  assert.doesNotMatch(source, /": |, /);
  assert.match(source, /^ {4}"door:Living-Bedroom":\{"between":\["Living","Bedroom"\],"width":"800mm"\}$/m);
  assert.equal(formatPlan(JSON.parse(source)), source);
  assert.match(formatPlan(HOUSE, { spaced: true }), /"version": "1.0"/);
});

test("the schema is JSON Schema, and a plan that checks is valid by it", () => {
  const schema = planSchema();
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.deepEqual(validatePlan(HOUSE), []);
  assert.equal(validatePlan({ ...HOUSE, "house:A": {} })[0].pointer, "/house:A");
});
