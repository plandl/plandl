// node --test modules/core/test/*.test.mjs (after npm run build) — DOOR LEAVES=2, TYPE=SLIDING and TYPE=POCKET.
import assert from "node:assert/strict";
import { test } from "node:test";
import { inferSource, openingLeaves, orientSource, parsePlan, resolvePlan, slidingLeaves } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";

// A 4m room over another: the wall between them has 3.9m clear, OFFSET 0 at x = 50mm.
const plan = (...lines) => ["VERSION 1.0", "GRID LINES_X=[4m] LINES_Y=[3m,6m]", "ROOM NAME=Low X=[0,1] Y=[0,1]", "ROOM NAME=High X=[0,1] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Low] SIDE=BOTTOM WIDTH=900mm AT=CENTER", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}
const errors = (source) => resolve(source).diagnostics.filter((entry) => entry.severity === "error").map((entry) => entry.message);
function found(source, code) {
  const { diagnostics } = resolve(source);
  assert.deepEqual(diagnostics.filter((entry) => entry.severity === "error"), []);
  return diagnostics.filter((entry) => entry.code === code).map((entry) => entry.message);
}
const CODES = ["SLIDING_DOOR_NO_WALL", "SLIDING_DOOR_BLOCKED", "POCKET_WALL_TOO_THIN", "POCKET_IN_BEARING_WALL"];
const slidingWarnings = (source) => CODES.flatMap((code) => found(source, code));
const inner = (source) => resolve(source).openings.find((opening) => opening.location.line === 6 && !opening.inferred);

test("a double door hangs half a leaf on each jamb, each sweeping its own quarter circle", () => {
  const source = plan("DOOR WALL=High_BOTTOM OFFSET=1m WIDTH=1.5m LEAVES=2");
  const door = inner(source);
  assert.equal(door.leaves, 2);
  assert.equal(door.hinge, undefined);
  assert.equal(door.swing, "INWARD");
  // 1500mm less a 50mm frame each side, halved.
  assert.deepEqual(openingLeaves(door).map((leaf) => leaf.width), [700, 700]);
  // The landing needs no more than its 800mm: each leaf reaches only 700mm.
  assert.equal(door.clearance.find((area) => area.where === "FRONT").depth, 800);
  // A desk 750mm up from the wall clears both leaves; at 600mm it stands in them.
  const desk = (padding) => source + `DESK WALL=High_BOTTOM OFFSET=1.2m PADDING=${padding}mm WIDTH=1.1m CLEARANCE=0\n`;
  assert.equal(found(desk(750), "FURNITURE_IN_DOOR_SWING").length, 0);
  const [swept] = found(desk(400), "FURNITURE_IN_DOOR_SWING");
  assert.match(swept, /in the swing of the double door on High_BOTTOM/);
  // LEAVES=1 is the default, so the plan is the same with it.
  assert.equal("leaves" in inner(plan("DOOR WALL=High_BOTTOM OFFSET=1m WIDTH=900mm LEAVES=1")), false);
});

test("parameters that make no sense for a door's type are errors that say what to write", () => {
  const error = (fields) => errors(plan(`DOOR WALL=High_BOTTOM OFFSET=1m WIDTH=900mm ${fields}`))[0] ?? "";
  assert.match(error("LEAVES=2 HINGE=LEFT"), /hangs one leaf on each jamb, so it takes no HINGE/);
  assert.match(error("TYPE=SLIDING HINGE=LEFT"), /does not swing, so it takes no HINGE.*SLIDE=START or SLIDE=END/);
  assert.match(error("TYPE=POCKET OPENING=INWARD"), /slides into its wall and does not swing, so it takes no OPENING/);
  assert.match(error("SLIDE=END"), /A hinged DOOR swings, so it takes no SLIDE. Write TYPE=SLIDING SLIDE=END/);
  assert.match(error("TYPE=SLIDING SLIDE=END LEAVES=2"), /slides one leaf each way, so it takes no SLIDE/);
  assert.match(error("TYPE=SECTIONAL LEAVES=2"), /opens overhead.*takes no LEAVES/);
  assert.match(error("TYPE=SLIDING SLIDE=LEFT"), /SLIDE must be START or END/);
  assert.match(error("LEAVES=3"), /1 or 2: LEAVES=2 is a double door/);
  assert.match(error("TYPE=BARN"), /Write TYPE=SLIDING\./);
  assert.match(error("TYPE=DOUBLE"), /Write LEAVES=2\./);
});

