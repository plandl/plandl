// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — the shaped parts drawn for furniture,
// windows and doors, the floor finishes, and the triangle meshes built from them.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines } from "@plandl/core/internal";
import { CAR_DOOR_SPAN, DOOR_HEAD, DOUBLE_BED_WIDTH, FURNITURE_DEFAULT_WIDTHS, FURNITURE_DEPTHS, FURNITURE_HEIGHTS, islandStools, resolvePlan, STOOL_SEAT_HEIGHT, tableChairs, tableGeometry } from "@plandl/core/internal";
import { area, buildScene } from "@plandl/3d";
import { ellipsoid, loft, roller, rounded, shaped } from "../dist/mesh.js";
import { car } from "../dist/car.js";
import { LocalFrame } from "../dist/furniture.js";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

function load(source) {
  const parsed = parseAny(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

const EXAMPLES = new URL("../../../examples/", import.meta.url);
const examples = readdirSync(EXAMPLES).filter((name) => name.endsWith(".plandl.json"));
const bounds = (points) => ({
  x0: Math.min(...points.map((p) => p.x)), x1: Math.max(...points.map((p) => p.x)),
  y0: Math.min(...points.map((p) => p.y)), y1: Math.max(...points.map((p) => p.y))
});

/** An example, with the plans a site places found in the folder next to it, as plandl check finds them. */
async function example(name) {
  const { planFinder } = await import("@plandl/cli");
  const { placementOptions } = await import("@plandl/core/internal");
  const path = new URL(name, EXAMPLES).pathname;
  const source = readFileSync(path, "utf8");
  const parsed = parseAny(source);
  const finder = await planFinder(path, parsed.document, { offline: true });
  return finder ? resolvePlan(parsed.document, parsed.diagnostics, placementOptions(finder)) : load(source);
}

test("every part of every example stays near its solid, with a real footprint and a height", async () => {
  for (const name of examples) {
    const scene = buildScene(await example(name));
    // A piece of furniture can be several solids (a corner sofa's wing, a shower's tray), so measure against them all.
    const piece = (solid) => solid.id.split(":")[0];
    for (const solid of scene.solids) {
      if (!solid.parts) continue;
      const together = scene.solids.filter((other) => piece(other) === piece(solid));
      const box = bounds(together.flatMap((other) => other.footprint));
      const low = Math.min(...together.map((other) => other.bottom));
      const high = Math.max(...together.map((other) => other.top));
      for (const part of solid.parts) {
        const label = `${name} ${solid.id} ${part.material}`;
        assert.ok(part.footprint.length >= 3, `${label}: footprint has ${part.footprint.length} corners`);
        assert.ok(area(part.footprint) > 0, `${label}: footprint has no area`);
        assert.ok(part.top > part.bottom, `${label}: top ${part.top} is not above bottom ${part.bottom}`);
        // Handles, mirrors, sills and chair backs reach a little past the solid's footprint, never far.
        const own = bounds(part.footprint);
        // Window sills and door handles reach across the wall, so allow a wall's thickness for those.
        const reach = solid.kind === "window" || solid.kind === "door" ? 500 : 200;
        assert.ok(own.x0 >= box.x0 - reach && own.x1 <= box.x1 + reach && own.y0 >= box.y0 - reach && own.y1 <= box.y1 + reach,
          `${label}: part ${JSON.stringify(own)} is more than ${reach}mm outside ${JSON.stringify(box)}`);
        // The pool's water is drawn below the floor; everything else stays within the heights of its piece, apart from a
        // bed's headboard or a TV on its stand, which rise above the piece's standard height but stay below 1.5m.
        if (solid.material !== "water") {
          assert.ok(part.bottom >= low - 300 && part.top <= Math.max(high + 300, low + 1500), `${label}: heights ${part.bottom}..${part.top} are far from ${low}..${high}`);
        }
      }
    }
  }
});

test("a rectangular table gets the chairs the plan drawing shows, a desk one", () => {
  const source = (line) => [
    "VERSION 1.0",
    "GRID LINES_X=[5m] LINES_Y=[4m]",
    "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
    line
  ].join("\n") + "\n";
  const chairs = (scene) => scene.solids.filter((solid) => solid.id.includes(":chair:"));

  const table = load(source("TABLE WALL=Room_LEFT OFFSET=800mm PADDING=900mm WIDTH=1800mm DEPTH=900mm"));
  const item = table.furniture[0];
  const expected = tableChairs(item.width, item.depth, item.chairs);
  assert.ok(expected.perSide > 0);
  assert.equal(chairs(buildScene(table)).length, expected.perSide * expected.sides.filter((side) => side === "FRONT" || side === "BACK").length
    + expected.sides.filter((side) => side === "START" || side === "END").length);

  const desk = load(source("DESK WALL=Room_TOP OFFSET=500mm WIDTH=1200mm"));
  assert.equal(chairs(buildScene(desk)).length, 1);
});

test("a round or oval table gets the chairs of its core geometry", () => {
  const plan = load(readFileSync(new URL("table-shapes.plandl.json", EXAMPLES), "utf8"));
  const scene = buildScene(plan);
  const shaped = plan.furniture.filter((furniture) => furniture.type === "TABLE" && furniture.shape);
  assert.ok(shaped.length >= 2, "the example has round or oval tables");
  for (const item of shaped) {
    const expected = tableGeometry(item.width, item.depth, item.shape, item.chairs ?? []).chairs.length;
    const drawn = scene.solids.filter((solid) => solid.id.startsWith(`furniture@${item.location.line}:chair:`)).length;
    assert.ok(expected > 0);
    assert.equal(drawn, expected, `table on line ${item.location.line}`);
  }
});

test("an island's stools are pieces of their own beside it, and its base stops short of them", () => {
  const source = (stools) => [
    "VERSION 1.0",
    "GRID LINES_X=[5m] LINES_Y=[4m]",
    "ROOM NAME=Room TYPE=LIVING X=[0,1] Y=[0,1]",
    `ISLAND WALL=Room_LEFT OFFSET=1m PADDING=1.2m WIDTH=1800mm ${stools}`
  ].join("\n") + "\n";
  for (const side of ["FRONT", "BACK"]) {
    const plan = load(source(`STOOLS=${side}`));
    const item = plan.furniture[0];
    const scene = buildScene(plan);
    const stools = scene.solids.filter((solid) => solid.id.includes(":chair:"));
    assert.equal(stools.length, islandStools(item.width, item.depth, item.stools).stools.length);
    assert.equal(stools.length, 3);
    // Room_LEFT: the island's front faces +x, from x = 50 + 1200 to 50 + 2100 (the room's inner face is at 50mm).
    for (const stool of stools) {
      const { x0, x1 } = bounds(stool.footprint);
      // Each tucks 50mm under the worktop and reaches 350mm out from it.
      assert.deepEqual([Math.round(x0), Math.round(x1)], side === "FRONT" ? [2100, 2500] : [900, 1300], `${side} stool`);
      assert.equal(stool.top, STOOL_SEAT_HEIGHT);
    }
    // The carcass (lacquer) stops 300mm short of the stools' side; the worktop (stone) covers the whole island.
    const parts = scene.solids.find((solid) => solid.id === `furniture@${item.location.line}`).parts;
    const carcass = bounds(parts.find((part) => part.material === "lacquer").footprint);
    const worktop = bounds(parts.find((part) => part.material === "stone").footprint);
    assert.deepEqual([worktop.x0, worktop.x1], [1250, 2150]);
    if (side === "FRONT") assert.ok(carcass.x1 <= 2150 - 300 + 1, `carcass reaches ${carcass.x1}`);
    else assert.ok(carcass.x0 >= 1250 + 300 - 1, `carcass starts at ${carcass.x0}`);
  }
  assert.equal(buildScene(load(source(""))).solids.filter((solid) => solid.id.includes(":chair:")).length, 0);
});

test("wet rooms have tiled floors and a garage a concrete one", () => {
  const plan = load([
    "VERSION 1.0",
    "GRID LINES_X=[3m,6m,10m] LINES_Y=[3m]",
    "ROOM NAME=Bath TYPE=BATHROOM X=[0,1] Y=[0,1]",
    "ROOM NAME=Garage TYPE=GARAGE X=[1,2] Y=[0,1]",
    "ROOM NAME=Living TYPE=LIVING X=[2,3] Y=[0,1]",
    "DOOR BETWEEN=[Bath,Garage] WIDTH=800mm AT=CENTER",
    "DOOR BETWEEN=[Garage,Living] WIDTH=800mm AT=CENTER",
    "DOOR BETWEEN=[OUTSIDE,Living] WIDTH=900mm AT=CENTER"
  ].join("\n") + "\n");
  const floors = buildScene(plan).solids.filter((solid) => solid.kind === "slab" && solid.material === "floor");
  const finishAt = (x) => floors.find((solid) => { const box = bounds(solid.footprint); return box.x0 <= x && x <= box.x1 && box.y0 <= 1500 && 1500 <= box.y1; })?.finish;
  assert.equal(finishAt(1500), "tile");
  assert.equal(finishAt(4500), "concrete");
  assert.equal(finishAt(8000), undefined);
});

test("a sauna is lined with boards: its walls' faces into it and its ceiling, over a duckboard floor", () => {
  const source = (type) => [
    "VERSION 1.0",
    "GRID LINES_X=[3m,6m] LINES_Y=[3m]",
    `ROOM NAME=Sauna TYPE=${type} X=[0,1] Y=[0,1]`,
    "ROOM NAME=Bath TYPE=BATHROOM X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[Sauna,Bath] WIDTH=700mm AT=CENTER",
    "DOOR BETWEEN=[OUTSIDE,Bath] WIDTH=900mm AT=CENTER"
  ].join("\n") + "\n";
  const scene = buildScene(load(source("SAUNA")));
  const at = (solids, x) => solids.find((solid) => { const box = bounds(solid.footprint); return box.x0 <= x && x <= box.x1 && box.y0 <= 1500 && 1500 <= box.y1; });
  const slabs = scene.solids.filter((solid) => solid.id.startsWith("slab:"));
  assert.equal(at(slabs.filter((solid) => solid.kind === "slab"), 1500).finish, "duckboard");
  assert.equal(at(slabs.filter((solid) => solid.kind === "slab"), 4500).finish, "tile");
  assert.equal(at(slabs.filter((solid) => solid.kind === "roof"), 1500).under, "panel");
  assert.equal(at(slabs.filter((solid) => solid.kind === "roof"), 4500).under, "ceiling");
  const walls = scene.solids.filter((solid) => solid.kind === "wall");
  const lined = walls.filter((solid) => solid.lining).flatMap((solid) => solid.lined.map((middle) => ({ middle, lining: solid.lining, sides: solid.sides })));
  assert.ok(lined.length >= 4, `${lined.length} lined faces`);
  for (const face of lined) {
    assert.equal(face.lining, "panel");
    assert.ok(face.middle.x > 0 && face.middle.x < 3000 && face.middle.y > 0 && face.middle.y < 3000, `${JSON.stringify(face.middle)} faces into the sauna`);
  }
  // Every wall round the sauna is lined on its sauna side, and the wall it shares with the bathroom only there.
  const sides = new Set(lined.map(({ middle }) => middle.x < 500 ? "left" : middle.x > 2500 ? "right" : middle.y < 500 ? "bottom" : "top"));
  assert.deepEqual([...sides].sort(), ["bottom", "left", "right", "top"]);
  // Walking still goes through the inner wall, and an outer wall stays rendered outside.
  assert.ok(lined.some((face) => face.sides === "inner-wall") && lined.some((face) => face.sides === "outer-wall"));
  // Any other room is painted, as before.
  const plain = buildScene(load(source("BEDROOM")));
  assert.equal(plain.solids.filter((solid) => solid.lining || solid.under === "panel").length, 0);
});

test("the scene is the same every time it is built", async () => {
  for (const name of ["three-bedroom-house.plandl.json", "sauna-pool-garage.plandl.json"]) {
    assert.deepEqual(buildScene(await example(name)), buildScene(await example(name)), name);
  }
});

/** Every vertex of a mesh, in millimetres, and a check that each normal has unit length. */
function vertices(sink) {
  assert.equal(sink.positions.length % 9, 0, "positions are whole triangles");
  assert.equal(sink.normals.length, sink.positions.length);
  for (let i = 0; i < sink.normals.length; i += 3) {
    const length = Math.hypot(sink.normals[i], sink.normals[i + 1], sink.normals[i + 2]);
    assert.ok(Math.abs(length - 1) < 1e-3, `normal ${i / 3} has length ${length}`);
  }
  const points = [];
  for (let i = 0; i < sink.positions.length; i += 3) points.push({ x: sink.positions[i] * 1000, y: sink.positions[i + 1] * 1000, z: sink.positions[i + 2] * 1000 });
  return points;
}

function inside(points, footprint, bottom, top, tolerance = 0.5) {
  const box = bounds(footprint);
  for (const p of points) {
    assert.ok(p.x >= box.x0 - tolerance && p.x <= box.x1 + tolerance && p.y >= box.y0 - tolerance && p.y <= box.y1 + tolerance
      && p.z >= bottom - tolerance && p.z <= top + tolerance, `vertex ${JSON.stringify(p)} is outside the box`);
  }
}

test("rounded blocks, ellipsoids and rollers stay inside their box and reach its sides", () => {
  const footprint = [{ x: 100, y: 200 }, { x: 900, y: 200 }, { x: 900, y: 600 }, { x: 100, y: 600 }];
  for (const [name, draw] of [
    ["rounded", (sink) => rounded(footprint, 0, 450, 60, sink)],
    ["ellipsoid", (sink) => ellipsoid(footprint, 0, 450, sink)],
    ["roller", (sink) => roller(footprint, 0, 400, sink)]
  ]) {
    const sink = { positions: [], normals: [] };
    draw(sink);
    const points = vertices(sink);
    assert.ok(points.length > 0, `${name} has triangles`);
    inside(points, footprint, 0, 450);
    const box = { x0: Math.min(...points.map((p) => p.x)), x1: Math.max(...points.map((p) => p.x)) };
    assert.ok(box.x0 < 101 && box.x1 > 899, `${name} spans ${box.x0}..${box.x1}`);
  }
});

test("a loft stays inside its box, faces out whichever way its footprint runs, and keeps sharp edges sharp", () => {
  const square = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const circle = Array.from({ length: 24 }, (_, k) => [0.5 + 0.5 * Math.cos((2 * Math.PI * k) / 24), 0.5 + 0.5 * Math.sin((2 * Math.PI * k) / 24)]);
  const forward = [{ x: 100, y: 200 }, { x: 900, y: 200 }, { x: 900, y: 1200 }, { x: 100, y: 1200 }];
  // The same box with its corners the other way round, as a mirrored piece's are.
  const mirrored = [{ x: 900, y: 200 }, { x: 100, y: 200 }, { x: 100, y: 1200 }, { x: 900, y: 1200 }];
  for (const [name, ring] of [["square", square], ["circle", circle], ["square reversed", [...square].reverse()]]) {
    for (const footprint of [forward, mirrored]) {
      const sections = [0, 0.5, 1].map((v) => ({ v, ring }));
      const sink = { positions: [], normals: [] };
      loft(footprint, 100, 500, sections, sink);
      const points = vertices(sink);
      inside(points, footprint, 100, 500);
      const box = bounds(points);
      assert.ok(box.x0 < 101 && box.x1 > 899 && box.y0 < 201 && box.y1 > 1199, `${name} spans its box`);
      const middle = { x: 500, y: 700, z: 300 };
      for (let t = 0; t < points.length; t += 3) {
        const [a, b, c] = [points[t], points[t + 1], points[t + 2]];
        const u = [b.x - a.x, b.y - a.y, b.z - a.z], v = [c.x - a.x, c.y - a.y, c.z - a.z];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const centre = [(a.x + b.x + c.x) / 3 - middle.x, (a.y + b.y + c.y) / 3 - middle.y, (a.z + b.z + c.z) / 3 - middle.z];
        assert.ok(n[0] * centre[0] + n[1] * centre[1] + n[2] * centre[2] > 0, `${name}: triangle ${t / 3} faces in`);
        for (let k = 0; k < 3; k += 1) {
          const normal = sink.normals.slice((t + k) * 3, (t + k) * 3 + 3);
          assert.ok(normal[0] * n[0] + normal[1] * n[1] + normal[2] * n[2] > 0, `${name}: corner ${t + k} is shaded from inside`);
          // A square's sides meet at right angles, so every corner keeps its own side's normal.
          if (name.startsWith("square")) assert.ok(Math.max(...normal.map(Math.abs)) > 0.999, `${name}: corner ${t + k} is shaded round an edge`);
        }
      }
    }
  }
  // A ring shrunk to a line closes the loft without a cap, and a ring of the wrong length draws nothing.
  const sink = { positions: [], normals: [] };
  loft(forward, 0, 400, [{ v: 0, ring: [[0, 0.5], [1, 0.5], [1, 0.5], [0, 0.5]] }, { v: 1, ring: square }], sink);
  assert.ok(sink.positions.length > 0);
  const none = { positions: [], normals: [] };
  loft(forward, 0, 400, [{ v: 0, ring: square }, { v: 1, ring: square.slice(1) }], none);
  assert.equal(none.positions.length, 0);
});

test("a car of any size, its doors shut, stays in its footprint and under its height, but for its mirrors and handles", () => {
  for (const [W, L] of [[2000, 5000], [1800, 4700], [1700, 4200], [1900, 5000], [1600, 3500], [2200, 6000]]) {
    for (const mirrored of [false, true]) {
      // Its wall along y = 0, the car reaching into the room along y, nose at the wall.
      const footprint = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: L }, { x: 0, y: L }];
      const parts = car(new LocalFrame(footprint, W, L, 0, mirrored), FURNITURE_HEIGHTS.CAR);
      let triangles = 0;
      for (const part of parts) {
        const sink = { positions: [], normals: [] };
        shaped(part.footprint, part.bottom, part.top, part.form, sink);
        triangles += sink.positions.length / 9;
        for (const p of vertices(sink)) {
          assert.ok(p.y >= -0.5 && p.y <= L + 0.5, `${W}x${L}: ${part.material} reaches ${p.y} along the car`);
          assert.ok(p.z >= -0.5 && p.z <= FURNITURE_HEIGHTS.CAR + 0.5, `${W}x${L}: ${part.material} reaches ${p.z} up`);
          assert.ok(p.x >= -110 && p.x <= W + 110, `${W}x${L}: ${part.material} reaches ${p.x} across`);
        }
        // Only the mirrors and the door handles stand out past its sides; a shut line lies on them.
        const xs = part.footprint.map((point) => point.x);
        if (Math.min(...xs) < -3 || Math.max(...xs) > W + 3) assert.ok(part.material === "metal" || part.top - part.bottom < 150, `${W}x${L}: a ${part.material} part stands out past the side`);
      }
      assert.ok(triangles < 7500, `${W}x${L}: ${triangles} triangles`);
      // Round wheels on the ground, and lamps at both ends.
      const tyres = parts.filter((part) => part.form?.shape === "roller" && part.bottom <= 0.5);
      assert.equal(tyres.length, 4);
      assert.ok(parts.some((part) => part.material === "lens") && parts.some((part) => part.material === "brake"));
    }
  }
});

