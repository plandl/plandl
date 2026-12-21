// node --test modules/core/test/*.test.mjs (after npm run build) — a bedroom sized by its beds, after the UK's
// nationally described space standard: a single 7.5 m² and 2.15m wide, a double 11.5 m² and 2.55m, one double 2.75m.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";

const plan = (...lines) => ["VERSION 1.0", ...lines].join("\n") + "\n";

/** The ROOM_TOO_SMALL warnings and BEDROOM_SMALL_FOR_BED advice; the plan must have no errors. */
function small(source) {
  const parsed = parseLines(source);
  const resolved = resolvePlan(parsed.document, parsed.diagnostics);
  assert.deepEqual(resolved.diagnostics.filter((diagnostic) => diagnostic.severity === "error"), []);
  return resolved.diagnostics.filter((diagnostic) => diagnostic.code === "ROOM_TOO_SMALL" || diagnostic.code === "BEDROOM_SMALL_FOR_BED")
    .map((diagnostic) => `${diagnostic.severity} ${diagnostic.message}`);
}

/** A kitchen, and a bedroom `x` by `y` between grid lines (100mm walls: 100mm less inside) with these beds. */
const bedroom = (x, y, ...beds) => plan(
  `GRID LINES_X=[${x},${parseFloat(x) + 3}m] LINES_Y=[${y}]`,
  "ROOM NAME=Bed TYPE=BEDROOM X=[0,1] Y=[0,1]",
  "ROOM NAME=Kitchen TYPE=KITCHEN X=[1,2] Y=[0,1]",
  "DOOR BETWEEN=[OUTSIDE,Kitchen] SIDE=BOTTOM WIDTH=900mm",
  "DOOR BETWEEN=[Kitchen,Bed] WIDTH=800mm",
  ...beds
);

test("a bedroom with a double bed, or two beds, under the UK's 11.5 m² and 2.55m is given advice", () => {
  assert.deepEqual(small(bedroom("3.4m", "3.4m", "BED WALL=Bed_TOP OFFSET=900mm WIDTH=1400mm")), [
    "advice Bed is small for a 1400mm bed: it has 10.89 m², and the UK's space standard asks 11.5 m² and 2.55m of a double bedroom (doubles of 10-11 m² are common elsewhere). To meet it, make it 190mm wider (3.49m across) or 190mm longer (3.49m), or make its bed a single: WIDTH=900mm on line 7."
  ]);
  assert.deepEqual(small(bedroom("2.5m", "5m", "BED WALL=Bed_TOP OFFSET=500mm WIDTH=900mm", "BED WALL=Bed_BOTTOM OFFSET=500mm WIDTH=900mm")), [
    "advice Bed is small for two beds: it is 2.4m wide, and the UK's space standard asks 11.5 m² and 2.55m of a double bedroom (doubles of 10-11 m² are common elsewhere). To meet it, make it 150mm wider (2.55m across), or take one bed out."
  ]);
  // Below a single bedroom's size, it is a warning, with or without a double bed.
  assert.deepEqual(small(bedroom("2.2m", "3.4m", "BED WALL=Bed_TOP OFFSET=500mm WIDTH=1400mm")), [
    "warning Bed is too small for a bedroom: it has 6.93 m² (at least 7.5 m²) and it is 2.1m wide (at least 2.15m)."
  ]);
  // A single bed asks 7.5 m² and 2.15m; a 1200mm bed is a single.
  assert.deepEqual(small(bedroom("3.4m", "3.4m", "BED WALL=Bed_TOP OFFSET=900mm WIDTH=1200mm")), []);
  assert.deepEqual(small(bedroom("2.2m", "3.4m", "BED WALL=Bed_TOP OFFSET=500mm WIDTH=900mm")), [
    "warning Bed is too small for a bedroom: it has 6.93 m² (at least 7.5 m²) and it is 2.1m wide (at least 2.15m)."
  ]);
});

test("advice asks one double bedroom of a home 2.75m wide", () => {
  assert.deepEqual(small(bedroom("2.7m", "5m", "BED WALL=Bed_TOP OFFSET=500mm WIDTH=1400mm")), [
    "advice No double bedroom is 2.75m wide: the widest, Bed, is 2.6m. The UK's space standard asks one double bedroom of a home 2.75m wide and the others 2.55m; narrower doubles are common elsewhere. To meet it, widen Bed by 150mm."
  ]);
  assert.deepEqual(small(bedroom("2.9m", "5m", "BED WALL=Bed_TOP OFFSET=500mm WIDTH=1400mm")), []);
});
