// What a wrong plan is told: how to put it right in JSON, never in the lines PlanDL compiles to, or their words.
import assert from "node:assert/strict";
import test from "node:test";
import { parsePlan, resolvePlan } from "@plandl/core";

const check = (json) => {
  const parsed = parsePlan(JSON.stringify(json));
  return resolvePlan(parsed.document, parsed.diagnostics).diagnostics;
};
const LINES = /\b[A-Z][A-Z0-9_]+=|\b(?:NAME|SIZE|AT|EDGE\d*|BEYOND|GRID|VERSION|TRUE|FALSE|OUTSIDE|BETWEEN|HASH|PLOT|ROOF|STOREY)\b|plot spec|definition|\ba line of|this line|"[a-z_]+:…" line|\^|\(\?|\\/;
const room = { type: "living", x: [0, 1], y: [0, 1] };
const grid = { lines_x: [5000, 9000], lines_y: [5000] };
const plan = (parts, top = {}) => ({ version: "1.0", ...top, "plan:House": { grid, "room:Living": room, ...parts } });
const points = [[0, 0], [20000, 0], [20000, 20000], [0, 20000]];
const lot = (parts) => ({ "plot:Lot": { points, "building:House": { plan: "House", at: [5000, 5000] }, "gate:Front": { edge: 1 }, path: { from: "Front", to: "House" }, ...parts } });

const WRONG = {
  "no version": [{ "plan:House": { grid, "room:Living": room } }],
  "a version it cannot read": [{ ...plan({}), version: "7.0" }],
  "no grid": [{ version: "1.0", "plan:House": { "room:Living": room } }, "MISSING_GRID"],
  "a misspelt kind": [plan({ "romo:Study": room }), "SCHEMA", /Did you mean room\?/],
  "a misspelt parameter": [plan({ "room:Study": { ...room, tpye: "office" } }), "SCHEMA", /Did you mean type\?/],
  "a plot's kind in a plan": [plan({ "gate:Front": { edge: 1 } }), "SCHEMA", /belongs on the plot/],
  "a plot in a plan": [plan({ "plot:Garden": { points } }), "SCHEMA", /beside the plan/],
  "a carport on a terrace": [plan({ "terrace:Cars": { type: "carport", x: [1, 2], y: [0, 1] } }), "PLOT_LINE_IN_BUILDING", /"carport:Carport":\{"size":\[3000,5500\],"at":\[x,y\],"entrance":"bottom"\}/],
  "a pool on a terrace": [plan({ "terrace:Deck": { x: [1, 2], y: [0, 1], pool: { wall: "top", offset: 500, width: 2000 } } })],
  "a roof on a terrace": [plan({ "terrace:Deck": { x: [1, 2], y: [0, 1], roof: "flat" } })],
  "an unknown grid line": [plan({ "room:Study": { ...room, x: ["Corr", 2] } })],
  "two plans and no plot": [{ ...plan({}), "plan:Shed": { grid, "room:Shed": room } }, "SEVERAL_PLANS"],
  "a tree along a fence": [plan({}, lot({ tree: { wall: "edge1", offset: 1000, width: 3000 } }))],
  "a bush with no place": [plan({}, lot({ bush: { width: 1000 } }))],
  "an edge the plot has not": [plan({}, lot({ bush: { wall: "edge9", offset: 1000, width: 1000 } }))],
  "a group with no options": [plan({ "group:Bed": { label: "Bed" } })],
  "a roof of no kind": [plan({ roof: { type: "domed" } })],
  "a table of no shape": [plan({ "room:Living": { ...room, table: { wall: "top", offset: 500, width: 1200, shape: "star" } } })]
};

for (const [what, [json, code, says]] of Object.entries(WRONG)) {
  test(`${what}: the fix is in JSON`, () => {
    const found = check(json);
    if (code) assert.ok(found.some((one) => one.code === code), found.map((one) => one.code).join(", "));
    for (const { code: its, message } of found) {
      assert.doesNotMatch(message, LINES, its);
      assert.ok(message.length < 1200, `${its} is ${message.length} characters long`);
    }
    if (says) assert.ok(found.some((one) => says.test(one.message)), found.map((one) => one.message).join("\n"));
  });
}
