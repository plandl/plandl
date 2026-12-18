// node --test modules/renderer-3d/test/*.test.mjs (after npm run build) — the season from the day and the latitude,
// the plants' colours through it, what snow can lie on, and the trees' and bushes' shapes by TYPE.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan } from "@plandl/core/internal";
import { resolvePlan, TREE_FORMS } from "@plandl/core/internal";
import { autumnColour, buildScene, clumpGrowth, clumpTurn, grassTint, plantSeed, seasonAt, SUMMER, coverGrid, underCover } from "@plandl/3d";

const LONDON = 51.5;
const SYDNEY = -33.9;
const BUENOS_AIRES = -34.6;
const HELSINKI = 60.2;
const ROME = 41.9;
const SINGAPORE = 1.35;
const LAGOS = 6.5;
const MUMBAI = 19.1;
/** Days of the year: mid-January, mid-April, mid-July, mid-October, the March equinox. */
const JAN = 15, APR = 110, JUL = 196, OCT = 288, MAR = 80;

test("London: snow and bare trees in January, blossom in April, full leaf in July, turning leaves in October", () => {
  const winter = seasonAt(JAN, LONDON);
  assert.equal(winter.name, "Winter");
  assert.equal(winter.snow, 1);
  assert.equal(winter.leaves, 0);
  assert.equal(winter.bloom, 0);
  assert.equal(winter.cold, 1);
  const spring = seasonAt(APR, LONDON);
  assert.equal(spring.name, "Spring");
  assert.equal(spring.snow, 0);
  assert.ok(spring.blossom > 0.9, `blossom ${spring.blossom}`);
  assert.ok(spring.fresh > 0.9 && spring.leaves > 0.4 && spring.leaves < 1, `${spring.fresh} ${spring.leaves}`);
  assert.deepEqual({ ...seasonAt(JUL, LONDON), fruit: 0, flowering: 0 }, { ...SUMMER, fruit: 0, flowering: 0 });
  const autumn = seasonAt(OCT, LONDON);
  assert.equal(autumn.name, "Autumn");
  assert.ok(autumn.turn > 0.6 && autumn.leaves > 0.8, `${autumn.turn} ${autumn.leaves}`);
  assert.equal(autumn.snow, 0);
  // The March equinox, the Sun panel's first day: early spring, the first blossom out, the trees not yet in leaf.
  const equinox = seasonAt(MAR, LONDON);
  assert.equal(equinox.name, "Spring");
  assert.ok(equinox.blossom > 0.2 && equinox.leaves < 0.3, `${equinox.blossom} ${equinox.leaves}`);
});

test("the southern hemisphere's seasons are the other way round", () => {
  for (const latitude of [SYDNEY, BUENOS_AIRES]) {
    assert.equal(seasonAt(JAN, latitude).name, "Summer");
    assert.equal(seasonAt(APR, latitude).name, "Autumn");
    assert.equal(seasonAt(JUL, latitude).name, "Winter");
    assert.equal(seasonAt(OCT, latitude).name, "Spring");
    // Mild winters there: bare and grey, without snow.
    assert.equal(seasonAt(JUL, latitude).snow, 0);
    assert.equal(seasonAt(JUL, latitude).leaves, 0);
  }
  // Half a year on, the far south is as the far north: snow in a July at 52° south as in a January at 52° north.
  // Only Christmas keeps to the calendar, the same on both sides of the equator.
  const nature = ({ festive, ...season }) => season;
  assert.deepEqual(nature(seasonAt(JUL, -LONDON)), nature(seasonAt(JUL - 182.5, LONDON)));
});

test("snow lies only where winters bring it, and spring comes later in the north", () => {
  assert.equal(seasonAt(JAN, HELSINKI).snow, 1);
  assert.equal(seasonAt(JAN, 30).snow, 0);
  const rome = seasonAt(JAN, ROME).snow;
  assert.ok(rome > 0 && rome < 0.5, `Rome ${rome}`);
  // Mid-April: Rome in leaf, London leafing, Helsinki still bare.
  assert.ok(seasonAt(APR, ROME).leaves > seasonAt(APR, LONDON).leaves);
  assert.ok(seasonAt(APR, LONDON).leaves > seasonAt(APR, HELSINKI).leaves);
  assert.ok(seasonAt(APR, HELSINKI).leaves < 0.2);
  // And autumn earlier: Helsinki has turned by mid-October more than Rome.
  assert.ok(seasonAt(OCT, HELSINKI).turn > seasonAt(OCT, ROME).turn);
});

