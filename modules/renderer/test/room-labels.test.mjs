import assert from "node:assert/strict";
import test from "node:test";
import { parsePlan, resolvePlan } from "../../core/dist/index.js";
import { renderSvg } from "../dist/index.js";

const draw = (lines, options) => {
  const { document, diagnostics } = parsePlan(["VERSION 1.0", ...lines].join("\n"));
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