test("a SLIDING leaf runs along its side of the wall, a POCKET leaf inside it, toward SLIDE", () => {
  const sliding = inner(plan("DOOR WALL=High_BOTTOM OFFSET=1m WIDTH=900mm TYPE=SLIDING SLIDE=END"));
  assert.deepEqual(sliding.slide, { type: "SLIDING", to: "END", face: "INWARD" });
  assert.equal(sliding.hinge, undefined);
  assert.equal(sliding.swing, undefined);
  // Off the 50mm face of the wall, 20mm past the casing, 40mm thick.
  assert.deepEqual(slidingLeaves(sliding), [{ to: "END", closed: [0, 900], open: [900, 1800], across: [70, 110] }]);
  const outward = inner(plan("DOOR WALL=High_BOTTOM OFFSET=1m WIDTH=900mm TYPE=SLIDING SLIDE=START OPENING=OUTWARD"));
  assert.deepEqual(slidingLeaves(outward), [{ to: "START", closed: [0, 900], open: [-900, 0], across: [-110, -70] }]);
  const pocket = inner(plan("DOOR WALL=High_BOTTOM OFFSET=1.2m WIDTH=1.6m TYPE=POCKET LEAVES=2"));
  assert.deepEqual(slidingLeaves(pocket), [
    { to: "START", closed: [0, 800], open: [-800, 0], across: [-20, 20] },
    { to: "END", closed: [800, 1600], open: [1600, 2400], across: [-20, 20] }
  ]);
  // The other room's counterpart has the same leaf: the same end of the wall, on the side it calls outward.
  const other = resolve(plan("DOOR WALL=High_BOTTOM OFFSET=1m WIDTH=900mm TYPE=SLIDING SLIDE=END")).openings.find((opening) => opening.inferred);
  assert.deepEqual(other.slide, { type: "SLIDING", to: "END", face: "OUTWARD" });
  // It swings into no room, and sweeps no floor.
  const resolved = resolve(plan("DOOR BETWEEN=[Low,High] WIDTH=900mm TYPE=POCKET", "CABINET WALL=High_BOTTOM OFFSET=2.2m WIDTH=1m"));
  assert.equal(resolved.connections.find((connection) => connection.rooms.includes("High")).swingsInto, undefined);
  assert.deepEqual(resolved.diagnostics.filter((entry) => entry.code === "FURNITURE_IN_DOOR_SWING"), []);
});

