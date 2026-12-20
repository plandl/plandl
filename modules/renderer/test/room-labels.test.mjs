import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { area, clipConvex, occupiedFloor, parseLines, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "../dist/index.js";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

const draw = (lines, options) => {
  const { document, diagnostics } = parseAny(["VERSION 1.0", ...lines].join("\n"));
  const plan = resolvePlan(document, diagnostics);
  assert.deepEqual(plan.diagnostics.filter(({ severity }) => severity === "error"), []);
  return { plan, svg: renderSvg(plan, options) };
};
/** Every text on the drawing: what it says, its size, its middle, and a rough width. */
const texts = (svg) => [...svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]*)<\/text>/g)]
  .map(([, x, y, size, value]) => ({ x: Number(x), y: Number(y), size: Number(size), value, width: value.length * Number(size) * 0.58 }));
const named = (svg, value) => texts(svg).find((text) => text.value === value);

test("a room's name is the same size in plan metres in a small house and a wide one", () => {
  const house = (wide) => named(draw([`GRID LINES_X=[2m,${wide}m] LINES_Y=[3m]`, "ROOM NAME=Bathroom1 TYPE=BATHROOM X=[0,1] Y=[0,1]", "ROOM NAME=Living TYPE=LIVING X=[1,2] Y=[0,1]"]).svg, "Bathroom1");
  assert.equal(house(6).size, house(40).size);
  // And a 2 x 3m room has space for it.
  assert.ok(house(40).width < 1850, `${house(40).width}`);
});

test("a name wider than its room breaks at its spaces, then is drawn smaller, down to a least size", () => {
  const room = (width, label) => texts(draw([`GRID LINES_X=[${width}m,8m] LINES_Y=[3m]`, `ROOM NAME=Small TYPE=STORAGE X=[0,1] Y=[0,1] LABEL="${label}"`, "ROOM NAME=Living TYPE=LIVING X=[1,2] Y=[0,1]"]).svg);
  const full = room(4, "Conservatory").find(({ value }) => value === "Conservatory");
  const tight = room(1.4, "Conservatory").find(({ value }) => value === "Conservatory");
  assert.ok(tight.size < full.size && tight.width < 1400, `${tight.size}`);
  const broken = room(1.8, "Walk-in wardrobe").filter(({ value }) => value === "Walk-in" || value === "wardrobe");
  assert.equal(broken.length, 2);
  assert.equal(broken[0].size, full.size);
  assert.equal(room(0.4, "Conservatory").find(({ value }) => value === "Conservatory").size, 110);
});

test("the name of an L-shaped space goes to the part with room for it, when its middle has none", () => {
  const { svg } = draw(["GRID LINES_X=[1.9m,3.4m,6m] LINES_Y=[1.2m,6m]", "ROOM NAME=Dressing TYPE=STORAGE X=[1,2] Y=[0,2] MERGE=[Bay]", "ROOM NAME=Bay X=[0,1] Y=[0,1]",
    "ROOM NAME=Store TYPE=STORAGE X=[0,1] Y=[1,2]", "ROOM NAME=Living TYPE=LIVING X=[2,3] Y=[0,2]"]);
  const [dressing, store] = [named(svg, "Dressing"), named(svg, "Store")];
  // The middles of X 1.9 to 3.4m and 0 to 1.9m are 1.7m apart.
  assert.ok(Math.abs(dressing.x - store.x - 1700) < 1, `${dressing.x} ${store.x}`);
});

test("dimension text is the same size in every house, and smaller only where there are too many for the side", () => {
  const sizes = (lines) => [...draw([`GRID LINES_X=[${lines.join(",")}] LINES_Y=[3m]`, `ROOM NAME=Living TYPE=LIVING X=[0,${lines.length}] Y=[0,1]`], { grid: true }).svg
    .matchAll(/<g class="plandl-dimensions" data-axis="X">[^]*?<\/text>/g)].map(([group]) => Number(/font-size="([\d.]+)"/.exec(group)[1]));
  assert.deepEqual(sizes(["3m", "6m"]), [200]);
  assert.deepEqual(sizes(["10m", "20m"]), [200]);
  assert.ok(sizes(Array.from({ length: 12 }, (_, index) => `${(index + 1) * 250}mm`))[0] < 200);
});