test("a car is an upright SUV: a level waist, a long flat roof, large wheels near its nose, and no light paint", () => {
  const [W, L, H] = [FURNITURE_DEFAULT_WIDTHS.CAR, FURNITURE_DEPTHS.CAR, FURNITURE_HEIGHTS.CAR];
  const parts = car(new LocalFrame([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: L }, { x: 0, y: L }], W, L, 0), H);
  const reach = (part) => [Math.min(...part.footprint.map((p) => p.y)), Math.max(...part.footprint.map((p) => p.y))];
  // As tall for its length as a large SUV, 1.87m to 5.05m, and under a garage door.
  assert.ok(Math.abs(H / L - 1.87 / 5.05) < 0.005 && H < DOOR_HEAD);
  // The satin trim under the windows: long, thin and level, from the windscreen to the tail.
  const waist = parts.filter((part) => part.material === "trim" && part.bottom > 0.62 * H);
  assert.equal(waist.length, 6);
  assert.ok(Math.max(...waist.map((part) => part.top)) - Math.min(...waist.map((part) => part.bottom)) < 0.04 * H);
  assert.ok(Math.max(...waist.map((part) => reach(part)[1])) > 0.95 * L);
  // The roof is one slab over more than half its length, and all but flat.
  const roof = parts.find((part) => part.material === "car" && part.bottom > 0.85 * H);
  const [from, to] = reach(roof);
  assert.ok(to - from > 0.5 * L && roof.top - roof.bottom < 0.12 * H, `roof ${to - from} long, ${roof.top - roof.bottom} high`);
  // Its front wheels stand close behind its nose, well ahead of its front doors, and its rear ones near its tail.
  const tyres = parts.filter((part) => part.form?.shape === "roller" && part.bottom <= 0.5);
  assert.ok(Math.min(...tyres.map((part) => reach(part)[0])) < 0.1 * L);
  assert.ok(Math.max(...tyres.map((part) => reach(part)[1])) > 0.85 * L);
  const centres = tyres.map((part) => (reach(part)[0] + reach(part)[1]) / 2);
  const [ahead, behind] = [Math.min(...centres), Math.max(...centres)];
  assert.ok((CAR_DOOR_SPAN.from * L - ahead) / (behind - ahead) > 0.2, `front wheel ${CAR_DOOR_SPAN.from * L - ahead}mm ahead of the door`);
  assert.ok(tyres.every((part) => part.top > 0.4 * H));
});

