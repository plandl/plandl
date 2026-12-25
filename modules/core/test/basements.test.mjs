// node --test modules/core/test/basements.test.mjs (after npm run build) — basements: STOREY BASEMENT=TRUE and window wells.
import assert from "node:assert/strict";
import { test } from "node:test";
import { groundBank, groundCuts, groundHoles, groundOver, parseLines, resolvePlan, resolveSource, shaftStacks } from "@plandl/core/internal";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

const codes = (plan, severity) => plan.diagnostics.filter((diagnostic) => diagnostic.severity === severity).map((diagnostic) => diagnostic.code);
// The warnings basements bring or change; the test house leaves others, such as its share of circulation.
const OURS = new Set(["WINDOW_WELL_TOO_DEEP", "WINDOW_WELL_BLOCKED", "STOREY_NOT_REACHED", "UNSUPPORTED_ROOM", "NO_WINDOW", "STAIR_WRONG_END", "STAIR_NOT_CONNECTED", "UNREACHABLE_ROOM"]);
const ours = (plan) => codes(plan, "warning").filter((code) => OURS.has(code));
const messages = (plan, code) => plan.diagnostics.filter((diagnostic) => diagnostic.code === code).map((diagnostic) => diagnostic.message);

// A house 6.2m x 6m: a store and a stair below the ground, a hall and the stair's head above. The stair is entered across
// its foot (bottom) and left across its head (top), from a strip of hall beside each end.
const house = ({ storeys = ["STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE"], below = [], above = [], extra = [], ground = "STOREY NAME=Ground HEIGHT=3m" } = {}) => [
  "VERSION 1.0",
  "GRID LINES_X=[5m,6.2m] LINES_Y=[1m,5m,6m]",
  ...storeys,
  "ROOM NAME=Store X=[0,1] Y=[0,3]",
  "ROOM NAME=Lobby TYPE=CIRCULATION X=[1,2] Y=[0,1]",
  "STAIR NAME=Stair X=[1,2] Y=[1,2] UP=TOP",
  "ROOM NAME=Nook X=[1,2] Y=[2,3]",
  "DOOR BETWEEN=[Store,Lobby] WIDTH=800mm",
  "DOOR BETWEEN=[Store,Nook] WIDTH=800mm",
  "OPENING BETWEEN=[Lobby,Stair] WIDTH=900mm",
  ...below,
  ...extra,
  ground,
  "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,3]",
  "ROOM NAME=Porch TYPE=CIRCULATION X=[1,2] Y=[0,1]",
  "ROOM NAME=Landing TYPE=CIRCULATION X=[1,2] Y=[2,3]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=LEFT WIDTH=900mm",
  "OPENING BETWEEN=[Hall,Porch] WIDTH=900mm",
  "OPENING BETWEEN=[Hall,Landing] WIDTH=900mm",
  "OPENING BETWEEN=[Landing,Stair] WIDTH=900mm",
  ...above
].join("\n") + "\n";

test("a basement sits below the ground storey, whose floor stays at 0", () => {
  const plan = resolve(house());
  assert.deepEqual(codes(plan, "error"), []);
  assert.deepEqual(ours(plan), []);
  assert.deepEqual(plan.storeys.map(({ name, elevation, basement }) => [name, elevation, basement]), [["Basement", -2700, true], ["Ground", 0, undefined]]);
});

test("two basements stack down from the ground storey", () => {
  const plan = resolve(house({ storeys: ["STOREY NAME=Deep HEIGHT=2.5m BASEMENT=TRUE", "ROOM NAME=Vault X=[0,2] Y=[0,3]", "STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE"] }));
  assert.deepEqual(codes(plan, "error"), []);
  assert.deepEqual(plan.storeys.map(({ elevation }) => elevation), [-5200, -2700, 0]);
  // Nobody can get to it: the message says where its stair goes.
  assert.match(messages(plan, "STOREY_NOT_REACHED")[0], /Add a STAIR under STOREY NAME=Deep, rising to the storey above/);
});

