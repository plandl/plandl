import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { planFinder } from "@plandl/cli";
import { applyPatch, formatPlan, inferPlan, orientPlan, parsePlan, planSchema, resolvePlan, resolveSource, validatePlan } from "@plandl/core";
import { linesToJson, placementOptions, resolveLines } from "@plandl/core/internal";
import { PLACED, UNPLACED } from "./fixtures-issues.mjs";

// A living room and a bedroom, the door between them the plan's, a bed and a window on the bedroom's walls.
const HOUSE = {
  version: "1.0",
  "plan:House": {
    grid: { lines_x: [4000, 7500], lines_y: [4000] },
    "room:Living": { x: [0, 1], y: [0, 1], "window:1": { wall: "bottom", offset: 1000, width: 1200 } },
    "room:Bedroom": { type: "bedroom", x: [1, 2], y: [0, 1], "bed:1": { wall: "top", offset: 1000, width: 1400 }, "window:1": { wall: "right", offset: 1000, width: 1200 } },
    "door:outside-Living": { between: ["outside", "Living"], side: "left", width: 900 },
    "door:Living-Bedroom": { between: ["Living", "Bedroom"], width: 800 }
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
  assert.match(error.message, /"plan:House"/);
  // Nothing about the grid: the compiler did not read it.
  assert.deepEqual(codes(check("GRID LINES_X=[4m]")), ["NOT_JSON"]);
});

test("JSON's own errors are at their line and column, and a key written twice is one", () => {
  const [syntax] = parsePlan('{\n  "version":"1.0",\n  "plan:House":{"grid":{}\n').diagnostics;
  assert.equal(syntax.code, "JSON_SYNTAX");
  assert.equal(syntax.location.line, 4);
  const text = house().replace('"room:Bedroom"', '"room:Living"');
  const duplicate = parsePlan(text).diagnostics.find((diagnostic) => diagnostic.code === "DUPLICATE_KEY");
  assert.equal(duplicate.location.pointer, "/plan:House/room:Living");
  assert.equal(duplicate.location.line, text.split("\n").findLastIndex((line) => line.includes('"room:Living"')) + 1);
  assert.match(duplicate.message, /written twice/);
});

test("the schema refuses a parameter a kind does not take, and a wall that is no side", () => {
  const typo = check(house((json) => ((json["plan:House"]["room:Living"]["window:1"].wdth = 1000), json)));
  assert.deepEqual(codes(typo), ["SCHEMA"]);
  assert.equal(typo[0].location.pointer, "/plan:House/room:Living/window:1/wdth");
  const side = check(house((json) => ((json["plan:House"]["room:Living"]["window:1"].wall = "botom"), json)));
  assert.deepEqual(codes(side), ["SCHEMA"]);
  assert.match(side[0].message, /"botom" is not one of top, bottom, left, right, diagonal/);
});

test("a door between two rooms is the plan's: written in a room it is refused, with where it goes", () => {
  const [error] = check(
    house((json) => {
      const door = json["plan:House"]["door:Living-Bedroom"];
      delete json["plan:House"]["door:Living-Bedroom"];
      json["plan:House"]["room:Living"]["door:Living-Bedroom"] = door;
      return json;
    })
  );
  assert.equal(error.code, "DOOR_IN_ROOM");
  assert.match(error.message, /move it to \/plan:House\/door:Living-Bedroom/);
});

test("an option's key names its group, the same group wherever it is", () => {
  const options = (json) => {
    json["plan:House"]["group:Bed"] = { label: "The bed", default: "Double" };
    json["plan:House"]["room:Bedroom"]["bed:1:Bed:Double"] = json["plan:House"]["room:Bedroom"]["bed:1"];
    json["plan:House"]["room:Bedroom"]["bed:2:Bed:Twin"] = { wall: "top", offset: 200, width: 900 };
    delete json["plan:House"]["room:Bedroom"]["bed:1"];
    return json;
  };
  assert.deepEqual(codes(check(house(options))), []);
  const wrong = check(house((json) => ((options(json)["plan:House"]["room:Living"]["sofa:1:Furniture:Twin"] = { wall: "top", offset: 1000 }), json)));
  assert.deepEqual(codes(wrong), ["OPTION_GROUP"]);
  assert.match(wrong[0].message, /Option Twin is in group (Bed|Furniture) \(\/plan:House\/room:\w+\/\w+:\d:\w+:Twin\), so a key names it/);
  const odd = check(house((json) => ((json["plan:House"]["room:Living"]["sofa:1:Twin"] = { wall: "top", offset: 1000 }), json)));
  assert.equal(codes(odd)[0], "OPTION_GROUP");
});

