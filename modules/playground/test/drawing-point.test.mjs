// node --test modules/playground/test/*.test.mjs (after npm run build) — from a press on the 2D drawing to the plan.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { planFinder } from "@plandl/cli";
import { orientSource, parsePlan, placementOptions } from "@plandl/parser";
import { resolvePlan } from "@plandl/core";
import { renderSvg } from "@plandl/renderer";
import { buildScene, WalkWorld } from "@plandl/renderer-3d";

const { figureTransform, nearestPanel, planToSheet, sheetFrame, sheetHeading, sheetToPlan, siteGround } = await import("../dist/drawing-point.js");

async function load(file, source = readFileSync(file, "utf8")) {
  const parsed = parsePlan(source);
  const finder = await planFinder(file, parsed.document, { offline: true });
  return resolvePlan(parsed.document, parsed.diagnostics, finder ? placementOptions(finder) : undefined);
}

/** Every grid line of the drawing's first grid, as the frame puts it: X lines first, then Y lines. */
function gridLines(markup, grid) {
  const start = markup.indexOf('<g class="plandl-grid"');
  const lines = [...markup.slice(start).matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)"/g)].map((match) => ({ x: Number(match[1]), y: Number(match[2]) }));
  return lines.slice(0, grid.x.length + grid.y.length);
}

const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 0.6, `${message}: ${actual} is not ${expected}`);

for (const gridLabels of ["dimensions", "numbers"]) {
  test(`the frame puts every grid line where the drawing has it, with ${gridLabels}`, async () => {
    const plan = await load("examples/three-bedroom-house.plandl");
    const markup = renderSvg(plan, { grid: true, keepGridSpace: true, gridLabels });
    const frame = sheetFrame(markup, plan.grid);
    assert.ok(frame);
    const lines = gridLines(markup, plan.grid);
    plan.grid.x.forEach((x, index) => near(lines[index].x, planToSheet({ x, y: 0 }, frame).x, `X line ${index}`));
    plan.grid.y.forEach((y, index) => near(lines[plan.grid.x.length + index].y, planToSheet({ x: 0, y }, frame).y, `Y line ${index}`));
  });
}

test("without a grid drawn there is no frame to read", async () => {
  const plan = await load("examples/three-bedroom-house.plandl");
  assert.equal(sheetFrame(renderSvg(plan, { grid: false, keepGridSpace: true }), plan.grid), undefined);
});

test("the grid band keeps the frame the same whether the grid is drawn or not", async () => {
  // The drawing without its grid has the same viewBox as with it, so the frame read with the grid on holds for both.
  const plan = await load("examples/three-bedroom-house.plandl");
  const viewBox = (markup) => markup.match(/viewBox="([^"]+)"/)[1];
  assert.equal(viewBox(renderSvg(plan, { grid: false, keepGridSpace: true })), viewBox(renderSvg(plan, { grid: true, keepGridSpace: true })));
});

test("on a site the frame puts the plot's corner where its boundary is drawn", async () => {
  const plan = await load("examples/site-three-houses.plandl");
  const markup = renderSvg(plan, { grid: true, keepGridSpace: true, gridLabels: "numbers" });
  const frame = sheetFrame(markup, plan.grid);
  const corner = markup.match(/<g class="plandl-plot"><polygon points="([-\d.]+),([-\d.]+)/);
  assert.ok(frame && corner);
  const at = planToSheet({ x: 0, y: 0 }, frame);
  near(Number(corner[1]), at.x, "x");
  near(Number(corner[2]), at.y, "y");
  // The site's ground is the rectangle the plot boundary is drawn round.
  const drawn = markup.match(/<g class="plandl-plot"><polygon points="([^"]+)"/)[1].split(" ").map((pair) => pair.split(",").map(Number));
  siteGround(plan.grid).forEach((point, index) => {
    const sheet = planToSheet(point, frame);
    near(drawn[index][0], sheet.x, `corner ${index} x`);
    near(drawn[index][1], sheet.y, `corner ${index} y`);
  });
  // And a point in a house there is that house's.
  const world = new WalkWorld(buildScene(plan));
  const house = plan.plans[0];
  const room = house.plan.rooms[0];
  const middle = { x: (room.bounds.minX + room.bounds.maxX) / 2 + house.offset.x, y: (room.bounds.minY + room.bounds.maxY) / 2 + house.offset.y };
  assert.equal(world.planAt(...Object.values(sheetToPlan(planToSheet(middle, frame), frame))), house.name);
});