test("without SLIDE a door slides toward the end with more free wall, and infer writes which", () => {
  const to = (fields) => inner(plan(`DOOR ${fields}`)).slide.to;
  assert.equal(to("BETWEEN=[Low,High] WIDTH=900mm TYPE=SLIDING"), "END");
  assert.equal(to("BETWEEN=[Low,High] WIDTH=900mm TYPE=SLIDING AT=END"), "START");
  assert.equal(to("BETWEEN=[Low,High] WIDTH=900mm TYPE=SLIDING AT=CENTER"), "START", "a tie is START");
  const source = plan("DOOR BETWEEN=[Low,High] WIDTH=900mm TYPE=SLIDING");
  const parsed = parsePlan(source);
  const inferred = inferSource(source, parsed.document, resolvePlan(parsed.document, parsed.diagnostics));
  assert.match(inferred, /TYPE=SLIDING INFER WALL=High_BOTTOM OFFSET=100mm OPENING=INWARD SLIDE=END CONNECTS=\[High,Low\]$/m);
  assert.deepEqual(resolve(inferred).diagnostics.filter((entry) => entry.code === "INFER_MISMATCH"), []);
  assert.equal(found(inferred.replace("SLIDE=END CONNECTS", "SLIDE=START CONNECTS"), "INFER_MISMATCH").length, 1);
  // A garage door has no hinge and no swing to write.
  const garage = ["VERSION 1.0", "GRID LINES_X=[4m] LINES_Y=[7m]", "ROOM NAME=G TYPE=GARAGE X=[0,1] Y=[0,1]", "DOOR BETWEEN=[OUTSIDE,G] SIDE=BOTTOM WIDTH=2.5m TYPE=ROLLER"].join("\n");
  const garageParsed = parsePlan(garage);
  assert.doesNotMatch(inferSource(garage, garageParsed.document, resolvePlan(garageParsed.document, garageParsed.diagnostics)), /undefined/);
});

test("SLIDING_DOOR_NO_WALL measures the free wall to a wall, the wall's end or another opening, and says the fix", () => {
  // 200mm to the left wall at START, 2800mm at END.
  const [start] = found(plan("DOOR WALL=High_BOTTOM OFFSET=200mm WIDTH=900mm TYPE=SLIDING SLIDE=START"), "SLIDING_DOOR_NO_WALL");
  assert.match(start, /slides its 900mm leaf along the wall toward START, but only 200mm is free there before another wall stands in the way/);
  assert.match(start, /Write SLIDE=END, where 2800mm is free, or move the door to OFFSET=900mm\./);
  // Both fixes are right.
  assert.deepEqual(slidingWarnings(plan("DOOR WALL=High_BOTTOM OFFSET=200mm WIDTH=900mm TYPE=SLIDING SLIDE=END")), []);
  assert.deepEqual(slidingWarnings(plan("DOOR WALL=High_BOTTOM OFFSET=900mm WIDTH=900mm TYPE=SLIDING SLIDE=START")), []);
  // Another opening in the wall is in the way: 1400 - 1100 = 300mm.
  const [opening] = found(plan("DOOR WALL=High_BOTTOM OFFSET=200mm WIDTH=900mm TYPE=POCKET SLIDE=END", "OPENING WALL=High_BOTTOM OFFSET=1.4m WIDTH=1m"), "SLIDING_DOOR_NO_WALL");
  assert.match(opening, /into the wall toward END, but only 300mm is free there before the opening on High_BOTTOM \(OFFSET 1400mm-2400mm\) is in the way/);
  // Too wide for the wall: 3900mm takes a door half as wide.
  const [wide] = found(plan("DOOR WALL=High_BOTTOM OFFSET=800mm WIDTH=2.3m TYPE=SLIDING SLIDE=START"), "SLIDING_DOOR_NO_WALL");
  assert.match(wide, /Make WIDTH at most 1950mm/);
  // A pair needs half as much on each side.
  assert.deepEqual(slidingWarnings(plan("DOOR WALL=High_BOTTOM OFFSET=1.1m WIDTH=1.6m TYPE=SLIDING LEAVES=2")), []);
  const [pair] = found(plan("DOOR WALL=High_BOTTOM OFFSET=500mm WIDTH=1.6m TYPE=SLIDING LEAVES=2"), "SLIDING_DOOR_NO_WALL");
  assert.match(pair, /slides its 800mm leaf along the wall toward START, but only 500mm is free.*Move the door to OFFSET=800mm/);
  // BETWEEN has no OFFSET to change, so the fix is written for a named wall.
  const [between] = found(plan("DOOR BETWEEN=[Low,High] WIDTH=900mm TYPE=SLIDING SLIDE=START"), "SLIDING_DOOR_NO_WALL");
  assert.match(between, /WALL=High_BOTTOM OFFSET=900mm in place of BETWEEN/);
  // Two doors may not slide open over the same wall, but may from its two sides.
  const two = (side) => plan(`DOOR WALL=High_BOTTOM OFFSET=100mm WIDTH=700mm TYPE=SLIDING SLIDE=END`, `DOOR WALL=High_BOTTOM OFFSET=2m WIDTH=700mm TYPE=SLIDING SLIDE=START${side}`);
  const [clash] = found(two(""), "SLIDING_DOOR_NO_WALL");
  assert.match(clash, /slide open onto the same 200mm of wall/);
  assert.deepEqual(found(two(" OPENING=OUTWARD"), "SLIDING_DOOR_NO_WALL"), []);
});