test("a file holds one plan, or a plot whose buildings are built to its plans", () => {
  assert.deepEqual(codes(check('{"version":"1.0"}')), ["NO_PLAN"]);
  const two = house((json) => ((json["plan:Shed"] = structuredClone(json["plan:House"])), json));
  assert.deepEqual(codes(check(two)), ["SEVERAL_PLANS"]);
  const plot = house((json) => ({
    version: "1.0",
    "plot:Lot": { points: [[0, 0], [20000, 0], [20000, 20000], [0, 20000]], "fence:1": { edge: 1, beyond: "road" }, "building:Home": { plan: "House", at: [6000, 6000] } },
    "plan:House": json["plan:House"]
  }));
  const { plan } = resolveSource(plot);
  assert.equal(plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error").length, 0, plan.diagnostics.map((diagnostic) => diagnostic.message).join("\n"));
  const unknown = check(plot.replace('"plan":"House"', '"plan":"Hose"'));
  assert.ok(unknown.some((diagnostic) => diagnostic.code === "UNKNOWN_PLAN" && /no "plan:Hose"/.test(diagnostic.message)));
});

test("a diagnostic is at the object it is about, its key's line, and its fix is JSON", () => {
  // The bedroom 2.4m across: the bed, 1m from its corner, does not fit on its top wall.
  const source = house((json) => ((json["plan:House"].grid.lines_x[1] = 6400), json));
  const [bed] = check(source);
  assert.equal(bed.code, "FURNITURE_OUTSIDE_WALL");
  assert.equal(bed.location.pointer, "/plan:House/room:Bedroom/bed:1");
  assert.equal(source.split("\n")[bed.location.line - 1].slice(bed.location.column - 1, bed.location.column + 6), '"bed:1"');
  assert.match(bed.message, /does not fit on Bedroom\.top at "offset" 1000\. Bedroom\.top is 2300 mm long: make "offset" at most 900 mm\./);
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
  assert.ok(json["plan:House"]["room:Living"].inferred.area);
  assert.deepEqual(codes(check(source)), []);
  // A wrong area is a mismatch at the room.
  json["plan:House"]["room:Living"].inferred.area = 99;
  const [mismatch] = check(formatPlan(json));
  assert.equal(mismatch.code, "INFER_MISMATCH");
  assert.equal(mismatch.location.pointer, "/plan:House/room:Living");
  assert.match(mismatch.message, /"inferred" says "area":99, but the compiler computes 15\.21 m²/);
});

test("infer leaves out of a door's inferred the hinge, opening and slide its author wrote", () => {
  const door = (own) => {
    const { source } = inferPlan(house((json) => {
      json["plan:House"] = {
        grid: { lines_x: [4000, 8000], lines_y: [4000] },
        "room:A": { type: "living", x: [0, 1], y: [0, 1], door: { wall: "bottom", offset: 1000, width: 900 } },
        "room:B": { type: "office", x: [1, 2], y: [0, 1] },
        "door:B": { between: ["A", "B"], width: 900, ...own }
      };
      return json;
    }));
    assert.deepEqual(check(source).filter(({ severity, code }) => severity === "error" || code === "INFER_MISMATCH"), [], JSON.stringify(own));
    const { inferred } = JSON.parse(source)["plan:House"]["door:B"];
    return ["hinge", "opening", "slide"].filter((key) => key in inferred);
  };
  assert.deepEqual(door({}), ["hinge", "opening"]);
  assert.deepEqual(door({ hinge: "right" }), ["opening"]);
  assert.deepEqual(door({ opening: "outward" }), ["hinge"]);
  assert.deepEqual(door({ hinge: "left", opening: "outward" }), []);
  assert.deepEqual(door({ type: "sliding" }), ["opening", "slide"]);
  assert.deepEqual(door({ type: "sliding", slide: "end" }), ["opening"]);
  assert.deepEqual(door({ type: "sliding", opening: "outward" }), ["slide"]);
  assert.deepEqual(door({ type: "pocket", slide: "start" }), []);
});

test("what infer writes of every example has no errors", async () => {
  const examples = fileURLToPath(new URL("./plans/", import.meta.url));
  const files = readdirSync(examples).filter((file) => file.endsWith(".plandl.json"));
  assert.ok(files.length > 0);
  for (const file of files) {
    const text = readFileSync(join(examples, file), "utf8");
    // A plot's buildings are found by their hash in the folders beside it, as the CLI finds them.
    const find = await planFinder(join(examples, file), parsePlan(text).document, { offline: true });
    const { source } = inferPlan(text, find ? placementOptions(find) : {});
    assert.ok(source, file);
    const wrong = resolveSource(source, find).plan.diagnostics.filter(({ severity, code }) => severity === "error" || code === "INFER_MISMATCH");
    assert.deepEqual(wrong.map(({ code, message }) => `${code}: ${message}`), [], file);
  }
});

test("orient turns a plan and keeps its names, notes and keys", () => {
  const source = house((json) => ((json["plan:House"]["room:Living"].note = "Morning sun"), json));
  const turned = JSON.parse(orientPlan(source, 1));
  assert.deepEqual(Object.keys(turned["plan:House"]), Object.keys(JSON.parse(source)["plan:House"]));
  assert.equal(turned["plan:House"]["room:Living"].note, "Morning sun");
  assert.equal(turned["plan:House"]["room:Bedroom"]["bed:1"].wall, "right");
  assert.deepEqual(codes(check(formatPlan(turned))), codes(check(source)));
});

test("a Merge Patch changes a plan, and says what it added, changed and removed", () => {
  const result = applyPatch(house(), JSON.stringify({ "plan:House": { "room:Living": { "sofa:1": { wall: "left", offset: 1000 }, "window:1": { width: 1500 } }, "door:Living-Bedroom": null } }));
  assert.deepEqual(result.changes, [
    { change: "changed", pointer: "/plan:House/room:Living/window:1", fields: ["width"] },
    { change: "added", pointer: "/plan:House/room:Living/sofa:1" },
    { change: "removed", pointer: "/plan:House/door:Living-Bedroom" }
  ]);
  assert.equal(JSON.parse(result.source)["plan:House"]["room:Living"]["window:1"].width, 1500);
  assert.equal(applyPatch(house(), "[1]").diagnostics[0].code, "NOT_A_PATCH");
});

test("plans are written with no space after a comma or colon, an element with no parts on one line", () => {
  const source = house();
  assert.doesNotMatch(source, /": |, /);
  assert.match(source, /^ {4}"door:Living-Bedroom":\{"between":\["Living","Bedroom"\],"width":800\}$/m);
  assert.equal(formatPlan(JSON.parse(source)), source);
  assert.match(formatPlan(HOUSE, { spaced: true }), /"version": "1.0"/);
});

test("the schema is JSON Schema, and a plan that checks is valid by it", () => {
  const schema = planSchema();
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.deepEqual(validatePlan(HOUSE), []);
  assert.equal(validatePlan({ ...HOUSE, "house:A": {} })[0].pointer, "/house:A");
});

test("the only one of a kind in its object may be keyed bare, and lines are read back that way", () => {
  const bare = house((json) => {
    const bedroom = json["plan:House"]["room:Bedroom"];
    json["plan:House"]["room:Bedroom"] = { type: "bedroom", x: [1, 2], y: [0, 1], bed: bedroom["bed:1"], window: bedroom["window:1"] };
    return json;
  });
  assert.deepEqual(check(bare), check(house()));
  assert.deepEqual(validatePlan(JSON.parse(bare)), []);
  // A bare key beside a named one of its kind is another object; a patch renames by removing one and adding the other.
  const second = applyPatch(bare, JSON.stringify({ "plan:House": { "room:Bedroom": { bed: null, "bed:1": { wall: "top", offset: 200, width: 900 }, "bed:2": { wall: "top", offset: 1300, width: 900 } } } }));
  assert.deepEqual(second.changes.map(({ change, pointer }) => `${change} ${pointer}`), ["removed /plan:House/room:Bedroom/bed", "added /plan:House/room:Bedroom/bed:1", "added /plan:House/room:Bedroom/bed:2"]);
  // A diagnostic about it names the key as written.
  const outside = check(bare.replace('"offset":1000,"width":1400', '"offset":3000,"width":1400'));
  assert.ok(outside.some((diagnostic) => diagnostic.location?.pointer === "/plan:House/room:Bedroom/bed"), outside.map((diagnostic) => diagnostic.location?.pointer).join(" "));
  // A mirror and an opening too, though their words are parameters' as well.
  assert.deepEqual(check(bare.replace('"bed":{', '"mirror":{"wall":"left","offset":1000,"width":600},"bed":{')).filter(({ severity }) => severity === "error"), []);
  const raised = linesToJson("VERSION 1.0\nGRID LINES_X=[4m] LINES_Y=[4m]\nROOM NAME=Bed TYPE=BEDROOM X=[0,1] Y=[0,1]\nBED WALL=Bed_TOP OFFSET=1m WIDTH=1400mm\nWINDOW WALL=Bed_LEFT OFFSET=1m WIDTH=1m\nWINDOW WALL=Bed_RIGHT OFFSET=1m WIDTH=1m\n");
  assert.deepEqual(Object.keys(raised["plan:House"]["room:Bed"]), ["type", "x", "y", "bed", "window:1", "window:2"]);
});

test("a plot may say where north is, and a plan may not: the land is on the compass, a plan turns with its building", () => {
  const plot = (north) => house((json) => ({
    version: "1.0",
    "plot:Lot": { points: [[0, 0], [20000, 0], [20000, 20000], [0, 20000]], ...(north !== undefined ? { north } : {}), "building:Home": { plan: "House", at: [6000, 6000] } },
    "plan:House": json["plan:House"]
  }));
  assert.equal(resolveSource(plot(30)).plan.plot.north, 30);
  assert.equal(resolveSource(plot()).plan.plot.north, undefined);
  assert.match(check(plot(360)).find((diagnostic) => diagnostic.code === "INVALID_PARAMETER").message, /"north" must be where north points on the drawing, in degrees clockwise from its top/);
  const inPlan = check(house((json) => ((json["plan:House"] = { north: 30, ...json["plan:House"] }), json)));
  assert.deepEqual(codes(inPlan), ["SCHEMA"]);
  assert.match(inPlan[0].message, /North is the land's: write it on the plot, "plot:Lot":\{"north":30\}/);
});

test("a group is described in the plan or in a storey, and starts with the option it names there", () => {
  const plan = (group, inPlan) => ({
    version: "1.0",
    "plan:House": {
      grid: { lines_x: [5000], lines_y: [4000] },
      ...inPlan,
      "storey:Ground": {
        level: 0,
        ...group,
        "room:Second": {
          type: "bedroom", x: [0, 1], y: [0, 1], window: { wall: "left", offset: 800, width: 1800 },
          "bed:1:Bedroom:Kid": { wall: "top", offset: 200, width: 900 },
          "bed:2:Bedroom:Guest": { wall: "top", offset: 1000, width: 1600 }
        },
        "door:1": { between: ["outside", "Second"], side: "bottom", width: 900 }
      }
    }
  });
  const group = (object) => ({ "group:Bedroom": object });
  const resolved = (json) => {
    const parsed = parsePlan(formatPlan(json));
    return resolvePlan(parsed.document, parsed.diagnostics);
  };
  const errors = (json) => resolved(json).diagnostics.filter(({ severity }) => severity === "error");
  // Said in the storey, the option is not the first the plan names, and it is the one picked, as when said in the plan.
  for (const json of [plan(group({ label: "Second bedroom", default: "Guest" })), plan({}, group({ label: "Second bedroom", default: "Guest" }))]) {
    const { diagnostics, options } = resolved(json);
    assert.deepEqual(diagnostics.filter(({ severity }) => severity === "error"), []);
    assert.deepEqual(options.picked, ["Guest"]);
    assert.equal(options.groups[0].label, "Second bedroom");
  }
  assert.deepEqual(errors(plan(group({ pick: "any" }))), []);
  // Without its default, the error is at the group and names the storey to write it in.
  const [missing, ...rest] = errors(plan(group({ label: "Second bedroom" })));
  assert.deepEqual(rest, []);
  assert.equal(missing.code, "GROUP_DEFAULT");
  assert.equal(missing.location.pointer, "/plan:House/storey:Ground/group:Bedroom");
  assert.match(missing.message, /Write "group:Bedroom":\{"label":"Second bedroom","default":"Kid"\} in plan:House\/storey:Ground,/);
  assert.equal(errors(plan({}))[0].location.pointer, "/plan:House");
  // Described once, wherever it is.
  assert.deepEqual(codes(errors(plan(group({ default: "Kid" }), group({ default: "Kid" })))), ["DUPLICATE_GROUP"]);
  // What infer and orient write is accepted too.
  const source = formatPlan(plan(group({ default: "Guest" })));
  for (const written of [inferPlan(source).source, orientPlan(source, 1)]) {
    assert.equal(JSON.parse(written)["plan:House"]["storey:Ground"]["group:Bedroom"].default, "Guest");
    assert.deepEqual(check(written).filter(({ severity }) => severity === "error"), []);
  }
});