test("a car's headlights light the floor between its nose and its wall, and none when it is parked against it", () => {
  // A carport as core builds one for a plot's CARPORT, the car's nose to its back.
  const carport = (padding) => {
    const parsed = parseAny(`VERSION 1.0\nGRID LINES_X=[2.8m] LINES_Y=[5.3m]\nTERRACE NAME=Port TYPE=CARPORT X=[0,1] Y=[0,1]\nCAR WALL=Port_TOP OFFSET=500mm PADDING=${padding} WIDTH=1800mm DEPTH=4400mm\n`, { builtin: true });
    return resolvePlan(parsed.document, parsed.diagnostics);
  };
  const plan = carport("700mm");
  const car = plan.furniture.find((item) => item.type === "CAR");
  const scene = buildScene(plan);
  const beams = scene.beams.filter((beam) => beam.car === `furniture@${car.location.line}`);
  assert.equal(beams.length, 2);
  // The car's nose is its footprint's first edge, and it faces the carport's open end PADDING beyond it.
  const nose = car.footprint[0].y;
  const away = Math.sign(car.footprint[0].y - car.footprint[3].y);
  for (const beam of beams) {
    assert.equal(beam.z, 0);
    const ahead = beam.footprint.map((point) => (point.y - nose) * away);
    assert.ok(Math.max(...ahead) <= car.padding + 0.5 && Math.max(...ahead) > car.padding - 1, `reaches ${Math.max(...ahead)} ahead`);
    assert.ok(Math.min(...ahead) < 0, "starts under the nose");
    const xs = beam.footprint.map((point) => point.x);
    assert.ok(Math.min(...xs) > car.footprint[0].x - 500 && Math.max(...xs) < car.footprint[1].x + 500);
  }
  const against = buildScene(carport("0mm"));
  assert.equal(against.beams.length, 0);
});