test("near the equator nothing snows or turns: the trees stay green, through a wet season and a dry one", () => {
  for (let day = 1; day <= 365; day += 7) {
    for (const latitude of [SINGAPORE, LAGOS, MUMBAI, -LAGOS]) {
      const season = seasonAt(day, latitude);
      assert.equal(season.snow, 0);
      assert.equal(season.leaves, 1);
      assert.equal(season.turn, 0);
      assert.equal(season.cold, 0);
    }
    assert.equal(seasonAt(day, SINGAPORE).name, "Tropical");
    assert.equal(seasonAt(day, SINGAPORE).dry, 0);
  }
  assert.equal(seasonAt(JAN, MUMBAI).name, "Dry season");
  assert.equal(seasonAt(JUL, MUMBAI).name, "Wet season");
  assert.ok(seasonAt(JAN, MUMBAI).dry > 0.8);
  // South of the equator the dry season is in the southern winter.
  assert.equal(seasonAt(JUL, -15).name, "Dry season");
});

test("the seasons blend over weeks: no day jumps far from the day before, round the year and across New Year", () => {
  for (const latitude of [LONDON, HELSINKI, ROME, SYDNEY, 25, MUMBAI, 75, -60]) {
    let before = seasonAt(365, latitude);
    for (let day = 1; day <= 365; day += 1) {
      const season = seasonAt(day, latitude);
      for (const key of ["leaves", "turn", "fresh", "blossom", "bloom", "snow", "cold", "fallen", "dry"]) {
        assert.ok(Math.abs(season[key] - before[key]) < 0.12, `${key} at ${latitude}° jumps from ${before[key]} to ${season[key]} on day ${day}`);
        assert.ok(season[key] >= 0 && season[key] <= 1, `${key} at ${latitude}° on day ${day}: ${season[key]}`);
      }
      before = season;
    }
  }
});

test("leaf colours are fixed by the plant's place: the same seed always turns the same colour", () => {
  assert.equal(plantSeed(1234, 5678, 3), plantSeed(1234, 5678, 3));
  assert.notEqual(plantSeed(1234, 5678, 3), plantSeed(1234, 5678, 4));
  assert.notEqual(plantSeed(1234, 5678, 3), plantSeed(1235, 5678, 3));
  const seeds = Array.from({ length: 200 }, (_, k) => plantSeed(k * 917, k * 331, k % 7));
  assert.ok(seeds.every((seed) => seed >= 0 && seed < 1));
  // Clumps of one tree turn different colours, and a birch only yellows.
  const colours = new Set(seeds.map((seed) => autumnColour(0, seed).join()));
  assert.equal(colours.size, 4);
  for (const seed of seeds) {
    assert.deepEqual(autumnColour(0, seed), autumnColour(0, seed));
    const [r, g, b] = autumnColour(1, seed);
    assert.ok(r > 0.75 && g > 0.6 && b < 0.4, `a birch's autumn colour ${[r, g, b]}`);
  }
  // Each clump turns and fills out in its own time, all of them by the end.
  assert.equal(clumpTurn(0, 0.7), 0);
  assert.equal(clumpTurn(1, 0.7), 1);
  assert.ok(clumpTurn(0.5, 0.1) > clumpTurn(0.5, 0.9));
  assert.equal(clumpGrowth(0, 0.3), 0);
  assert.equal(clumpGrowth(1, 0.99), 1);
  // The grass is as it was in summer, fresher in spring and duller in a bare winter.
  assert.deepEqual(grassTint(SUMMER), [1, 1, 1]);
  assert.ok(grassTint(seasonAt(APR, LONDON))[1] > 1);
  assert.ok(grassTint(seasonAt(JAN, 30))[1] < 1);
});