test("a storey's level says where it is, whatever order the keys are in", () => {
  const plan = (storeys) => {
    const { plan: resolved } = resolveSource(JSON.stringify({ version: "1.0", "plan:House": { grid: { lines_x: [4000], lines_y: [4000] }, ...Object.fromEntries(storeys.map(([name, level]) => [`storey:${name}`, { ...(level === undefined ? {} : { level }), [`room:In${name}`]: { x: [0, 1], y: [0, 1] } }])) } }));
    return { order: (resolved.storeys ?? []).map(({ name, basement }) => `${name}${basement ? " below" : ""}`), errors: resolved.diagnostics.filter(({ severity }) => severity === "error").map(({ code, message }) => `${code} ${message}`) };
  };
  for (const storeys of [[["Under", -1], ["Ground", 0], ["Upper", 1]], [["Upper", 1], ["Under", -1], ["Ground", 0]]]) {
    assert.deepEqual(plan(storeys), { order: ["Under below", "Ground", "Upper"], errors: [] });
  }
  const wrong = (...storeys) => plan(storeys).errors;
  assert.match(wrong(["Ground"], ["Upper"])[1], /^STOREY_LEVEL storey:Upper does not say its level.*Write "level":1 in it/);
  assert.match(wrong(["Ground", 0], ["Upper", 0])[0], /^STOREY_LEVEL storey:Ground and storey:Upper are both at level 0/);
  assert.match(wrong(["Ground", 0], ["Attic", 2])[0], /^STOREY_LEVEL storey:Attic is at level 2, and no storey is at level 1/);
  assert.match(wrong(["Under", -2], ["Upper", -1])[0], /^STOREY_LEVEL No storey is at ground level/);
  assert.match(wrong(["Ground", 0.5])[0], /^STOREY_LEVEL "level" is 0\.5\. It is a whole number/);
});

test("a basement has no terrace and no way outside", () => {
  const terrace = resolve(house({ extra: ["TERRACE NAME=Sunken X=[0,1] Y=[0,1]"] }).replace("ROOM NAME=Store X=[0,1] Y=[0,3]", "ROOM NAME=Store X=[0,1] Y=[1,3]").replace("DOOR BETWEEN=[Store,Lobby] WIDTH=800mm", "DOOR BETWEEN=[Store,Nook] WIDTH=700mm AT=END"));
  assert.ok(codes(terrace, "error").includes("BASEMENT_OUTDOORS"));
  const door = resolve(house({ below: ["DOOR BETWEEN=[OUTSIDE,Store] SIDE=LEFT WIDTH=900mm"] }));
  assert.deepEqual(codes(door, "error"), ["BASEMENT_OUTDOORS"]);
  assert.match(messages(door, "BASEMENT_OUTDOORS")[0], /leads OUTSIDE from Basement, a basement below the ground/);
});

test("a basement window gets a well outside it, as deep as its sill", () => {
  const plan = resolve(house({ below: ["WINDOW WALL=Store_LEFT OFFSET=2m WIDTH=1.2m"] }));
  assert.deepEqual(codes(plan, "error"), []);
  assert.deepEqual(ours(plan), []);
  const window = plan.openings.find((opening) => opening.type === "WINDOW");
  // 1m out from the outer wall's face, 200mm past each end; its floor at the 1.1m sill, 1.35m below the ground.
  const face = -window.faces.outside;
  const xs = window.well.outline.map(({ x }) => x);
  const ys = window.well.outline.map(({ y }) => y);
  assert.deepEqual([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], [face - 1000, face, 1850, 3450]);
  assert.equal(window.well.floor, -1600);
  assert.equal(window.well.depth, 1350);
  // The ground storey's windows have no well.
  const upper = resolve(house({ above: ["WINDOW WALL=Hall_LEFT OFFSET=2.5m WIDTH=1.2m"] }));
  assert.equal(upper.openings.find((opening) => opening.type === "WINDOW").well, undefined);
});

test("only the storey just below the ground storey has windows, each in a well out in the open", () => {
  const deep = resolve(house({ storeys: ["STOREY NAME=Deep HEIGHT=2.5m BASEMENT=TRUE", "ROOM NAME=Vault X=[0,2] Y=[0,3]", "WINDOW WALL=Vault_LEFT OFFSET=1m WIDTH=1m", "STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE"] }));
  assert.deepEqual(codes(deep, "error"), ["BASEMENT_WINDOW_TOO_DEEP"]);
  assert.match(messages(deep, "BASEMENT_WINDOW_TOO_DEEP")[0], /only the storey just below Ground can have windows/);
  // The house above reaches 1.8m further left than the basement: a well there would be under it.
  const wider = house({ below: ["WINDOW WALL=Store_LEFT OFFSET=2m WIDTH=1.2m"] })
    .replace("GRID LINES_X=[5m,6.2m]", "GRID LINES_X=[1.8m,6.8m,8m]")
    .replace(/X=\[(\d),(\d)\]/g, (_, a, b) => `X=[${Number(a) + 1},${Number(b) + 1}]`)
    .replace("ROOM NAME=Hall TYPE=CIRCULATION X=[1,2] Y=[0,3]", "ROOM NAME=Hall TYPE=CIRCULATION X=[0,2] Y=[0,3]");
  const under = resolve(wider);
  assert.deepEqual(codes(under, "error"), ["BASEMENT_WINDOW_UNDER_HOUSE"]);
  assert.match(messages(under, "BASEMENT_WINDOW_UNDER_HOUSE")[0], /looks out under Hall on Ground/);
});

