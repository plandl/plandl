// node --test modules/viewer/test/*.test.mjs (after npm run build) — the Options menu: its sections, and the selection a
// press makes, for a plan with options (examples/options.plandl.json).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

const { isDefaultSelection, optionLabel, optionSections, selectionFor, toggledSelection } = await import("../dist/option-picker.js");
const { parseViewQuery, viewQuery } = await import("../dist/link.js");
const { controlsMarkup } = await import("../dist/controls-template.js");

const { document } = parseAny(readFileSync("examples/options.plandl.json", "utf8"));
const resolved = (selection) => resolvePlan(document, [], { selection });

test("a group's LABEL or name heads its section, radio buttons or checkboxes, and options in no group come last", () => {
  const sections = optionSections(resolved(selectionFor(document, undefined)));
  assert.deepEqual(sections.map(({ title, pick }) => [title, pick]), [["The bedroom", "ONE"], ["Outdoor spaces", "ANY"], [undefined, "ANY"]]);
  assert.deepEqual(sections[0].choices, [
    { option: "Couple", label: "Couple", picked: true },
    { option: "Kid", label: "Kid", picked: false },
    { option: "Guest", label: "Guest", picked: false }
  ]);
  assert.deepEqual(sections[1].choices.map(({ label }) => label), ["Porch", "Back terrace"]);
  assert.equal(optionLabel("Porch_roof"), "Porch roof");
  assert.deepEqual(optionSections(resolvePlan(parseAny("VERSION 1.0\nGRID LINES_X=[4m] LINES_Y=[4m]\nROOM NAME=A X=[0,1] Y=[0,1]\n").document)), []);
});

test("a press picks a radio button, or turns a checkbox on or off; the defaults need no link", () => {
  const start = selectionFor(document, undefined);
  assert.deepEqual(start, ["Couple"]);
  assert.ok(isDefaultSelection(document, start));
  const kid = toggledSelection(document, start, "Kid");
  assert.deepEqual(kid, ["Kid"]);
  const porch = toggledSelection(document, kid, "Porch");
  assert.deepEqual(porch, ["Kid", "Porch"]);
  assert.deepEqual(toggledSelection(document, porch, "Porch"), ["Kid"]);
  assert.deepEqual(toggledSelection(document, kid, "Kid"), ["Kid"], "pressing the picked radio button keeps it");
  assert.ok(!isDefaultSelection(document, porch));
  assert.deepEqual(selectionFor(document, ["Nowhere", "Back_terrace"]), ["Couple", "Back_terrace"], "a name the plan no longer has is dropped");
  assert.equal(selectionFor(parseAny("VERSION 1.0\n").document, ["Kid"]), undefined);
});

test("a link keeps the options picked", () => {
  const query = viewQuery({ mode: "2d", options: ["Kid", "Porch"] });
  assert.match(query, /(^|&)opt=Kid,Porch(&|$)/);
  assert.deepEqual(parseViewQuery(query).options, ["Kid", "Porch"]);
  assert.equal(parseViewQuery("2d").options, undefined);
  assert.deepEqual(parseViewQuery("2d&opt=").options, [], "every checkbox off");
});

test("the Options button comes after Storey, hidden until a plan has options", () => {
  const markup = controlsMarkup();
  assert.ok(markup.indexOf("plandl-storey-button") < markup.indexOf("plandl-options-button"));
  assert.match(markup, /<button[^>]*plandl-options-button[^>]*hidden>/);
  assert.match(markup, /<span class="plandl-word">Options<\/span>/);
});

test("a plot spec's options make sections as a plan's do: a carport or a shed beside the house", () => {
  const plot = parseAny([
    "VERSION 1.0",
    "PLOT NAME=Lot POINTS=[(0m,0m),(30m,0m),(30m,24m),(0m,24m)]",
    "GROUP NAME=Parking DEFAULT=Carport",
    "BUILDING NAME=House SIZE=[9m,6m] AT=(10m,6m)",
    "CARPORT NAME=Carport SIZE=[3.5m,6m] FROM=House_BOTTOM_LEFT ANCHOR=BOTTOM_RIGHT AT=(-1m,0m) OPTION=Carport GROUP=Parking",
    "BUILDING NAME=Shed SIZE=[3m,4m] FROM=House_BOTTOM_LEFT ANCHOR=BOTTOM_RIGHT AT=(-1m,0m) OPTION=Shed GROUP=Parking",
    ""
  ].join("\n")).document;
  const start = selectionFor(plot, undefined);
  assert.deepEqual(start, ["Carport"]);
  const sections = optionSections(resolvePlan(plot, [], { selection: start }));
  assert.deepEqual(sections.map(({ title, pick, choices }) => [title, pick, choices.map(({ option, picked }) => `${option}${picked ? "*" : ""}`)]), [["Parking", "ONE", ["Carport*", "Shed"]]]);
  const shed = toggledSelection(plot, start, "Shed");
  assert.deepEqual(resolvePlan(plot, [], { selection: shed }).sockets.map(({ name }) => name), ["House", "Shed"]);
});