test("a rough ellipsoid is the same for the same seed and stays inside its box", () => {
  const footprint = [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 1000 }, { x: 0, y: 1000 }];
  const first = { positions: [], normals: [] };
  const second = { positions: [], normals: [] };
  ellipsoid(footprint, 0, 1000, first, 0.2, 7);
  ellipsoid(footprint, 0, 1000, second, 0.2, 7);
  assert.deepEqual(first, second);
  inside(vertices(first), footprint, 0, 1000);
});

test("each room has a lamp under its ceiling, and outside windows of the first storey light the ground", () => {
  const plan = load(readFileSync(new URL("three-bedroom-house.plandl.json", EXAMPLES), "utf8"));
  const scene = buildScene(plan);
  const rooms = new Set(plan.rooms.filter((room) => room.type === "ROOM").map((room) => room.compound));
  assert.equal(scene.lamps.length, rooms.size);
  for (const lamp of scene.lamps) {
    const room = plan.rooms.find((candidate) => candidate.compound === lamp.room && lamp.x > candidate.bounds.minX && lamp.x < candidate.bounds.maxX && lamp.y > candidate.bounds.minY && lamp.y < candidate.bounds.maxY);
    assert.ok(room, `the lamp of ${lamp.room} is in it`);
    assert.ok(lamp.z > 2000 && lamp.z < 3000, `the lamp of ${lamp.room} hangs at ${lamp.z}`);
  }
  // A glass door's light is named after the door, whose leaves are solids of their own.
  const windows = scene.solids.filter((solid) => solid.storey === 0 && (solid.kind === "window" || solid.parts?.some((part) => part.material === "pane")));
  assert.ok(scene.glows.length > 0 && scene.glows.length <= windows.length);
  for (const glow of scene.glows) {
    assert.ok(windows.some((window) => window.id === glow.window || window.id.startsWith(`${glow.window}:`)), glow.window);
    assert.ok(area(glow.footprint) > 0);
    // Outside the house: no room contains the middle of its patch.
    const x = glow.footprint.reduce((sum, point) => sum + point.x, 0) / 4;
    const y = glow.footprint.reduce((sum, point) => sum + point.y, 0) / 4;
    assert.ok(!plan.rooms.some((room) => room.type === "ROOM" && x > room.bounds.minX && x < room.bounds.maxX && y > room.bounds.minY && y < room.bounds.maxY), `${glow.window} lights a room`);
  }
});