test("a well that runs into a terrace, or is too deep, is a warning that says what to change", () => {
  const terrace = resolve(house({ below: ["WINDOW WALL=Store_LEFT OFFSET=2m WIDTH=1.2m"], above: ["TERRACE NAME=Patio X=[-1,0] Y=[0,3]"] }).replace("GRID LINES_X=[5m,6.2m]", "GRID LINES_X=[3m,8m,9.2m]").replace(/X=\[(-?\d),(\d)\]/g, (_, a, b) => `X=[${Number(a) + 1},${Number(b) + 1}]`).replace("DOOR BETWEEN=[OUTSIDE,Hall] SIDE=LEFT", "DOOR BETWEEN=[Patio,Hall]"));
  assert.deepEqual(codes(terrace, "error"), []);
  assert.match(messages(terrace, "WINDOW_WELL_BLOCKED")[0], /runs into the terrace Patio/);
  const tall = resolve(house({ below: ["WINDOW WALL=Store_LEFT OFFSET=2m WIDTH=1.2m TALL=TRUE"] }));
  assert.match(messages(tall, "WINDOW_WELL_TOO_DEEP")[0], /needs a well 2.45m deep, from the ground down to its foot .* Drop TALL/);
});

test("a ground storey over a basement stands on the ground, and a basement bedroom without a window is told why it needs one", () => {
  // The hall reaches past the basement: no UNSUPPORTED_ROOM, which is for storeys above the ground storey.
  const wide = resolve(house({ above: ["ROOM NAME=Wing X=[2,3] Y=[0,3]", "DOOR BETWEEN=[Wing,Porch] WIDTH=800mm"] }).replace("GRID LINES_X=[5m,6.2m]", "GRID LINES_X=[5m,6.2m,8m]"));
  assert.deepEqual(codes(wide, "error"), []);
  assert.ok(!codes(wide, "warning").includes("UNSUPPORTED_ROOM"));
  const bedroom = resolve(house().replace("ROOM NAME=Store X=[0,1] Y=[0,3]", "ROOM NAME=Store TYPE=BEDROOM X=[0,1] Y=[0,3]\nBED WALL=Store_TOP OFFSET=1m WIDTH=1.4m"));
  assert.match(messages(bedroom, "NO_WINDOW")[0], /in the basement it gets a window well outside\. A bedroom below the ground needs one most: with its well, it is the way out in a fire\./);
});

// The house with a cellar past its right wall, 1.8m wide, under the open ground.
const wide = (options = {}) => house(options).replace("GRID LINES_X=[5m,6.2m]", "GRID LINES_X=[5m,6.2m,8m]").replace("ROOM NAME=Nook X=[1,2] Y=[2,3]", "ROOM NAME=Nook X=[1,2] Y=[2,3]\nROOM NAME=Cellar X=[2,3] Y=[0,3]\nDOOR BETWEEN=[Nook,Cellar] WIDTH=800mm");
const areaOf = (ring) => Math.abs(ring.reduce((sum, a, k) => { const b = ring[(k + 1) % ring.length]; return sum + a.x * b.y - b.x * a.y; }, 0)) / 2;
const box = (ring) => [Math.min(...ring.map(({ x }) => x)), Math.min(...ring.map(({ y }) => y)), Math.max(...ring.map(({ x }) => x)), Math.max(...ring.map(({ y }) => y))].map(Math.round);

test("a basement may reach past the house, and the ground lies over what it does", () => {
  const plan = resolve(wide());
  assert.deepEqual(codes(plan, "error"), []);
  assert.deepEqual(ours(plan), []);
  // The ground is dug away over the whole basement, and laid again over it from the house's outer face to the basement's.
  const [hole] = groundHoles(plan);
  const [left, bottom, right, top] = box(hole);
  const over = groundOver(plan);
  const reach = right - 8000;
  assert.ok(reach > 0);
  const total = over.reduce((sum, { outline }) => sum + areaOf(outline), 0);
  assert.ok(Math.abs(total - (right - 6200 - reach) * (top - bottom)) < 1, `${total}`);
  assert.ok(over.every(({ outline }) => box(outline)[0] >= 6200 + reach - 1));
  assert.equal(left, -reach);
  assert.ok(over.every(({ space }) => space.name === "Cellar"));
  // A house over all of its basement has none, and no bank.
  assert.deepEqual(groundOver(resolve(house())), []);
  assert.deepEqual(groundBank(resolve(house()), 20, 1500), []);
});

