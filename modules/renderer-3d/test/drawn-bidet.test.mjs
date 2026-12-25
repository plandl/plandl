// How the drawings show what modules/core/test/bidet.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BIDET_BOTTOM, orientSource, parseLines, resolvePlan } from "@plandl/core/internal";
import { buildScene, WalkWorld } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/** A bathroom 3.1 x 2.7m inside, its inner faces at x 50 to 3150 and y 1650 to 4350, entered from a hall below it. */
const bathroom = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[3.2m] LINES_Y=[1.6m,4.4m]",
  "ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]",
  "ROOM NAME=Bath TYPE=BATHROOM X=[0,1] Y=[1,2]",
  "DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m AT=CENTER",
  "DOOR BETWEEN=[Hall,Bath] WIDTH=800mm AT=END",
  "SHOWER WALL=Bath_LEFT OFFSET=0mm WIDTH=900mm",
  "SINK WALL=Bath_LEFT OFFSET=1.9m WIDTH=600mm DEPTH=450mm",
  ...lines
].join("\n") + "\n";

const BIDET = "BIDET WALL=Bath_TOP OFFSET=1.5m WIDTH=360mm";
const HUNG = `${BIDET} TYPE=WALL_HUNG`;
const BOXED = `${HUNG} BOXED=TRUE`;
const TOILET = "TOILET WALL=Bath_TOP OFFSET=2.2m WIDTH=500mm";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

const box = (points) => {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(Math.round);
};

test("the 2D plan draws a round-fronted bowl with its tap and drain, not a toilet", () => {
  const bodies = (svg) => Object.fromEntries([...svg.matchAll(/<g data-furniture="(BIDET|TOILET)" transform="([^"]*)">(.*?)<\/g>/g)].map((match) => [match[1], { transform: match[2], body: match[3] }]));
  const source = bathroom(BIDET, TOILET);
  const drawn = bodies(renderSvg(resolve(source)));
  // The body and the bowl are paths, the drain an ellipse, the tap a bar and a spout.
  const count = (body, tag) => (body.match(new RegExp(`<${tag} `, "g")) ?? []).length;
  // The rim hides the foot, so a wall-hung one as deep is the same drawing, marked with its type.
  assert.equal(renderSvg(resolve(bathroom(`${HUNG} DEPTH=570mm`, TOILET))).replace(' data-type="WALL_HUNG"', ""), renderSvg(resolve(source)));
  // A boxed one is the same drawing in front of the box round its frame, 540mm wide and 150mm deep against the wall.
  const svg = renderSvg(resolve(bathroom(`${BOXED} DEPTH=720mm`, TOILET)));
  const hung = /<g data-furniture="BIDET" data-type="WALL_HUNG"[^>]*>(<rect x="-90" y="0" width="540" height="150" [^>]*>)<g transform="translate\(0 150\)">(.*?)<\/g><\/g>/.exec(svg);
  assert.ok(hung, "the box, then the bidet");
  assert.equal(hung[2], drawn.BIDET.body);
  assert.deepEqual(["path", "ellipse", "line", "rect"].map((tag) => count(drawn.BIDET.body, tag)), [2, 1, 2, 0]);
  // A toilet's cistern is a box.
  assert.equal(count(drawn.TOILET.body, "rect"), 1);
  // Drawn in its own frame, so units change nothing in it, and turning or mirroring only its place and direction.
  assert.equal(bodies(renderSvg(resolve(source), { units: "us" })).BIDET.body, drawn.BIDET.body);
  for (const [turns, mirror] of [[1, false], [0, true]]) {
    const turned = bodies(renderSvg(resolve(orientSource(source, turns, mirror)))).BIDET;
    assert.equal(turned.body, drawn.BIDET.body);
    assert.notEqual(turned.transform, drawn.BIDET.transform);
  }
});

test("the 3D models: one stands on a narrower foot, the other hangs off the floor; both white ceramic with a metal tap", () => {
  for (const [line, hung, depth] of [[BIDET, false, 570], [HUNG, true, 540], [BOXED, true, 690]]) {
    for (const [turns, mirror] of [[0, false], [1, false], [2, true]]) {
      const plan = resolve(orientSource(bathroom(line), turns, mirror));
      const item = plan.furniture.find((candidate) => candidate.type === "BIDET");
      const scene = buildScene(plan);
      const solid = scene.solids.find((candidate) => candidate.id === `furniture@${item.location.line}`);
      assert.deepEqual([solid.material, solid.bottom, solid.top], ["sanitary", hung ? BIDET_BOTTOM : 0, 400]);
      const ceramic = solid.parts.filter((part) => part.material === "sanitary");
      assert.equal(Math.min(...ceramic.map((part) => part.bottom)), hung ? BIDET_BOTTOM : 0);
      assert.equal(Math.max(...ceramic.map((part) => part.top)), 400);
      // Only the foot is on the floor: 230mm wide and 430mm out from the wall, under the body, whose underside is 215mm up.
      const down = ceramic.filter((part) => part.bottom < BIDET_BOTTOM);
      assert.equal(down.length, hung ? 0 : 1);
      if (!hung) {
        const [x0, x1, y0, y1] = box(down[0].footprint);
        assert.deepEqual([x1 - x0, y1 - y0].sort((a, b) => a - b), [230, 430]);
        assert.equal(Math.min(...ceramic.filter((part) => part !== down[0]).map((part) => part.bottom)), 215);
      }
      // The tap stands on the ledge, the drain lies in the bowl below the rim.
      const metal = solid.parts.filter((part) => part.material === "metal");
      assert.ok(metal.some((part) => part.bottom === 400 && part.top > 480) && metal.some((part) => part.top < 300));
      // The box stands on the floor against the wall, under any window; only a boxed one has it.
      const frame = scene.solids.find((candidate) => candidate.id === `furniture@${item.location.line}:frame`);
      assert.deepEqual(frame && [frame.bottom, frame.top], line === BOXED ? [0, 840] : undefined);
      if (line === BOXED) {
        const [x0, x1, y0, y1] = box(frame.footprint);
        assert.deepEqual([x1 - x0, y1 - y0].sort((a, b) => a - b), [150, 540]);
        const body = box(solid.footprint);
        assert.deepEqual([body[1] - body[0], body[3] - body[2]].sort((a, b) => a - b), [360, 540]);
      }
      // Everything stays inside the footprint.
      const [x0, x1, y0, y1] = box(item.footprint);
      const [a0, a1, b0, b1] = box(solid.parts.flatMap((part) => part.footprint));
      assert.ok(a0 >= x0 - 1 && a1 <= x1 + 1 && b0 >= y0 - 1 && b1 <= y1 + 1, JSON.stringify([[x0, x1, y0, y1], [a0, a1, b0, b1]]));
    }
    // Walking up the room toward it, you stop in front of it, not under it, where a toilet as deep would stop you too.
    const walk = (piece) => {
      const world = new WalkWorld(buildScene(resolve(bathroom(piece))));
      return world.move({ ...world.start(), x: 1730, y: 2900, z: 0 }, 0, 3000).y;
    };
    assert.ok(walk(line) < 4350 - depth, `stopped at ${walk(line)}`);
    assert.equal(walk(line), walk(`TOILET WALL=Bath_TOP OFFSET=1.5m WIDTH=360mm DEPTH=${depth}mm`));
  }
});
