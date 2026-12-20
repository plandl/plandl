// node --test scripts/plan-tree.test.mjs — the source trees plandl.org shows (scripts/plan-tree.mjs): they keep the
// file's order and lay it out as formatPlan does, and the Changes tab's patch makes each step of the one before.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { formatPlan, mergePatch } from "@plandl/core";
import { checkList, patchBetween, planTree } from "./plan-tree.mjs";

const plan = {
  version: "1.0",
  note: 'A note with "quotes" & <angles>',
  "building:House": {
    grid: { lines_x: ["4m", "+3m"], lines_y: ["5m"] },
    "room:Zed": { type: "living", x: [0, 1], y: [0, 1], "window:1": { wall: "top", offset: "1m", width: "1.2m" } },
    "room:Alpha": { type: "kitchen", x: [1, 2], y: [0, 1], "bed:1:Bedroom:Kid": { wall: "left", offset: 0, width: "900mm" } }
  }
};

// The tree's text, as a reader sees it with every object open: tags gone, entities read.
const textOf = (html) =>
  html
    .replace(/<summary>(.*?)<\/summary>/g, (_, summary) => `${summary.replace(/<span class="pt-more">.*?<\/span>/, "")}\n`)
    .replace(/<div class="pt-row[^"]*"[^>]*>(.*?)<\/div>/g, "$1\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

test("the tree reads as the file formatPlan writes, in the file's order", () => {
  const lines = textOf(planTree(plan, { open: Infinity })).split("\n").filter(Boolean);
  const expected = formatPlan(plan).trimEnd().split("\n").map((line) => line.trim());
  // A note is shown as its text, in quotes, unescaped.
  assert.deepEqual(
    lines,
    expected.map((line) => (line.startsWith('"note"') ? `"note":"${plan.note}",` : line))
  );
  assert.ok(lines.indexOf('"room:Zed":{') < lines.indexOf('"room:Alpha":{'), "keys keep the file's order, not sorted");
});

test("the plan's buildings open, their parts stay closed, an object of one line is no <details>", () => {
  const html = planTree(plan);
  assert.match(html, /<details class="pt-node" data-pointer="\/building:House" open>/);
  assert.match(html, /<details class="pt-node" data-pointer="\/building:House\/room:Zed">/);
  assert.doesNotMatch(html, /<details[^>]*data-pointer="\/building:House\/grid"/);
  assert.match(html, /<div class="pt-row pt-leaf" data-pointer="\/building:House\/grid">/);
  assert.doesNotMatch(html, /\n/, "one line, which Markdown leaves alone");
});

test("a key shows its kind, its name, and an option's group and option", () => {
  const html = planTree(plan);
  assert.match(html, /<span class="pt-kind pt-furniture">bed<\/span>:<span class="pt-name">1<\/span><span class="pt-option">:Bedroom:Kid<\/span>/);
  assert.match(html, /<span class="pt-kind">room<\/span>:<span class="pt-name">Zed<\/span>/);
});

test("each step's patch makes it of the step before", () => {
  const steps = ["01-shell", "02-front-door", "03-windows", "04-partition", "05-bedroom-openings", "06-living-furniture", "07-bedroom-furniture"].map((step) =>
    JSON.parse(readFileSync(`examples/step-by-step/${step}.plandl.json`, "utf8"))
  );
  let previous = {};
  for (const step of steps) {
    // A patch's new keys go at the end of their object, so only the order may differ.
    assert.deepEqual(mergePatch(previous, patchBetween(previous, step)), step);
    previous = step;
  }
  assert.deepEqual(patchBetween({ a: 1, b: { c: 2, d: 3 } }, { b: { c: 2, d: 4 }, e: 5 }), { b: { d: 4 }, e: 5, a: null });
});

test("the Check list gives each diagnostic's line:column, code and pointer", () => {
  assert.match(checkList([]), /Valid, no warnings/);
  const html = checkList([{ code: "NO_WINDOW", severity: "warning", message: "Living has <no> window.", location: { line: 5, column: 5, pointer: "/building:House/room:Living" } }]);
  assert.match(html, /<span class="pc-where">5:5<\/span>/);
  assert.match(html, /NO_WINDOW/);
  assert.match(html, /data-pointer="\/building:House\/room:Living"/);
  assert.match(html, /Living has &lt;no&gt; window\./);
  assert.match(html, /1 warning</);
});
