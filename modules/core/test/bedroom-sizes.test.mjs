// node --test modules/core/test/*.test.mjs (after npm run build) — a bedroom sized by its beds, after the UK's
// nationally described space standard: a single 7.5 m² and 2.15m wide, a double 11.5 m² and 2.55m, one double 2.75m.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePlan, resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

/** The ROOM_TOO_SMALL messages; the plan must have no errors. */
function small(source) {
  const parsed = parsePlan(source);
  const resolved = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => diagnostic.code === "ROOM_TOO_SMALL").map((diagnostic) => diagnostic.message);
}

/** A kitchen, and a bedroom `x` by `y` between grid lines (100mm walls: 100mm less inside) with these beds. */
const bedroom = (x, y, ...beds) => plan(
  `GRID LINES_X=[${x},+3m] LINES_Y=[${y}]`,
  "ROOM NAME=Bed TYPE=BEDROOM X=[0,1] Y=[0,1]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[1,2] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm",
  "DOOR BETWEEN=[Kitchen,Bed] WIDTH=800mm",
  ...beds
);

test("a bedroom with a double bed, or two beds, is at least 11.5 m² and 2.55m wide", () => {
  assert.deepEqual(small(bedroom("3.4m", "3.4m", "BED WALL=Bed_TOP OFFSET=900mm WIDTH=1400mm")), [
    "Bed is too small for a bedroom with a 1400mm bed: it has 10.89 m² (at least 11.5 m²). Make it 190mm wider (3.49m across) or 190mm longer (3.49m), or make its bed a single: WIDTH=900mm on line 7."
  ]);
  assert.deepEqual(small(bedroom("2.5m", "5m", "BED WALL=Bed_TOP OFFSET=500mm WIDTH=900mm", "BED WALL=Bed_BOTTOM OFFSET=500mm WIDTH=900mm")), [
    "Bed is too small for a bedroom with two beds: it is 2.4m wide (at least 2.55m). Make it 150mm wider (2.55m across), or take one bed out."
  ]);
  // A single bed asks 7.5 m² and 2.15m; a 1200mm bed is a single.
  assert.deepEqual(small(bedroom("3.4m", "3.4m", "BED WALL=Bed_TOP OFFSET=900mm WIDTH=1200mm")), []);
  assert.deepEqual(small(bedroom("2.2m", "3.4m", "BED WALL=Bed_TOP OFFSET=500mm WIDTH=900mm")), [
    "Bed is too small for a bedroom: it has 6.93 m² (at least 7.5 m²) and it is 2.1m wide (at least 2.15m)."
  ]);
});

test("one double bedroom of a home is at least 2.75m wide", () => {
  assert.deepEqual(small(bedroom("2.7m", "5m", "BED WALL=Bed_TOP OFFSET=500mm WIDTH=1400mm")), [
    "No double bedroom is 2.75m wide: the widest, Bed, is 2.6m. One double bedroom of a home is at least 2.75m wide, the others 2.55m: widen Bed by 150mm."
  ]);
  assert.deepEqual(small(bedroom("2.9m", "5m", "BED WALL=Bed_TOP OFFSET=500mm WIDTH=1400mm")), []);
});