test("the ground over a basement falls away in a bank at its edge, but not where a window needs its well", () => {
  const plan = resolve(wide());
  const [left, bottom, right, top] = box(groundHoles(plan)[0]);
  const bank = groundBank(plan, 20, 1500);
  assert.equal(bank.length, 4);
  assert.deepEqual(box(bank.flat()), [left - 1520, bottom - 1520, right + 1520, top + 1520]);
  const lit = groundBank(resolve(wide({ below: ["WINDOW WALL=Cellar_RIGHT OFFSET=2m WIDTH=1.2m"] })), 20, 1500);
  assert.equal(lit.length, 3);
  assert.equal(box(lit.flat())[2], right + 20);
});

test("cut to a deeper basement, the ground is dug away down to its ceiling, over it alone", () => {
  const plan = resolve(wide({ storeys: ["STOREY NAME=Deep HEIGHT=2.5m BASEMENT=TRUE", "ROOM NAME=Vault X=[0,2] Y=[0,3]", "STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE"] }));
  const cuts = groundCuts(plan);
  assert.equal(cuts.length, 1);
  assert.equal(cuts[0].level, -2700 - 250);
  assert.equal(cuts[0].holes.length, 1);
  assert.ok(box(cuts[0].holes[0])[2] < 8000);
  assert.deepEqual(groundCuts(resolve(house())), []);
});

test("a vent under the house leaves by its roof, and one under open ground comes out of the ground", () => {
  const plan = resolve(wide({ below: ["VENT WALL=Store_LEFT OFFSET=2m WIDTH=300mm", "VENT WALL=Cellar_RIGHT OFFSET=2m WIDTH=300mm"] }));
  assert.deepEqual(codes(plan, "error"), []);
  assert.deepEqual(plan.shafts.map((shaft) => shaft.storeys), [["Basement", "Ground"], ["Basement"]]);
  const [roof, ground] = shaftStacks(plan, false);
  assert.ok(roof.top > 3000, `${roof.top}`);
  assert.equal(ground.top, 500);
});

test("a vent passes a basement that is not over it, up through the ground to the storeys that are", () => {
  // The vault reaches past the basement over it on the right, and the house reaches as far as the vault.
  const plan = resolve(house({ storeys: ["STOREY NAME=Deep HEIGHT=2.5m BASEMENT=TRUE", "ROOM NAME=Vault X=[0,3] Y=[0,3]", "VENT WALL=Vault_RIGHT OFFSET=2m WIDTH=300mm", "STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE"], above: ["ROOM NAME=Wing X=[2,3] Y=[0,3]", "DOOR BETWEEN=[Wing,Porch] WIDTH=800mm"] }).replace("GRID LINES_X=[5m,6.2m]", "GRID LINES_X=[5m,6.2m,8m]"));
  assert.deepEqual(codes(plan, "error"), []);
  assert.deepEqual(plan.shafts[0].storeys, ["Deep", "Ground"]);
});

test("too deep for a window, a bedroom needs a vent in one of its walls, its own or one rising past", () => {
  const deep = (below = [], vault = []) => resolve(house({ storeys: ["STOREY NAME=Deep HEIGHT=2.5m BASEMENT=TRUE", "ROOM NAME=Vault TYPE=BEDROOM X=[0,1] Y=[0,3]", "ROOM NAME=Pump X=[1,2] Y=[0,3]", ...vault, "STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE"], below }));
  assert.match(messages(deep(), "NO_WINDOW")[0], /^Vault has no window: it is on Deep, too deep below the ground for a window well to reach\. Give it air by a vent channel up to the open, for example VENT WALL=Vault_\w+ OFFSET=300mm WIDTH=300mm, or move it up/);
  assert.deepEqual(messages(deep([], ["VENT WALL=Vault_LEFT OFFSET=2m WIDTH=300mm"]), "NO_WINDOW"), []);
  // One written in the room behind the shared wall serves it too; one on the far side of that room does not.
  assert.deepEqual(messages(deep([], ["VENT WALL=Pump_LEFT OFFSET=5.5m WIDTH=300mm"]), "NO_WINDOW"), []);
  assert.equal(messages(deep([], ["VENT WALL=Pump_RIGHT OFFSET=2m WIDTH=300mm"]), "NO_WINDOW").length, 1);
  // Nor does one that starts on the storey above, or a chimney.
  assert.equal(messages(deep(["VENT WALL=Store_LEFT OFFSET=2m WIDTH=300mm"]), "NO_WINDOW").length, 1);
  assert.equal(messages(deep([], ["CHIMNEY WALL=Vault_LEFT OFFSET=2m WIDTH=400mm"]), "NO_WINDOW").length, 1);
  // Just below the ground a room still needs its window, vent or not.
  const upper = resolve(house({ below: ["VENT WALL=Store_LEFT OFFSET=2m WIDTH=300mm"] }).replace("ROOM NAME=Store X", "ROOM NAME=Store TYPE=BEDROOM X"));
  assert.match(messages(upper, "NO_WINDOW")[0], /window well outside/);
});

