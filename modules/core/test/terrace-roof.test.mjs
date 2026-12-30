// node --test modules/core/test/*.test.mjs (after npm run build) — ROOF OVER: a roof on posts over a terrace (a veranda,
// a covered patio, a porch): parsing, defaults, posts, the checks, and its heights for the 3D view.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { orientSource } from "@plandl/core/internal";
import { resolvePlan, terraceRoofHeight, terraceRoofs, TERRACE_POST_SPACING, TERRACE_ROOF_HEIGHT, TERRACE_ROOF_MIN_HEIGHT, CARPORT_HEIGHT } from "@plandl/core/internal";
import { parseAny } from "./plans.mjs";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parseAny(source, { builtin: true });
  return resolvePlan(parsed.document, parsed.diagnostics);
}

/** Every diagnostic with one of these codes, as [code, message] pairs. */
function found(source, ...codes) {
  return resolve(source).diagnostics.filter((diagnostic) => codes.includes(diagnostic.code)).map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

function errors(source) {
  return resolve(source).diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => [diagnostic.code, diagnostic.message]);
}

// A plot's CARPORT, as core writes it: its ground 3.5 x 6m, a car parked in it.
const CARPORT = plan("GRID LINES_X=[2.8m] LINES_Y=[5.3m]", "TERRACE NAME=Carport TYPE=CARPORT X=[0,1] Y=[0,1]", "CAR WALL=Carport_TOP OFFSET=500mm PADDING=700mm WIDTH=1800mm");

// An 8 x 4m house with a 3m deep terrace along its bottom wall: 8.7 x 3m of ground, the house wall along its top.
const HOUSE = [
  "GRID LINES_X=[4m,8m] LINES_Y=[3m,7m]",
  "TERRACE NAME=Veranda X=[0,2] Y=[0,1]",
  "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[1,2]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[1,2] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m",
  "DOOR BETWEEN=[Veranda,Living] WIDTH=900mm",
  "OPENING BETWEEN=[Living,Kitchen] WIDTH=1.6m",
  "WINDOW WALL=Living_LEFT OFFSET=1m WIDTH=1.5m",
  "WINDOW WALL=Kitchen_BOTTOM OFFSET=1m WIDTH=1.5m"
];

const strip = ({ location, posts, ...roof }) => roof;

test("ROOF OVER covers a terrace: a lean-to falling away from the house unless TYPE says otherwise", () => {
  const resolved = resolve(plan(...HOUSE, "ROOF OVER=Veranda"));
  assert.deepEqual(errors(plan(...HOUSE, "ROOF OVER=Veranda")), []);
  const veranda = resolved.terraces.find((terrace) => terrace.name === "Veranda");
  assert.deepEqual(strip(veranda.roof), { type: "SHED", pitch: 10, overhang: 300, down: "BOTTOM" });
  assert.deepEqual(veranda.roof.location, { line: 11, column: 1 });
  // It is not the storey's roof: the house keeps its hip roof.
  assert.equal(resolved.roofs, undefined);
  // The house on its right: it falls to the left.
  const side = plan("GRID LINES_X=[3m,8m] LINES_Y=[5m]", "TERRACE NAME=Deck X=[0,1] Y=[0,1]", "ROOF OVER=Deck PITCH=7", "ROOM NAME=Living TYPE=LIVING X=[1,2] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m");
  assert.deepEqual(strip(resolve(side).terraces[0].roof), { type: "SHED", pitch: 7, overhang: 300, down: "LEFT" });
  // Written type, pitch, overhang and side.
  assert.deepEqual(strip(resolve(plan(...HOUSE, "ROOF OVER=Veranda TYPE=HIP")).terraces[0].roof), { type: "HIP", pitch: 35, overhang: 300 });
  assert.deepEqual(strip(resolve(plan(...HOUSE, "ROOF OVER=Veranda TYPE=FLAT")).terraces[0].roof), { type: "FLAT", pitch: 0, overhang: 0 });
  assert.deepEqual(strip(resolve(plan(...HOUSE, "ROOF OVER=Veranda TYPE=GABLE PITCH=25 OVERHANG=500mm")).terraces[0].roof), { type: "GABLE", pitch: 25, overhang: 500 });
  assert.deepEqual(strip(resolve(plan(...HOUSE, "ROOF OVER=Veranda DOWN=LEFT")).terraces[0].roof), { type: "SHED", pitch: 10, overhang: 300, down: "LEFT" });
  // An open terrace has none.
  assert.equal(resolve(plan(...HOUSE)).terraces[0].roof, undefined);
});