test("window light falls on a terrace or the plot's land at its height, else on the ground", async () => {
  const scene = buildScene(await example("sauna-pool-garage.plandl.json"));
  assert.ok(scene.glows.length > 0);
  for (const glow of scene.glows) assert.ok(glow.z === 0 || glow.z === scene.ground, `${glow.window} at ${glow.z}`);
  assert.ok(scene.glows.some((glow) => glow.z === 0), "a window over the plot's lawn lights the lawn");
});

test("while walking a door stands open: its leaf square to the wall beside the hinge, on the side it swings to", async () => {
  const { doorLeafGeometry } = await import("@plandl/core/internal");
  const plan = load(readFileSync(new URL("three-bedroom-house.plandl.json", EXAMPLES), "utf8"));
  const scene = buildScene(plan);
  const doors = plan.openings.filter((opening) => opening.type === "DOOR" && !opening.overhead && !opening.inferred && opening.leaves !== 2);
  assert.ok(doors.length > 3);
  for (const opening of doors) {
    const solid = scene.solids.find((candidate) => candidate.id === `door@${opening.location.line}`);
    assert.ok(solid?.open, `door on line ${opening.location.line} has an open state`);
    assert.equal(solid.open.length, solid.parts.length);
    // The leaf is the first part: shut, it runs along the wall; open, along the way it swings.
    const { hinge, closed, open } = doorLeafGeometry(opening);
    const along = (footprint, direction) => {
      const xs = footprint.map((point) => point.x * direction.x + point.y * direction.y);
      return Math.max(...xs) - Math.min(...xs);
    };
    const shut = solid.parts[0].footprint;
    const swung = solid.open[0].footprint;
    assert.ok(along(shut, closed) > 500 && along(shut, open) < 100, `line ${opening.location.line}: the shut leaf runs along the wall`);
    assert.ok(along(swung, open) > 500 && along(swung, closed) < 100, `line ${opening.location.line}: the open leaf stands square to it`);
    // It stands by the hinge, out on the side it opens to.
    const middle = swung.reduce((sum, point) => ({ x: sum.x + point.x / swung.length, y: sum.y + point.y / swung.length }), { x: 0, y: 0 });
    const out = (middle.x - hinge.x) * open.x + (middle.y - hinge.y) * open.y;
    const sideways = (middle.x - hinge.x) * closed.x + (middle.y - hinge.y) * closed.y;
    assert.ok(out > 200, `line ${opening.location.line}: the open leaf is ${out}mm out on its side`);
    assert.ok(Math.abs(sideways) < 250, `line ${opening.location.line}: the open leaf is ${sideways}mm along from the hinge`);
  }
});