// The same house with its store a garage 5m x 6m less the walls, and a garage door in its bottom wall.
const DOOR = "DOOR BETWEEN=[OUTSIDE,Store] SIDE=BOTTOM WIDTH=2.5m AT=CENTER TYPE=SECTIONAL";
const garage = ({ below = [DOOR], ...parts } = {}) => resolve(house({ below, ...parts }).replace("ROOM NAME=Store X", "ROOM NAME=Store TYPE=GARAGE X"));

test("a garage door from a basement garage gets a ramp, straight out and as long as the storey is high", () => {
  const plan = garage();
  assert.deepEqual(codes(plan, "error"), []);
  assert.equal(plan.ramps.length, 1);
  const [ramp] = plan.ramps;
  // 5 x 2.7m + 3m; the door 2.5m wide and 300mm on each side of it.
  assert.deepEqual([ramp.length, ramp.width, ramp.rise, ramp.storey], [16500, 3100, 2700, "Basement"]);
  assert.deepEqual(ramp.out, { x: 0, y: -1 });
  assert.equal(ramp.foot.y - ramp.top.y, 16500);
  // Level at the door, 10% over 2m at either end, and 20% between.
  assert.deepEqual(ramp.profile, [[0, 0], [1000, 0], [3000, 200], [14500, 2500], [16500, 2700]]);
  assert.deepEqual(garage({ storeys: ["STOREY NAME=Basement HEIGHT=2.35m BASEMENT=TRUE"] }).ramps.map(({ length }) => length), [14750]);
});

test("only a garage door, into a garage just below the ground, leads out of a basement", () => {
  const plain = resolve(house({ below: [DOOR] }));
  assert.deepEqual(codes(plain, "error"), ["BASEMENT_OUTDOORS"]);
  assert.match(messages(plain, "BASEMENT_OUTDOORS")[0], /Only a garage has a ramp down to it: give the room TYPE=GARAGE/);
  const hinged = garage({ below: [DOOR.replace(" TYPE=SECTIONAL", "")] });
  assert.deepEqual(codes(hinged, "error"), ["BASEMENT_OUTDOORS"]);
  assert.match(messages(hinged, "BASEMENT_OUTDOORS")[0], /give this one TYPE=SECTIONAL and WIDTH=2500mm/);
  const deep = resolve(house({ storeys: ["STOREY NAME=Deep HEIGHT=2.7m BASEMENT=TRUE", "ROOM NAME=Vault TYPE=GARAGE X=[0,2] Y=[0,3]", DOOR.replace("Store", "Vault"), "STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE"] }));
  assert.deepEqual(codes(deep, "error"), ["BASEMENT_OUTDOORS"]);
  assert.match(messages(deep, "BASEMENT_OUTDOORS")[0], /Only Basement, the storey just below Ground, can have a garage/);
});

test("a ramp that is too low for its door, or not in the open, says what to change", () => {
  const low = garage({ storeys: ["STOREY NAME=Basement HEIGHT=2.3m BASEMENT=TRUE"] });
  assert.deepEqual(codes(low, "error"), ["BASEMENT_RAMP"]);
  assert.match(messages(low, "BASEMENT_RAMP")[0], /2\.3m high, too low for the garage door on Store_BOTTOM.*at least 2\.35m/);
  const step = garage({ above: ["DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m AT=CENTER"] });
  assert.deepEqual(codes(step, "error"), ["BASEMENT_RAMP"]);
  assert.match(messages(step, "BASEMENT_RAMP")[0], /the doorstep of the door on Hall_BOTTOM above it.*16\.5m straight out from the door and 3\.5m wide/);
  const two = garage({ below: [DOOR.replace("2.5m AT=CENTER", "1.9m AT=START"), DOOR.replace("2.5m AT=CENTER", "1.9m AT=END")] });
  assert.deepEqual(codes(two, "error"), ["BASEMENT_RAMP"]);
  assert.match(messages(two, "BASEMENT_RAMP")[0], /For two cars write one door, WIDTH=4800mm/);
});
