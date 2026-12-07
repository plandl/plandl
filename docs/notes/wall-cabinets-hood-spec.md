# Spec lines for WALL_CABINET and HOOD

`modules/core/src/spec.ts` is being split into a language spec and a separate guide, so this branch leaves it
unchanged. These are the lines the feature needs, for whoever merges the split. The values below come from
constants in `modules/core/src/defaults.ts` and `heights.ts`; interpolate them as the rest of the spec does
(`FURNITURE_DEPTHS.WALL_CABINET`, `FURNITURE_HEIGHTS.WALL_CABINET`, `WALL_CABINET_BOTTOM`, `HOOD_BOTTOM`,
`FURNITURE_DEPTHS.HOOD`, `TALL_FURNITURE`, `WALL_HUNG`, `WALL_UNITS_SOURCE`).

## What is already in the spec without edits

These are generated from constants, so they show up in the current spec as it stands:

- The furniture depth and width table, and the clearance table, from `FURNITURE_TYPES`, `FURNITURE_DEPTHS`,
  `FURNITURE_TYPICAL_WIDTHS` and `FURNITURE_CLEARANCES`:
  - `WALL_CABINET depth 350mm width any; wall units 300-1000mm each, usually 600mm, in a run over the base units;
    300-350mm deep (US wall cabinets 12in, 305mm; IKEA METOD 370mm with doors)`
  - `HOOD depth 500mm width 600-900mm (600, 700, 900mm hoods are standard); at least as wide as the OVEN (hob)
    under it, a chimney hood 450-500mm deep`
  - Clearances: `WALL_CABINET 0mm none: it hangs on the wall over the worktop, and the base units under it keep
    the work aisle`; `HOOD 0mm none: it hangs on the wall over the OVEN, whose work aisle serves it`.
- The warning list, from `WARNING_CODES` in `analyze.ts`: `HANGS_OVER_WINDOW`, `HOOD_NOT_OVER_OVEN`, and the
  extended `FURNITURE_OVERLAP` and `CLEARANCE_BLOCKED` descriptions.

One layout fix: the two tables pad the type name to 11 characters, and `WALL_CABINET` has 12, so its row is one
column off. Pad to the longest name instead:

```ts
const TYPE_COLUMN = Math.max(...FURNITURE_TYPES.map((type) => type.length));
// ...`  ${type.padEnd(TYPE_COLUMN)} depth ...` and `  ${type.padEnd(TYPE_COLUMN)} ${clearance}...`
```

That changes the spacing after every name, so `modules/core/test/hooks-shoe-bench.test.mjs` then expects
`HOOKS {8}depth` and `SHOE_BENCH {3}depth`, and `wall-cabinets-hood.test.mjs` expects `HOOD {9}depth` (it is
`{8}` with today's padding).

## Language spec: FURNITURE section

After the HOOKS bullet:

```text
- WALL_CABINET is a run of kitchen wall units (upper cabinets), hung on the wall 1450mm up (550mm over the worktop) to
  2170mm, 350mm deep. HOOD is a chimney cooker hood over an OVEN's hob: its canopy 1550mm up (650mm over
  the hob), 500mm deep, its chimney up to the ceiling. Neither takes floor or keeps a clearance, so they hang over
  the base units, the SINK and the OVEN on the same wall, and their work aisle serves them; plans draw them dashed:
    CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=1.2m
    OVEN WALL=Kitchen_TOP OFFSET=1.2m WIDTH=600mm
    CABINET WALL=Kitchen_TOP OFFSET=1.8m WIDTH=1.2m
    WALL_CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=1.05m
    HOOD WALL=Kitchen_TOP OFFSET=1.05m WIDTH=900mm
    WALL_CABINET WALL=Kitchen_TOP OFFSET=1.95m WIDTH=1.05m
  They overlap only tall furniture (WARDROBE, FRIDGE, HOOKS) and each other. A HOOD hangs over the whole width of an
  OVEN on its wall (HOOD_NOT_OVER_OVEN), and neither hangs in front of a window on its wall (HANGS_OVER_WINDOW): stop
  the run at the window's edge. Doors still sweep and land under them, and curtains still hang there.
```

## Guide: CLEARANCES section

After the WINDOW bullet:

```text
- WALL_CABINET and HOOD hang on the wall and take no floor: they may hang in any piece's clearance or a window's, but not in a
  door's landing.
```

## Guide: sources and defaults

Before the Saunas line, from `WALL_UNITS_SOURCE`:

```text
- Kitchen wall units and hoods: kitchen wall units are 300-350mm deep (US wall cabinets 12in, 305mm; European units
  320-370mm with doors) and hang with their underside 500-600mm above the worktop (NKBA asks at least 15in, 380mm;
  European makers 500-600mm), here 550mm, so 1450mm above the floor; they are 720mm tall (UK standard units 720mm,
  IKEA METOD 800mm). A cooker hood is 600-900mm wide, at least as wide as the hob, and hangs 650mm above it (makers
  ask 650-750mm over a gas hob, 550-650mm over an electric or induction one; NKBA 24-30in, 610-760mm), with its
  chimney up to the ceiling. Neither takes floor: both hang over the base units, whose work aisle serves them.
```

## Imports the lines above need in spec.ts

```ts
import { HOOD_BOTTOM, HOOKS_LINE, WALL_CABINET_BOTTOM, FURNITURE_HEIGHTS } from "./heights.js";
// from ./defaults.js, beside TALL_FURNITURE:
WALL_HUNG,
WALL_UNITS_SOURCE,
```

The exact diff this branch had in `spec.ts` before it was reverted is commit `9acaa86` (`git show 9acaa86 --
modules/core/src/spec.ts`).