test("a wall that meets the far side stops a pocket, not a leaf on this side", () => {
  const source = (type) => ["VERSION 1.0", "GRID LINES_X=[2m,4m] LINES_Y=[3m,6m]", "ROOM NAME=High X=[0,2] Y=[1,2]", "ROOM NAME=A X=[0,1] Y=[0,1]", "ROOM NAME=B X=[1,2] Y=[0,1]",
    `DOOR WALL=High_BOTTOM OFFSET=800mm WIDTH=900mm TYPE=${type} SLIDE=END`].join("\n");
  assert.deepEqual(found(source("SLIDING"), "SLIDING_DOOR_NO_WALL"), []);
  // The wall between A and B: 1950 - 1750 = 200mm on.
  assert.match(found(source("POCKET"), "SLIDING_DOOR_NO_WALL")[0], /only 200mm is free there before another wall stands in the way/);
});

test("SLIDING_DOOR_BLOCKED: nothing stands or hangs in the 60mm a sliding leaf runs in", () => {
  const door = "DOOR WALL=High_BOTTOM OFFSET=1.2m WIDTH=900mm TYPE=SLIDING SLIDE=END";
  const [blocked] = found(plan(door, "WARDROBE WALL=High_BOTTOM OFFSET=2.2m WIDTH=1.2m"), "SLIDING_DOOR_BLOCKED");
  assert.match(blocked, /WARDROBE on High_BOTTOM .* stands where the SLIDING door on High_BOTTOM \(OFFSET 1200mm-2100mm\) slides open/);
  assert.match(blocked, /Its leaf runs 900mm past the opening's END \(high-OFFSET\) edge, within 60mm of the wall's face/);
  assert.match(blocked, /PADDING=60mm.*write SLIDE=START/);
  assert.deepEqual(slidingWarnings(plan(door, "WARDROBE WALL=High_BOTTOM OFFSET=2.2m PADDING=60mm WIDTH=1.2m")), []);
  assert.deepEqual(slidingWarnings(plan(door.replace("SLIDE=END", "SLIDE=START"), "WARDROBE WALL=High_BOTTOM OFFSET=2.2m WIDTH=1.2m")), []);
  assert.match(found(plan(door, "WALL_CABINET WALL=High_BOTTOM OFFSET=2.2m WIDTH=1.2m"), "SLIDING_DOOR_BLOCKED")[0], /hangs where/);
  // The leaf hangs on the other side of the wall, or in it.
  assert.deepEqual(slidingWarnings(plan(`${door} OPENING=OUTWARD`, "WARDROBE WALL=High_BOTTOM OFFSET=2.2m WIDTH=1.2m")), []);
  assert.deepEqual(slidingWarnings(plan(door.replace("SLIDING", "POCKET"), "WARDROBE WALL=High_BOTTOM OFFSET=2.2m WIDTH=1.2m")), []);
});

