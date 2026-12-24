// node --test modules/core/test/*.test.mjs (after npm run build) — HALF rooms and their diagonal walls.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines, orientSource } from "@plandl/core/internal";
import { resolvePlan, summarizePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { buildingOf, parseAny, resolveAny } from "./plans.mjs";

function resolve(...lines) {
  const parsed = parseAny(["VERSION 1.0", "GRID LINES_X=[4m] LINES_Y=[3m]", ...lines].join("\n") + "\n");
  return resolvePlan(parsed.document, parsed.diagnostics);
}

const codes = (plan, severity) => plan.diagnostics.filter((diagnostic) => !severity || diagnostic.severity === severity).map((diagnostic) => diagnostic.code);
const messageOf = (plan, code) => plan.diagnostics.find((diagnostic) => diagnostic.code === code)?.message;
const diagonals = (plan) => plan.walls.filter((wall) => wall.start.x !== wall.end.x && wall.start.y !== wall.end.y);

test("a half room with the outside beyond its diagonal: an outer diagonal, and the floor inside all three walls", () => {
  const plan = resolve("ROOM NAME=A X=[0,1] Y=[0,1] HALF=BOTTOM_LEFT");
  assert.deepEqual(codes(plan, "error"), []);
  const [wall, ...more] = diagonals(plan);
  assert.equal(more.length, 0);
  assert.deepEqual([wall.start, wall.end], [{ x: 0, y: 3000 }, { x: 4000, y: 0 }]);
  assert.equal(wall.type, "OUTER");
  assert.equal(wall.bearing, false);
  assert.equal(wall.thickness, 400);
  assert.equal(wall.inside, 50);
  // The 3 x 4 x 5 m triangle, each side's inner face 50 mm in: legs of 3.8 m and 2.85 m.
  const room = plan.rooms[0];
  assert.deepEqual(room.innerDimensions.map(Math.round), [3800, 2850]);
  assert.equal(Math.round(room.area), 3800 * 2850 / 2);
  assert.equal(Math.round(room.wallLengths.DIAGONAL), 4750);
  // No wall runs along the rectangle's top or right side: that half is outside.
  assert.equal(plan.walls.filter((wall) => wall.start.y === 3000 && wall.end.y === 3000).length, 0);
  assert.equal(plan.walls.filter((wall) => wall.start.x === 4000 && wall.end.x === 4000).length, 0);
});

test("two halves merged into different rooms: an inner diagonal between them, and a door in it from BETWEEN", () => {
  const parsed = parseAny([
    "VERSION 1.0",
    "GRID LINES_X=[4m,7m] LINES_Y=[3m,6m]",
    "ROOM NAME=Left X=[0,1] Y=[0,1] MERGE=[LowNook]",
    "ROOM NAME=LowNook X=[1,2] Y=[0,1] HALF=BOTTOM_LEFT",
    "ROOM NAME=HighNook X=[1,2] Y=[0,1] HALF=TOP_RIGHT",
    "ROOM NAME=Above X=[0,2] Y=[1,2] MERGE=[HighNook]",
    "DOOR BETWEEN=[Above,Left] WIDTH=900mm AT=CENTER"
  ].join("\n") + "\n");
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(codes(plan, "error"), []);
  const [wall] = diagonals(plan);
  assert.equal(wall.type, "INNER");
  assert.equal(wall.thickness, 100);
  assert.deepEqual(wall.rooms.sort(), ["HighNook", "LowNook"]);
  // Left and LowNook are one space, and so are Above and HighNook: no wall between the members.
  assert.equal(plan.walls.filter((candidate) => candidate.rooms.includes("Left") && candidate.rooms.includes("LowNook")).length, 0);
  assert.equal(plan.walls.filter((candidate) => candidate.rooms.includes("Above") && candidate.rooms.includes("HighNook")).length, 0);
  const door = plan.openings.find((opening) => !opening.inferred);
  assert.equal(door.wall, "LowNook_DIAGONAL");
  assert.equal(door.side, "DIAGONAL");
  const counterpart = plan.openings.find((opening) => opening.inferred);
  assert.equal(counterpart.wall, "HighNook_DIAGONAL");
  assert.equal(counterpart.hinge, door.hinge === "LEFT" ? "RIGHT" : "LEFT");
  assert.deepEqual(plan.connections.map((connection) => connection.rooms), [["LowNook", "HighNook"]]);
  // The door's landing on each side of the diagonal is square to it.
  const [front] = door.clearance;
  const along = { x: front.area[1].x - front.area[0].x, y: front.area[1].y - front.area[0].y };
  const out = { x: front.area[3].x - front.area[0].x, y: front.area[3].y - front.area[0].y };
  assert.ok(Math.abs(along.x * out.x + along.y * out.y) < 1e-6);
  const rows = summarizePlan(plan).rooms;
  assert.equal(rows.find((row) => row.name === "LowNook").half, "BOTTOM_LEFT");
});

test("only the other half of the same rectangle may share it", () => {
  const plan = resolve("ROOM NAME=A X=[0,1] Y=[0,1] HALF=BOTTOM_LEFT", "ROOM NAME=B X=[0,1] Y=[0,1] HALF=BOTTOM_LEFT");
  assert.equal(
    messageOf(plan, "ROOM_OVERLAP"),
    "A and B overlap. B is HALF=BOTTOM_LEFT of X=[0,1] Y=[0,1]: only a room with HALF=TOP_RIGHT and the same X and Y may share that rectangle."
  );
  const parsed = parseAny("VERSION 1.0\nGRID LINES_X=[4m] LINES_Y=[3m]\nROOM NAME=A X=[0,1] Y=[0,1] HALF=LOWER_LEFT\n");
  assert.equal(
    parsed.diagnostics[0].message,
    "ROOM HALF must be the corner of the rectangle the room keeps: BOTTOM_LEFT, BOTTOM_RIGHT, TOP_LEFT, TOP_RIGHT."
  );
});

test("windows fit the diagonal's inner face, and furniture keeps off it", () => {
  const plan = resolve(
    "ROOM NAME=A X=[0,1] Y=[0,1] HALF=BOTTOM_LEFT",
    "WINDOW WALL=A_DIAGONAL OFFSET=0 WIDTH=5m",
    "SOFA WALL=A_DIAGONAL OFFSET=0 WIDTH=1.6m",
    "BED WALL=A_BOTTOM OFFSET=0 WIDTH=1.6m"
  );
  assert.equal(messageOf(plan, "OPENING_OUTSIDE_WALL"), "WINDOW does not fit on A_DIAGONAL at OFFSET 0mm with WIDTH 5000mm. Usable wall length: 4750mm.");
  assert.equal(messageOf(plan, "FURNITURE_ON_DIAGONAL"), "SOFA cannot stand on A_DIAGONAL: furniture stands against straight walls only. Put it on A_BOTTOM or A_LEFT.");
  // 1.6 m along the bottom leg, the diagonal's inner face is 1.65 m above the floor's edge.
  assert.equal(
    messageOf(plan, "FURNITURE_OUTSIDE_ROOM"),
    "BED on A_BOTTOM (OFFSET 0, WIDTH 1.6m) is 2000mm deep, but A has only 1650mm of floor in front of it. Make DEPTH at most 1650mm, or put it on another wall."
  );
});

test("a door on the diagonal must fit the other half's side too", () => {
  const plan = resolve(
    "ROOM NAME=A X=[0,1] Y=[0,1] HALF=TOP_LEFT",
    "ROOM NAME=B X=[0,1] Y=[0,1] HALF=BOTTOM_RIGHT",
    "DOOR WALL=A_DIAGONAL OFFSET=0 WIDTH=900mm"
  );
  assert.equal(
    messageOf(plan, "DOOR_COUNTERPART_FIT"),
    "The door on A_DIAGONAL at OFFSET 0mm does not fit the adjoining room B, whose side of the diagonal runs from 50mm to 4750mm along A_DIAGONAL. Use an OFFSET from 50mm to 3850mm."
  );
  const merged = resolve(
    "ROOM NAME=A X=[0,1] Y=[0,1] HALF=TOP_LEFT MERGE=[B]",
    "ROOM NAME=B X=[0,1] Y=[0,1] HALF=BOTTOM_RIGHT",
    "WINDOW WALL=A_DIAGONAL OFFSET=0 WIDTH=1m"
  );
  assert.equal(diagonals(merged).length, 0);
  assert.equal(
    messageOf(merged, "OPENING_OUTSIDE_WALL"),
    "A has no diagonal wall: only a ROOM with HALF has one, and none stands between two halves merged into one space."
  );
  const square = resolve("ROOM NAME=A X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,A] SIDE=DIAGONAL WIDTH=900mm");
  assert.equal(messageOf(square, "ROOMS_NOT_ADJACENT"), "A meets the outside only on its LEFT, RIGHT, BOTTOM, TOP side, not DIAGONAL.");
});

test("a half room spanning several grid cells keeps one diagonal and no walls on the lines inside it", () => {
  const parsed = parseAny([
    "VERSION 1.0",
    "GRID LINES_X=[2m,4m] LINES_Y=[1.5m,3m]",
    "ROOM NAME=A X=[0,2] Y=[0,2] HALF=BOTTOM_LEFT"
  ].join("\n") + "\n");
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(codes(plan, "error"), []);
  assert.equal(diagonals(plan).length, 1);
  // Only the two legs, two pieces each, and the diagonal.
  assert.equal(plan.walls.length, 5);
  assert.deepEqual(plan.rooms[0].innerDimensions.map(Math.round), [3800, 2850]);
});

test("the example plan checks clean, keeps its numbers when turned, and draws its triangles and diagonals", () => {
  const source = readFileSync(new URL("../../../examples/diagonal-walls.plandl.json", import.meta.url), "utf8");
  const parsed = parseAny(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(plan.diagnostics, []);
  const area = summarizePlan(plan).netArea;
  for (const [turns, mirror] of [[1, false], [2, false], [3, false], [0, true], [1, true], [2, true], [3, true]]) {
    const turned = parseAny(orientSource(source, turns, mirror));
    const again = resolvePlan(turned.document, turned.diagnostics);
    assert.deepEqual(again.diagnostics, [], `turned ${turns} ${mirror}`);
    assert.ok(Math.abs(summarizePlan(again).netArea - area) < 1);
  }
  const svg = renderSvg(plan);
  // The bay's triangle floor and both diagonals are drawn.
  assert.match(svg, /<polygon points="(?:[\d.-]+,[\d.-]+ ){2}[\d.-]+,[\d.-]+" fill="#f7fafc"/);
  assert.equal(diagonals(plan).length, 2);
});

test("a door in an outer diagonal is a way in, written with BETWEEN or on its wall", () => {
  const rooms = ["ROOM NAME=A X=[0,1] Y=[0,1] HALF=BOTTOM_LEFT"];
  for (const line of ["DOOR BETWEEN=[OUTSIDE,A] SIDE=DIAGONAL WIDTH=900mm AT=CENTER", "DOOR WALL=A_DIAGONAL OFFSET=1925mm WIDTH=900mm", "OPENING BETWEEN=[A,OUTSIDE] SIDE=DIAGONAL WIDTH=900mm AT=CENTER"]) {
    const plan = resolve(...rooms, line);
    assert.deepEqual(codes(plan, "error"), [], line);
    assert.ok(!codes(plan).includes("NO_ENTRANCE"), line);
    const [opening] = plan.openings;
    assert.equal(opening.side, "DIAGONAL", line);
    // It runs along the diagonal, falling from the top left corner to the bottom right one.
    assert.ok(Math.abs((opening.end.y - opening.start.y) / (opening.end.x - opening.start.x) + 3 / 4) < 1e-6, line);
    assert.deepEqual(plan.connections[0].rooms.toSorted(), ["A", "OUTSIDE"], line);
  }
  assert.ok(codes(resolve(...rooms)).includes("NO_ENTRANCE"));
});
