// node --test modules/core/test/*.test.mjs (after npm run build) — the coverage report: which families of checks ran,
// ran in part or were skipped, and why.
import assert from "node:assert/strict";
import { test } from "node:test";
import { coverageOf, coverageReport, parseLines, resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

function resolve(source) {
  const parsed = parseLines(source);
  const resolved = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved;
}

/** A kitchen and a bedroom, with a store beside them. */
const flat = (...lines) => plan(
  "GRID LINES_X=[3m,6m,8m] LINES_Y=[4m]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,1] Y=[0,1]",
  "ROOM NAME=Bed TYPE=BEDROOM X=[1,2] Y=[0,1]",
  "ROOM NAME=Store X=[2,3] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm",
  "DOOR BETWEEN=[Kitchen,Bed] WIDTH=800mm",
  ...lines
);

test("an untyped room and unfurnished rooms are said, with what was not checked", () => {
  assert.deepEqual(coverageOf(resolve(flat("SINK WALL=Kitchen_TOP OFFSET=500mm WIDTH=600mm"))), [
    { family: "rooms", status: "partial", reason: "Store has no TYPE: no size, window or fixture checks there" },
    { family: "furniture", status: "partial", reason: "Bed has no furniture: no clearances checked there" },
    { family: "routes", status: "ran" },
    { family: "home", status: "ran" }
  ]);
  assert.equal(coverageReport(resolve(flat())), [
    "Coverage:",
    "  rooms      partial  Store has no TYPE: no size, window or fixture checks there",
    "  furniture  skipped  no furniture: no clearance, overlap or door-swing checks",
    "  routes     ran",
    "  home       ran"
  ].join("\n"));
});

test("no way in skips the routes; no kitchen, the home; and a plan where all ran says so in one line", () => {
  const coverage = coverageOf(resolve(flat().replace(/DOOR BETWEEN=\[OUTSIDE.*\n/, "").replace("TYPE=KITCHEN", "TYPE=OFFICE")));
  assert.deepEqual(coverage.find((entry) => entry.family === "routes"), { family: "routes", status: "skipped", reason: "no door from outside into a room: no routes from the front door checked" });
  assert.deepEqual(coverage.find((entry) => entry.family === "home"), { family: "home", status: "skipped", reason: "no kitchen, so not a whole home: no dining place, bathroom or main double bedroom checks" });
  const done = plan(
    "GRID LINES_X=[3m,6m] LINES_Y=[4m]",
    "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,1] Y=[0,1]",
    "ROOM NAME=Bed TYPE=BEDROOM X=[1,2] Y=[0,1]",
    "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm",
    "DOOR BETWEEN=[Kitchen,Bed] WIDTH=800mm",
    "SINK WALL=Kitchen_TOP OFFSET=500mm WIDTH=600mm",
    "BED WALL=Bed_TOP OFFSET=500mm WIDTH=900mm"
  );
  assert.equal(coverageReport(resolve(done)), "Coverage: every check ran (rooms, furniture, routes, home).");
});

test("a kitchen merged into the living room is a kitchen: the home is checked", () => {
  const open = plan(
    "GRID LINES_X=[3m,7m,10m] LINES_Y=[4m]",
    "ROOM NAME=Living TYPE=LIVING X=[1,2] Y=[0,1] MERGE=[Kitchen]",
    "ROOM NAME=Kitchen TYPE=KITCHEN X=[0,1] Y=[0,1]",
    "ROOM NAME=Bed TYPE=BEDROOM X=[2,3] Y=[0,1]",
    "DOOR BETWEEN=[Living,Bed] WIDTH=800mm"
  );
  assert.deepEqual(coverageOf(resolve(open)).find((entry) => entry.family === "home"), { family: "home", status: "ran" });
});