test("while walking a garage door is up under its head", () => {
  const plan = load(buildingOf(new URL("sauna-pool-garage.plandl.json", EXAMPLES)));
  const scene = buildScene(plan);
  const garage = plan.openings.filter((opening) => opening.overhead);
  assert.ok(garage.length > 0);
  for (const opening of garage) {
    const solid = scene.solids.find((candidate) => candidate.id === `door@${opening.location.line}`);
    assert.ok(solid?.open?.length > 0);
    for (const part of solid.open) assert.ok(part.bottom >= solid.top - 1, `open at ${part.bottom}, the head at ${solid.top}`);
  }
});

test("a bed has two pillows from the width check counts as a double", () => {
  const pillows = (width) => {
    const scene = buildScene(load(`VERSION 1.0\nGRID LINES_X=[5m] LINES_Y=[5m]\nROOM NAME=Room X=[0,1] Y=[0,1]\nDOOR BETWEEN=[OUTSIDE,Room] SIDE=BOTTOM WIDTH=900mm\nBED WALL=Room_TOP OFFSET=1m WIDTH=${width}mm`));
    const bed = scene.solids.find((solid) => solid.type === "BED" || solid.kind === "BED" || solid.furniture === "BED") ?? scene.solids.find((solid) => solid.parts?.filter((part) => part.material === "linen").length >= 2);
    // The mattress is linen too.
    return bed.parts.filter((part) => part.material === "linen").length - 1;
  };
  assert.deepEqual([DOUBLE_BED_WIDTH - 1, DOUBLE_BED_WIDTH].map(pillows), [1, 2]);
});