test("snow lies in the open, not under a roof, a carport or a floor", () => {
  const square = (x0, y0, x1, y1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  // A house's ceiling over 0-10m, 2.7m up, and a terrace roof over 10-14m, 2.4m up.
  const grid = coverGrid([{ footprint: square(0, 0, 10000, 8000), bottom: 2700, top: 2900 }, { footprint: square(10000, 0, 14000, 8000), bottom: 2400, top: 2500 }], { min: { x: 0, y: 0 }, max: { x: 20000, y: 8000 } });
  // Positions in metres, as the shader has them.
  assert.equal(underCover(grid, 5, 4, 0), true);
  assert.equal(underCover(grid, 12, 4, 0), true);
  assert.equal(underCover(grid, 16, 4, 0), false);
  // Right by a wall, both sides are what they are: the cells are at most 50mm.
  assert.equal(underCover(grid, 14.1, 4, 0), false);
  assert.equal(underCover(grid, 13.9, 4, 0), true);
  // A cover's own top is open, and so is anything above a cover, or outside the grid.
  assert.equal(underCover(grid, 5, 4, 2.9), false);
  assert.equal(underCover(grid, 5, 4, 3.5), false);
  assert.equal(underCover(grid, -50, 4, 0), false);
  // The same covers give the same grid.
  assert.deepEqual(coverGrid([{ footprint: square(0, 0, 10000, 8000), bottom: 2700, top: 2900 }], { min: { x: 0, y: 0 }, max: { x: 20000, y: 8000 } }).data.slice(0, 4000), coverGrid([{ footprint: square(0, 0, 10000, 8000), bottom: 2700, top: 2900 }], { min: { x: 0, y: 0 }, max: { x: 20000, y: 8000 } }).data.slice(0, 4000));
});

/** A shed in a garden with a tree of each TYPE along the back fence, and a bush of each along the front. */
const GARDEN = [
  "VERSION 1.0",
  "GRID LINES_X=[4m,+4m,+16m] LINES_Y=[4m,+4m,+6m]",
  "PLOT NAME=Garden X=[0,3] Y=[0,3]",
  "ROOM NAME=Shed X=[1,2] Y=[1,2]",
  "DOOR WALL=Shed_BOTTOM OFFSET=1m WIDTH=900mm",
  "WALKWAY NAME=Path X=[1,2] Y=[0,1]",
  "GATE WALL=Garden_BOTTOM OFFSET=4.5m WIDTH=1m",
  "TREE WALL=Garden_TOP OFFSET=9m PADDING=500mm WIDTH=4m",
  "TREE WALL=Garden_TOP OFFSET=13.5m PADDING=700mm WIDTH=3m TYPE=CONIFER",
  "TREE WALL=Garden_TOP OFFSET=17m PADDING=700mm WIDTH=3m TYPE=BIRCH",
  "TREE WALL=Garden_TOP OFFSET=20.5m PADDING=700mm WIDTH=3m TYPE=FRUIT",
  "TREE WALL=Garden_BOTTOM OFFSET=20m PADDING=1m WIDTH=4m TYPE=PALM",
  "BUSH WALL=Garden_BOTTOM OFFSET=10m PADDING=1m WIDTH=1.2m",
  "BUSH WALL=Garden_BOTTOM OFFSET=12m PADDING=1m WIDTH=1.2m TYPE=EVERGREEN",
  "BUSH WALL=Garden_BOTTOM OFFSET=14m PADDING=1m WIDTH=1.2m TYPE=FLOWERING",
  "FLOWERS WALL=Garden_BOTTOM OFFSET=16m PADDING=1m WIDTH=2.5m DEPTH=1m",
  ""
].join("\n");

function load(source) {
  const parsed = parsePlan(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

test("trees by TYPE: their heights, a conifer's needles, a fruit tree's blossom, a birch's white trunk, a palm's fronds", () => {
  const plan = load(GARDEN);
  const scene = buildScene(plan);
  const tree = (type) => {
    const item = plan.furniture.find((piece) => piece.type === "TREE" && piece.plantType === type);
    const id = `furniture@${item.location.line}`;
    return { crown: scene.solids.find((solid) => solid.id === id), trunk: scene.solids.find((solid) => solid.id === `${id}:trunk`) };
  };
  for (const type of ["CONIFER", "FRUIT", "PALM", "BIRCH"]) {
    const { crown, trunk } = tree(type);
    assert.equal(crown.top, TREE_FORMS[type].height, type);
    assert.equal(trunk.top, TREE_FORMS[type].crownBase, type);
    assert.equal(crown.bottom, trunk.top, type);
  }
  const materials = (type) => new Set(tree(type).crown.parts.map((part) => part.material));
  assert.deepEqual([...materials("CONIFER")].sort(), ["bark", "evergreen"]);
  assert.ok(materials("FRUIT").has("blossom") && materials("FRUIT").has("foliage"));
  assert.ok(materials("PALM").has("evergreen") && !materials("PALM").has("foliage"));
  assert.ok(tree("BIRCH").trunk.parts.every((part) => part.material === "birch"));
  // Deciduous leaves and blossom are tagged to change with the seasons, from their place; needles are not.
  for (const part of tree("FRUIT").crown.parts) {
    if (part.material === "foliage" || part.material === "leaf" || part.material === "blossom") assert.ok(part.plant && part.plant.seed >= 0 && part.plant.seed < 1);
  }
  assert.ok(tree("CONIFER").crown.parts.every((part) => part.plant === undefined));
  // The same plan builds the same tags.
  assert.deepEqual(buildScene(plan).solids.flatMap((solid) => solid.parts ?? []).map((part) => part.plant ?? null), scene.solids.flatMap((solid) => solid.parts ?? []).map((part) => part.plant ?? null));
});
