// How the drawings show what modules/core/test/vanity-desk.test.mjs checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { furnitureHeight, orientSource, parseLines, resolvePlan, VANITY_DESK } from "@plandl/core/internal";
import { buildScene } from "@plandl/3d";
import { renderSvg } from "@plandl/svg";

/** A room 5.9 x 3.9m inside, its inner faces at x 50 to 5950 and y 50 to 3950, with a window 2 to 3.2m along its top wall. */
const room = (...lines) => [
  "VERSION 1.0",
  "GRID LINES_X=[6m] LINES_Y=[4m]",
  "ROOM NAME=Bedroom X=[0,1] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Bedroom] SIDE=BOTTOM WIDTH=900mm AT=END",
  "WINDOW WALL=Bedroom_TOP OFFSET=2m WIDTH=1.2m",
  ...lines
].join("\n") + "\n";

const PLAIN = "DESK WALL=Bedroom_TOP OFFSET=4m WIDTH=1m DEPTH=450mm";
const VANITY = "DESK WALL=Bedroom_TOP OFFSET=4m WIDTH=1m TYPE=VANITY";
const on = (wall, rest = "") => `DESK WALL=Bedroom_${wall} OFFSET=1m WIDTH=1m TYPE=VANITY${rest}`;

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}
const deskOf = (source) => resolve(source).furniture.find((item) => item.type === "DESK");
const drawn = (source) => /<g data-furniture="DESK".*?<\/g>(?:<\/g>)*/.exec(renderSvg(resolve(source)))[0];

test("the drawing shows its mirror as glass at the desk's back, on every wall and turned or mirrored", () => {
  const plain = drawn(room(PLAIN));
  assert.doesNotMatch(plain, /data-type|#dcebf6/);
  const body = (source) => drawn(source).replace(/ transform="matrix\([^)]*\)"/, "");
  const vanity = body(room(VANITY));
  assert.match(vanity, /^<g data-furniture="DESK" data-type="VANITY">/);
  // The pane is 400mm wide, from 300mm along the desk, at its back.
  assert.match(vanity, /<g transform="translate\(300 0\)"><rect x="0" y="0" width="400" [^>]*fill="#dcebf6"/);
  assert.doesNotMatch(vanity, /stroke-dasharray/);
  for (const wall of ["TOP", "BOTTOM", "LEFT", "RIGHT"]) assert.equal(body(room(on(wall))), vanity, wall);
  for (const [turn, mirror] of [[90, false], [180, false], [270, true], [0, true]]) {
    const turned = orientSource(room(VANITY), turn, mirror);
    assert.equal(body(turned), vanity, `${turn} ${mirror}`);
    assert.deepEqual([deskOf(turned).deskType, deskOf(turned).depth], ["VANITY", 450]);
  }
});

test("in 3D the mirror stands on the desk at its back and faces the chair, and the viewer reflects in its glass", () => {
  const inward = { TOP: [0, -1], BOTTOM: [0, 1], LEFT: [1, 0], RIGHT: [-1, 0] };
  for (const wall of ["TOP", "BOTTOM", "LEFT", "RIGHT"]) {
    for (const padding of [0, 800]) {
      const source = room(on(wall, ` PADDING=${padding}mm`)).replace("OFFSET=2m WIDTH=1.2m", "OFFSET=4m WIDTH=1.2m");
      const line = deskOf(source).location.line;
      const scene = buildScene(resolve(source));
      const [desk, mirror, chair] = ["", ":mirror", ":chair:0"].map((part) => scene.solids.find((solid) => solid.id === `furniture@${line}${part}`));
      assert.deepEqual([desk.bottom, desk.top, mirror.bottom, mirror.top], [0, 750, 750, 1450]);
      assert.equal(furnitureHeight({ type: "DESK" }), 750);
      assert.ok(chair, "its chair");
      assert.equal(scene.mirrors.length, 1);
      const [glass] = scene.mirrors;
      const middle = (points) => ({ x: points.reduce((sum, { x }) => sum + x, 0) / points.length, y: points.reduce((sum, { y }) => sum + y, 0) / points.length });
      assert.deepEqual([glass.normal.x, glass.normal.y].map((value) => Math.round(value) + 0), inward[wall]);
      const [from, to] = [middle([glass.start, glass.end]), middle(chair.footprint)];
      const ahead = (to.x - from.x) * glass.normal.x + (to.y - from.y) * glass.normal.y;
      const aside = Math.abs((to.x - from.x) * glass.normal.y) + Math.abs((to.y - from.y) * glass.normal.x);
      assert.ok(ahead > 450 && aside < 1, `${wall}: the chair sits straight in front of the glass`);
      assert.ok(glass.bottom >= VANITY_DESK.mirror.bottom && glass.top <= VANITY_DESK.mirror.top);
      assert.equal(glass.mirror, mirror.id);
      // Everything stays over the desk, and the glass stands on something: a post from its top, up into its frame.
      const range = (points, axis) => [Math.min(...points.map((point) => point[axis])), Math.max(...points.map((point) => point[axis]))];
      for (const part of mirror.parts) for (const axis of ["x", "y"]) {
        const [[low, high], [a, b]] = [range(desk.footprint, axis), range(part.footprint, axis)];
        assert.ok(a >= low - 1 && b <= high + 1);
      }
      assert.equal(mirror.parts.filter((part) => part.bottom === 750 && part.top > VANITY_DESK.mirror.bottom).length, 1);
      // The glass is oval: the middle of its box is glass, and its corners are not.
      assert.equal(glass.oval, true);
      const pane = mirror.parts.find((part) => part.material === "mirror");
      assert.deepEqual([pane.bottom, pane.top], [glass.bottom, glass.top]);
      const ring = pane.form.sections[0].ring;
      for (const [u, w] of ring) assert.ok(Math.abs(Math.hypot(u - 0.5, w - 0.5) - 0.5) < 0.01);
      // Room for knees: nothing but the four legs below 600mm.
      assert.equal(desk.parts.filter((part) => part.bottom < 600).length, 4);
    }
  }
  const plain = buildScene(resolve(room(PLAIN)));
  assert.deepEqual([plain.mirrors.length, plain.solids.filter((solid) => solid.id.endsWith(":mirror")).length], [0, 0]);
});