// --- off the furniture ---

/** How much of a room's furniture its label covers, mm². The outer walls' corner on the sheet says where the plan lies. */
const coveredBy = ({ plan, svg }, value) => {
  const [name, note] = (() => { const all = texts(svg); const index = all.findIndex((text) => text.value === value); return [all[index], all[index + 1]]; })();
  const outer = [...svg.matchAll(/<polygon points="([^"]*)" fill="#2d3748"/g)].flatMap(([, points]) => points.split(" ").map((point) => point.split(",").map(Number)));
  const [left, low] = [Math.min(...outer.map(([x]) => x)), Math.max(...outer.map(([, y]) => y))];
  const { minX, minY } = plan.grid.outerBounds;
  const half = Math.max(name.width, note.width) / 2;
  const [x, top, bottom] = [name.x - left + minX, low - name.y + name.size * 0.75 + minY, low - note.y + minY];
  const box = [{ x: x - half, y: bottom }, { x: x + half, y: bottom }, { x: x + half, y: top }, { x: x - half, y: top }];
  return plan.furniture.flatMap(occupiedFloor).reduce((sum, shape) => { const part = clipConvex(shape, box); return sum + (part.length < 3 ? 0 : area(part)); }, 0);
};
const room = (...furniture) => draw(["GRID LINES_X=[5m] LINES_Y=[4m]", "ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1]", ...furniture]);

test("a label in the way of nothing stays in the middle of its room", () => {
  const empty = named(room().svg, "Bedroom");
  const beside = named(room("WARDROBE WALL=Bedroom_LEFT OFFSET=0mm WIDTH=2m").svg, "Bedroom");
  assert.deepEqual([beside.x, beside.y, beside.size], [empty.x, empty.y, empty.size]);
});

test("a label that would lie on furniture goes to the nearest free floor, at its full size", () => {
  const drawn = room("BED WALL=Bedroom_TOP OFFSET=1.6m WIDTH=1.6m DEPTH=2.1m");
  assert.equal(coveredBy(drawn, "Bedroom"), 0);
  assert.equal(named(drawn.svg, "Bedroom").size, 260);
  // A table in the middle, with its chairs.
  assert.equal(coveredBy(room("TABLE WALL=Bedroom_TOP OFFSET=1.5m PADDING=1.4m WIDTH=1.8m DEPTH=900mm"), "Bedroom"), 0);
  // The same every time.
  assert.equal(room("BED WALL=Bedroom_TOP OFFSET=1.6m WIDTH=1.6m DEPTH=2.1m").svg, drawn.svg);
});

test("a room full of furniture still has its label, where it covers least", () => {
  const drawn = room("CABINET WALL=Bedroom_TOP OFFSET=0mm WIDTH=4.9m DEPTH=3.9m CLEARANCE=0");
  assert.ok(named(drawn.svg, "Bedroom"));
  assert.ok(coveredBy(drawn, "Bedroom") > 100_000);
});

test("in the examples, no bedroom's or living room's label lies on its furniture", () => {
  const folder = new URL("../../../examples/", import.meta.url);
  let checked = 0;
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".plandl.json"))) {
    const { document, diagnostics } = parseAny(readFileSync(new URL(file, folder), "utf8"));
    const plan = resolvePlan(document, diagnostics);
    if (plan.storeys || plan.plans || plan.plot || !plan.grid?.outerBounds || plan.terraces?.length) continue;
    const drawn = { plan, svg: renderSvg(plan) };
    for (const space of plan.rooms.filter(({ roomType, compound, name }) => (roomType === "BEDROOM" || roomType === "LIVING") && compound === name)) {
      const covered = coveredBy(drawn, space.label ?? space.name);
      assert.ok(covered < 1000, `${file}: ${space.name} covers ${covered}`);
      checked += 1;
    }
  }
  assert.ok(checked > 3, `${checked}`);
});
