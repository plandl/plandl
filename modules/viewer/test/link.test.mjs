import assert from "node:assert/strict";
import { test } from "node:test";
// node --test modules/viewer/test/*.test.mjs (after npm run build) — links to a view of a plan (link.ts), from plandl.com's tests.
const { LINK_DEFAULTS, dateToDay, dayToDate, parseViewHash, parseViewLink, viewHash, viewLink, viewQuery } = await import("../dist/link.js");

const ID = "k21sc4EyzABoubEcAfdA9VzV3n6y33XPLw5GqgVqrTb";

test("view links: days of the year read and write as MM-DD", () => {
  assert.equal(dayToDate(1), "01-01");
  assert.equal(dayToDate(79), "03-20");
  assert.equal(dayToDate(172), "06-21");
  assert.equal(dayToDate(365), "12-31");
  for (let day = 1; day <= 365; day += 1) assert.equal(dateToDay(dayToDate(day)), day);
  assert.equal(dateToDay("02-29"), 60);
  assert.equal(dateToDay("02-30"), undefined);
  assert.equal(dateToDay("13-01"), undefined);
});

test("view links: a whole view goes into the link and comes back the same", () => {
  const state = {
    ...LINK_DEFAULTS,
    mode: "3d",
    rotate: 270,
    mirror: true,
    storey: "Upper floor",
    grid: false,
    labels: false,
    clearances: true,
    units: "us",
    look: "outside",
    sun: { latitude: 52.52, longitude: 13.405, dayOfYear: 172, minutes: 570, north: 30 },
    camera: { position: { x: -18322, y: 11983, z: 5765 }, target: { x: 4250, y: 4385, z: 1563 }, fov: 40 },
    doors: { "0:5755:5800": true, "1:-200:3000": false }
  };
  const link = viewLink(ID, state);
  assert.equal(
    link,
    `https://plandl.com/view#${ID}?3d&rot=270&mirror&storey=Upper%20floor&grid=0&labels=0&clear=1&ft&roof` +
      "&sun=52.52,13.405,06-21,09:30,30&cam=-18322,11983,5765,4250,4385,1563,40&open=0:5755:5800&shut=1:-200:3000"
  );
  assert.deepEqual(parseViewLink(link), { id: ID, state });
});

test("view links: a walker is kept in place of the camera", () => {
  const state = { ...LINK_DEFAULTS, mode: "3d", walk: { storey: 1, x: 5613, y: 4375, heading: 180, pitch: -12.5 } };
  const parsed = parseViewHash(viewHash(ID, { ...state, camera: { position: { x: 0, y: 0, z: 0 }, target: { x: 1, y: 1, z: 0 }, fov: 70 } }));
  assert.deepEqual(parsed, { id: ID, state });
});

test("view links: a plan link alone has no view, and a view leaves nothing to the reader's own settings", () => {
  assert.deepEqual(parseViewHash(`#${ID}`), { id: ID });
  assert.equal(viewHash(ID), `#${ID}`);
  assert.deepEqual(parseViewHash(`#${ID}?3d`), { id: ID, state: { ...LINK_DEFAULTS, mode: "3d" } });
  assert.deepEqual(parseViewHash(`#${ID}?`), { id: ID, state: LINK_DEFAULTS });
  assert.equal(viewQuery(LINK_DEFAULTS), "2d");
});

test("view links: what cannot be read is left out, and a link to no plan is no view link", () => {
  assert.equal(parseViewHash("#not-a-plan?3d"), undefined);
  assert.equal(parseViewLink("not a url"), undefined);
  const { state } = parseViewHash(`#${ID}?3d&rot=45&sun=99,0,03-20,14:00,0&cam=1,2,3&walk=-1,0,0,0,0&open=door12,0:1:2&shut=,`);
  assert.deepEqual(state, { ...LINK_DEFAULTS, mode: "3d", doors: { "0:1:2": true } });
  const sun = parseViewHash(`#${ID}?sun=-33.87,151.21,12-25,25:00,0`).state;
  assert.equal(sun?.sun, undefined);
  assert.deepEqual(parseViewHash(`#${ID}?walk=0,1,2,3,120`).state?.walk, { storey: 0, x: 1, y: 2, heading: 3, pitch: 89 });
});

test("view links: roof stands for Outside, the model's mode with its roofs on, as it did for the old Roof switch", () => {
  assert.equal(parseViewHash(`#${ID}?3d&roof`).state.look, "outside");
  assert.equal(parseViewHash(`#${ID}?3d`).state.look, "top");
  assert.equal(viewQuery({ mode: "3d", look: "outside" }), "3d&roof");
  assert.equal(viewQuery({ mode: "3d", look: "top" }), "3d");
  assert.equal(viewQuery({ mode: "3d", roof: true }), "3d&roof", "a state from before look");
});

test("view links: the origin is kept for links to a local or test site", () => {
  assert.equal(viewLink(ID, { mode: "3d" }, "http://127.0.0.1:5180/"), `http://127.0.0.1:5180/view#${ID}?3d`);
  assert.deepEqual(parseViewLink(`http://127.0.0.1:5180/view#${ID}?2d&ft`), { id: ID, state: { ...LINK_DEFAULTS, units: "us" } });
});
