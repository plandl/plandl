// node --test modules/core/test/*.test.mjs (after npm run build) — WINDOW TALL=TRUE OPENING=...: the old French window, still read and drawn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { orientSource, parseLines } from "@plandl/core/internal";
import { openingLeaves, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

const plan = (...lines) => ["VERSION 1.0", "GRID LINES_X=[5m] LINES_Y=[4m]", "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm AT=END", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

const errors = (source) => resolve(source).diagnostics.filter((diagnostic) => diagnostic.severity === "error").map((diagnostic) => diagnostic.message);

function found(source, code) {
  const resolved = resolve(source);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => diagnostic.code === code).map((diagnostic) => diagnostic.message);
}

const window = (source) => resolve(source).openings.find((opening) => opening.type === "WINDOW");

test("OPENING on a tall window makes it a French window: a pair of leaves, unless LEAVES=1 on a HINGE", () => {
  const pair = window(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE OPENING=INWARD"));
  assert.equal(pair.leaves, 2);
  assert.equal(pair.swing, "INWARD");
  assert.equal(pair.hinge, undefined);
  const one = window(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=900mm TALL=TRUE OPENING=OUTWARD LEAVES=1 HINGE=RIGHT"));
  assert.equal(one.leaves, 1);
  assert.equal(one.swing, "OUTWARD");
  assert.equal(one.hinge, "RIGHT");
  assert.equal(window(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=900mm TALL=TRUE OPENING=INWARD LEAVES=1")).hinge, "LEFT");
  // Without OPENING a tall window is fixed glass, as before.
  const fixed = window(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE"));
  assert.equal("leaves" in fixed, false);
  assert.equal(fixed.swing, undefined);
});

test("only a tall window opens, only with OPENING, and HINGE only for one leaf", () => {
  const [sill] = errors(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m OPENING=INWARD"));
  assert.match(sill, /it takes no OPENING: only a DOOR opens\. Remove OPENING, and for a way out write DOOR with GLASS=TRUE/);
  const [ceiling] = errors(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=CEILING OPENING=INWARD"));
  assert.match(ceiling, /only a DOOR opens/);
  const [noOpening] = errors(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE LEAVES=1"));
  assert.match(noOpening, /Only a DOOR opens: remove LEAVES to keep the WINDOW as it is, or write DOOR with GLASS=TRUE and LEAVES/);
  const [pairHinge] = errors(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE OPENING=INWARD HINGE=RIGHT"));
  assert.match(pairHinge, /write DOOR with GLASS=TRUE HINGE=RIGHT for one leaf, or GLASS=TRUE LEAVES=2 for a pair/);
  const [three] = errors(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE OPENING=INWARD LEAVES=3"));
  assert.match(three, /LEAVES/);
  assert.match(three, /1 or 2/);
});

test("a pair hangs half a door's leaf on each jamb; one leaf hangs on its HINGE like a door's", () => {
  const [left, right] = openingLeaves(window(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE OPENING=INWARD")));
  // 2m less a 50mm frame each side, halved.
  assert.equal(left.width, 950);
  assert.equal(right.width, 950);
  assert.deepEqual([left.closed.x, right.closed.x], [1, -1]);
  // Living_TOP: INWARD swings down into the room.
  assert.equal(left.open.y, -1);
  const [one] = openingLeaves(window(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=900mm TALL=TRUE OPENING=OUTWARD LEAVES=1 HINGE=RIGHT")));
  assert.equal(one.width, 800);
  assert.equal(one.open.y, 1);
  const door = resolve(plan("DOOR WALL=Living_TOP OFFSET=1m WIDTH=900mm HINGE=RIGHT OPENING=OUTWARD")).openings.find((opening) => opening.wall === "Living_TOP");
  assert.deepEqual(openingLeaves(door), [one]);
});

test("furniture in a French window's swing is a warning that says how far the leaves sweep", () => {
  // A table 700mm from the wall: clear of the 600mm window clearance, but in the 950mm the leaves sweep.
  const table = "TABLE WALL=Living_TOP OFFSET=1m PADDING=700mm WIDTH=2m DEPTH=800mm CHAIRS=[]";
  const [message, ...rest] = found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE OPENING=INWARD", table), "FURNITURE_IN_DOOR_SWING");
  assert.ok(message, "a warning");
  assert.match(message, /is in the way of the French window as it opens\./);
  assert.match(message, /Keep it out of OFFSET 1000mm-3000mm on that wall/);
  assert.equal(rest.length, 1, "both leaves");
  // A piece on another wall is told how far the leaves sweep.
  const [chair] = found(plan("WINDOW WALL=Living_TOP OFFSET=200mm WIDTH=2m TALL=TRUE OPENING=INWARD", "ARMCHAIR WALL=Living_LEFT OFFSET=2.9m WIDTH=850mm"), "FURNITURE_IN_DOOR_SWING");
  assert.match(chair, /The armchair in Living is in the way of the French window as it opens\. Each leaf sweeps 950mm into Living\. Move it: OFFSET=2100mm\./);
  assert.deepEqual(found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE OPENING=INWARD", table), "CLEARANCE_BLOCKED"), []);
  // The same window shut for good: no swing to keep clear.
  assert.deepEqual(found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE", table), "FURNITURE_IN_DOOR_SWING"), []);
  // Opening outward, the leaves swing outside, and the table may stand there.
  assert.deepEqual(found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE OPENING=OUTWARD", table), "FURNITURE_IN_DOOR_SWING"), []);
  // A sofa right in front of the glass is in the leaves' way: said once, as that, not again as in the window's clearance.
  const sofa = plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE OPENING=INWARD", "SOFA WALL=Living_TOP OFFSET=1m PADDING=100mm WIDTH=2m");
  assert.equal(found(sofa, "FURNITURE_IN_DOOR_SWING").length, 2);
  assert.deepEqual(found(sofa, "CLEARANCE_BLOCKED"), []);
});

test("a French window's leaves and a door's may not swing into the same floor; its own pair may", () => {
  assert.deepEqual(found(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE OPENING=INWARD"), "DOOR_SWINGS_COLLIDE"), []);
  const source = [
    "VERSION 1.0", "GRID LINES_X=[5m,8m] LINES_Y=[4m]",
    "ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]", "ROOM NAME=Hall TYPE=CIRCULATION X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm",
    "DOOR WALL=Living_RIGHT OFFSET=3m WIDTH=900mm HINGE=LEFT OPENING=INWARD",
    "WINDOW WALL=Living_TOP OFFSET=3m WIDTH=1.8m TALL=TRUE OPENING=INWARD"
  ].join("\n") + "\n";
  const [message] = found(source, "DOOR_SWINGS_COLLIDE");
  assert.match(message, /^The (French window|door) .* and the (French window|door) .* hit each other when they open/);
});

test("upstairs, a French window opening outward over the drop is a warning; onto a balcony it is not", () => {
  const upstairs = (window) => [
    "VERSION 1.0", "GRID LINES_X=[4m,7m] LINES_Y=[3m]",
    "STOREY NAME=Ground", "ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm",
    "STOREY NAME=Upper", "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]", "TERRACE NAME=Balcony X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[Bedroom,Balcony] WIDTH=900mm", "BED WALL=Bedroom_LEFT OFFSET=0 WIDTH=900mm", window
  ].join("\n") + "\n";
  const [message] = found(upstairs("WINDOW WALL=Bedroom_TOP OFFSET=1m WIDTH=1.2m TALL=TRUE OPENING=OUTWARD"), "DOOR_OVER_DROP");
  assert.match(message, /The French window in Bedroom opens outward over a drop/);
  assert.match(message, /Write OPENING=INWARD/);
  assert.deepEqual(found(upstairs("WINDOW WALL=Bedroom_TOP OFFSET=1m WIDTH=1.2m TALL=TRUE OPENING=INWARD"), "DOOR_OVER_DROP"), []);
  assert.deepEqual(found(upstairs("WINDOW WALL=Bedroom_RIGHT OFFSET=1m WIDTH=1.2m TALL=TRUE OPENING=OUTWARD"), "DOOR_OVER_DROP"), []);
});

test("the drawing shows a French window's leaves open in the window blue, each with its dashed swing", () => {
  const svg = renderSvg(resolve(plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=2m TALL=TRUE OPENING=INWARD")));
  assert.equal((svg.match(/fill="none" stroke="#3182ce" stroke-width="12" stroke-dasharray="40 30"/g) ?? []).length, 2);
  assert.equal((svg.match(/fill="#3182ce" stroke="none"/g) ?? []).length, 2);
  // Its glass is in the leaves, not across the wall; the threshold stays.
  assert.equal((svg.match(/stroke="#3182ce" stroke-width="18"/g) ?? []).length, 0);
  assert.equal((svg.match(/stroke="#4a5568" stroke-width="12"/g) ?? []).length, 1);
});

test("mirrored, a one-leaf French window hangs on the other jamb; a pair needs no HINGE", () => {
  const source = plan("WINDOW WALL=Living_TOP OFFSET=1m WIDTH=900mm TALL=TRUE OPENING=INWARD LEAVES=1 HINGE=LEFT", "WINDOW WALL=Living_LEFT OFFSET=1m WIDTH=1.6m TALL=TRUE OPENING=INWARD");
  const mirrored = orientSource(source, 0, true);
  assert.match(mirrored, /WINDOW WALL=Living_TOP OFFSET=3000mm WIDTH=900mm TALL=TRUE OPENING=INWARD LEAVES=1 HINGE=RIGHT/);
  assert.match(mirrored, /WINDOW WALL=Living_RIGHT OFFSET=1000mm WIDTH=1.6m TALL=TRUE OPENING=INWARD\n/);
  assert.deepEqual(errors(mirrored), []);
});