test("a pocket needs an inner wall at least 100mm thick that is not bearing", () => {
  const door = "DOOR WALL=High_BOTTOM OFFSET=100mm WIDTH=900mm TYPE=POCKET";
  assert.deepEqual(slidingWarnings(plan(door)), []);
  const thin = plan(door).replace("ROOM NAME=Low", "DEFAULT INNER_THICKNESS=80mm\nROOM NAME=Low");
  assert.match(found(thin, "POCKET_WALL_TOO_THIN")[0], /slides into a 80mm wall, but a pocket needs one at least 100mm thick/);
  const bearing = plan(door).replace("ROOM NAME=Low", "BEARING X=[] Y=[1]\nROOM NAME=Low");
  assert.match(found(bearing, "POCKET_IN_BEARING_WALL")[0], /is cut into a bearing wall.*span 1800mm, twice the door/);
  assert.match(found(plan("DOOR WALL=High_TOP OFFSET=100mm WIDTH=900mm TYPE=POCKET"), "POCKET_IN_BEARING_WALL")[0], /an outer wall/);
});

test("turning and mirroring a plan turns the way its doors slide", () => {
  const source = plan("DOOR BETWEEN=[Low,High] WIDTH=900mm TYPE=SLIDING", "DOOR WALL=High_TOP OFFSET=300mm WIDTH=1m TYPE=SLIDING SLIDE=END OPENING=OUTWARD", "DOOR WALL=High_LEFT OFFSET=700mm WIDTH=1.4m LEAVES=2");
  const centre = (opening, leaf) => {
    const span = Math.hypot(opening.end.x - opening.start.x, opening.end.y - opening.start.y);
    const at = (leaf.open[0] + leaf.open[1]) / 2 / span;
    const normal = { TOP: [0, -1], BOTTOM: [0, 1], LEFT: [1, 0], RIGHT: [-1, 0] }[opening.side];
    const d = (leaf.across[0] + leaf.across[1]) / 2;
    return [opening.start.x + (opening.end.x - opening.start.x) * at + normal[0] * d, opening.start.y + (opening.end.y - opening.start.y) * at + normal[1] * d];
  };
  const parked = (text) => resolve(text).openings.filter((opening) => opening.slide && !opening.inferred).map((opening) => centre(opening, slidingLeaves(opening)[0]).map(Math.round));
  const before = parked(source);
  assert.equal(before.length, 2);
  // The grid is 4 x 6m. Mirrored, x becomes 4000 - x; turned clockwise, (x, y) becomes (y, 4000 - x).
  assert.deepEqual(parked(orientSource(source, 0, true)), before.map(([x, y]) => [4000 - x, y]));
  assert.deepEqual(parked(orientSource(source, 1)), before.map(([x, y]) => [y, 4000 - x]));
  assert.deepEqual(parked(orientSource(source, 3, true)), before.map(([x, y]) => [4000 - x, y]).map(([x, y]) => [6000 - y, x]));
  // A pair is written without HINGE, before and after.
  assert.doesNotMatch(orientSource(source, 1), /LEAVES=2.*HINGE/);
  assert.deepEqual(errors(orientSource(source, 1)), []);
});

test("drawings: two leaves and two arcs, a leaf along the wall with its shut place dashed, a leaf in a white slot", () => {
  const svg = (...lines) => renderSvg(resolve(plan(...lines)), { labels: false });
  const plain = svg();
  const added = (...lines) => svg(...lines);
  const arcs = (text) => (text.match(/ A /g) ?? []).length;
  // Each inner door is drawn from both its rooms.
  assert.equal(arcs(added("DOOR BETWEEN=[Low,High] WIDTH=1.5m LEAVES=2")) - arcs(plain), 4);
  const sliding = added("DOOR BETWEEN=[Low,High] WIDTH=900mm TYPE=SLIDING");
  assert.equal(arcs(sliding), arcs(plain), "no swing");
  assert.match(sliding, /fill="none" stroke="#2f855a" stroke-width="10" stroke-dasharray="40 30"/);
  const pocket = added("DOOR BETWEEN=[Low,High] WIDTH=900mm TYPE=POCKET");
  assert.equal(arcs(pocket), arcs(plain));
  assert.doesNotMatch(pocket, /fill="none" stroke="#2f855a" stroke-width="10" stroke-dasharray/);
});
