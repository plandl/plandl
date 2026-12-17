// node --test modules/viewer/test/*.test.mjs (after npm run build) — the bar of controls: its order, its layouts, where
// its menus open, and the Sun strip's compass and seasons.
import assert from "node:assert/strict";
import { test } from "node:test";
import { controlsMarkup } from "../dist/controls-template.js";
import { barLayout } from "../dist/bar-layout.js";
import { menuPlace } from "../dist/menu.js";
import { heldNorth, keyedNorth } from "../dist/compass-pull.js";
import { seasonSpans, seasonTrack } from "../dist/season-track.js";

test("the bar holds its controls in one order, whatever a page leaves out", () => {
  const order = ["plandl-mode-2d", "plandl-mode-3d", "plandl-mode-outside", "plandl-mode-walk", "plandl-sun-toggle", "plandl-storey-button", "plandl-grid-toggle", "plandl-label-toggle", "plandl-clearance-toggle", "plandl-more"];
  for (const choice of [{}, { issues: true }, { rotate: false, source: "panel", editorLink: "https://example.com/" }, { sun: false, units: false }]) {
    const markup = controlsMarkup(choice);
    const places = order.map((name) => markup.search(new RegExp(`[ "]${name}[ "]`)));
    assert.ok(places.every((place) => place >= 0), JSON.stringify(choice));
    assert.deepEqual(places, [...places].sort((a, b) => a - b), JSON.stringify(choice));
  }
});

test("More has Rotate and Mirror, Open in editor and Source only where a page asks for them, escaped", () => {
  assert.match(controlsMarkup(), /plandl-rotate.*plandl-mirror/s);
  assert.doesNotMatch(controlsMarkup({ rotate: false }), /plandl-rotate|plandl-mirror/);
  assert.doesNotMatch(controlsMarkup(), /plandl-editor-link|plandl-source-toggle/);
  assert.match(controlsMarkup({ editorLink: 'https://example.com/?a=1&b="' }), /href="https:\/\/example\.com\/\?a=1&amp;b=&quot;"/);
  assert.match(controlsMarkup({ source: "panel" }), /plandl-source-line.*aria-controls="panel"/s);
});

test("every icon button has a name in words", () => {
  for (const name of ["Grid", "Labels", "Clearances", "Issues", "More"]) assert.match(controlsMarkup({ issues: true }), new RegExp(`<span class="plandl-word">${name}</span>`));
});

test("the bar is one line where there is room, two rows on a phone, and at the right of a phone held sideways", () => {
  const page = (width, icons = 3) => barLayout({ width, height: 400, full: false, icons });
  assert.equal(page(672), "line", "plandl.org's text column");
  assert.equal(page(342), "rows");
  assert.equal(page(660), "line");
  assert.equal(page(660, 4), "rows", "the playground's Issues icon needs more room");
  assert.equal(barLayout({ width: 844, height: 390, full: true, icons: 3 }), "rail");
  assert.equal(barLayout({ width: 844, height: 390, full: false, icons: 3 }), "line", "only in full screen");
  assert.equal(barLayout({ width: 390, height: 844, full: true, icons: 3 }), "rows");
  assert.equal(barLayout({ width: 1280, height: 800, full: true, icons: 4 }), "line");
});

test("a menu opens under its button, over it at the foot of the screen, beside a bar at the right, always inside", () => {
  const size = { width: 200, height: 300 };
  const screen = { width: 800, height: 700 };
  const button = { left: 100, top: 100, right: 180, bottom: 136 };
  assert.deepEqual(menuPlace(size, button, screen), { left: 100, top: 142 });
  assert.deepEqual(menuPlace(size, { ...button, top: 650, bottom: 686 }, screen), { left: 100, top: 344 });
  assert.deepEqual(menuPlace(size, { ...button, left: 700, right: 780 }, screen), { left: 592, top: 142 });
  assert.deepEqual(menuPlace(size, { ...button, left: 700, right: 780 }, screen, { end: true }), { left: 580, top: 142 });
  assert.deepEqual(menuPlace(size, { left: 740, top: 600, right: 790, bottom: 650 }, screen, { beside: 660 }), { left: 454, top: 392 });
  // Too tall for either side: the larger one, and it scrolls.
  const tall = menuPlace({ width: 200, height: 900 }, { ...button, top: 200, bottom: 236 }, screen);
  assert.equal(tall.top, 242);
  assert.equal(tall.height, 450);
});

test("north goes in whole degrees, held at the quarters", () => {
  assert.equal(heldNorth(317.6), 318);
  for (const [pulled, held] of [[1.9, 0], [358.4, 0], [359.7, 0], [88, 90], [92.4, 90], [93, 93], [181, 180], [271.6, 270], [-45, 315], [720, 0]]) assert.equal(heldNorth(pulled), held, `${pulled}`);
});

test("the arrow keys turn north a degree, or 15 with Shift, round past 0", () => {
  assert.equal(keyedNorth(10, "ArrowRight", false), 11);
  assert.equal(keyedNorth(0, "ArrowLeft", false), 359);
  assert.equal(keyedNorth(350, "ArrowUp", true), 5);
  assert.equal(keyedNorth(10, "Enter", false), undefined);
});

test("the date slider's colours follow the place's seasons", () => {
  const names = (latitude) => seasonSpans(latitude).map(({ name }) => name);
  assert.deepEqual(names(51.5), ["Winter", "Spring", "Summer", "Autumn", "Winter"]);
  assert.deepEqual(names(-33.9), ["Summer", "Autumn", "Winter", "Spring", "Summer"]);
  for (const latitude of [51.5, -33.9, 1.3, 13]) {
    const spans = seasonSpans(latitude);
    assert.equal(spans[0].from, 1);
    assert.equal(spans.at(-1).to, 365);
    spans.slice(1).forEach((span, index) => assert.equal(span.from, spans[index].to + 1));
    assert.match(seasonTrack(latitude), /^linear-gradient\(to right, #[\da-f]{6} 0\.0% (?:.* )?100\.0%\)$/);
    const stops = [...seasonTrack(latitude).matchAll(/([\d.]+)%/g)].map((match) => Number(match[1]));
    assert.deepEqual(stops, [...stops].sort((a, b) => a - b), `${latitude}: in order`);
  }
});