test("a rounded knob as wide as twice its radius is drawn whole, with no corner lost", () => {
  // A drawer knob, 24 by 16 mm with 8 mm edges: its inner block is a line, whose two ends met in pairs.
  const sink = { positions: [], normals: [] };
  rounded([{ x: 0, y: 0 }, { x: 24, y: 0 }, { x: 24, y: 16 }, { x: 0, y: 16 }], 0, 24, 8, sink);
  assert.ok(sink.positions.length > 0);
  assert.ok(sink.positions.every(Number.isFinite), "every corner a number");
  assert.ok(sink.normals.every(Number.isFinite));
  const xs = sink.positions.filter((_, k) => k % 3 === 0), ys = sink.positions.filter((_, k) => k % 3 === 1);
  // Metres; the ends' arcs, of three segments, fall short of the box by a millimetre at most.
  assert.ok(Math.min(...xs) < 0.002 && Math.max(...xs) > 0.022 && Math.min(...ys) < 0.0005 && Math.max(...ys) > 0.0155, "fills its box");
});

test("every part of every example is drawn with numbers only: a broken corner would block clicks on doors and fireplaces", async () => {
  for (const name of examples) {
    const model = buildScene(await example(name));
    for (const solid of model.solids) for (const part of solid.parts ?? []) {
      const sink = { positions: [], normals: [] };
      shaped(part.footprint, part.bottom, part.top, part.form, sink);
      assert.ok(sink.positions.every(Number.isFinite), `${name}: ${solid.id} ${part.material}`);
    }
  }
});
