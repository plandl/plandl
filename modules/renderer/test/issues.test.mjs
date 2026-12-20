// node --test modules/renderer/test/*.test.mjs (after npm run build) — renderSvg's `issues`: numbered red marks on the plan.
import assert from "node:assert/strict";
import { test } from "node:test";
import { issuesOf, orientDiagnostic, orientSource, parseLines, resolvePlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { PLACED, UNPLACED } from "../../core/test/fixtures-issues.mjs";

function resolve(source) {
  const parsed = parseLines(source);
  return resolvePlan(parsed.document, parsed.diagnostics);
}

// The warnings, then the advice, as check numbers them.
const warningsOf = (plan) => issuesOf(plan.diagnostics);
const numbers = (svg, kind) => [...svg.matchAll(new RegExp(`<g class="${kind}" data-issue="(\\d+)"`, "g"))].map(([, number]) => Number(number));

/** The badges' circles, each with the group of its storey's marks it is in. */
function badges(svg) {
  return svg.split('<g class="plandl-issues"').slice(1).flatMap((group, drawing) => [...group.matchAll(/<circle cx="([-\d.]+)" cy="([-\d.]+)" r="([-\d.]+)"/g)]
    .map(([, x, y, r]) => ({ drawing, x: Number(x), y: Number(y), r: Number(r) })));
}

test("without `issues` nothing is marked, and the marks only add to the drawing", () => {
  for (const [code, source] of Object.entries({ ...PLACED, ...UNPLACED })) {
    const plan = resolve(source);
    const plain = renderSvg(plan, { grid: true });
    assert.equal(plain.includes("plandl-issue"), false, code);
    const marked = renderSvg(plan, { grid: true, issues: warningsOf(plan) });
    // The marks stand last, over everything else.
    const start = marked.indexOf('<g class="plandl-issues"');
    assert.equal(start < 0 ? marked : `${marked.slice(0, start)}</svg>\n`, plain, code);
  }
});

test("each warning with a place has one mark and one badge, numbered as in the list given", () => {
  for (const [code, source] of Object.entries(PLACED)) {
    const plan = resolve(source);
    const issues = warningsOf(plan);
    const svg = renderSvg(plan, { issues });
    const expected = issues.flatMap(({ place }, index) => (place ? [index + 1] : []));
    for (const kind of ["plandl-issue", "plandl-issue-badge"]) assert.deepEqual(numbers(svg, kind).sort((a, b) => a - b), expected, code);
    const backwards = renderSvg(plan, { issues: [...issues].reverse() });
    assert.equal(backwards.includes(`data-issue="${issues.length}" data-code="${issues[0].code}"`), issues[0].place !== undefined, code);
  }
});

test("badges lie on the sheet and never on each other", () => {
  for (const [code, source] of Object.entries(PLACED)) {
    const plan = resolve(source);
    const svg = renderSvg(plan, { issues: warningsOf(plan) });
    const [, width, height] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
    const placed = badges(svg);
    placed.forEach((badge, index) => {
      assert.ok(badge.x >= badge.r && badge.y >= badge.r && badge.x <= width - badge.r && badge.y <= height - badge.r, code);
      for (const other of placed.slice(index + 1)) {
        if (other.drawing === badge.drawing) assert.ok(Math.hypot(badge.x - other.x, badge.y - other.y) >= badge.r + other.r, `${code}: badges overlap`);
      }
    });
  }
});

test("storeys: each drawing marks its own warnings, and one storey keeps the list's numbers", () => {
  const plan = resolve(PLACED.UNSUPPORTED_ROOM);
  const issues = warningsOf(plan);
  const on = (storey) => issues.flatMap(({ place }, index) => (place?.storey === storey ? [index + 1] : []));
  assert.ok(on("Ground1").length > 0 && on("Upper").length > 0);
  const both = renderSvg(plan, { issues });
  assert.equal(both.split('<g class="plandl-issues"').length, 3);
  assert.match(both, /<g class="plandl-issues" transform="translate\(/);
  assert.deepEqual(numbers(renderSvg(plan, { issues: issues.filter(({ place }) => place.storey), storey: "Upper" }), "plandl-issue"),
    issues.filter(({ place }) => place.storey).flatMap(({ place }, index) => (place.storey === "Upper" ? [index + 1] : [])));
});

test("a turned drawing with turned places has its marks where the turned plan's own are", () => {
  const paths = (svg) => [...svg.matchAll(/class="plandl-issue-area" d="([^"]+)"/g)].map(([, d]) => d.match(/[-\d.]+ [-\d.]+/g).map((pair) => pair.split(" ").map((value) => Math.round(Number(value))).join(",")).sort().join(" ")).sort();
  const source = PLACED.DOOR_SWINGS_COLLIDE;
  const plan = resolve(source);
  const turned = resolve(orientSource(source, 1, true));
  const marked = renderSvg(turned, { issues: warningsOf(plan).map((issue) => orientDiagnostic(issue, plan, 90, true)) });
  assert.ok(paths(marked).length > 0);
  assert.deepEqual(paths(marked), paths(renderSvg(turned, { issues: warningsOf(turned) })));
});

test("an issue without a place keeps its number and has no mark; text in a message is escaped", () => {
  const plan = resolve(PLACED.NO_WINDOW);
  const [issue] = warningsOf(plan);
  const { place, ...unplaced } = issue;
  const svg = renderSvg(plan, { issues: [unplaced, { ...issue, message: `"A" < B & C` }] });
  assert.deepEqual(numbers(svg, "plandl-issue"), [2]);
  assert.ok(svg.includes("<title>2. NO_WINDOW &quot;A&quot; &lt; B &amp; C</title>"));
  assert.equal(renderSvg(plan, { issues: [unplaced] }), renderSvg(plan));
  assert.equal(renderSvg(plan, { issues: [] }), renderSvg(plan));
});

test("advice is marked more quietly than a warning: blue, a paler area and a thinner outline", () => {
  const warning = { code: "W", message: "w", severity: "warning", place: { areas: [[{ x: 500, y: 500 }, { x: 1500, y: 500 }, { x: 1500, y: 1500 }, { x: 500, y: 1500 }]] } };
  const advice = { ...warning, code: "A", severity: "advice" };
  const plan = resolve(PLACED.PRIVATE_THROUGH_DAY_ROOM);
  const svg = renderSvg(plan, { issues: [warning, advice] });
  const area = (number) => svg.match(new RegExp(`<g class="plandl-issue" data-issue="${number}"[^>]*><title>[^<]*</title><path class="plandl-issue-area"[^>]*fill="([^"]+)" fill-opacity="([^"]+)" stroke="[^"]+" stroke-width="([^"]+)"`)).slice(1);
  const [red, redOpacity, redWidth] = area(1);
  const [blue, blueOpacity, blueWidth] = area(2);
  assert.equal(red, "#e02424");
  assert.equal(blue, "#3b6fb6");
  assert.ok(Number(blueOpacity) < Number(redOpacity));
  assert.ok(Number(blueWidth) < Number(redWidth));
  assert.match(svg, /<g class="plandl-issue-badge" data-issue="2" data-code="A" data-severity="advice">/);
});