test("its posts stand along the open edges, no more than 4.5m apart, and none where the house wall carries the roof", () => {
  const veranda = resolve(plan(...HOUSE, "ROOF OVER=Veranda")).terraces[0];
  assert.equal(TERRACE_POST_SPACING, 4500);
  const corners = veranda.roof.posts.map((post) => [post[0].x, post[0].y]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  // The 8.7m bottom edge: two spans, a post in the middle; the side edges end at the house wall, which holds them.
  assert.deepEqual(corners, [[-350, -350], [4000 - 60, -350], [8350 - 120, -350]]);
  // A carport keeps its 6m spacing and its flat roof.
  const carport = resolve(CARPORT).terraces.find((terrace) => terrace.name === "Carport");
  assert.deepEqual(strip(carport.roof), { type: "FLAT", pitch: 0, overhang: 0 });
  assert.deepEqual(carport.roof.posts, carport.carport.posts);
  assert.equal(carport.roof.location, undefined);
});

test("columns on an open edge carry the roof in place of posts", () => {
  const posts = (...lines) => {
    const source = plan(...HOUSE, "ROOF OVER=Veranda", ...lines);
    assert.deepEqual(errors(source), []);
    return resolve(source).terraces[0].roof.posts.map((post) => [post[0].x, post[0].y]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  };
  const low = [-350, -350];
  const high = [8350 - 120, -350];
  // One in the middle of the open side: the corners keep their posts. One at a corner: that corner's post goes.
  assert.deepEqual(posts("BEARING X=[1]", "COLUMN X=1 Y=0"), [low, high]);
  assert.deepEqual(posts("BEARING Y=[0]", "COLUMN X=0 Y=0").map(([x]) => x), [high[0]]);
  // Both corners, and no post between them, though they stand 8m apart.
  assert.deepEqual(posts("BEARING Y=[0]", "COLUMN X=0 Y=0", "COLUMN X=2 Y=0 SHAPE=ROUND WIDTH=300mm"), []);
  // One in the house wall, at the far end of the side edge, is not on an open edge: the posts stay.
  assert.deepEqual(posts("BEARING X=[1]", "COLUMN X=1 Y=1"), [low, [4000 - 60, -350], high]);
  assert.equal(posts("BEARING Y=[1]", "COLUMN X=0 Y=1", "COLUMN X=2 Y=1").length, 3);
});

test("a column near an open edge, on a grid line of its own, carries nothing: the posts stay", () => {
  // The terrace runs to Y line 0. A column on line 1, 300mm inside it, is not on the edge; the same one on line 0 is.
  const deck = (y) => resolve(plan(
    "GRID LINES_X=[4m,8m] LINES_Y=[300mm,3m,7m]", "BEARING X=[1]", "TERRACE NAME=Deck X=[0,2] Y=[0,2]",
    "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[2,3]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m", "ROOF OVER=Deck",
    ...(y === undefined ? [] : [`COLUMN X=1 Y=${y}`])
  )).terraces[0].roof.posts;
  assert.equal(deck().length, 3);
  assert.deepEqual(deck(1), deck());
  assert.equal(deck(0).length, 2);
});

test("merged terraces rest on the columns along their joint edge", () => {
  const posts = (...columns) => resolve(plan(
    "GRID LINES_X=[4m,8m] LINES_Y=[3m,7m]", "BEARING X=[1]", "TERRACE NAME=West X=[0,1] Y=[0,1] MERGE=[East]", "TERRACE NAME=East X=[1,2] Y=[0,1]",
    "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[1,2]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m", "ROOF OVER=West", ...columns
  )).terraces.flatMap((terrace) => terrace.roof?.posts ?? []);
  assert.equal(posts().length, 3);
  assert.deepEqual(posts("COLUMN X=1 Y=0").map((post) => post[0].x), [-350, 8230]);
});

test("a column at an inside corner of a covered terrace takes its post's place, whichever way the plan is turned", () => {
  const source = plan(
    "GRID LINES_X=[4m,8m] LINES_Y=[3m,6m]", "BEARING X=[1]", "TERRACE NAME=Deck X=[0,2] Y=[0,1] MERGE=[Wing]",
    "TERRACE NAME=Wing X=[0,1] Y=[1,2]", "ROOF OVER=Deck TYPE=FLAT", "COLUMN X=1 Y=1"
  );
  const count = (text) => resolve(text).terraces.flatMap((terrace) => terrace.roof?.posts ?? []).length;
  // Five outer corners and the inside one, and a post in the middle of each edge over 4.5m: 8.7m, 6.7m and 4.6m.
  assert.equal(count(source.replace("COLUMN X=1 Y=1\n", "")), 9);
  assert.equal(count(source), 8);
  for (const turns of [0, 1, 2, 3]) for (const mirror of [false, true]) assert.equal(count(orientSource(source, turns, mirror)), 8, `${turns} ${mirror}`);
});

test("columns narrow a carport's way in, as its posts do", () => {
  const entry = (...lines) => resolve(plan("GRID LINES_X=[2.5m,5m] LINES_Y=[6m]", "BEARING X=[1]", "TERRACE NAME=Port TYPE=CARPORT X=[0,2] Y=[0,1]", ...lines)).terraces[0].carport;
  // 5.7 x 6.7m of ground: in through either 5.7m end, between its corner posts.
  assert.equal(entry().entry, 5460);
  // A column in the middle of both ends leaves the sides as the widest way in, between a corner post and the middle one.
  const halved = entry("COLUMN X=1 Y=0 WIDTH=400mm", "COLUMN X=1 Y=1 WIDTH=400mm");
  assert.equal(halved.entry, 3170);
  assert.equal(halved.posts.length, 6);
});

test("ROOF OVER names a terrace on its storey, once", () => {
  assert.deepEqual(errors(plan(...HOUSE, "ROOF OVER=Verandah")), [[
    "UNKNOWN_ROOF_TERRACE",
    "ROOF OVER=Verandah: OVER names the TERRACE the roof covers, and there is no terrace Verandah here. Did you mean Veranda? Terraces: Veranda."
  ]]);
  assert.deepEqual(errors(plan(...HOUSE, "ROOF OVER=Kitchen")), [[
    "UNKNOWN_ROOF_TERRACE",
    "ROOF OVER=Kitchen: OVER names the TERRACE the roof covers, and Kitchen is a room, and a room's roof is its storey's ROOF line. Terraces: Veranda."
  ]]);
  // Two roofs over one compound, even by its members' names.
  const merged = [
    "GRID LINES_X=[4m,8m] LINES_Y=[3m,7m]",
    "TERRACE NAME=Veranda X=[0,1] Y=[0,1] MERGE=[East]",
    "TERRACE NAME=East X=[1,2] Y=[0,1]",
    "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[1,2]",
    "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m"
  ];
  assert.deepEqual(errors(plan(...merged, "ROOF OVER=Veranda", "ROOF OVER=East TYPE=FLAT")), [[
    "DUPLICATE_ROOF",
    "Veranda already has a ROOF on line 7: one ROOF covers a terrace and every terrace merged with it. Remove this one, or merge the two."
  ]]);
  assert.deepEqual(errors(plan(...merged, "ROOF OVER=East")), []);
  assert.equal(resolve(plan(...merged, "ROOF OVER=East")).terraces.find((terrace) => terrace.name === "Veranda").roof.type, "SHED");
  // On another storey.
  const storeys = plan("GRID LINES_X=[4m] LINES_Y=[3m,7m]", "STOREY NAME=Ground", "TERRACE NAME=Patio X=[0,1] Y=[0,1]", "ROOM NAME=Hall X=[0,1] Y=[1,2]", "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=TOP WIDTH=1m", "STOREY NAME=Upper", "ROOM NAME=Bed X=[0,1] Y=[1,2]", "ROOF OVER=Patio");
  assert.deepEqual(errors(storeys).map(([code]) => code), ["WRONG_STOREY"]);
  // The storey's own ROOF line and a ROOF OVER do not clash.
  assert.deepEqual(errors(plan(...HOUSE, "ROOF TYPE=GABLE", "ROOF OVER=Veranda")), []);
});

test("a roof over a terrace takes the ROOF line's parameters, and says which do not fit", () => {
  assert.deepEqual(errors(plan(...HOUSE, "ROOF OVER=Veranda TYPE=HIP DOWN=LEFT")), [[
    "CONFLICTING_PARAMETERS",
    "ROOF OVER=Veranda TYPE=HIP takes no DOWN: DOWN is the side a SHED roof falls towards. Remove DOWN, or write TYPE=SHED."
  ]]);
  assert.deepEqual(errors(plan(...HOUSE, "ROOF OVER=Veranda TYPE=FLAT PITCH=5")), [[
    "CONFLICTING_PARAMETERS",
    "ROOF OVER=Veranda TYPE=FLAT takes no PITCH: a flat roof over a terrace covers its ground, with no slope. Remove PITCH."
  ]]);
  assert.deepEqual(errors(plan(...HOUSE, "ROOF OVER=Veranda TYPE=GABLE GABLES=[Veranda_LEFT]")), [[
    "CONFLICTING_PARAMETERS",
    "ROOF OVER=Veranda takes no GABLES: a TYPE=GABLE roof over a terrace has its gables at its short ends. Remove GABLES."
  ]]);
  assert.deepEqual(errors(plan(...HOUSE, "ROOF OVER=Veranda PITCH=2")).map(([code]) => code), ["ROOF_PITCH_RANGE"]);
  assert.deepEqual(errors(plan(...HOUSE, "ROOF OVER=Veranda OVERHANG=1.2m")), [[
    "ROOF_OVERHANG_RANGE",
    "ROOF OVERHANG=1.2m is more than 1000mm: a roof over a terrace reaches at most 1m past its ground. Write OVERHANG=1000mm or less, or make the TERRACE larger."
  ]]);
  // ROOF= on the TERRACE line points to the ROOF line.
  assert.deepEqual(errors(plan("GRID LINES_X=[4m] LINES_Y=[3m]", "TERRACE NAME=Patio X=[0,1] Y=[0,1] ROOF=SHED")), [[
    "UNKNOWN_PARAMETER",
    "A TERRACE takes no ROOF parameter: cover it with a ROOF of its own, whose OVER is the terrace's name, which is a lean-to against the house unless it says TYPE=FLAT, HIP or GABLE."
  ]]);
});

test("a lean-to falls to an open side, never into the house wall", () => {
  assert.deepEqual(errors(plan(...HOUSE, "ROOF OVER=Veranda DOWN=TOP")), [[
    "ROOF_DOWN_TO_WALL",
    "ROOF OVER=Veranda DOWN=TOP falls towards TOP, and every edge of Veranda on that side is a wall of the house, which would take its rain. Write DOWN=BOTTOM, a side open to the air (open sides: BOTTOM, LEFT, RIGHT)."
  ]]);
});

test("its posts count as walls for furniture and doors, and a barbecue does not stand under it", () => {
  const source = plan(
    ...HOUSE,
    "ROOF OVER=Veranda",
    "LOUNGER WALL=Veranda_BOTTOM OFFSET=3.7m WIDTH=700mm",
    "BARBECUE WALL=Veranda_LEFT OFFSET=500mm PADDING=500mm WIDTH=600mm"
  );
  assert.deepEqual(found(source, "FURNITURE_OVERLAP", "MISPLACED_FIXTURE"), [
    ["MISPLACED_FIXTURE", "The barbecue stands on Veranda, under the roof over it (ROOF OVER=Veranda, line 11). Its smoke and carbon monoxide need the open air: put it on an open TERRACE or on the plot, away from the house wall, or remove the ROOF over it."],
    ["FURNITURE_OVERLAP", "The sun lounger on Veranda stands on the roof post on the lower edge of Veranda, 4.35m from its left end. Move it clear of the post."]
  ]);
  // A post in a door's landing: the door moves along its wall, by so much one way or the other. A 9.7m porch, 950mm deep,
  // has two posts between its corners.
  const porch = plan(
    "GRID LINES_X=[9m] LINES_Y=[600mm,5m]",
    "TERRACE NAME=Porch X=[0,1] Y=[0,1]",
    "ROOF OVER=Porch",
    "ROOM NAME=Hall X=[0,1] Y=[1,2]",
    "DOOR WALL=Hall_BOTTOM OFFSET=2.4m WIDTH=900mm",
    "WINDOW WALL=Hall_TOP OFFSET=1m WIDTH=1.2m"
  );
  assert.deepEqual(found(porch, "CLEARANCE_BLOCKED"), [[
    "CLEARANCE_BLOCKED",
    "The roof post on the lower edge of Porch, 3.23m from its left end stands in front of the door between Hall and Porch, 480mm away. Keep 800mm free there to walk through, over a width of at least 600mm (now 357mm). Move it along its wall: OFFSET=2844mm or OFFSET=1923mm."
  ]]);
  assert.deepEqual(found(porch.replace("OFFSET=2.4m", "OFFSET=2844mm"), "CLEARANCE_BLOCKED"), []);
  assert.deepEqual(found(porch.replace("OFFSET=2.4m", "OFFSET=1923mm"), "CLEARANCE_BLOCKED"), []);
  // An open terrace takes a barbecue.
  assert.deepEqual(found(plan(...HOUSE, "BARBECUE WALL=Veranda_LEFT OFFSET=500mm PADDING=500mm WIDTH=600mm"), "MISPLACED_FIXTURE"), []);
});

test("a ROOF OVER a terrace the storey above stands over covers nothing", () => {
  // The upper storey's West room reaches out over the loggia's cells: only the 350mm lip of its ground stays open.
  const source = (west) => plan(
    "GRID LINES_X=[3m,7m,10m] LINES_Y=[2m,3.2m,5.2m]",
    "STOREY NAME=Ground HEIGHT=3m",
    "ROOM NAME=Hall X=[0,1] Y=[0,2]",
    "ROOM NAME=Below X=[1,2] Y=[0,1]",
    "ROOM NAME=East X=[2,3] Y=[0,2]",
    "STAIR NAME=Stair X=[1,2] Y=[1,2] UP=RIGHT",
    "TERRACE NAME=Loggia X=[0,1] Y=[2,3]",
    "ROOF OVER=Loggia",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=LEFT WIDTH=1m",
    "DOOR BETWEEN=[Loggia,Hall] WIDTH=900mm",
    "DOOR BETWEEN=[Hall,Below] WIDTH=800mm",
    "DOOR BETWEEN=[Below,East] WIDTH=800mm",
    "OPENING BETWEEN=[Hall,Stair] WIDTH=900mm",
    "STOREY NAME=Upper HEIGHT=3m",
    west,
    "ROOM NAME=Above X=[1,2] Y=[0,1]",
    "ROOM NAME=Landing X=[2,3] Y=[0,2]",
    "OPENING BETWEEN=[Landing,Stair] WIDTH=900mm",
    "DOOR BETWEEN=[Landing,Above] WIDTH=800mm",
    "DOOR BETWEEN=[Above,West] WIDTH=800mm"
  );
  assert.deepEqual(found(source("ROOM NAME=West X=[0,1] Y=[0,3] OVERHANG=TRUE"), "ROOF_NOTHING_TO_COVER"), [[
    "ROOF_NOTHING_TO_COVER",
    "ROOF OVER=Loggia covers nothing: storey Upper stands over all of Loggia, and its floor is the roof there. Remove the ROOF."
  ]]);
  assert.deepEqual(found(source("ROOM NAME=West X=[0,1] Y=[0,2]"), "ROOF_NOTHING_TO_COVER"), []);
});

test("plandl orient turns a lean-to's DOWN with the plan", () => {
  assert.match(orientSource(plan(...HOUSE, "ROOF OVER=Veranda DOWN=LEFT"), 1), /^ROOF OVER=Veranda DOWN=TOP$/m);
});

test("its heights: eaves 2.4m up over the posts, coming down to 2.1m and flattening to stay under the house's eaves", () => {
  assert.equal(TERRACE_ROOF_HEIGHT, 2400);
  assert.equal(TERRACE_ROOF_MIN_HEIGHT, 2100);
  // Against a single storey with a 35° hip roof, eaves 400mm out: the eaves' underside is at 3000 - 400 tan 35° = 2720mm,
  // and the lean-to's top keeps 50mm under it. At 10° from 2.4m it would reach 3.08m, so its eaves come down to 2.1m
  // and it flattens to fit.
  const [lean] = terraceRoofs(resolve(plan(...HOUSE, "ROOF OVER=Veranda")));
  assert.equal(lean.type, "SHED");
  assert.equal(lean.eaves, 2100);
  assert.ok(Math.abs(lean.limit - (3000 - 400 * Math.tan((35 * Math.PI) / 180) - 50)) < 1e-6);
  assert.equal(lean.pitch, 7.9);
  assert.ok(lean.top <= lean.limit && lean.top > lean.limit - 5);
  assert.deepEqual(lean.kinds, [["eave", "eave", "abut", "eave"]]);
  // Under a flat roof, the house wall runs up to the storey's top: the lean-to has room to keep its eaves.
  const [underFlat] = terraceRoofs(resolve(plan(...HOUSE, "ROOF TYPE=FLAT", "ROOF OVER=Veranda PITCH=5")));
  assert.equal(underFlat.eaves, 2400);
  assert.equal(underFlat.pitch, 5);
  // Against a storey above, it stays 150mm under that storey's sills: 3000 + 900 - 150.
  const twoStorey = plan(
    "GRID LINES_X=[4m,8m] LINES_Y=[3m,7m]",
    "STOREY NAME=Ground",
    "TERRACE NAME=Veranda X=[0,2] Y=[0,1]",
    "ROOF OVER=Veranda",
    "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[1,2]",
    "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m",
    "STOREY NAME=Upper",
    "ROOM NAME=Bed TYPE=BEDROOM X=[0,2] Y=[1,2]"
  );
  const [high] = terraceRoofs(resolve(twoStorey));
  assert.equal(high.limit, 3750);
  assert.equal(high.eaves, 2400);
  assert.equal(high.pitch, 10);
  // On its own it keeps its pitch and its eaves, and nothing limits it.
  const [alone] = terraceRoofs(resolve(plan("GRID LINES_X=[4m] LINES_Y=[4m]", "TERRACE NAME=Gazebo X=[0,1] Y=[0,1]", "ROOF OVER=Gazebo TYPE=HIP PITCH=30")));
  assert.deepEqual([alone.type, alone.pitch, alone.eaves, alone.limit], ["HIP", 30, 2400, undefined]);
  // Half the 4.7m square at 30°, and the roof's 150mm build-up square to its slope.
  assert.ok(Math.abs(alone.top - (2400 + 2350 * Math.tan(Math.PI / 6) + 150 / Math.cos(Math.PI / 6))) < 1e-6);
  // A carport's flat roof stays at its 2.4m.
  const [carport] = terraceRoofs(resolve(CARPORT));
  assert.deepEqual([carport.type, carport.eaves], ["FLAT", CARPORT_HEIGHT]);
});

test("a roof over a terrace that meets another covered one ends at its ground, unless OVERHANG is written", () => {
  const two = (...lines) => Object.fromEntries(resolve(plan(
    "GRID LINES_X=[4m,8m,12m] LINES_Y=[4m,8m]", "ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[1,2]",
    "TERRACE NAME=West X=[0,1] Y=[0,1]", ...lines
  )).terraces.map((terrace) => [terrace.name, terrace.roof?.overhang]));
  const roofs = ["ROOF OVER=West", "ROOF OVER=East TYPE=GABLE"];
  const beside = "TERRACE NAME=East X=[1,2] Y=[0,1]";
  assert.deepEqual(two(beside, ...roofs), { West: 0, East: 0 });
  // Written, it is kept; a terrace with no roof beside it, or one further off, changes nothing.
  assert.deepEqual(two(beside, "ROOF OVER=West OVERHANG=200mm", roofs[1]), { West: 200, East: 0 });
  assert.deepEqual(two(beside, roofs[0]), { West: 300, East: undefined });
  assert.deepEqual(two("TERRACE NAME=East X=[2,3] Y=[0,1]", ...roofs), { West: 300, East: 300 });
  // Beside a carport, or a terrace under the house's roof, as well; merged terraces have one roof, which overhangs.
  assert.deepEqual(two("TERRACE NAME=East TYPE=CARPORT X=[1,2] Y=[0,1]", roofs[0]), { West: 0, East: 0 });
  assert.equal(two(beside, "ROOF COVERS=[East]", roofs[0]).West, 0);
  assert.equal(two("TERRACE NAME=East X=[1,2] Y=[0,1] MERGE=[West]", roofs[1]).East, 300);
});

// Outer walls 170mm thick reach 120mm past their grid lines. The Veranda along the house does too where it faces the
// open, but not where the Deck lies below its right half: its lower edge steps 120mm there, at X = 3880.
const STEPPED = [
  "DEFAULT INNER_THICKNESS=100mm BEARING_THICKNESS=100mm OUTER_THICKNESS=170mm",
  "GRID LINES_X=[4m,8m] LINES_Y=[3m,6m,10m]",
  "TERRACE NAME=Veranda X=[0,2] Y=[1,2]",
  "TERRACE NAME=Deck X=[1,2] Y=[0,1]",
  "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[2,3]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m"
];
const postsNear = (source, x, y) => resolve(source).terraces.flatMap((terrace) => (terrace.roof?.posts ?? []).map((post) => [terrace.name, post[0].x, post[0].y]))
  .filter(([, left, low]) => Math.abs(left + 60 - x) < 400 && Math.abs(low + 60 - y) < 400);

test("where two covered terraces meet at a small step, one post stands there", () => {
  const roofs = ["ROOF OVER=Veranda", "ROOF OVER=Deck"];
  const source = plan(...STEPPED, ...roofs);
  assert.deepEqual(errors(source), []);
  // The Deck's corner post; the Veranda rests on it. Each had its own, and the Veranda one at both ends of the step.
  assert.deepEqual(postsNear(source, 3880, 2940), [["Deck", 3880, 2880]]);
  // Whichever is written first, and however the plan is turned.
  assert.deepEqual(postsNear(plan(...STEPPED.slice(0, 2), STEPPED[3], STEPPED[2], ...STEPPED.slice(4), ...roofs.toReversed()), 3880, 2940), [["Deck", 3880, 2880]]);
  const count = (text) => resolve(text).terraces.flatMap((terrace) => terrace.roof?.posts ?? []).length;
  for (const turns of [0, 1, 2, 3]) for (const mirror of [false, true]) assert.equal(count(orientSource(source, turns, mirror)), count(source), `${turns} ${mirror}`);
  // With the Deck open to the sky, the Veranda has a post of its own, at the corner that points out.
  assert.deepEqual(postsNear(plan(...STEPPED, roofs[0]), 3880, 2940), [["Veranda", 3760, 2880]]);
});

test("the post two covered terraces share is the one of the higher roof", () => {
  // The Veranda leans on the house, so it is the lower one; under the house's own roof, up at the ceiling, it is higher
  // than a flat roof over the Deck, but not than a sloping one's high side.
  assert.deepEqual(postsNear(plan(...STEPPED, "ROOF COVERS=[Veranda]", "ROOF OVER=Deck TYPE=FLAT"), 3880, 2940), [["Veranda", 3760, 2880]]);
  assert.deepEqual(postsNear(plan(...STEPPED, "ROOF COVERS=[Veranda]", "ROOF OVER=Deck"), 3880, 2940), [["Deck", 3880, 2880]]);
  // A Deck against the house, and a free Pavilion whose lower edge steps where the Deck ends, at X = 8120.
  const source = plan(
    STEPPED[0], "GRID LINES_X=[4m,6m,8m,12m] LINES_Y=[4m,7m]", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=1m",
    "TERRACE NAME=Deck X=[1,3] Y=[0,1]", "TERRACE NAME=Pavilion X=[2,4] Y=[1,2]", "ROOF OVER=Deck", "ROOF OVER=Pavilion"
  );
  const eaves = Object.fromEntries(terraceRoofs(resolve(source)).map((shape) => [shape.terrace.name, shape.eaves]));
  assert.ok(eaves.Pavilion > eaves.Deck);
  assert.deepEqual(postsNear(source, 8120, 3940), [["Pavilion", 8120, 3880]]);
});

test("at a small step no roof hangs past the post it shares, whichever way the two fall", () => {
  // Both lean on the house, and the Deck's front meets the side of the longer Porch, whose edge steps in there.
  const source = (porch, deck) => plan(
    STEPPED[0], "GRID LINES_X=[4.5m,9m] LINES_Y=[2m,6m,10m]", "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[2,3]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m",
    "TERRACE NAME=Porch X=[0,1] Y=[0,2]", "TERRACE NAME=Deck X=[1,2] Y=[1,2]", `ROOF OVER=Porch${porch}`, `ROOF OVER=Deck${deck}`
  );
  const slopes = ["", " DOWN=LEFT", " DOWN=RIGHT", " TYPE=FLAT", " TYPE=HIP", " TYPE=GABLE"];
  for (const porch of slopes) for (const deck of slopes.filter((slope) => slope !== " DOWN=LEFT")) {
    const resolved = resolve(source(porch, deck));
    const shapes = Object.fromEntries(terraceRoofs(resolved).map((shape) => [shape.terrace.name, shape]));
    const near = resolved.terraces.flatMap(({ name, roof }) => roof.posts.map((post) => ({ name, at: { x: (post[0].x + post[2].x) / 2, y: (post[0].y + post[2].y) / 2 } })))
      .filter(({ at }) => Math.abs(at.x - 4560) < 200 && Math.abs(at.y - 1940) < 200);
    assert.equal(near.length, 1, `${porch} ${deck}`);
    const [{ name, at }] = near;
    // Both have a corner at (4620, 1880), the Porch's to its left and the Deck's to its right.
    const needed = Math.max(terraceRoofHeight(shapes.Porch, { x: 4560, y: 1940 }), terraceRoofHeight(shapes.Deck, { x: 4680, y: 1940 }));
    assert.ok(terraceRoofHeight(shapes[name], at) >= needed - 25, `${porch} ${deck}: ${name} ${terraceRoofHeight(shapes[name], at)} ${needed}`);
  }
});

test("of the posts at small steps in a row, one stays, and no span grows past 4.5m", () => {
  // The Veranda and the free-standing Deck meet corner to corner, outer walls 160mm past their lines: three small steps,
  // eight posts before. One of the Deck's stays: near the limit, one closer to the post in the middle of the Veranda.
  for (const across of [8000, 8990]) {
    const posts = resolve(plan(
      "DEFAULT INNER_THICKNESS=100mm BEARING_THICKNESS=100mm OUTER_THICKNESS=210mm", `GRID LINES_X=[2m,${2000 + across}mm,17m] LINES_Y=[2m,7m,11m]`,
      "ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[2,3]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m",
      "TERRACE NAME=Veranda X=[1,2] Y=[1,2]", "TERRACE NAME=Deck X=[2,3] Y=[0,1]", "ROOF OVER=Veranda", "ROOF OVER=Deck"
    )).terraces.flatMap((terrace) => terrace.roof.posts);
    const corner = posts.filter(([low]) => Math.abs(low.x - 1940 - across) < 400 && Math.abs(low.y - 1940) < 400);
    assert.equal(corner.length, 1, `${across}`);
    const middle = posts.find(([low]) => low.y === 1840 && low.x > 4000);
    assert.ok(corner[0][0].x - middle[1].x <= 4500, `${across}: ${corner[0][0].x - middle[1].x}`);
  }
});

test("a column beside a small step carries the roofs there, with no post", () => {
  const column = ["BEARING Y=[1]", "COLUMN X=1 Y=1"];
  assert.deepEqual(postsNear(plan(...STEPPED, "ROOF OVER=Veranda", "ROOF OVER=Deck", ...column), 3880, 2940), []);
  assert.deepEqual(postsNear(plan(...STEPPED, "ROOF OVER=Veranda", ...column), 3880, 2940), []);
});

// Two terraces side by side along the house, their lower edges in line at Y = 0.
const IN_LINE = [
  "DEFAULT INNER_THICKNESS=100mm BEARING_THICKNESS=100mm OUTER_THICKNESS=170mm",
  "GRID LINES_X=[4m,8m] LINES_Y=[3m,7m]",
  "TERRACE NAME=Porch X=[0,1] Y=[0,1]",
  "TERRACE NAME=Deck X=[1,2] Y=[0,1]",
  "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m"
];

test("where two covered terraces meet in line, one post stands there", () => {
  const roofs = ["ROOF OVER=Porch", "ROOF OVER=Deck"];
  const source = plan(...IN_LINE, ...roofs);
  assert.deepEqual(errors(source), []);
  const near = postsNear(source, 4000, 0);
  assert.equal(near.length, 1);
  assert.equal(near[0][0], "Deck");
  // Whichever is written first, and however the plan is turned.
  assert.deepEqual(postsNear(plan(...IN_LINE.slice(0, 2), IN_LINE[3], IN_LINE[2], ...IN_LINE.slice(4), ...roofs.toReversed()), 4000, 0), near);
  const count = (text) => resolve(text).terraces.flatMap((terrace) => terrace.roof?.posts ?? []).length;
  assert.equal(count(source), 3);
  for (const turns of [0, 1, 2, 3]) for (const mirror of [false, true]) assert.equal(count(orientSource(source, turns, mirror)), 3, `${turns} ${mirror}`);
  // Along a side they share, longer than a span, the posts in the middle of it too.
  assert.equal(count(source.replace("LINES_Y=[3m,7m]", "LINES_Y=[6m,10m]")), 6);
  // With the Deck open to the sky, the Porch has its own.
  assert.deepEqual(postsNear(plan(...IN_LINE, roofs[0]), 4000, 0).map(([name]) => name), ["Porch"]);
});

test("of two covered terraces in line, the post of the one that is higher there stays", () => {
  const stays = (...lines) => postsNear(plan(...IN_LINE, ...lines), 4000, 0).map(([name]) => name);
  // Falling to its far side, the Porch's roof is at its highest where it meets the Deck's.
  assert.deepEqual(stays("ROOF OVER=Porch DOWN=LEFT", "ROOF OVER=Deck"), ["Porch"]);
  assert.deepEqual(stays("ROOF OVER=Porch", "ROOF OVER=Deck DOWN=RIGHT"), ["Deck"]);
  // Under the house's own roof it goes up to the ceiling.
  assert.deepEqual(stays("ROOF COVERS=[Porch]", "ROOF OVER=Deck"), ["Porch"]);
  // A lean-to comes down to pass under the house's eaves, but not where a storey stands above: then its eaves are over
  // the flat roof beside it.
  const storeys = (above) => plan(
    ...IN_LINE.slice(0, 2), "STOREY NAME=Ground", ...IN_LINE.slice(2), "ROOF OVER=Porch TYPE=FLAT", "ROOF OVER=Deck DOWN=LEFT",
    ...(above ? ["STAIR NAME=Stairs X=[0,1] Y=[1,2] UP=TOP", "STOREY NAME=Upper", "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,2] Y=[1,2]"] : [])
  );
  assert.deepEqual(postsNear(storeys(false), 4000, 0).map(([name]) => name), ["Porch"]);
  assert.deepEqual(postsNear(storeys(true), 4000, 0).map(([name]) => name), ["Deck"]);
  // The one that stays is as high as either roof there, whichever way they fall.
  for (const porch of ["", " DOWN=LEFT", " DOWN=RIGHT", " TYPE=FLAT", " TYPE=HIP"]) for (const deck of ["", " DOWN=LEFT", " DOWN=RIGHT", " TYPE=FLAT", " TYPE=GABLE"]) {
    const resolved = resolve(plan(...IN_LINE, `ROOF OVER=Porch${porch}`, `ROOF OVER=Deck${deck}`));
    const heights = Object.fromEntries(terraceRoofs(resolved).map((shape) => [shape.terrace.name, terraceRoofHeight(shape, { x: shape.terrace.name === "Porch" ? 3940 : 4060, y: -60 })]));
    const [{ name }, ...more] = resolved.terraces.filter((terrace) => terrace.roof.posts.some(([low]) => Math.abs(low.x - 3940) < 100 && low.y < 200));
    assert.equal(more.length, 0);
    assert.ok(heights[name] >= Math.max(...Object.values(heights)) - 1, `${porch} ${deck}: ${name} ${JSON.stringify(heights)}`);
  }
});

test("where two covered terraces meet in line, a post stays that a span needs: none grows past 4.5m", () => {
  // Outside steps move the posts between the ends, so the last span is close to 4.5m.
  const posts = (...steps) => resolve(plan(
    IN_LINE[0], "GRID LINES_X=[8.8m,17.6m] LINES_Y=[3m,7m]", ...IN_LINE.slice(2), "ROOF OVER=Porch", "ROOF OVER=Deck", ...steps
  )).terraces.map((terrace) => terrace.roof.posts.filter(([low]) => low.y < 0).map(([low, high]) => [low.x, high.x]).sort((a, b) => a[0] - b[0]));
  const joint = (found) => found.map((own) => own.filter(([low]) => Math.abs(low - 8740) < 100));
  assert.deepEqual(joint(posts()), [[], [[8800, 8920]]]);
  // 4400mm to the Porch's post, 4520mm to the Deck's: the Porch's stays, and the Deck, with room to spare, rests on it.
  const one = posts("STEPS WALL=Porch_BOTTOM OFFSET=4.4m WIDTH=1.5m");
  assert.ok(one[0].some(([, high]) => high === 4280));
  assert.deepEqual(joint(one), [[[8680, 8800]], []]);
  // The Deck's next post is as far off: both stay.
  const two = posts("STEPS WALL=Porch_BOTTOM OFFSET=4.4m WIDTH=1.5m", "STEPS WALL=Deck_BOTTOM OFFSET=3.55m WIDTH=1m");
  assert.ok(two[1].some(([low]) => low === 13350));
  assert.deepEqual(joint(two), [[[8680, 8800]], [[8800, 8920]]]);
  for (const found of [posts(), one, two]) {
    const along = found.flat().sort((a, b) => a[0] - b[0]);
    assert.ok(Math.max(...along.slice(1).map(([low], k) => low - along[k][1])) <= 4500);
  }
});

test("a column where two covered terraces meet in line carries both, with no post", () => {
  assert.deepEqual(postsNear(plan(...IN_LINE, "ROOF OVER=Porch", "ROOF OVER=Deck", "BEARING Y=[0]", "COLUMN X=1 Y=0"), 4000, 0), []);
});

test("a carport keeps its own posts beside a covered terrace in line with it", () => {
  const carport = [...IN_LINE.slice(0, 2), IN_LINE[2].replace("NAME=Porch", "NAME=Porch TYPE=CARPORT"), ...IN_LINE.slice(3)];
  assert.deepEqual(postsNear(plan(...carport, "ROOF OVER=Deck"), 4000, 0).map(([name]) => name), ["Porch", "Deck"]);
});

test("a longer step keeps a post at each end", () => {
  // Outer walls 400mm thick: the step is 350mm.
  const source = plan(...STEPPED, "ROOF OVER=Veranda").replace("OUTER_THICKNESS=170mm", "OUTER_THICKNESS=400mm");
  assert.deepEqual(postsNear(source, 3590, 2880), [["Veranda", 3530, 2650], ["Veranda", 3530, 3000]]);
});

test("the veranda example checks clean", () => {
  const resolved = resolve(readFileSync("modules/core/test/plans/veranda.plandl.json", "utf8"));
  // The cottage has no bathroom, and is told so.
  assert.deepEqual(resolved.diagnostics.map(({ code, severity }) => [code, severity]), [["NO_BATHROOM", "advice"]]);
  const shapes = terraceRoofs(resolved).map((shape) => [shape.terrace.name, shape.type, shape.pitch, shape.eaves]);
  assert.deepEqual(shapes, [["Veranda", "SHED", 6.8, 2100], ["Pavilion", "HIP", 30, 2400]]);
});