test("a sheet point and a plan point map to each other", () => {
  const frame = { x: 1234, y: 5678 };
  const point = { x: 4200, y: -310 };
  assert.deepEqual(sheetToPlan(planToSheet(point, frame), frame), point);
  // The sheet's Y runs down: a point higher up the plan is higher up the page.
  assert.ok(planToSheet({ x: 0, y: 1000 }, frame).y < planToSheet({ x: 0, y: 0 }, frame).y);
});

test("storeys side by side: a press is on the storey whose drawing it is in", async () => {
  const plan = await load("examples/two-storey.plandl");
  const markup = renderSvg(plan, { grid: true, keepGridSpace: true });
  const frame = sheetFrame(markup, plan.grid);
  const offsets = [...markup.matchAll(/<g class="plandl-storey" data-storey="[^"]+" transform="translate\(([-\d.]+) 0\)">/g)].map((match) => Number(match[1]));
  assert.equal(offsets.length, 2);
  // The middle of the upper storey's Landing, as a press on the drawing finds it in each storey's group.
  const landing = { x: (plan.grid.x[2] + plan.grid.x[3]) / 2, y: (plan.grid.y[3] + plan.grid.y[5]) / 2 };
  const sheet = planToSheet(landing, frame);
  const page = { x: sheet.x + offsets[1], y: sheet.y };
  const points = offsets.map((offset) => sheetToPlan({ x: page.x - offset, y: page.y }, frame));
  assert.equal(nearestPanel(points, plan.grid), 1);
  near(points[1].x, landing.x, "x");
  near(points[1].y, landing.y, "y");
  // On the ground storey's drawing, the same place is its own.
  const ground = offsets.map((offset) => sheetToPlan({ x: sheet.x + offsets[0] - offset, y: sheet.y }, frame));
  assert.equal(nearestPanel(ground, plan.grid), 0);
});

test("a rotated plan maps the same way: the drawing is of the plan as turned", async () => {
  const file = "examples/three-bedroom-house.plandl";
  const plan = await load(file, orientSource(readFileSync(file, "utf8"), 1, false));
  const markup = renderSvg(plan, { grid: true, keepGridSpace: true });
  const frame = sheetFrame(markup, plan.grid);
  const lines = gridLines(markup, plan.grid);
  plan.grid.x.forEach((x, index) => near(lines[index].x, planToSheet({ x, y: 0 }, frame).x, `X line ${index}`));
  plan.grid.y.forEach((y, index) => near(lines[plan.grid.x.length + index].y, planToSheet({ x: 0, y }, frame).y, `Y line ${index}`));
  // Its living room's middle is a floor to stand on, in the model of the turned plan.
  const living = plan.rooms.find((room) => room.name === "Living");
  const middle = sheetToPlan(planToSheet({ x: (living.bounds.minX + living.bounds.maxX) / 2, y: (living.bounds.minY + living.bounds.maxY) / 2 }, frame), frame);
  assert.notEqual(new WalkWorld(buildScene(plan)).standAt(middle.x, middle.y, 0), undefined);
});

test("dragging turns the person to face the pointer: radians anticlockwise from the plan's +X", () => {
  const from = { x: 100, y: 100 };
  near(sheetHeading(from, { x: 200, y: 100 }), 0, "right");
  near(sheetHeading(from, { x: 100, y: 0 }), Math.PI / 2, "up the page");
  near(sheetHeading(from, { x: 0, y: 100 }), Math.PI, "left");
  near(sheetHeading(from, { x: 100, y: 200 }), -Math.PI / 2, "down the page");
  near(sheetHeading(from, { x: 200, y: 0 }), Math.PI / 4, "up and right");
  assert.equal(sheetHeading(from, from), undefined);
});

test("the person stands at the plan point, turned on the sheet the other way round from the plan", () => {
  const frame = { x: 500, y: 9000 };
  assert.equal(figureTransform({ x: 1000, y: 2000 }, frame, 0), "translate(1500 7000) rotate(0)");
  assert.equal(figureTransform({ x: 1000, y: 2000 }, frame, Math.PI / 2), "translate(1500 7000) rotate(-90)");
  assert.equal(figureTransform({ x: 1000, y: 2000 }, frame, -Math.PI / 4), "translate(1500 7000) rotate(45)");
});
