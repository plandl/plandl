---
title: Language
seoTitle: "Language reference: grid, rooms, doors, windows"
description: "PlanDL language reference: lexical rules and every command, from GRID, ROOM, and STOREY to STAIR, DOOR, WINDOW, and furniture, with parameters and examples."
weight: 4
---

{{< callout type="info" >}}
This page describes **PlanDL 1.0 (work in progress)**. Version 1.0 is a draft: features are still being added, and a rule may still change before 1.0 is released. When one does, `plandl check` says what to write instead. [Why 1.0 is a work in progress](../../blog/plandl-1-0/). The same language in plain text, for an agent's prompt: [spec.txt](../../spec.txt), and [addons.txt](../../addons.txt) for the add-ons.
{{< /callout >}}

## Add-ons

Most of this page is the main language: everything an ordinary home is written with, and all that [spec.txt](../../spec.txt) holds. The rest are add-ons, described in [addons.txt](../../addons.txt):

- [roofs](#roofs) and [covered terraces](#covered-terraces): `ROOF`, `ROOF OVER`;
- [garages and garage doors](#garages-and-garage-doors), and cars: `ROOM TYPE=GARAGE`, `DOOR TYPE=SECTIONAL|ROLLER|TILT`, `CAR`;
- [fireplaces, chimneys, and vent channels](#fireplaces-chimneys-and-vent-channels): `FIREPLACE`, `CHIMNEY`, `VENT`;
- [plot specs](#plot-specs), the land apart from the buildings: [the plot and its fence](#the-plot-and-its-fence), [gates and paths](#gates-and-paths), [plants and barbecues](#trees-bushes-flowers-and-barbecues): `PLOT`, `FENCE`, `GATE`, `PATH`, `TREE`, `BUSH`, `FLOWERS`, `BARBECUE`; and [buildings](#buildings-on-a-plot) by their plans' hashes, [carports](#carports) and [swimming pools](#swimming-pools): `BUILDING`, `CARPORT`, `POOL`;
- [basements and window wells](#basements-and-window-wells): `STOREY ... BASEMENT=TRUE`;
- [options](#options), alternatives within one plan or plot: `OPTION=`, `GROUP=`, `GROUP`.

Nothing in a plan turns an add-on on: the compiler reads and checks its lines like any other. The split is for agents, whose prompt is shorter without what most homes do not use.

## Version

Every plan starts by naming the version of the language it is written in:

```plandl
VERSION 1.0
GRID LINES_X=[4m] LINES_Y=[3m]
ROOM NAME=Studio X=[0,1] Y=[0,1]
```

`VERSION` comes first and appears once. Comments and blank lines may come before it, but no other line. The version is written `MAJOR.MINOR`, a bare number with no unit.

| Plan | What `plandl check` reports |
|---|---|
| `VERSION 1.0` | Nothing: the plan is read as PlanDL 1.0. |
| No `VERSION` line | Warning `MISSING_VERSION`. The plan is read as 1.0, so it still compiles, but `check --strict` fails until you add the line. |
| `VERSION 2.0`, `VERSION 1.5` | Error `UNSUPPORTED_VERSION`: the version is newer than this compiler, which names the versions it supports. |
| `VERSION 0.4` | Error `UNSUPPORTED_VERSION`. Versions before 1.0 were never declared in plans; write `VERSION 1.0`. |
| `VERSION abc`, `VERSION 1`, `VERSION "1.0"` | Error `INVALID_VERSION`: write the version as `MAJOR.MINOR`, such as `1.0`. |
| `VERSION` after `GRID`, or twice | Error `VERSION_NOT_FIRST` or `DUPLICATE_VERSION`. |

`plandl version` prints the CLI version and the language version it reads, and normalized JSON from `plandl describe` starts with `"version": "1.0"`. `plandl infer` and `plandl orient` keep the `VERSION` line as written.

## Lexical rules

Each nonempty line contains one command followed by space-separated parameters. Parameters are `KEY=value` pairs or the `INFER` modifier. Lines whose first non-whitespace character is `#` are comments.

Values can be strings, scalars, or arrays. Strings can be bare words such as `Bedroom` or `En-suite`, or double-quoted text such as `"Main bedroom"`. A bare word starts with a letter or `_` and goes on with letters, digits, `_` and `-`, where every `-` is followed by a letter, digit or `_`: `Bed-2` is one word, while `Bed-` and `Bed--2` are `INVALID_NAME` errors. Quoted text can hold anything on the line, including spaces and `#`; write `\"` for a double quote and `\\` for a backslash. Those are the only escapes, and any other backslash pair is an `INVALID_ESCAPE` error. Arrays use commas:

```plandl
GRID LINES_X=[3m,+2m,8m] LINES_Y=[1m,4m]
```

Lengths accept `mm`, `cm`, and `m` suffixes; unitless lengths are millimetres. Areas use `sqm`. Grid indices are unitless integers, and a [named grid line](#named-grid-lines) is written by its `NAME` where an index would go. Plans are always written in metric. To read one in U.S. customary units, draw it with `plandl compile --units us` or `plandl png --units us`, or pick **ft** under **Units** in the **⋯** menu under any plan on this site: areas then show in square feet and lengths in feet and inches, and the plan itself does not change (see [Tooling](../tooling/)).

## Grid

After `VERSION`, a building's plan starts with one `GRID` definition; a [plot spec](#plot-specs) starts with `PLOT` instead and has no grid. There is always a grid line at 0. `LINES_X` and `LINES_Y` list the lines after it, and each entry can be written three ways:

- `3m` is an absolute line at 3 m.
- `+3m` is 3 m after the previous line. The first entry's previous line is 0.
- `-3m` is 3 m before the next line.

You can mix the three forms in one list. These three lists produce the same lines, at 0, 3, 6, 9 and 12 m:

```plandl
GRID LINES_X=[3m,6m,9m,12m] LINES_Y=[4m]
GRID LINES_X=[+3m,+3m,+3m,+3m] LINES_Y=[4m]
GRID LINES_X=[3m,+3m,-3m,12m] LINES_Y=[4m]
```

Use absolute lines for known overall dimensions, `+` for room widths measured from one side, and `-` for room widths measured back from a fixed line. For example, `[2.5m,+1.8m,-3.875m,11.875m]` fixes the envelope at 11.875 m and makes the last bay 3.875 m wide.

A `-` entry needs a next line that is absolute or another `-` entry. A trailing `-` entry, or a `-` entry followed by a `+` entry, is an error because neither line can be placed. Lines must strictly increase, so 0 itself is never listed. Wall thickness does not change grid coordinates.

`GRID` holds the lines a plan is first written with. To add a line to a plan already written, do not put it into `LINES_X` or `LINES_Y`: every index after it would change. Add a [named line](#named-grid-lines) with `GRIDLINE` instead.

### Named grid lines

A grid line added to a plan that is already written would renumber every index after it: each room, terrace, column and bearing line past it would have to change. `GRIDLINE` adds a line with a name instead, and renumbers nothing:

```plandl
GRID LINES_X=[4m,7m] LINES_Y=[3m,6m]
GRIDLINE NAME=Core X=-1.2m FROM=2
ROOM NAME=Pantry X=[1,Core] Y=[0,1]
ROOM NAME=Closet X=[Core,2] Y=[0,1]
```

`X=` gives a line across X, upright on the drawing, and `Y=` a level one; a `GRIDLINE` has one or the other. The length is measured from `FROM`: with a `+` or no sign towards higher X or Y, with a `-` towards lower. `FROM` is one of `GRID`'s lines on the same axis, by its index, or another `GRIDLINE`'s `NAME`. Without `FROM` the length is measured from line 0, so `X=10m` is a line at 10 m and `X=-1.5m` one 1.5 m before line 0. A named line may lie anywhere: between `GRID`'s lines, past the last one, or before line 0.

A named line takes no index. `GRID`'s lines keep theirs, and `X`, `Y`, `BEARING` and `COLUMN` write its `NAME` where they would write an index: `X=[1,Core]`, `BEARING X=[Core]`, `COLUMN X=Core Y=1`. Its `NAME` is a bare word, unique among the `GRIDLINE` lines. `GRIDLINE` comes after `GRID` and, in a plan with storeys, before the first `STOREY`: like `GRID`, it is on every storey. Named lines are a building's: a plot spec has none, and a building plugged into a [`BUILDING`](#buildings-on-a-plot) keeps its own, turned and mirrored with it.

These are errors:

| Problem | Error |
|---|---|
| Two `GRIDLINE` lines with one `NAME` | `DUPLICATE_GRID_LINE` |
| A `GRIDLINE` on the spot of another grid line | `GRID_LINE_ON_LINE`, which says which line is there |
| `FROM`, `X` or `Y` naming no grid line | `UNKNOWN_GRID_LINE` |
| `FROM` naming a line on the other axis, or an `X` range naming a `Y` line | `GRID_LINE_AXIS` |
| `GRIDLINE` lines each measured `FROM` another of them, round in a loop | `GRID_LINE_LOOP` |

`plandl check` warns about a named line that bounds nothing, as it does about any other grid line. `plandl compile --grid --grid-labels numbers` draws its `NAME` where it draws an index, and `plandl orient` turns it with the plan, keeping its `NAME` and writing it from line 0.

`STEPS_X` and `STEPS_Y`, from the PlanDL 0.2 draft before 1.0, were replaced by `LINES_X` and `LINES_Y`. An old step list converts by putting `+` before each step.

## Rooms and terraces

```plandl
ROOM NAME=Bedroom TYPE=BEDROOM X=[1,3] Y=[1,2]
TERRACE NAME=Patio X=[0,1] Y=[0,1]
```

`X` and `Y` contain start and end grid lines: indices, or the `NAME` of a [named grid line](#named-grid-lines). The selected rectangle must be nonempty, and every wall lies on a grid line. Names are unique across rooms and terraces. X runs to the right and Y runs up the drawing, so a room's `TOP` side is at its high Y and its `RIGHT` side at its high X.

### A terrace's ground

An outer wall stands on its grid line with its inner part inside, half `INNER_THICKNESS` (half `BEARING_THICKNESS` on a `BEARING` line), and the rest outside: 350 mm with the default walls, 275 mm on a bearing line. A terrace reaches past its grid lines by the same rule, so its edges line up with the building's outer faces. Each stretch of its edge goes by what lies beyond it:

- Open ground, or the outside: the edge lies the outer wall's outer part past its grid line, as an outer wall's outer face would. Where two such edges meet at a corner, the ground fills the corner too.
- A wall of the building: the edge is the wall's outer face. The terrace butts the wall and never runs under it.
- Another terrace, or the rectangle of a [half room](#diagonal-walls): the edge stays on the grid line they share. Where two terraces would both reach into one corner, the one written first keeps it.

A terrace on its own, `TERRACE NAME=Patio X=[0,1] Y=[0,1]` on a 6 × 4 m grid, is 6.7 × 4.7 m, the grid's outer dimensions. One beside a house runs from the house wall's outer face to 350 mm past its open grid lines. A balcony upstairs reaches past its grid lines like any terrace.

Its ground is what is drawn, in 2D and in 3D, and what the [inferred](#inference) `INNER_DIMENSIONS` and `AREA` measure. Furniture on a terrace stands from the edge of its ground, as furniture in a room stands from its walls' inner faces: `PADDING` from the edge, `OFFSET` from the corner where the edge starts. Against the house that edge is the wall's outer face, so a piece with no `PADDING` stands against the wall. Where the ground steps round a corner of the house, its side is the stretches facing that way, laid end to end, as a room's wall is round a step.

### Room types

`TYPE` is optional on `ROOM`: `LIVING`, `KITCHEN`, `DINING`, `BEDROOM`, `BATHROOM`, `WC`, `CIRCULATION`, `STORAGE`, `UTILITY`, `OFFICE`, `SAUNA`, or `GARAGE`. A type tells `plandl check` what the room is for, so it can report problems such as a bedroom without a window or bed, a kitchen without a cooker, a bedroom entered through the kitchen, or a hall that takes too much of the floor. Untyped rooms get only the geometric checks. The rules for each type are listed in [Checks](../checks/).

### Covered terraces

```plandl
TERRACE NAME=Veranda X=[1,3] Y=[2,3]
ROOF OVER=Veranda                          # a lean-to against the house, falling away from it at 10°
TERRACE NAME=Pavilion X=[2,3] Y=[0,1]
ROOF OVER=Pavilion TYPE=HIP PITCH=30       # a free-standing hipped roof on four posts
```

A terrace is covered by a roof of its own, `ROOF OVER=`, or by the house's roof, `ROOF COVERS=` ([below](#under-the-houses-roof)).

`ROOF OVER=` puts a roof on posts over a terrace: a veranda, a covered patio, a porch, a pavilion. `OVER` names the `TERRACE`, and the line takes the [`ROOF`](#roofs) line's other parameters, which here describe that roof alone and leave the storey's roof as it is:

```plandl
ROOF OVER=Terrace [TYPE=SHED|FLAT|HIP|GABLE] [PITCH=10] [OVERHANG=300mm] [DOWN=TOP|BOTTOM|LEFT|RIGHT]
```

- `TYPE=SHED`, the default, is a lean-to: one slope falling towards `DOWN`. Without `DOWN` it falls away from the house, to the side opposite the one where most of the terrace meets the house wall, and a free-standing terrace falls towards `BOTTOM`. A `DOWN` towards a side that is all house wall is `ROOF_DOWN_TO_WALL`, which names the open sides.
- `TYPE=FLAT` is a flat roof, as a carport's: no parapet, and no `PITCH`, `OVERHANG`, or `DOWN`.
- `TYPE=HIP` slopes up from every edge, and `TYPE=GABLE` has gables at its short ends. Both take no `DOWN` or `GABLES`.
- `PITCH` is 10° for `SHED` and 35° for `HIP` and `GABLE`, from 5 to 60.
- `OVERHANG` is how far the roof reaches past the terrace's ground, from 0 to 1 m: 300 mm unless you write it, or 0 when the terrace meets another covered terrace, so the two roofs do not run into each other. Where the terrace meets the house, the roof stops at the wall.

The roof covers the terrace's [ground](#a-terraces-ground), 350 mm past its open grid lines, and every terrace [merged](#compound-rooms) with it, so one `ROOF OVER` line, naming any of them, covers the compound; a second is `DUPLICATE_ROOF`. It stands on 120 mm posts along the open edges, one at each corner and more where an edge is longer than 4.5 m. Where the terrace meets a wall of the house, the wall carries the roof and no post stands there. Your own [columns](#columns) replace the posts: an open edge with a `COLUMN` on its grid line rests on its columns, however far apart they are, and gets a post only at an end with neither a column nor a wall. The drawing shades the covered ground and dashes the roof's edge overhead, as for a plot's carport: out past the ground by the `OVERHANG`, or along the ground's open edges without one. The terrace stays outdoor ground: it is not part of the net floor area, and a door from it on the first storey is an entrance.

In the [3D view](../3d-view/) the roof is 2.4 m above the terrace at the edge of its ground, over the posts, and an overhang carries its slope on down past them. A lean-to against the house stays under it: its top keeps 50 mm below the underside of the house's eaves, or 150 mm below the sills of the storey above where that storey's wall stands over it. To fit, its eaves come down to 2.1 m, and then its slope flattens. Below 15° the roof is a metal sheet, from 15° tiles.

A post is as solid as a wall: furniture on one is `FURNITURE_OVERLAP`, and a post in a door's landing or a piece of furniture's clearance is `CLEARANCE_BLOCKED`, which gives the `OFFSET` that moves the door or the furniture beside it. A `BARBECUE` under the roof is `MISPLACED_FIXTURE`. `OVER` must name a terrace on the `ROOF` line's own storey (`UNKNOWN_ROOF_TERRACE`, `WRONG_STOREY`), and `check` warns when the storey above already stands over the whole terrace (`ROOF_NOTHING_TO_COVER`). `plandl orient` turns `DOWN` with the plan. The [veranda example](../../examples/veranda/) has a lean-to and a pavilion, and the [Defaults](../defaults/#covered-terraces) page gives the sizes and their sources.

#### Under the house's roof

```plandl
TERRACE NAME=Terrace X=[1,3] Y=[0,1]
ROOF COVERS=[Terrace]                      # the house's hip roof, over the terrace as well
```

`COVERS` on the storey's own [`ROOF`](#roofs) line lists the terraces that roof carries on over. `TYPE`, `PITCH`, `OVERHANG`, `DOWN`, and `GABLES` then describe one roof over the outline of the rooms and those terraces together, at the height of the house's roof. Use it for a terrace in a notch between two wings, at a cut-away corner, or along a whole side under the main roof; use `ROOF OVER=` for a veranda or porch built on lower down, or a pavilion that stands free. One plan may have both, over different terraces. `GABLES` may name a terrace's open side, such as `Terrace_BOTTOM`, for a gable over it.

The terrace stays outdoor ground, as under a `ROOF OVER`: it is not part of the net floor area, and its doors and windows still lead outside. The roof stands on the house's walls and, along the terrace's open edges, on your [columns](#columns) or on posts by the same rule as `ROOF OVER`; they reach up to the ceiling under the roof. The drawing shades the covered ground and dashes its open edges, and a `BARBECUE` there is `MISPLACED_FIXTURE`. Naming one terrace of a [merged](#compound-rooms) compound covers all of it.

Each terrace in `COVERS` must be on the `ROOF` line's own storey (`UNKNOWN_ROOF_TERRACE`, `WRONG_STOREY`), have no `ROOF OVER` (`DUPLICATE_ROOF`), and lie beside a room this roof covers, or beside another terrace in `COVERS` that does (`ROOF_TERRACE_APART`). A room under the storey above has that storey's roof, not this one, so a terrace beside only such rooms takes a `ROOF OVER=`. Where the storey above stands over part of the terrace, the roof covers the rest; where it stands over all of it, `check` warns (`ROOF_NOTHING_TO_COVER`). The [terrace under the house's roof](../../examples/terrace-under-roof/) is an example.

### Saunas

```plandl
ROOM NAME=Sauna TYPE=SAUNA X=[2,3] Y=[1,2]
DOOR BETWEEN=[Sauna,Washroom] WIDTH=700mm
BENCH WALL=Sauna_RIGHT OFFSET=0mm WIDTH=2m
HEATER WALL=Sauna_RIGHT OFFSET=2.15m PADDING=100mm WIDTH=450mm
```

A sauna is a `ROOM` with `TYPE=SAUNA`. It needs a `BENCH` and a `HEATER`, the sauna heater or stove, and no window. Its door opens outward, out of the sauna, so a bather who faints against it cannot block it: list the sauna first in `BETWEEN`, and the door swings into the other space. Bathers shower before and after, so a space next to the sauna, through one of its doors or openings, should have a `SHOWER`. The heater keeps its safety distance free in front of it, 500 mm unless you write the figure from its manual with `CLEARANCE`, and no tier of a bench may stand there. `plandl check` warns when a door swings into a sauna (`SAUNA_DOOR_OPENS_IN`), when no shower is next door (`SAUNA_NO_SHOWER`), when the bench or heater is missing, and when the sauna is smaller than 1.8 m² or 1.2 m wide. A `HEATER` anywhere but a sauna is `MISPLACED_FIXTURE`. A door from a hall that swings into the hall, as a sauna door must, is not `DOOR_INTO_CORRIDOR`.

A sauna's benches step down from the wall in tiers, so a `BENCH` in a sauna has two unless `TIERS` says otherwise: an upper bench against the wall, 1 m up where the heat is, and a lower bench in front of it, 550 mm up, where bathers on the upper bench put their feet and from which they climb up. `TIERS=3` adds a footstep in front, for a taller sauna (the tiers 1150, 700 and 250 mm up), and `TIERS=1` is a single bench, as a `BENCH` is anywhere else. `DEPTH` covers every tier: the lower bench takes 450 mm, a footstep 400 mm, and the upper bench the rest. In a shallower bench the upper one keeps 500 mm and the tiers in front give way, down to 350 mm each. Without `DEPTH` a sauna bench is 1050 mm deep, 1450 mm with three tiers. The ceiling is best 1.1–1.2 m above the upper bench.

```plandl
BENCH WALL=Sauna_TOP OFFSET=0mm WIDTH=2.3m TIERS=3 DEPTH=1.5m
```

`check` warns when a bench is too shallow for its tiers (`BENCH_TOO_SHALLOW`), under 850 mm for two and 1200 mm for three, and when the sauna is too shallow for the tiers and the 600 mm in front of the lowest one, where bathers sit with their feet down and step up: `CLEARANCE_INTO_WALL` then gives the `DEPTH`, or the number of `TIERS`, that fits.

### Garages and garage doors

```plandl
ROOM NAME=Garage TYPE=GARAGE X=[0,1] Y=[0,2]
DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2500mm AT=CENTER TYPE=SECTIONAL
DOOR BETWEEN=[Hall,Garage] WIDTH=900mm
CAR WALL=Garage_TOP OFFSET=750mm PADDING=700mm WIDTH=1800mm
```

A garage is a `ROOM` with `TYPE=GARAGE`: walls all round, and a `CAR` parked in it as in a carport. One car needs at least 3.2 × 6.0 m inside, the 1.8 m car with 700 mm beside each side to open its doors, so `check` reports a smaller garage as `ROOM_TOO_SMALL`. A garage counts in the net floor area like any room.

A garage door is a `DOOR` with `TYPE=SECTIONAL`, `ROLLER`, or `TILT`. It opens overhead, so it has no leaf to swing: it takes no `HINGE` or `OPENING`, and nothing is checked for a door swing. A sectional door's panels run up and back under the ceiling, a roller door rolls up into a drum over the opening, and a tilt (up-and-over) door tilts up and lies under the ceiling, its lower edge swinging out past the wall as it opens. Drawings show the shut door across the opening on the inside face and, dashed, where it lies when open. The door keeps an 800 mm landing like any door, but a car may stand in it, since the car drives through. `TYPE=HINGED`, the default, is an ordinary swinging door; `SLIDING` and `POCKET` are [sliding doors](#sliding-and-pocket-doors).

`check` warns when a garage has no garage door to the outside (`GARAGE_NO_DOOR`), when a garage door is narrower than 2400 mm, the least for one car (`GARAGE_DOOR_TOO_NARROW`; 4800 mm takes two), and when a garage door does not join a garage to the outside or a terrace (`GARAGE_DOOR_MISPLACED`). The [sauna, pool and garage example](../../examples/sauna-pool-garage/) shows all three, and the [Defaults](../defaults/#saunas-pools-and-garages) page gives the sizes and their sources.

### Compound rooms

```plandl
VERSION 1.0
GRID LINES_X=[+2m,+2m] LINES_Y=[+3m,+0.6m]
ROOM NAME=Wardrobe X=[0,1] Y=[1,2]
ROOM NAME=Bedroom X=[0,2] Y=[0,1] MERGE=[Wardrobe]
```

A compound room combines rectangles into a more complex space. Each member is its own non-overlapping rectangle, and the parent lists its members in `MERGE`; never draw the parent as a bounding box around them, which is `ROOM_OVERLAP`. Walls between members of the compound are omitted. A member keeps its own name for its walls and can have its own `TYPE`, such as an open kitchen merged into a living room. Members with the same `TYPE` are one room to `plandl check`: a bay of a bathroom shares its basin and its area, and a strip open along its whole long side only widens the part beside it. Rooms can merge only rooms, and terraces only terraces. A space cannot have more than one merge parent, and merge cycles are invalid.

### Diagonal walls

```plandl
VERSION 1.0
GRID LINES_X=[4m,7m] LINES_Y=[3m,6m]
ROOM NAME=Bedroom X=[0,1] Y=[0,1] MERGE=[BedNook]
ROOM NAME=BedNook X=[1,2] Y=[0,1] HALF=BOTTOM_LEFT
ROOM NAME=LivingNook X=[1,2] Y=[0,1] HALF=TOP_RIGHT
ROOM NAME=Living X=[0,2] Y=[1,2] MERGE=[LivingNook]
```

`HALF` on a `ROOM` keeps one triangle of its `X`/`Y` rectangle: the one with its right angle at the corner it names, `BOTTOM_LEFT`, `BOTTOM_RIGHT`, `TOP_LEFT`, or `TOP_RIGHT`. A diagonal wall runs between the rectangle's two other corners. The triangle's two other sides, its legs, are sides of the rectangle and lie on grid lines like any wall. The rectangle may span several cells; no wall is drawn on the grid lines inside it.

The other half of the rectangle is either outside, so the diagonal is an outer wall with a window in it, or a `ROOM` with the opposite `HALF` and the same `X` and `Y`, so the diagonal is an inner wall between the two. No other space may share the rectangle (`ROOM_OVERLAP` says which `HALF` may). Merge each half into the room it belongs to, and the inner diagonal runs at an angle between two rooms: above, the bedroom gains the lower-left triangle and the living room the upper-right one. Merging both halves into one space removes the diagonal.

The diagonal is `Name_DIAGONAL`, for example `WALL=BedNook_DIAGONAL`, and `SIDE=DIAGONAL` picks it in `BETWEEN`. `OFFSET` on it runs along its inner face from the end with the lower X. Its usable length is the hypotenuse of the triangle's inner legs, which `plandl check` lists as the room's inner size: a 4 m by 3 m triangle has legs of 3.8 m and 2.85 m inside its walls, and a diagonal of 4.75 m. A diagonal is never bearing, even on a `BEARING` line's end, and has the inner or outer thickness. Windows go in an outer diagonal, and doors and openings in an inner one; `BETWEEN` finds an inner diagonal like any other shared wall, as in `DOOR BETWEEN=[Living,Bedroom]` for the plan above.

Furniture stands only against straight walls: furniture on a diagonal is `FURNITURE_ON_DIAGONAL`. On a leg, the floor in front narrows toward the diagonal, so a piece's depth must fit before the diagonal along its whole width; `FURNITURE_OUTSIDE_ROOM` gives the depth that fits. `HALF` is for rooms only, not for terraces, stairs, or voids. See the [diagonal walls example](../../examples/diagonal-walls/).

## Names and labels

`NAME` is how the rest of the plan refers to a space or storey: in `BETWEEN`, `MERGE`, `WALL=Name_SIDE`, and `plandl compile --storey`. Write it as a bare word such as `MainBedroom`, `Bed-2`, or `En-suite`. Names are case-sensitive.

`LABEL` is the text drawn on the plan instead of the name. `ROOM`, `TERRACE`, `STAIR`, `VOID`, and `STOREY` take it, and every reference keeps using `NAME`:

```plandl
ROOM NAME=MainBedroom LABEL="Main bedroom" TYPE=BEDROOM X=[0,2] Y=[0,1]
ROOM NAME=En-suite TYPE=BATHROOM X=[2,3] Y=[0,1]
DOOR BETWEEN=[MainBedroom,En-suite] WIDTH=700mm
WINDOW WALL=MainBedroom_BOTTOM OFFSET=500mm WIDTH=1500mm
```

`plandl check` shows a label beside its name, in the room table and in warnings: `Main bedroom (MainBedroom, BEDROOM)`. `plandl describe` and `plandl check --json` carry it as `label`. A `MERGE` member's label is not drawn, only the compound's, just as a member's name is not; the member still shows its label in `plandl check`.

A quoted name such as `NAME="Main bedroom"` still works, but then every reference has to quote it too: `BETWEEN=[Hall,"Main bedroom"]`, `WALL="Main bedroom_TOP"`. `plandl check` gives it a `QUOTED_NAME` warning that suggests a bare name and a `LABEL`. `plandl infer` and `plandl orient` keep quoted names and labels quoted.

## Storeys, stairs, and voids

A plan without `STOREY` lines is a single storey, exactly as above. A house with several floors starts each floor with a `STOREY` line, lowest first. Every space, door, opening, window, and furniture line after it belongs to that storey, up to the next `STOREY`:

```plandl
VERSION 1.0
GRID LINES_X=[4m,+1.6m,9.3m] LINES_Y=[3.6m,+1.6m,9.3m]

STOREY NAME=Ground HEIGHT=3.2m
ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[2,3]
STAIR NAME=Stair X=[2,3] Y=[1,2] UP=LEFT
OPENING BETWEEN=[Living,Stair] WIDTH=1m AT=END

STOREY NAME=Upper HEIGHT=2.8m
ROOM NAME=Landing TYPE=CIRCULATION X=[1,2] Y=[1,2]
OPENING BETWEEN=[Landing,Stair] WIDTH=1m
```

All storeys share the one `GRID`, so a wall upstairs always lies on a grid line downstairs, and `X` and `Y` mean the same place on every floor. `GRID`, `GRIDLINE`, `DEFAULT`, and `BEARING` apply to the whole building and come before the first `STOREY`. `HEIGHT` is the floor-to-floor height and defaults to 3 m. Names are unique across the whole building, so `Landing_TOP` and `BETWEEN=[Landing,Stair]` never need a storey prefix; a line that names a room on another storey is an error that says which storey to move it to.

### Stairs

```plandl
STAIR NAME=Stair X=[2,3] Y=[1,2] UP=LEFT
STAIR NAME=Stair X=[2,3] Y=[1,2] UP=RIGHT SHAPE=U TURN=RIGHT
STAIR NAME=Stair X=[2,3] Y=[1,2] UP=BOTTOM SHAPE=L TURN=LEFT WIDTH=900mm WINDERS=TRUE
STAIR NAME=Stair X=[2,3] Y=[1,2] UP=BOTTOM SHAPE=C TURN=LEFT
```

A `STAIR` is written once, under the storey it starts from, and rises to the next storey. It takes the same grid cells on both storeys: on the lower one it is the flight, on the upper one the stairwell. Nothing else on either storey may use those cells. The stair keeps its name on both storeys: connect it with an `OPENING` (or `DOOR`) under each storey, at its foot on the lower one and at its head on the upper one. Put each opening in the wall across the end of the flight, so you step on and off facing along it. An opening in the wall along a flight's side counts only with its middle within one tread of the first or last step: further along, it opens onto steps already above the floor, or onto a drop to the storey below, and `plandl check` warns `STAIR_WRONG_END`.

`UP` is the direction you walk up the first flight, and `SHAPE` says how the stair turns:

- `SHAPE=STRAIGHT`, the default, is one flight filling the rectangle. The first line above has its foot at the right end and its head at the left end.
- `SHAPE=U` is a half-turn stair: two flights side by side, each half the stair's width, with the turn across the `UP` end, as deep as a flight is wide. You climb the first flight toward `UP`, turn, and climb the second flight back, so the foot and the head are both at the end opposite `UP`, on different halves. In the second line above you start at the left end of the top half, climb toward the right, turn right, and arrive at the left end of the bottom half. `TURN` without `SHAPE` means `SHAPE=U`.
- `SHAPE=L` is a quarter-turn stair. The first flight runs toward `UP` along one side, turns in the far corner, and the second flight runs along the `UP` end to the other corner, where the head is. Each flight is `WIDTH` wide (900 mm by default). The rest of the rectangle, inside the L, is floor on both storeys, so an opening onto it reaches the foot from below and the head from above. In the third line you start at the top end of the left side, climb toward the bottom, turn left in the bottom-left corner, and arrive at the right end of the bottom side.
- `SHAPE=C` is an L that turns once more. The first flight runs toward `UP` along one side, the second along the `UP` end, and the third comes back along the other side, so the head is at the end opposite `UP` and you step off facing that way. Each flight is `WIDTH` wide (900 mm by default), and the rest of the rectangle, inside the C, is floor on both storeys. In the fourth line you start at the top end of the left side, climb toward the bottom, turn left in the bottom-left corner, climb toward the right, turn left in the bottom-right corner, and arrive at the top end of the right side.

`TURN` is the way you turn between the flights, so each flight lies on that side of the one before. Each turn of an L, U, or C is a flat landing, or with `WINDERS=TRUE` a fan of winder steps, three for each quarter turn. The [stair shapes example](../../examples/stair-shapes/) shows L stairs with a landing and with winders, C stairs with landings and with winders, and a U with winders.

The stair counts as circulation, and its floor area counts on the lower storey only. `plandl check` works out the steps from the lower storey's height and the length of the straight flights: risers of 150–200 mm, treads (goings) of at least 220 mm, and as many risers as bring twice the riser plus the going closest to a 630 mm stride. Winders take three of the risers at each quarter turn.

Drawings show every tread, the edges where flights meet the floor or each other, and the walking line: it starts with a dot in the doorway you step on from, and runs to an arrow. On the lower storey it is marked UP; on the upper storey it starts in the doorway at the head and is marked DN.

### Overhangs, balconies, and double height

Every room on an upper storey should stand over a room or stair of the storey below. A room that is meant to project beyond the storey below is marked `OVERHANG=TRUE`:

```plandl
ROOM NAME=Studio TYPE=OFFICE X=[0,2] Y=[3,4] OVERHANG=TRUE
```

A `TERRACE` on an upper storey is a balcony or roof terrace: it needs no room below it, and it is not an entrance. A balcony held by the house alone, cantilevered from its floor, reaches at most 1.5 m out from the house. Further out it stands on something: rooms of the storey below, or `COLUMN`s on that storey under its outer corners. Otherwise `check` warns (`BALCONY_UNSUPPORTED`) and writes the columns to add. A `VOID` is an opening in a floor over a room of the storey below, such as the upper half of a double-height living room. It has no floor area, no doors, and is drawn crossed:

```plandl
VOID NAME=LivingVoid X=[0,1] Y=[2,3]
```

### Basements and window wells

A basement is a storey below the ground. Mark it `BASEMENT=TRUE` and write it first; with two, the deeper first. The first `STOREY` without it is the ground storey, whose floor is at elevation 0, and the basements go down from there: `plandl infer` writes `ELEVATION=-2.7m` on a 2.7 m basement. A basement is reached by a `STAIR` written under it, which rises to the storey above like any other stair:

```plandl
STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE
ROOM NAME=Hobby TYPE=OFFICE X=[0,1] Y=[0,1]
STAIR NAME=Stair X=[1,2] Y=[0,1] UP=TOP
OPENING BETWEEN=[Hobby,Stair] WIDTH=1m AT=START
WINDOW WALL=Hobby_LEFT OFFSET=1m WIDTH=1.2m

STOREY NAME=Ground HEIGHT=3m
ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]
OPENING BETWEEN=[Hall,Stair] WIDTH=1m AT=END
```

A basement lies under the house: every space of it under a room, stair, void or terrace of the storey above (`BASEMENT_PAST_HOUSE`). It has no terrace and no door or opening to `OUTSIDE` (`BASEMENT_OUTDOORS`). The ground storey is what an ordinary plan's first storey is: it stands on the ground, needs nothing under its rooms, and holds the entrances.

Only the storey just below the ground storey has windows; a window on a storey deeper down is an error (`BASEMENT_WINDOW_TOO_DEEP`), since no well reaches that far. A `WINDOW` in an outer wall of that storey looks out into a window well: a pit dug out of the ground in front of it, open to the sky, with retaining walls round it. A well is 1 m deep out from the wall's outer face and 200 mm wider than the window on each side, and its floor is at the window's sill, which is 1100 mm up in a basement, low enough for the window to be a way out in a fire. A `TALL=TRUE` window's well goes down to the floor. So a 2.7 m basement, whose ceiling is at the ground, has wells 2.7 − 0.25 − 1.1 = 1.35 m deep. Nothing is written for a well: it comes with the window.

`plandl check` keeps the wells in the open: a well under a room or stair of the storey above is an error (`BASEMENT_WINDOW_UNDER_HOUSE`); one deeper than 2 m (`WINDOW_WELL_TOO_DEEP`), or one that runs into a terrace of the ground storey or another well (`WINDOW_WELL_BLOCKED`) is a warning. A living room, kitchen, dining room, bedroom or office in a basement needs a window like any other (`NO_WINDOW`), and one on a storey deeper down cannot have one: make it a store or a utility room. A basement no stair reaches is `STOREY_NOT_REACHED`.

The basement's drawing shows each well as an outline outside its wall. In 3D the ground covers the basement's walls and is dug away over each well; cut the house away at the ground storey to look down into the basement, or walk down its stair. The sun lights it only through its windows. The [basement example](../../examples/basement/) is a bungalow over a basement with a guest room, a hobby room, a store and a utility room. Its sizes are listed under [Defaults](../defaults/#basements).

## Roofs

Every part of a storey with nothing above it has a roof: its rooms, stairs, and voids, less whatever the storey above stands on. Where open air is outside, the roof's edge is an eave, standing out past the outer wall. Where a room or terrace of the storey above is outside, the roof stops there and leans against that storey's wall, made flatter if need be so it stays below the sills of the windows above. The roof is drawn in the [3D view](../3d-view/); the plan drawing does not show it.

`ROOF` says what that roof is. Write it under its `STOREY`, or anywhere in a plan without storeys, at most once per storey. A `ROOF` line with `OVER=` is not the storey's roof but one on posts over a terrace: see [Covered terraces](#covered-terraces). A storey without one has a hip roof at 35° with its eaves 400 mm out:

```plandl
ROOF [TYPE=HIP|GABLE|SHED|FLAT] [PITCH=35] [OVERHANG=400mm] [DOWN=TOP|BOTTOM|LEFT|RIGHT] [GABLES=[Room_SIDE,...]] [COVERS=[Terrace,...]]
```

- `TYPE=HIP`, the default, slopes up from every eave, so it fits any outline: an L, a courtyard, a diagonal wall.
- `TYPE=GABLE` ends some eaves in an upright gable wall instead of a slope: the walls `GABLES` names, or without `GABLES` the short ends of each wing, never two side by side.
- `TYPE=SHED` is a single slope falling towards `DOWN` (default `BOTTOM`); its other sides are gables.
- `TYPE=FLAT` is flat behind a 300 mm parapet, with no eaves. It takes no `PITCH`, `OVERHANG`, `DOWN`, or `GABLES`.
- `PITCH` is the slope in degrees, a plain number from 5 to 60: 35 by default, 10 for `SHED`.
- `OVERHANG` is how far the eaves stand out past the outer walls, from 0 to 1 m.
- `GABLES` names the walls whose eaves end in a gable, by the wall names the language already uses. A wall stands for the whole straight edge of the roof it lies along, so one room's wall can make a gable of a side several rooms share. With `TYPE=HIP` it gives a hip roof with gable ends. Each wall must lie along an eave, an outer wall with open air above it, and no two may meet at a corner.
- `COVERS` carries the roof on over terraces beside the house, so one roof covers the rooms and the terraces: see [Covered terraces](#under-the-houses-roof).

Each kind of roof, any one of them on a storey:

```plandl
ROOF                                  # hipped at 35°, eaves 400mm out: the same as no ROOF line
ROOF PITCH=25 OVERHANG=600mm          # a lower hip roof with deeper eaves
ROOF TYPE=GABLE                       # gables at the short ends of each wing
ROOF TYPE=SHED PITCH=12 DOWN=TOP      # one slope, falling towards the top of the plan
ROOF TYPE=FLAT                        # flat, behind a parapet
```

Gables named wall by wall, on a two-room upper storey:

```plandl
STOREY NAME=Upper HEIGHT=2.8m
ROOF TYPE=GABLE PITCH=40 GABLES=[Bed1_LEFT,Bed2_RIGHT]
ROOM NAME=Bed1 TYPE=BEDROOM X=[0,1] Y=[0,1]
ROOM NAME=Bed2 TYPE=BEDROOM X=[1,2] Y=[0,1]
```

The [two-storey example](../../examples/two-storey/) has this roof. Its defaults are listed under [Defaults](../defaults/#roofs).

`plandl check` rejects a second `ROOF` on a storey (`DUPLICATE_ROOF`), a pitch or overhang out of range (`ROOF_PITCH_RANGE`, `ROOF_OVERHANG_RANGE`), a wall in `GABLES` that is not along an eave (`ROOF_GABLE_NOT_EAVE`, which lists the walls that are), and two gables meeting at a corner (`ROOF_GABLES_ADJACENT`). It warns when a `ROOF` is on a storey that the storey above covers completely (`ROOF_NOTHING_TO_COVER`). `plandl orient` turns `DOWN` and the sides in `GABLES` with the plan.

## Wall defaults and bearing lines

```plandl
DEFAULT INNER_THICKNESS=100mm BEARING_THICKNESS=250mm OUTER_THICKNESS=400mm
BEARING X=[2,4]
BEARING Y=[1]
```

`DEFAULT` can override any of the three thicknesses and may appear once. Inner walls may be no thicker than bearing walls, and bearing walls no thicker than outer walls. `BEARING` marks complete vertical or horizontal grid lines; every wall on a marked line uses bearing thickness where applicable. With storeys, both apply to every storey, and `plandl check` warns when a bearing wall upstairs has no wall under it, and no column under its ends.

### Columns

```plandl
GRID LINES_X=[4m,8m] LINES_Y=[3m,6m]
BEARING X=[1]
ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[0,2]
COLUMN X=1 Y=1
COLUMN X=1 Y=0 WIDTH=300mm DEPTH=400mm
COLUMN X=1 Y=2 SHAPE=ROUND WIDTH=400mm
```

A `COLUMN` stands where grid line `X` crosses grid line `Y`, from its storey's floor to the ceiling. Both are indices, one column a line. It carries a bearing line, so at least one of the two must be in `BEARING`: otherwise it is the error `COLUMN_NOT_ON_BEARING_LINE`, which names both lines. So an open room can span a bearing line that has no wall on it, with columns under the beam. A grid line with a column on it counts as used.

It is `WIDTH` along X by `DEPTH` along Y, 250 mm square unless you write them, and `DEPTH` is `WIDTH` when left out. `SHAPE=ROUND` makes it round, `WIDTH` across, with no `DEPTH`.

A column stands on its grid lines as the walls do, on each axis by itself:

- On an outer edge, its outer face lines up with the outer face of an outer wall there. An outer edge is an outer wall of the house, also one towards a terrace, or the open side of a terrace. At an outside corner this goes for both axes.
- On any other line it is centred, as an inner wall is: in the middle of a room or a terrace, in an inner wall, and between two terraces.

Where a line is an outer edge on one side of the crossing and an inner wall, or nothing, on the other, the outer edge decides. The column's size does not change the rule. In a wall it is drawn as part of the wall, and one deeper than the outer wall stands out of it into the room as a pier, so the facade stays flat.

A column does not change a room's size or area: `AREA` and `INNER_DIMENSIONS` are measured between the walls. It does stand in the way. `plandl check` treats it as a wall for furniture (`FURNITURE_OVERLAP`), clearances and door landings (`CLEARANCE_BLOCKED`) and sliding leaves (`SLIDING_DOOR_BLOCKED`), and warns when it stands in a door, an opening or a window (`COLUMN_IN_OPENING`), in a stair (`COLUMN_IN_STAIR`) or outside every space (`COLUMN_OUTSIDE`). A 250 mm column stands 75 mm out of each side of a 100 mm wall, so a cabinet in the corner beside it starts at `OFFSET=75mm`. In an outer wall it is out of the way unless it is deeper than the wall.

A column may stand on a terrace, where it reaches up to the roof over it, if there is one. On the terrace's open edge it carries that roof [in place of posts](#covered-terraces). With storeys, write it under the `STOREY` it stands on. One upstairs needs a column, a bearing wall or an outer wall under it on the storey below (`COLUMN_NOT_STACKED`). Through a double-height room, write it on both storeys; the upper one stands in the `VOID`.

### Fireplaces, chimneys, and vent channels

```plandl
STOREY NAME=Ground
CHIMNEY WALL=Living_TOP OFFSET=1.6m WIDTH=1.2m
FIREPLACE WALL=Living_TOP OFFSET=1.6m WIDTH=1.2m PADDING=300mm
FIREPLACE WALL=Den_BOTTOM OFFSET=3.2m WIDTH=1.1m CORNER=END
FIREPLACE WALL=Studio_TOP OFFSET=950mm PADDING=450mm WIDTH=600mm DEPTH=450mm TYPE=FREESTANDING
VENT WALL=Bath_BOTTOM OFFSET=300mm WIDTH=300mm
```

An add-on. `CHIMNEY` and `VENT` are shafts in a wall: a chimney for a fireplace's smoke, a vent channel to draw stale air out of a kitchen, a bathroom or a WC. Each stands on `WALL`, `WIDTH` along it from `OFFSET` as furniture does, through the whole wall and `DEPTH` out from its inner face into the room, a chimney breast. Without `DEPTH` it stands out as far as it needs to be 400 mm deep with its wall (a chimney, round a 200 mm flue) or 250 mm (a vent, round a 150 mm flue): 300 mm out of a 100 mm inner wall, not at all out of a 400 mm outer wall. `WIDTH` is at least that size too, or it is `INVALID_PARAMETER`. A shaft has no `NAME`.

Written under a `STOREY`, a shaft rises from its floor through every storey above that stands over it, and out of the roof over the last; write it once, on the lowest storey it starts from. It is drawn on each of those storeys as a hatched block in the wall, with its flue, and nothing there may use its place. `plandl check` treats it as it does a column: furniture on it is `FURNITURE_OVERLAP`, a door, opening or window in it, or a leaf swinging into it, `SHAFT_IN_OPENING`, a stair through it `SHAFT_IN_STAIR`, and in a clearance it is `CLEARANCE_BLOCKED`, each with the `OFFSET` that clears it.

`FIREPLACE` is furniture: against its wall, its fire in the middle of its front, 500 mm deep. `CORNER=START|END` stands it in the corner at that end of its wall, its front cut across the corner, as deep as it is wide unless `DEPTH` says. `TYPE=FREESTANDING` is a metal stove on legs, 300 mm off its wall unless `PADDING` says, its flue pipe rising from its top and running back into the wall. Each keeps 900 mm clear in front (`CLEARANCE=` changes it): the hearth, fireproof floor 500 mm deep and 150 mm past each side, drawn in front of it, and room beyond so nothing that burns stands near the fire.

A fireplace's flue joins the `CHIMNEY` behind it, on its storey or rising from one below: behind the middle of a fireplace or a stove, behind the corner of a corner fireplace. One indoors without one is `FIREPLACE_NO_CHIMNEY`, which writes the `CHIMNEY` line to add. A fireplace may stand in front of its chimney's breast, or into it, and the fireplaces of several storeys may share one chimney.

Above the roof a chimney's stack rises 900 mm above where it leaves the roof, and 600 mm above any roof within 3 m of it, whichever is higher (NFPA 211's 3-2-10 rule); a vent's rises 500 mm. A chimney low on a slope, or beside the wall of a higher storey, needs a tall stack: one more than 4.5 times its least width, its wall counted, is `CHIMNEY_STACK_TALL` (Approved Document A), which says how high it must go and how wide it would have to be. Put chimneys near the ridge, in a wall down the middle of the house. In the **3D** view each chimney and vent rises through its storeys and out of the roof as a brick stack with a cap, a chimney's with a clay pot, and a click on a fireplace lights its fire, or puts it out.

The [fireplaces example](../../examples/fireplaces/) has all three kinds, and the [three-storey house](../../examples/three-storey-house/) a chimney and vent channels through all its floors.

## Inference

```plandl
GRID LINES_X=[+3m,+2m,+3m] LINES_Y=[+1m,+3m] INFER OUTER_DIMENSIONS=[8.7m,4.7m] OUTER_AREA=40.89sqm PERIMETER=26.8m
ROOM NAME=Bedroom TYPE=BEDROOM X=[1,3] Y=[1,2] INFER INNER_DIMENSIONS=[4.9m,2.9m] AREA=14.21sqm ACCESS=[Hall]
DOOR BETWEEN=[Hall,Bedroom] WIDTH=800mm INFER WALL=Bedroom_LEFT OFFSET=100mm HINGE=LEFT OPENING=INWARD CONNECTS=[Bedroom,Hall] SWINGS_INTO=Bedroom
BED WALL=Bedroom_BOTTOM OFFSET=1m WIDTH=1.6m INFER DEPTH=2000mm
```

Everything after `INFER` describes facts the compiler computes. You never have to write them: `plandl infer` rewrites the source with the current values, so the facts sit next to the line they describe. Normalized output always uses recomputed values.

The facts are:

| Line | Facts after `INFER` |
|---|---|
| `GRID` | `OUTER_DIMENSIONS`, `OUTER_AREA`, `PERIMETER`, and with storeys `TOTAL_AREA` (all storeys) |
| `STOREY` | `ELEVATION` (floor level above the first storey), `AREA` (net area of its rooms and stairs) |
| `ROOM`, `TERRACE` | `INNER_DIMENSIONS`, `AREA`, `ACCESS` (the spaces its doors and openings lead to); for a terrace, `INNER_DIMENSIONS` and `AREA` measure its [ground](#a-terraces-ground): past its grid lines where it faces the open, up to the house wall's outer face |
| `STAIR` | `INNER_DIMENSIONS`, `RISERS`, `RISER` (riser height), `GOING` (tread depth), `ACCESS` (on both storeys) |
| `VOID` | `INNER_DIMENSIONS`, `AREA` |
| `PLAN` | `OUTER_DIMENSIONS` (after the turn), `AREA` (the placed plan's net area, all storeys) |
| `DOOR`, `OPENING` | `CONNECTS`, `SWINGS_INTO`, and for `BETWEEN` also `WALL`, `OFFSET`, `HINGE`, `OPENING`, `SLIDE`, those the door has |
| furniture | `DEPTH`, when the standard depth is used |

A terrace has an `AREA` of its own, but it is not floor inside the building. The net area `plandl check` prints, a storey's `AREA` and `TOTAL_AREA` count only rooms and stairs.

`OUTER_DIMENSIONS` is the size of the house: the rectangle round the outer faces of its outer walls, on all storeys. Terraces and porches are not counted. `OUTER_AREA` and `PERIMETER` are that rectangle's area and the length round it. A plan with no outer walls, such as a terrace alone, is measured over its whole grid.

If you write a value after `INFER` yourself, `plandl check` compares it with the computed one and reports `INFER_MISMATCH` when they differ. Writing an expectation such as `INFER AREA=12sqm` on a bedroom is a cheap way to find out whether the plan is what you think it is. Resolved JSON uses millimetres and square millimetres.

## Windows, doors, and openings

### Between two spaces

```plandl
DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm
DOOR BETWEEN=[Hall,Bedroom] WIDTH=800mm AT=END
OPENING BETWEEN=[Kitchen,Dining] WIDTH=1.2m AT=CENTER
```

The usual way to write a door is to name the two spaces it connects. The compiler finds the wall they share and places the door there. `AT=START` (the default) puts it 100 mm from the corner at the low X or Y end of the shared stretch, `AT=END` at the other end, and `AT=CENTER` in the middle. A door is hinged on the corner side and swings into the second space, so listing the hall first makes doors open into the rooms. `OUTSIDE` names the exterior; `DOOR BETWEEN=[OUTSIDE,Hall]` is an entrance into the hall.

When the spaces share more than one wall, which is always the case with `OUTSIDE`, `SIDE` picks the side of the second space to use: `TOP`, `BOTTOM`, `LEFT`, `RIGHT`, or `DIAGONAL` for the diagonal of a [half room](#diagonal-walls). Without it, the longest shared stretch is used. `HINGE` and `OPENING` can still override the defaults, and [`LEAVES` and `TYPE`](#double-doors) make it a double, sliding or pocket door. If the spaces share no wall, or not enough of it for the width, `check` rejects the plan and lists what the room does border.

`plandl infer` writes the chosen `WALL`, `OFFSET`, `HINGE`, `OPENING` and `SLIDE` after `INFER` on the same line, those the door has.

### On a named wall

```plandl
WINDOW WALL=Bedroom_RIGHT OFFSET=1m WIDTH=2m CURTAINS=TRUE
DOOR WALL=Bedroom_LEFT OFFSET=3m WIDTH=0.8m HINGE=LEFT OPENING=INWARD
OPENING WALL=Living_LEFT OFFSET=1m WIDTH=3m
```

Windows are always written this way, and doors and openings can be when the exact position matters. All three use the same wall and offset coordinates as furniture. `HINGE` is `LEFT` or `RIGHT` as seen from inside the named room and defaults to `LEFT`, except beside a corner (below). `OPENING` is `INWARD` or `OUTWARD` relative to that room and defaults to `INWARD`.

A door on an inner wall generates a mirrored definition for the adjoining room. Its compass side, hinge, and swing are reversed, and its offset is recomputed from the adjoining room's inner wall face:

```plandl
DOOR WALL=Bedroom_LEFT OFFSET=1m WIDTH=0.8m HINGE=LEFT OPENING=INWARD
INFER DOOR WALL=Hall_RIGHT OFFSET=1m WIDTH=0.8m HINGE=RIGHT OPENING=OUTWARD
```

Resolved JSON includes both definitions. The generated one has `inferred: true` and identifies `inferredFrom`. Declare each door once, from either side, never from both. Leading `INFER` is accepted for complete opening definitions so generated source can be read without recursively creating another counterpart.

Windows belong in outer walls, the walls to the outside or to a terrace. Doors and openings are what connect rooms: every room needs one, and the plan needs a door to `OUTSIDE`.

### Door width and leaf

A door's `WIDTH` is the structural opening in the wall, between the outer edges of its frame. The frame takes 50 mm on each side, so the leaf is `WIDTH` − 100 mm wide, and it is 40 mm thick. That is a typical interior door set: an 826 mm leaf hangs in an opening about 926 mm wide, and leaves are 35–44 mm thick. A `DOOR ... WIDTH=900mm` has an 800 mm leaf.

The leaf hangs on the inner edge of one jamb and sweeps a quarter circle as wide as the leaf, on the side the door opens to. `plandl check` uses that circle for furniture in a door swing and for two doors swinging into each other, and the door's landing on that side is at least as deep as the leaf is wide. Drawings show both jambs, the leaf open at 90°, and the arc from its free end back to the other jamb. An `OPENING` has no frame or leaf: its `WIDTH` is all clear. Nor has a [garage door](#garages-and-garage-doors) (`TYPE=SECTIONAL`, `ROLLER`, or `TILT`), which opens overhead: its `WIDTH` is the clear way in. Between two rooms a door often stays open, so `plandl check` also warns when its open leaf stands in front of another doorway, within 600 mm and over more than half of it (`DOOR_BLOCKS_DOORWAY`), and says when the other `HINGE` clears it. A door to the outside or a terrace is shut behind you and does not count.

A door beside a corner hangs from the corner's side, so that open, its leaf folds back flat against the wall there instead of sticking out into the room. Without `HINGE`, a door whose handle would come within 500 mm of a wall on the side it opens to is hung from that side, when its leaf swings clear of everything there; a door in the middle of its wall keeps `LEFT`, or for `BETWEEN` the end it is placed at. A `HINGE` written the other way gets a warning (`DOOR_HINGE_SIDE`) that gives the side to write.

### Double doors

```plandl
DOOR BETWEEN=[Hall,Living] WIDTH=1.5m AT=CENTER LEAVES=2
```

`LEAVES=2` is a double door: a pair of leaves, one hinged on each jamb, that meet in the middle. Each is half the width of a single leaf, so each sweeps its own, smaller quarter circle: the pair above has two 700 mm leaves. `OPENING` swings both the same way, and a pair takes no `HINGE`. Ready-made pairs are 1.2–1.7 m wide. In the [3D view](../3d-view/) the two leaves open and shut together.

### Sliding and pocket doors

```plandl
DOOR BETWEEN=[Hall,Bath] WIDTH=800mm TYPE=POCKET SLIDE=END
DOOR BETWEEN=[Hall,Pantry] WIDTH=900mm TYPE=SLIDING
DOOR BETWEEN=[Hall,Dining] WIDTH=1.6m AT=CENTER TYPE=SLIDING LEAVES=2
```

`TYPE=SLIDING` hangs its leaf on the face of the wall and slides it along; `TYPE=POCKET` slides it into the wall. Neither swings, so neither takes `HINGE`, and no floor is swept. They need wall instead: the leaf is as wide as the opening (`WIDTH`), so it laps the frame by 50 mm each side, and open it needs as much free wall beside the opening.

- `SLIDE=START|END` is the end of the wall the leaf slides toward to open: `START` the low X or Y end, where `OFFSET` is 0, `END` the high one. Both rooms name the same end. Without it, the door slides toward the end with more free wall, and `plandl infer` writes which.
- `OPENING=INWARD|OUTWARD` on a `SLIDING` door is the side of the wall its leaf hangs on: `INWARD`, the default, in the named room, or in the second space of `BETWEEN`. A `POCKET` door is inside the wall and takes no `OPENING`.
- `LEAVES=2` is a pair that parts in the middle, each leaf half as wide and sliding to its own side, so it needs half as much wall on each side and takes no `SLIDE`.

A drawing shows a sliding leaf open, along the wall, with the place it shuts over dashed across the opening, and a pocket leaf half out of the white slot it slides into; an arrow shows the way each opens. `plandl check` warns when the free wall is too short before the wall ends, another wall meets it, or another door, opening or window (`SLIDING_DOOR_NO_WALL`), when furniture stands or hangs within 60 mm of the wall where a sliding leaf runs (`SLIDING_DOOR_BLOCKED`), and when a pocket is cut into a wall thinner than 100 mm (`POCKET_WALL_TOO_THIN`) or into a bearing or outer wall (`POCKET_IN_BEARING_WALL`). It also warns about what is fixed to the wall a pocket is in, on either side: a basin, toilet, bidet, shower or bath with its pipes there, or a wall cabinet, hood or row of hooks screwed to it (`POCKET_WALL_FIXTURE`). Furniture may stand against that wall, and a mirror may hang on it. The 800 mm landing on each side stays, as for any door.

### Tall windows

```plandl
WINDOW WALL=Living_RIGHT OFFSET=2600mm WIDTH=2000mm TALL=TRUE
```

A window is fixed glass: nobody goes through it, and whatever opens is a `DOOR`. (A plan does not say which windows have a sash to open for air, so `check` still keeps a `COOKTOP` out from under every window.) `TALL=TRUE` takes its glass down to the floor, and a tall window keeps the usual head, level with the doors, and loses its sill and the wall under it. `TALL=CEILING` takes the glass up to the ceiling as well, 2.75 m in a 3 m storey, so the glass goes on over a [door set into it](#doors-in-windows). Drawings show a tall window in the blue of the other windows, with the gap through the wall white between grey jamb lines, and tell it apart in two ways: there are no sill lines on the wall faces, its glass is drawn doubled in the middle of the wall, and a thin grey threshold runs across the opening just inside the outer face, where the floor runs out to the outside.

Nothing stands under a tall window, so its 600 mm [clearance](#clearances) is kept free of all furniture, not only of a wardrobe or a fridge: a sofa or a desk stands 600 mm back from the glass. If a sofa may stand against it, write `CLEARANCE=0` on the window. A window lets in light, but it is not a way in or out: a way onto a garden or a balcony is a `DOOR`. In the [3D view](../3d-view/) the sun reaches further into the room through a tall window, and above the first storey one with no floor outside it, terrace or room, has a glass guard across it outside, as high as a balcony's.

### Glass doors

```plandl
DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=1m GLASS=TRUE
DOOR BETWEEN=[Hall,Living] WIDTH=1.5m AT=CENTER LEAVES=2 GLASS=TRUE
DOOR BETWEEN=[Hall,Study] WIDTH=900mm TYPE=POCKET GLASS=TRUE
```

`GLASS=TRUE` makes a door's leaves glass, a pane in a frame: an entrance, a patio door, or a door between two rooms. It goes on a hinged, double, sliding or pocket door, not on a garage door, and changes nothing else about the door: its width, its swing and its landings are the same.

A glass door in an outer wall, to the outside or to a terrace, lets in daylight, so a living room, kitchen, dining room, bedroom or study with one needs no window (`NO_WINDOW`). One between two rooms does not count. Drawings show the leaves and their swing in the window blue, where an ordinary door's are green. In the [3D view](../3d-view/) you see through them and the sun shines through them.

Above the first storey, a door to `OUTSIDE` with no floor outside it has a guard across it, and is no way in or out: a Juliet balcony. The guard stands outside, so the door opens inward; `OPENING=OUTWARD` there is `DOOR_OVER_DROP`. With a `TERRACE` outside it, it is the door to a balcony.

### Doors in windows

```plandl
WINDOW WALL=Hall_BOTTOM OFFSET=400mm WIDTH=2.4m TALL=CEILING
DOOR WALL=Hall_BOTTOM OFFSET=1.1m WIDTH=1m GLASS=TRUE

WINDOW WALL=Study_TOP OFFSET=500mm WIDTH=2.3m
DOOR WALL=Study_TOP OFFSET=500mm WIDTH=900mm GLASS=TRUE
```

A `DOOR` that lies wholly inside a `WINDOW` on the same wall is set into it. Write both lines, each with its own `OFFSET` and `WIDTH`; there is no other keyword. The window's glass goes on beside the door, on one side or both, and over it when the window is higher than the door, which is `TALL=CEILING`:

- `TALL=CEILING` with a door in it is a glass wall: here 700 mm of glass on each side of the entrance and 650 mm over it.
- `TALL=TRUE` is as high as the doors, so the glass is only beside the door.
- A window with a sill keeps its sill and the wall under it beside the door: a balcony door with a window next to it.

The door may be glass or solid, and hinged, double or sliding. A sliding leaf needs no free wall there: it runs along the glass, in the frame of a tall window that reaches as far as it slides. A `POCKET` door has no wall to slide into, so it cannot be set into a window. One window may hold several doors. The door keeps its landings and its swing, and the window keeps its 600 mm only in front of the glass beside the door. A door that sticks out of the window is `OPENINGS_OVERLAP`, and the message gives the `OFFSET` or the `WIDTH` that fits it in.

### French windows

French windows are glass doors: `DOOR ... LEAVES=2 GLASS=TRUE`, in a `WINDOW` of their own width when they have `CURTAINS`. Older plans wrote them as a window that opens, `WINDOW ... TALL=TRUE OPENING=INWARD|OUTWARD`, with `LEAVES=1|2` and `HINGE=LEFT|RIGHT`. Those plans still check, draw and open in 3D as they did, but nobody can walk through a window, so `plandl check` warns with `FRENCH_WINDOW_REPLACED` and gives the lines to write instead:

```plandl
# Before
WINDOW WALL=Living_TOP OFFSET=4.2m WIDTH=2m TALL=TRUE OPENING=INWARD CURTAINS=TRUE
# Now
WINDOW WALL=Living_TOP OFFSET=4.2m WIDTH=2m TALL=TRUE CURTAINS=TRUE
DOOR WALL=Living_TOP OFFSET=4.2m WIDTH=2m LEAVES=2 GLASS=TRUE
```

The door connects the room to the terrace or the garden, so it also keeps an 800 mm landing on each side.

### Curtains

`CURTAINS=TRUE` on a `WINDOW` hangs curtains in front of it. They take floor like furniture: 150 mm out from the inner wall face, and 200 mm past each side of the window so they can be drawn clear of the glass, as far as the wall goes. Furniture may not stand there (`CURTAINS_BLOCKED`), so a desk or a counter under a curtained window needs `PADDING=150mm` or more. Drawings show the curtains drawn open: the track along the wall across the window, and the fabric gathered in a zigzag at each side. The [3D view](../3d-view/) hangs them from a rod over the window, down to the floor.

## Furniture

The furniture commands are `BED`, `DESK`, `CABINET`, `WALL_CABINET`, `SINK`, `FRIDGE`, `OVEN`, `COOKTOP`, `HOOD`, `MIRROR`, `SOFA`, `ARMCHAIR`, `TV_STAND`, `TABLE`, `ISLAND`, `TOILET`, `BIDET`, `SHOWER`, `BATHTUB`, `WARDROBE`, `HOOKS`, `SHOE_BENCH`, `WASHER`, `DISHWASHER`, `LOUNGER`, `CAR`, `BENCH`, `HEATER`, and `BARBECUE`; a [plot spec](#plot-specs) adds `TREE`, `BUSH`, and `FLOWERS`, and its `CARPORT` and `POOL` hold a car and a pool. Their standard depths and typical widths are listed in the [guide](../../guide.txt) and on the [Defaults](../defaults/) page.

```plandl
BED WALL=Bedroom_BOTTOM OFFSET=1m PADDING=50mm WIDTH=1.8m
```

`WALL` combines a room name with `TOP`, `BOTTOM`, `LEFT`, or `RIGHT`, the room's sides as drawn (furniture never stands on a [diagonal](#diagonal-walls)). They are not compass directions: a plan can be turned to suit its site, and the wall names stay the same. `OFFSET` runs along the inner wall face from its lowest X or Y coordinate. `PADDING` is the gap from that face and defaults to zero. `WIDTH` runs along the wall; optional `DEPTH` extends into the room and otherwise uses the furniture type's standard depth. In a compound room a piece may stand across into the other members, since no wall divides them: it must stay on the compound's floor, not on its wall's member. `SOFA WALL=Living_BOTTOM PADDING=3.6m` can hang on the far wall of an open kitchen merged into the living room and stand in the living room, facing a TV on `Living_TOP`.

A compound's wall steps where one member's wall gives way to another's: `Living_BOTTOM` runs along the hall wall under the living room, then along the kitchen's far wall under an open kitchen. Each such stretch is a wall segment, and `OFFSET` counts along the segments one after another. A piece placed on one segment may run on past its end, across the step, if all of it stays on the compound's floor; its `OFFSET` and `PADDING` count on the segment it starts on. So a sofa with its back to the hall wall can run on across the opening into the kitchen, centred under a TV on `Living_TOP`.

Outside such a step, furniture must fit on one wall segment and within the room perpendicular to the wall. `OFFSET` starts at the inside corner, not at the grid line: a room between grid lines X=0 and X=4m has inner faces at 50 mm and 3950 mm, so its top and bottom walls are 3.9 m long. Items on perpendicular walls meet in the corner, and a door's leaf sweeps a quarter circle as wide as the leaf (`WIDTH` − 100 mm, see [Door width and leaf](#door-width-and-leaf)), so keep furniture clear of both; `plandl check` reports overlaps and furniture in door swings.

A bed's nightstands are part of the bed. `NIGHTSTANDS=START`, `END`, or `BOTH` puts a 450 mm wide, 400 mm deep nightstand against the wall beside the headboard. `START` is the end at the lowest X or Y coordinate. `OFFSET` and `WIDTH` stay the bed's own, so the nightstands stand on the wall beyond them. They must fit on that wall, and `plandl check` counts them for overlaps and door swings.

```plandl
BED WALL=Bedroom_TOP OFFSET=1m WIDTH=1.6m NIGHTSTANDS=BOTH
SOFA WALL=Living_TOP OFFSET=0 WIDTH=2.8m CORNER=START
SOFA WALL=Living_BOTTOM OFFSET=0 WIDTH=2.6m CHAISE=END RETURN=1.7m
ARMCHAIR WALL=Living_RIGHT OFFSET=1m WIDTH=850mm
TV_STAND WALL=Living_LEFT OFFSET=1.2m WIDTH=1.6m
LOUNGER WALL=Patio_TOP OFFSET=500mm WIDTH=700mm
```

A `TABLE`'s `WIDTH` × `DEPTH` is its top, and chairs are drawn round it. `CHAIRS` lists the sides they stand on: `FRONT` (away from the wall), `BACK` (toward it), `START`, and `END`, or `[]` for none. Without it, chairs stand on the front and back, one per 650 mm of `WIDTH`, and at both ends of a table 700 mm or more deep. Leave `BACK` out to push a table against its wall, or leave out an end as well to put it in a corner:

```plandl
TABLE WALL=Kitchen_TOP OFFSET=1m WIDTH=1.2m CHAIRS=[FRONT,START,END]
TABLE WALL=Dining_TOP OFFSET=0 WIDTH=1.2m DEPTH=800mm CHAIRS=[FRONT,END]
```

`SHAPE=ROUND` makes the top round, `WIDTH` across. A round table is as deep as it is wide, so leave `DEPTH` out: a different `DEPTH` is an error that points you to `SHAPE=OVAL`. An oval is drawn as a stadium, two semicircles `DEPTH` across joined by straight sides, the shape an extending round table takes with its leaf in. Its `WIDTH` runs along the wall and must be longer than its `DEPTH`, which is 1000 mm unless you write it; to turn an oval the other way, stand it on a wall at right angles.

```plandl
TABLE WALL=Dining_TOP OFFSET=1.5m PADDING=1.1m WIDTH=1000mm SHAPE=ROUND
TABLE WALL=Dining_LEFT OFFSET=1.2m PADDING=1.1m WIDTH=1800mm SHAPE=OVAL
TABLE WALL=Nook_BOTTOM OFFSET=1.7m WIDTH=900mm SHAPE=ROUND CHAIRS=[FRONT,START,END]
```

Chairs stand round a round or oval top, facing its middle, one per 650 mm of its edge. With chairs all round, a round table has one facing its front, and an oval one at each end; an oval always seats an even number, so a 900–1000 mm round table seats 4 and a 1600–1800 × 900–1000 mm oval seats 6. `CHAIRS` names sides here too: each side is the quarter of the edge that faces that way, along with an oval's straight side, and the chairs are spread evenly over the sides you name. Leave `BACK` out to push a round table against its wall, as in the nook above. The [table shapes example](../../examples/table-shapes/) shows a rectangular, a round, and an oval table, and a round one against its wall.

`TYPE=COFFEE` makes a coffee table: a low table for a sofa, 420 mm high in the 3D view where other tables are 750 mm. It has no chairs, so naming a side in `CHAIRS` is an error (`CHAIRS=[]` is allowed, and says the same thing again). It is 600 mm deep unless you write `DEPTH`, and an oval one is too; a round one is as deep as it is wide. Make it about two-thirds as long as the sofa and place it from the sofa's wall: `PADDING` is the sofa's `PADDING` and `DEPTH`, and 300 to 450 mm more for your knees.

```plandl
SOFA WALL=Living_TOP OFFSET=1m WIDTH=2.2m
TABLE WALL=Living_TOP OFFSET=1.4m PADDING=1.3m WIDTH=1.4m TYPE=COFFEE
TABLE WALL=Den_TOP OFFSET=1.7m PADDING=1.3m WIDTH=750mm TYPE=COFFEE SHAPE=ROUND
```

A table with `CHAIRS=[]` and no `TYPE` stays at its ordinary height, for a worktable or a console nobody sits at. The [living room example](../../examples/living-room-furniture/) has a rectangular, a round, and an oval coffee table, and the [Defaults](../defaults/#coffee-tables) page has their sizes and sources.

`DESK ... TYPE=VANITY` is a vanity desk, also called a dressing table: a small desk with an oval mirror on it, for make-up, in a bedroom or a dressing room. The one line is the desk, its mirror and its chair. It is 450 mm deep unless you write `DEPTH`; make it 800 to 1200 mm wide. The mirror stands in the middle of the desk's back, facing the chair. It is 400 mm wide, at most 60% of the desk's width, and runs from 900 to 1450 mm up. Drawings show it as a pane of hatched glass on the desk, and the [3D view](../3d-view/) reflects the room in it.

```plandl
BED WALL=Bedroom_TOP OFFSET=600mm WIDTH=1.6m NIGHTSTANDS=BOTH
DESK WALL=Bedroom_TOP OFFSET=3.2m WIDTH=1m TYPE=VANITY
```

The mirror is part of the desk, so `plandl check` treats it as one:

- A [`MIRROR`](#mirrors) on the wall behind the desk's own is hidden by it: `FURNITURE_OVERLAP`, which says to remove the `MIRROR` line.
- A plain desk may stand under a window, but this mirror rises above the sill. Within 300 mm of the window's wall it covers part of the glass: `HANGS_OVER_WINDOW`, with the `OFFSET`s that move it clear. Stand the desk beside the window instead.
- With `PADDING` the desk stands free of its wall, and the mirror stands on it all the same.
- The chair keeps 900 mm in front, as at any desk. On a terrace the desk is `MISPLACED_FIXTURE`, as a `MIRROR` is.

In a bathroom, "vanity" means something else, a basin in a cabinet: write that as a `SINK`, set into a `CABINET` if you like. The [bedroom example](../../examples/bedroom-furniture/) has a vanity desk beside a double bed, and the [Defaults](../defaults/#vanity-desks) page has the sizes and their sources.

An `ISLAND` is a freestanding kitchen counter, placed from a wall with `PADDING` like any piece; its `WIDTH` × `DEPTH` is the worktop. `STOOLS=FRONT` or `STOOLS=BACK` seats counter stools along that long side, `FRONT` away from the island's wall and `BACK` toward it, one per 600 mm of `WIDTH`. `SEATS=n` sets how many; `check` warns `ISLAND_TOO_MANY_STOOLS` when they need more than 600 mm each. `STOOLS` names a side, like a table's `CHAIRS`, and the count follows from the length, so `SEATS` is only needed to seat fewer. On the stools' side the worktop overhangs the base by 300 mm for knees, so the island is at least 600 mm deep (`ISLAND_TOO_SHALLOW`); the default 900 mm leaves a standard 600 mm base. That side keeps 1100 mm of floor clear instead of the 1000 mm work aisle, so people can walk past behind the stools. Seat the side away from the kitchen run, where nobody cooks:

```plandl
ISLAND WALL=Kitchen_LEFT OFFSET=1.5m PADDING=1.6m WIDTH=1.8m STOOLS=FRONT
ISLAND WALL=Kitchen_LEFT OFFSET=1.5m PADDING=1.6m WIDTH=2.4m STOOLS=FRONT SEATS=3
```

The sizes follow the NKBA kitchen planning guidelines: 24 in (600 mm) of counter a seat, 15 in (380 mm) of knee space at a 36 in counter, and 44 in (about 1100 mm) from the counter to anything behind a seated diner where people walk past. Kitchen makers overhang a breakfast bar 250–300 mm. The stools are counter stools, seats 650 mm high at the 900 mm worktop, and the 3D view and walk mode treat them as pieces of their own, like a table's chairs.

`CORNER=START` or `CORNER=END` makes a sofa L-shaped. `WIDTH` is its whole length on the wall, `DEPTH` is the seat, and at that end a second seated side reaches `RETURN` from the wall (1700 mm by default). Put that end in the room's corner and the sofa uses both walls. `CHAISE=START` or `CHAISE=END` adds a chaise longue at that end instead, with `RETURN` 1600 mm by default. `ARMCHAIR` is a single seat. `TV_STAND` is a low cabinet, 450 mm deep by default, drawn with the screen along its back; it is low enough to stand under a window, and keeps a 1.2 m viewing zone free in front of it, so a sofa facing it sits about 2 to 3 m from the screen. Furniture faces away from its wall, so a sofa faces the TV when it is on the opposite wall, or on the same side with `PADDING` so it stands free in the room. `LOUNGER` is a sun lounger for a terrace, drawn with its backrest against the wall.

A plain `SHOWER` is a tray with its door along the front. Four other enclosures, the common shapes in bathroom catalogues, are written like a corner sofa, with the shape set to the end it belongs at:

```plandl
SHOWER WALL=Bathroom_TOP OFFSET=0 WIDTH=900mm QUADRANT=START
SHOWER WALL=Ensuite_RIGHT OFFSET=1.1m WIDTH=1200mm DEPTH=800mm QUADRANT=END
SHOWER WALL=ShowerRoom_TOP OFFSET=0 WIDTH=900mm PENTAGON=START
SHOWER WALL=Cloakroom_LEFT OFFSET=0 WIDTH=800mm DEPTH=800mm CORNER=START
SHOWER WALL=Bathroom_BOTTOM OFFSET=0 WIDTH=1400mm WALK_IN=END
```

`QUADRANT` has a curved sliding door, `PENTAGON` a door on the diagonal, and `CORNER` two sliding doors that meet at the outer corner. All three stand in a room corner and are entered across it, so the end you name must be in the corner: `OFFSET=0` for `START`, or the wall's length minus `WIDTH` for `END`, with no `PADDING`. `plandl check` warns `SHOWER_NOT_IN_CORNER` otherwise, and says which `OFFSET` puts it there. `WIDTH` × `DEPTH` is the tray; `DEPTH` defaults to 900 mm, so write it for an 800 mm or an offset tray. `WALK_IN` has a fixed glass screen along its front and the open entry at the end you name. A shaped shower needs less free floor than a plain one: only the space in front of its entry (see [Clearances](#clearances)).

A `CAR` is a car seen from above, parked nose to its wall: `WIDTH` is its width across, without mirrors (1800 mm for a family car), and `DEPTH` its length, 4700 mm unless you write it. It drives in from the side away from its wall, so it keeps no clearance there. It keeps 700 mm beside its doors on both long sides and 700 mm across its nose, so stand it off its wall with `PADDING`; `check` gives the distance. A car belongs in a [garage](#garages-and-garage-doors); a plot's [carport](#carports) parks its own.

```plandl
CAR WALL=Carport_TOP OFFSET=1m PADDING=700mm WIDTH=1800mm
CAR WALL=Carport_LEFT OFFSET=1m PADDING=700mm WIDTH=1750mm DEPTH=4.2m
```

A `WARDROBE` is 700 mm deep unless `DEPTH` says otherwise, and never less than 600 mm: `plandl check` warns `WARDROBE_TOO_SHALLOW` below that. A wardrobe near the end of its wall should run right to the side wall: `plandl check` warns `WARDROBE_WALL_GAP` when an end stops less than 150 mm short of it, a slot too narrow to use.

`HOOKS` is a row of coat hooks on a board, hung on the wall with the hooks 1.6 m up. Its `DEPTH`, 100 mm, is only the board and the hooks, and it keeps 700 mm in front for the coats, which hang about 300 mm out, and for someone taking one. `SHOE_BENCH` is a bench to sit on while you put your shoes on, a seat 450 mm high over open shoe shelves, 350 mm deep. A `SHOE_BENCH` or a `BENCH` may stand under `HOOKS` on the same wall, in each other's clearance, the usual layout of a hall; any other piece under the hooks overlaps them, and hooks keep clear of a window like tall furniture:

```plandl
# Inside the front door: coat hooks over a shoe bench.
HOOKS WALL=Hall_RIGHT OFFSET=1.1m WIDTH=1m
SHOE_BENCH WALL=Hall_RIGHT OFFSET=1.1m WIDTH=1m
```

### Sinks and cooktops in a worktop

A `COOKTOP` is a hob: a glass top with its cooking zones and no oven. An `OVEN` is a cooker, an oven with its hob on top; where the same open space also has a `COOKTOP`, the oven is a built-in one, with a plain worktop over it. A `KITCHEN` needs either.

A `SINK` or a `COOKTOP` that lies wholly inside a `CABINET` or an `ISLAND`, written on the same wall, is set into its worktop. There is nothing more to write: the two do not overlap, and the base units are drawn as one plain worktop with the sink and the cooktop let into it.

```plandl
CABINET WALL=Kitchen_TOP OFFSET=0mm WIDTH=3.2m
SINK WALL=Kitchen_TOP OFFSET=300mm WIDTH=800mm
COOKTOP WALL=Kitchen_TOP OFFSET=2m WIDTH=600mm
ISLAND WALL=Kitchen_TOP OFFSET=500mm PADDING=1.6m WIDTH=2.4m STOOLS=FRONT
COOKTOP WALL=Kitchen_TOP OFFSET=1.4m PADDING=1.6m WIDTH=600mm
```

- In an island, give the piece the island's wall and its `PADDING`, or a little more to move it across the worktop. It is used from the side away from the `STOOLS`; in an island with none, from the long side it is nearer to.
- The floor in front of the unit serves it, so it adds no clearance of its own, unless the unit keeps less (`CLEARANCE=0`).
- On its own, beside other units, a `SINK` or a `COOKTOP` is a 600 mm deep base unit, as before.
- One that reaches out of the worktop, or overlaps another in it, is `FURNITURE_OVERLAP`, and the message gives the `OFFSET` and `PADDING` that set it in.

A cooktop needs worktop beside it to put hot pans down on: `plandl check` asks at least 300 mm on one side and 380 mm on the other, and 230 mm behind its glass on an island (`COOKTOP_NO_LANDING`). Units that touch count as one worktop, also round the corner of an L, up to a sink, an oven, a tall unit or a wall. It also keeps a cooktop from under a window on its wall (`COOKTOP_UNDER_WINDOW`), where the sink goes better. The [kitchen furniture example](../../examples/kitchen-furniture/) has a cooktop and a sink in its run and a second sink in its island.

### Wall cabinets and hoods

`WALL_CABINET` is a run of kitchen wall units, the upper cabinets over the worktop, and `HOOD` is a chimney cooker hood over the hob of an `OVEN` or over a `COOKTOP`. Both are written like any other furniture, on the wall they hang on. Wall units are 350 mm deep and hang with their underside 1.45 m up, 550 mm over the 900 mm worktop, to 2.17 m: kitchen makers hang them 500–600 mm over the worktop, and the units are 300–350 mm deep (US wall cabinets are 12 in, 305 mm). A hood is 500 mm deep and 600–900 mm wide, at least as wide as the hob, with its canopy 1.55 m up, 650 mm over the hob, where hood makers ask 650–750 mm over a gas hob and 550–650 mm over an electric one; its chimney runs up to the ceiling.

They take no floor, so they keep no clearance of their own and hang over the base units, the sink and the oven below them without overlapping them or standing in their work aisle. Drawings show them dashed over the units below, as plans draw wall units:

```plandl
CABINET WALL=Kitchen_TOP OFFSET=0 WIDTH=1300mm DEPTH=650mm
OVEN WALL=Kitchen_TOP OFFSET=1300mm WIDTH=600mm DEPTH=650mm
SINK WALL=Kitchen_TOP OFFSET=1900mm WIDTH=1000mm DEPTH=650mm
# Over the worktop: wall units either side of a 900mm hood, centred on the oven.
WALL_CABINET WALL=Kitchen_TOP OFFSET=0 WIDTH=1150mm
HOOD WALL=Kitchen_TOP OFFSET=1150mm WIDTH=900mm
WALL_CABINET WALL=Kitchen_TOP OFFSET=2050mm WIDTH=850mm
```

`plandl check` still keeps them apart from what reaches up to them: they overlap tall furniture under them (a `FRIDGE`, a `WARDROBE`, `HOOKS`) and each other (`FURNITURE_OVERLAP`), and they block a door's landing and swing. A wall unit or a hood never hangs in front of a window on its wall (`HANGS_OVER_WINDOW`): stop the run at the window's edge. A hood hangs over the whole width of an `OVEN` on its wall (`HOOD_NOT_OVER_OVEN`), and the warning gives the `OFFSET` and `WIDTH` that centre it there. The [open-plan example](../../examples/open-plan/) has both.

### Mirrors

`MIRROR` is a mirror on the wall, written like any other furniture on the wall it hangs on. It is 25 mm deep with its frame, and its glass runs from 1.15 m up to 1.95 m, 800 mm tall, so its middle is at about eye height and it shows a tall adult's face and a child's: bathroom mirrors hang with their bottom 1.1–1.2 m up. Give it about the basin's `WIDTH`. `TALL=TRUE` makes a full-length mirror, 0.3 m to 2 m up, which shows a standing person head to foot; make it 400–600 mm wide.

A mirror takes no floor and keeps no clearance, so it hangs over a basin (`SINK`), a `CABINET` or a `DESK` on the same wall without overlapping it (a `DESK TYPE=VANITY` has its own), and stands in no one's way: a mirror in the clearance in front of a bath or a bed is no obstacle. A full-length mirror comes down almost to the floor, so nothing may stand in front of it, and every mirror overlaps tall furniture and other pieces hung on the wall (`FURNITURE_OVERLAP`). Drawings show a mirror as a thin pane of hatched glass on the wall, dashed where it hangs over the pieces under it, and solid at full length:

```plandl
SINK WALL=Bathroom_LEFT OFFSET=200mm WIDTH=600mm DEPTH=450mm
# Over the basin, as wide as it.
MIRROR WALL=Bathroom_LEFT OFFSET=200mm WIDTH=600mm
# A full-length mirror in the bedroom, facing the bed.
MIRROR WALL=Bedroom_LEFT OFFSET=2.5m WIDTH=500mm TALL=TRUE
```

`plandl check` keeps a mirror off a window and a doorway on its wall: in front of a window it is `HANGS_OVER_WINDOW`, across a door or an opening `HANGS_OVER_DOOR`, and the warning gives the `OFFSET`s that move it clear on either side. A mirror hangs indoors: on a terrace it is `MISPLACED_FIXTURE`. It goes in any room; no room type needs one. The [3D view](../3d-view/) shows its glass reflecting the room while you walk, and the [three-bedroom house](../../examples/three-bedroom-house/) has one over each basin and a full-length one in the main bedroom.

### Corner baths

```plandl
BATHTUB WALL=Bathroom_TOP OFFSET=0 WIDTH=1.4m QUADRANT=START
BATHTUB WALL=Ensuite_TOP OFFSET=800mm WIDTH=1.5m DEPTH=1m PENTAGON=END
```

A plain `BATHTUB` is a rectangle with its long side on its wall. A corner bath is named as a corner [shower](#furniture) is: `QUADRANT` has a curved front, `PENTAGON` a straight one across the corner, and the end you give, `START` or `END`, is the one in the room's corner. So write `OFFSET=0` for `START`, or the wall's length minus `WIDTH` for `END`, with no `PADDING`; `plandl check` gives the `OFFSET` otherwise (`BATH_NOT_IN_CORNER`).

`WIDTH` × `DEPTH` is the rectangle round the bath, and `DEPTH` is `WIDTH` unless you write it, which makes a symmetric bath, usually 1.2–1.5 m along each wall. Write `DEPTH` for an offset one, about 1.5 × 1 m. The wall it is on and the end in the corner make it left- or right-handed. It keeps a 700 × 700 mm square free in front of the middle of its front, turned to face it.

### Toilets

`TOILET` is a seated toilet by default: a pedestal pan with its seat and its cistern against the wall. `TYPE=SQUAT` makes it a squat pan, the Asian or Turkish toilet common across East, South and Southeast Asia, the Middle East and parts of Europe: set in the floor with its hooded end toward the wall, a ridged footrest on each side and a flush cistern high on the wall behind it. `TYPE=SEATED` may be written too. Either one is the `TOILET` a `WC` needs, and goes only in a wet room (`MISPLACED_FIXTURE` elsewhere).

```plandl
# A squat pan about 450mm wide, centred in an 800mm-wide WC.
TOILET WALL=WC_TOP OFFSET=175mm WIDTH=450mm TYPE=SQUAT
```

A wall-hung toilet is a `TOILET` too. Its cistern and flush button are in a box that stands out from the wall; with a 540 mm pan that takes about 690 mm, so the standard 700 mm has room for it. Count the box in a `DEPTH` you write.

A squat toilet takes the same 700 mm from its wall as a seated one: the pan, 530–630 mm long, and the drain and flush pipe behind it. Its clearance is the room to squat: 800 mm wide, centred on the pan, from the wall to 500 mm in front of it, 1.2 m deep in all, for knees and elbows beside the pan and heels past its open end. A side wall nearer than 175 mm to a 450 mm pan is `CLEARANCE_INTO_WALL`, and the warning gives the `OFFSET` that centres it. Drawings show the pan from above, its bowl under the hood and the two footrests, with the cistern dashed on the wall; the [3D view](../3d-view/) sets the white pan into the floor under the cistern. A wrong `TYPE` is an error that names the right one: `TYPE=TURKISH`, `ASIAN` or `INDIAN` asks for `TYPE=SQUAT`, `TYPE=WESTERN` for `TYPE=SEATED`. The sizes and their sources are on the [Defaults](../defaults/#squat-toilets) page.

### Bidets

`BIDET` is a ceramic bidet, usually beside the toilet, its tap on the ledge at the back and its rim 400 mm up. It stands on its own foot by default; `TYPE=WALL_HUNG` hangs it on its wall, 100 mm clear of the floor. `TYPE=FLOOR_STANDING` writes the default out.

```plandl
# A bidet on the floor and a toilet side by side, 260mm apart.
BIDET WALL=Bathroom_TOP OFFSET=1.83m WIDTH=360mm
TOILET WALL=Bathroom_TOP OFFSET=2.45m WIDTH=500mm
# In other bathrooms, one hung on the wall, and one on a box in line with a wall-hung toilet's.
BIDET WALL=Ensuite_LEFT OFFSET=1.2m WIDTH=360mm TYPE=WALL_HUNG
BIDET WALL=GuestBath_LEFT OFFSET=1.2m WIDTH=360mm TYPE=WALL_HUNG BOXED=TRUE
```

Both kinds are 350–370 mm wide. Without `DEPTH` a floor-standing one reaches 570 mm from its wall and a wall-hung one 540 mm, as makers' do.

A wall-hung toilet stands out from its wall, because the box behind it holds the cistern and the flush button. A bidet has neither, so it needs no box. `BOXED=TRUE` gives a wall-hung bidet one all the same, so that it lines up with the toilet beside it: 150 mm deep, 540 mm wide and 840 mm high, drawn behind the bidet. `DEPTH` then counts the box, and is 690 mm unless you write it; write the toilet's own `DEPTH` to bring their fronts level. Under 630 mm there is no room for the box and a bidet (`BIDET_TOO_SHALLOW`). Nothing may stand in the box, though a window may be over it.

Both are used alike, so both keep the same floor clear. A bidet is sat astride: it keeps 800 mm clear, centred on it, from its wall to 600 mm in front. A 360 mm bidet therefore stands at least 220 mm from a side wall (`CLEARANCE_INTO_WALL`) and from the toilet, basin or bath beside it (`CLEARANCE_BLOCKED`), and both warnings give the `OFFSET` that clears it. The floor in front of the bidet and in front of the toilet may overlap: one person uses both.

A wall-hung bidet takes its floor as one standing on it does: nothing stands under it, and a door may not swing into it. A bidet of either kind may go under a window, but not in front of a [tall](#tall-windows) one. It belongs in a wet room (`MISPLACED_FIXTURE` elsewhere), its pipes cannot run in a pocket door's wall (`POCKET_WALL_FIXTURE`), no room type needs one, and it does not count as the `TOILET` a `WC` needs. A toilet with a bidet seat is a `TOILET`.

Drawings show a bidet from above with its round front, its bowl and drain, and the tap behind them, where a toilet has its cistern. The rim hides the foot of one and the gap under the other, so the two kinds look the same; the SVG marks a wall-hung one with `data-type="WALL_HUNG"`. A boxed one has its box behind it, wider than the bidet. The [3D view](../3d-view/) shows one on its foot and the other clear of the floor. A wrong `TYPE` is an error that names the right one: `TYPE=WALL_MOUNTED` or `HUNG` asks for `TYPE=WALL_HUNG`, `TYPE=PEDESTAL` or `BACK_TO_WALL` for `TYPE=FLOOR_STANDING`. The sizes and their sources are on the [Defaults](../defaults/#bidets) page.

## Clearances

Furniture is only usable with free floor next to it: an aisle to work at a counter, room to pull out a chair, space to walk round a bed. PlanDL calls that floor a **clearance**. Every piece of furniture, door, opening, and window has one, and `plandl check` keeps it free:

- No other furniture may stand in a clearance (`CLEARANCE_BLOCKED`).
- A clearance may not run into a wall (`CLEARANCE_INTO_WALL`): a kitchen counter needs 1 m of floor in front of it, not a wall at 800 mm.
- A clearance ends at a wall. What stands behind the wall, in the next room or outside, is not in it, except straight through a doorless `OPENING`.
- Clearances may overlap each other. One aisle serves the counters on both sides of a galley, and a bed's side and a wardrobe's front can share the same strip of floor.

Each furniture type has a standard clearance, measured from its footprint (for `TABLE` and `DESK`, from the top, so the chairs stand in it). The values are listed on the [Defaults](../defaults/#clearances) page: 1 m in front of kitchen units, 900 mm in front of a desk or a wardrobe, a 1.2 m viewing zone in front of a TV stand, and an activity space 800 mm wide and 600 mm deep in front of a toilet or a bidet. A straight shower or bath keeps 700 mm in front of it, and 700 mm of its width free, anywhere along it, is enough to step out: a basin may stand before the rest. In front of a sauna bench 600 mm of its length is enough, and the heater may stand before the rest, at its safety distance. Of the shaped showers, a `QUADRANT`, `PENTAGON` or `CORNER` one keeps only a 700 × 700 mm square in front of its corner door, turned to face it, and a `WALK_IN` one 700 mm in front of its opening, as wide as the opening. Kitchen units on perpendicular walls meet in the corner of an L and do not block each other; neither do two wardrobes, nor a bench under coat hooks. [Wall cabinets and hoods](#wall-cabinets-and-hoods) take no floor and may hang in any clearance but a door's landing.

Something narrow that only pokes into a clearance, no more than 300 mm wide and at least 700 mm away, is walked round, and `check` does not warn about it: a chair's corner at the end of a run of cabinets, a thin post behind a table. A `BARBECUE` and a `HEATER` keep their whole distance.

Where two sides that meet at a corner both have a clearance, the corner between them is clear too, so the free floor runs on round the item and you can walk round it. Past a corner, the distance is measured straight to the item: a chair 690 mm from the corner of a bed is clear of its 600 mm, wherever round the corner it stands:

- A dining `TABLE` keeps 1100 mm clear on every side its chairs stand on (see `CHAIRS` under [Furniture](#furniture)): 750 mm to pull a chair out and sit, and room to walk behind it. `check` warns when less than 900 mm is left, the least to edge past. A side without chairs keeps a 700 mm walkway, unless a wall is nearer than that: nobody walks between a table and a wall 300 mm away, so a side without chairs may stand against its wall (`PADDING` behind the table) or a side wall (the free wall beyond an end). If a table's chairs back onto a wall, `check` says which side to leave out of `CHAIRS`. The corners are clear as well. A `ROUND` or `OVAL` table keeps a ring of clear floor round its top instead, 1100 mm deep beside the sides with chairs and 700 mm beside the others, measured from the edge of the top. Like the corners of a rectangular table, the ring only runs on past the line of a side that keeps a clearance itself, so it stops level with the back of a round table pushed against its wall.
- A rectangular table's side without chairs may also be pushed against another piece, within 50 mm, such as the end of an island.
- A coffee table (`TABLE TYPE=COFFEE`) may stand in front of a `TV_STAND`, and in front of a `SOFA` or an `ARMCHAIR` at least 300 mm from it, close enough to reach and with room for your knees. A `TABLE` with `CHAIRS=[]` and no `TYPE` is checked the same way.
- An `ISLAND` keeps 1000 mm on both long sides, the work aisles, and 1100 mm from the worktop's edge on the side with `STOOLS`, room to sit and to walk past behind the stools. If that side runs into a wall or another piece, `check` gives the distance to move it, or suggests seating the other side.
- A `CAR` keeps 700 mm across its nose and 700 mm beside its doors, which is the middle of each long side, so the strips do not meet round its corners. In a plot's carport the posts count like walls: none may stand in those strips.
- A `BED` keeps 600 mm at the foot. A double bed (`WIDTH` 1300 mm or more) also keeps 600 mm along both sides and both foot corners, to walk round it and make it. A single bed keeps 600 mm along one side and the foot corner on that side; its other side may stand against a wall. The clear side is the freer one, so a single bed pushed into a corner is used from its open side, and 800 mm of its length free is enough to get in and out: a desk may stand beside the rest.

Doors and openings keep a landing 800 mm deep on each side that has a space. It is as wide as the opening, or for a hinged door as the way through between its jambs, `WIDTH` less 100 mm. On the side a door swings into, the landing is at least as deep as the leaf is wide, so it covers the whole swing of the leaf. A window keeps 600 mm in front of it free of tall furniture (`WARDROBE` and `FRIDGE`) and of `HOOKS`, whose coats would hang over it: a desk, a bed, a sofa, a TV stand, or a counter may stand under a window, a wardrobe may not. A [tall window](#tall-windows) reaches the floor, so nothing stands under it and its 600 mm are kept free of all furniture. A window with a [door set into it](#doors-in-windows) keeps them only in front of the glass beside the door.

`CLEARANCE` overrides the standard depth on every side the item has one, corners included (a table's sides with and without chairs alike), and `CLEARANCE=0` turns it off. Use it for a deliberate exception, and say why in a comment:

```plandl
# A walk-in dressing room: 700mm in front of the rail is enough.
WARDROBE WALL=Dressing_TOP OFFSET=200mm WIDTH=2400mm CLEARANCE=700mm
DOOR BETWEEN=[Hall,Bedroom] WIDTH=800mm CLEARANCE=1.2m
```

`plandl compile --clearances` shades every clearance (furniture amber, doors and openings green, windows blue), and the documentation viewers have a Clearances toggle. Resolved JSON lists each item's `clearance` as rectangles with the side they are on (`FRONT`, `BACK`, `START`, `END`, or a corner: `FRONT_START`, `FRONT_END`, `BACK_START`, `BACK_END`) and their depth.

## Plot specs

A building plan holds a building alone: its rooms, and its terraces, balconies and porches. The land it stands on is a file of its own, a plot spec: the plot's shape, its fence and gates, the paths across it, its trees, plants and garden furniture, and `BUILDING` lines, the places of the buildings, each named by its plan's hash. One plot spec can take one house today and another tomorrow: give its house a bigger plan and what is placed from it moves, the paths follow its door, and the gate moves to meet them.

```plandl
VERSION 1.0
PLOT NAME=Garden POINTS=[(0m,0m),(22m,0m),(22m,20m),(0m,23m)] BEYOND=NEIGHBOUR
FENCE EDGE=1 TYPE=OPEN BEYOND=ROAD
BUILDING NAME=House SIZE=[11m,8m] AT=(5m,6m) SURROUND=800mm HASH=6bnNvyRYCyuK5X2UWEuF4Nib2hRe9xPwX4Yk51Pvmeuq
BUILDING NAME=Shed SIZE=[3m,2.5m] FROM=House_TOP_RIGHT ANCHOR=BOTTOM_RIGHT AT=(0m,3m) ENTRANCE=LEFT
GATE NAME=Front EDGE=1
PATH NAME=Walk FROM=Front TO=House
PATH FROM=House TO=Shed WIDTH=1m
TREE AT=(4m,19m) WIDTH=5m TYPE=CONIFER
BUSH WALL=Walk_LEFT OFFSET=1m PADDING=300mm WIDTH=1m TYPE=FLOWERING
```

A plot spec starts with its `PLOT` line, after `VERSION`, and has no `GRID`: everything on it is placed in metres from the plot's origin, x to the right and y up. A plot's line in a building plan, or a building's in a plot spec, is an error that says which file it belongs in (`PLOT_LINE_IN_BUILDING`, `BUILDING_LINE_IN_PLOT`). A plot spec cannot be turned with [`plandl orient`](../tooling/): its corners are the land's.

### The plot and its fence

`POINTS` lists the plot's corners in order round it, each 0 or more: a polygon of any shape, at least three corners, with its edges meeting only at its corners (`INVALID_PLOT_SHAPE`). Its edges are numbered from the first corner: edge 1 runs from the first corner to the second, and the last edge back to the first corner.

The whole edge is a fence. `FENCE=SOLID`, the default, is a close-boarded fence that nobody sees through: a thick line in the drawing and a 1.2 m board fence in 3D. `FENCE=OPEN` is a see-through fence of rails, pickets, or mesh: a thin rail with pickets in the drawing and a see-through panel between metal posts in 3D, which casts no shadow. Drawings show the fence with a post every 2.4 m.

`BEYOND` says what lies past the fence: `ROAD`, a street cars drive on; `FOOTPATH`, a pavement or walkway; `FIELD`; `FOREST`; or `NEIGHBOUR`, a neighbour's garden. Drawings show it as a band outside the edge. On `PLOT` it sets every edge, and a `FENCE` line sets one edge's `TYPE` and `BEYOND` over it (a second line on an edge is `DUPLICATE_FENCE`, an edge past the last `UNKNOWN_EDGE`):

```plandl
FENCE EDGE=3 BEYOND=FOREST
```

### Gates and paths

A `GATE` stands in the fence of edge `EDGE`. Without `OFFSET` it stands where its path comes out of the fence: the compiler places it where the paths from it to the buildings are shortest with the fewest turns, and moves it when a building with its door elsewhere is plugged in. It is as wide as its widest path unless `WIDTH` says. A gate with no path has nowhere to stand (`GATE_NO_PATH`). `OFFSET` fixes a gate that far along its edge from the edge's first corner; past the edge's end is `GATE_OUTSIDE_FENCE`, and on another gate `GATE_OVERLAP`. Drawings show each gate open into the plot, with two leaves when it is wider than 1.5 m.

```plandl
GATE NAME=Back EDGE=3 OFFSET=6m WIDTH=1m
```

A `PATH` is a paved path or drive from a gate or building to another, named by their `NAME`s (`UNKNOWN_PATH_END`). It has no shape of its own: the compiler routes it along X and Y, round the buildings, the trees' trunks and what stands on the land, inside the fence, the shortest way with few turns, square out of the gate and into the building's entrance. No way through is `PATH_NO_ROUTE`. Its `WIDTH` is 1.2 m unless written. A `NAME` lets plants and furniture stand along it. Names are unique across the plot, its gates, sockets and paths (`DUPLICATE_NAME`).

`check` follows the way in from the street:

- `PLOT_NO_GATE`: a fence with no gate. The warning gives the `GATE` and the `PATH` to add.
- `PLOT_NO_STREET_GATE`: no gate on an edge with a road or footpath beyond it, where the plot has one.
- `BUILDING_NO_PATH`: no path leads to a building, carport or pool from a gate, directly or through other buildings.
- `PLOT_NO_DRIVEWAY`: no path at least 3 m wide leads to a carport from a gate as wide. `DRIVE_NOT_FROM_ROAD`: the drive's gate opens onto no road.
- `PATH_TOO_NARROW`: a path less than 900 mm across.
- `PATH_BLOCKED`: a plant or a piece of furniture stands on a path.

### Trees, bushes, flowers, and barbecues

```plandl
TREE AT=(4m,19m) WIDTH=5m
TREE AT=(18m,17m) WIDTH=3m TYPE=FRUIT
BUSH WALL=House_LEFT OFFSET=1m PADDING=500mm WIDTH=1m TYPE=EVERGREEN
FLOWERS WALL=EDGE3 OFFSET=2m PADDING=300mm WIDTH=4m DEPTH=1m
BARBECUE AT=(16m,15m) WIDTH=1.4m
```

A `TREE` stands where it grows: `AT` is the middle of its trunk, a fixed point on the plot that buildings keep off (`BUILDING_ON_TREE`). `BUSH`, `FLOWERS`, and garden furniture, `BARBECUE`, `LOUNGER`, `TABLE`, and `BENCH`, stand `AT` a point, the middle of the piece, or along something, with `WALL`, `OFFSET` along it and `PADDING` out from it, as furniture stands along a wall:

- `WALL=EDGE2`: the fence of edge 2, `OFFSET` from its first corner and `PADDING` into the plot;
- `WALL=House_LEFT`: a side of a building, carport or pool, `OFFSET` from its bottom or left end and `PADDING` away from it. It moves with it;
- `WALL=Walk_LEFT`: a side of a named path, `LEFT` or `RIGHT` as you walk it from `FROM` to `TO`, `OFFSET` along it and `PADDING` out from its edge. It moves with the path.

Each stands inside the fence (`OUTSIDE_PLOT`), off the buildings, carports and pools (`ON_BUILDING`), and within what it stands along (`FURNITURE_OUTSIDE_WALL`). Two that overlap are `FURNITURE_OVERLAP`.

A `TREE` or `BUSH` is round: `WIDTH` is how far it spreads, a tree's crown, and it takes no `DEPTH`. Only a tree's 400 mm trunk, at the middle, stands on the ground, so a lounger or a table may stand under its crown but not on its trunk. Trees are drawn last, their crowns over whatever stands beneath them. Tree roots reach about as far as the tree is tall, so plant big trees well away from the house: on clay soils, NHBC Standards 4.2 deepens the foundations of a house near a thirsty tree.

`TYPE` says what kind of tree or bush it is. `DECIDUOUS`, the default, is a broadleaf that drops its leaves in autumn, such as an oak, a maple or a rowan. The other kinds of tree are:

| `TYPE` | What it is | In 3D | Typical `WIDTH` |
|---|---|---|---|
| `DECIDUOUS` | a broadleaf: oak, maple, rowan | 6 m, a round crown on branches | 3000–5000 mm small, 6000–10000 mm large |
| `CONIFER` | pine, spruce, fir: evergreen needles | 9 m, a narrow cone | 2500–4000 mm |
| `BIRCH` | a white trunk and a light, high crown | 8 m | 3000–4000 mm |
| `FRUIT` | apple, pear, cherry: low and spreading | 4 m, blossom in spring, fruit in late summer | 2500–4000 mm |
| `PALM` | a bare trunk with fronds at the top | 7 m | 3000–5000 mm |

A bush is `DECIDUOUS`, `EVERGREEN` (box, holly, laurel: in leaf all year) or `FLOWERING` (lilac, hydrangea, rose). Each kind has its own symbol on the drawing: a conifer's needles in a star, a birch's light crown with marks on its bark, a fruit tree's fruit, a palm's fronds, an evergreen bush's darker leaves and a flowering bush's blossom. A common name is not a type: `TYPE=PINE` is an error that tells you to write `TYPE=CONIFER`, and `TYPE=APPLE` one that asks for `TYPE=FRUIT`.

When the [3D view](../3d-view/#seasons) shows the [sun](../sunlight/), it also shows the season of its date and place: the broadleaves are bare in winter, in blossom and fresh leaf in spring and turning in autumn, while conifers, palms and evergreen bushes stay green all year.

`FLOWERS` is a flower bed or border: `WIDTH` along what it stands by and `DEPTH` out from it, 1000 mm by default.

A `BARBECUE` is a grill, 600 mm deep: below 900 mm `WIDTH` it is drawn as a round kettle grill, wider as a gas grill with side shelves. On a plot it stands 3 m from every building, where its smoke stays out of the windows and its heat off the walls: US fire codes ask 10 ft (3 m) at a block of flats and fire services advise it at houses. Nearer is `BARBECUE_NEAR_HOUSE`, which says how much further to move it. A building may have one on an open terrace too, placed from the terrace's edge; in a `ROOM`, or under a [covered terrace's](#covered-terraces) roof, it is `MISPLACED_FIXTURE`. Anything that burns keeps 600 mm from it on every side and round its corners, as grill manuals ask: a house wall there is `CLEARANCE_INTO_WALL`, which gives the `PADDING` to write.

### Buildings on a plot

```plandl
BUILDING NAME=House SIZE=[11m,8m] AT=(5m,6m) SURROUND=800mm HASH=6bnNvyRYCyuK5X2UWEuF4Nib2hRe9xPwX4Yk51Pvmeuq
BUILDING NAME=Sauna SIZE=[4m,3m] FROM=House_BOTTOM_RIGHT AT=(3m,0m) ENTRANCE=LEFT
```

A `BUILDING` is a building on the plot: a house, a shed, a sauna, a garage. `HASH` names its plan, a file of its own, by its hash. With its plan, the `BUILDING` takes the plan's size, to its outer walls and terraces, and the plan's front door is its entrance: of the doors from its first storey to the outside, a hall's first and a garage door last. Until a plan is found for it, `SIZE` is its width and depth, drawn dashed with its size, and `ENTRANCE` (the side, `BOTTOM` by default) and `ENTRANCE_OFFSET` (along that side from its bottom or left end, the middle by default) stand in for the door.

`AT` places its `ANCHOR` corner, `BOTTOM_LEFT` by default: at a point of the plot, or, with `FROM`, that far from a corner of another building, carport or pool, so it moves when that one grows or shrinks. Give a 10 × 10 m `House` an 11 × 9 m plan and a sauna placed `FROM=House_BOTTOM_RIGHT` moves a metre right with its corner, and the path to it follows. One placed `FROM` a name not on the plot is `UNKNOWN_BUILDING`, and two placed from each other are `BUILDING_CYCLE`.

`SURROUND` paves a band that wide all round it: a path round the house. Each building, carport and pool stands inside the fence (`BUILDING_OUTSIDE_PLOT`, which gives its corners past it), off the others (`BUILDING_OVERLAP`, which says how far to move) and off the trees' trunks (`BUILDING_ON_TREE`).

The building is mirrored left to right when `MIRROR=TRUE`, then turned clockwise by `ROTATE` degrees, `0` (the default), `90`, `180`, or `270`, exactly as [`plandl orient`](../tooling/) turns a plan, before it is placed. Its errors are one `PLAN_INVALID` error and its warnings one `PLAN_WARNINGS` warning, each quoting the first with its line in the building's file, so `check --strict` on a plot spec fails until its buildings pass `--strict` too. A `BUILDING` whose hash names a plot spec is `PLAN_NESTED`. `plandl infer` writes a `BUILDING`'s `OUTER_DIMENSIONS` and `AREA`, from its plan. The plot spec draws each building's first storey, labelled with its number of storeys, and the 3D view shows every storey.

### Carports

```plandl
CARPORT NAME=Carport SIZE=[3.5m,6m] FROM=House_TOP_LEFT ANCHOR=TOP_RIGHT AT=(-1m,0m) ENTRANCE=TOP
GATE NAME=Drive EDGE=3 WIDTH=3.5m
PATH FROM=Drive TO=Carport WIDTH=3m
```

A `CARPORT` is a structure the compiler builds itself: a roof on 120 mm posts over its `SIZE`, open on every side, where one car parks nose to the side away from `ENTRANCE`, the side it drives in from. It is placed as a `BUILDING` is, with `SIZE`, `AT`, `FROM` and `ANCHOR`. The drawing shows its edges dashed, the roof's edge overhead, with a post at each corner and more along an edge longer than 6 m. One car needs at least 3.0 × 5.5 m (`CARPORT_TOO_SMALL`), and the posts leave room to drive in between them (`CARPORT_NO_ENTRY`). The drive to it is a `PATH` at least 3 m wide from a gate as wide on a road (`PLOT_NO_DRIVEWAY`, `DRIVE_NOT_FROM_ROAD`). The [carport example](../../examples/carport/) shows one, and the [Defaults](../defaults/#carports-and-cars) page gives the sizes and their sources. A garage built into the house is a [`ROOM TYPE=GARAGE`](#garages-and-garage-doors) of the building.

### Swimming pools

```plandl
POOL NAME=Pool SIZE=[8m,4m] FROM=House_TOP_LEFT AT=(0m,3m) STEPS=START
```

A `POOL` is the compiler's too, placed the same way: `SIZE` is the water, and a deck `DECK` wide, 1.2 m unless written, is paved all round it, so the edge can be walked round and nobody steps out of the water onto grass. It takes up the water with its deck. `STEPS=START` or `STEPS=END` draws entry steps across its left or right end; without `STEPS` the pool has a ladder. The drawing shows the water hatched with rows of waves, and the 3D view lowers it below the deck.

### Finding a building by its hash

`HASH` names a building by its content: base58 of the SHA-256 of its bytes (UTF-8, with LF line endings), which is also its id on plandl.com. `plandl hash house.plandl` prints it. A hash names exactly one text, so any edit to the house, even a comment or `plandl infer`, gives it a new hash, and the plot spec goes on naming the old text until you write the new hash on its `BUILDING` line. `plandl` looks for each hash in turn:

1. in the `.plandl` files in the plot spec's folder and the folders below it (hidden folders and `node_modules` are skipped);
2. in the plan cache, `~/.cache/plandl/plans` (`$XDG_CACHE_HOME/plandl/plans`, or `$PLANDL_CACHE_DIR`), as `<hash>.plandl`;
3. on plandl.com, which stores every plan `plandl publish` stores under its hash. A plan fetched there is kept in the cache.

Every text is checked against its hash, wherever it comes from, so what a plot spec draws depends only on its own bytes. `--offline` on any command that reads a plan skips plandl.com: a plot spec whose buildings are in its folder or the cache needs no network. If no plan has the hash, `PLAN_NOT_FOUND` says where `plandl` looked. `--building House=house.plandl` takes that file for the `BUILDING` named `House` instead, whatever its `HASH`, to try a house on the plot before it is saved. The [three houses example](../../examples/site-three-houses/) keeps its houses in `examples/site-three-houses/`, next to the plot spec.

## Options

A plan can offer alternatives that a reader picks: a bedroom furnished for a couple, a child or a guest, a porch or none. Any line but `GRID`, `GRIDLINE`, `STOREY`, `DEFAULT`, `PLOT` and `GROUP` may end with `OPTION=name`, and is then in the plan only when that option is picked. A line without `OPTION` is in the plan whatever is picked, and lines with the same `OPTION` come and go together:

```plandl
GROUP NAME=Bedroom LABEL="The bedroom"
BED WALL=Bedroom_LEFT OFFSET=900mm WIDTH=1.6m NIGHTSTANDS=BOTH OPTION=Couple GROUP=Bedroom
WARDROBE WALL=Bedroom_RIGHT OFFSET=0mm WIDTH=1.6m OPTION=Couple
BED WALL=Bedroom_LEFT OFFSET=200mm WIDTH=900mm OPTION=Kid GROUP=Bedroom
DESK WALL=Bedroom_RIGHT OFFSET=0mm WIDTH=1.2m OPTION=Kid
GROUP NAME=Outside LABEL="Outdoor spaces" PICK=ANY
TERRACE NAME=Porch X=[1,2] Y=[0,1] OPTION=Porch GROUP=Outside
ROOF OVER=Porch OPTION=[Porch,Porch_roof]
```

`GROUP=name` puts the line's option in a group, the options a reader is offered together; one line naming the option is enough. A `GROUP` line says how a group is picked:

- `PICK=ONE`, the default, is radio buttons: exactly one of the group's options is picked, the first the plan names unless `DEFAULT=` names another. A group with no `GROUP` line picks one.
- `PICK=ANY` is checkboxes: any of the options, or none. None is picked until a reader picks one, unless `DEFAULT=[...]` lists some.
- `LABEL` is the text a viewer shows for the group. An option is shown by its name, with `_` as a space.

An option in no group is a checkbox of its own. `OPTION=[Porch,Porch_roof]` puts a line in the plan only when every option it names is picked: the porch's roof needs the porch. Such a line takes no `GROUP`; give each option its group on a line that names it alone. Options and groups are named as spaces are, and apart from them. A space's `NAME` need only be unique among the lines picked together, so a room may be written once in each of a group's options. Every option shares the grid and its [named lines](#named-grid-lines), the storeys and the wall thicknesses; a grid line, named or not, that only some options use is still used.

`plandl check` checks the plan as its defaults pick it, then once for each set of options a line names, with those picked and the rest as by default, so every line is checked and `--strict` holds every option to it. A problem only such a selection has begins `With option Kid picked:`. `plandl infer` writes each line's values as the first such selection has them, and `INFER` on the line is held to them, also when `--option` picks other options. On `check`, `compile`, `png` and `describe`, `--option name` picks an option (repeat it for more) and `--no-option name` clears a checkbox, and the plan is read with that selection alone:

```sh
plandl png house.plandl --option Kid --option Porch
```

The viewers and the playground show an **Options** menu under a plan with options, each group as radio buttons or checkboxes, and draw the plan as picked; a view link keeps the selection as `opt=`, as in `https://plandl.com/view#<id>?2d&opt=Kid,Porch`. `plandl publish` stores the whole plan, and with `--option` prints links that open it with those options picked; `DEFAULT=` on the `GROUP` lines picks what everyone else opens it with. The [options example](../../examples/options/) has a house to try them on, and [checks](../checks/#errors) lists the errors.

A [plot spec](#plot-specs)'s lines take `OPTION` and `GROUP` the same way, all but `PLOT`, whose corners every option shares: a carport or a garage beside the house, a pool or none, an open fence or a closed one. Lines of different options may share a `NAME`, as the drive to the carport and the drive to the garage do:

```plandl
GROUP NAME=Parking DEFAULT=Carport
CARPORT NAME=Carport SIZE=[3.5m,6m] FROM=House_TOP_LEFT ANCHOR=TOP_RIGHT AT=(-1m,0m) OPTION=Carport GROUP=Parking
BUILDING NAME=Garage SIZE=[4.3m,7.2m] FROM=House_TOP_LEFT ANCHOR=TOP_RIGHT AT=(-1m,0m) HASH=5MN9VDxHQaAJFGLZQJBuS9EFmDMFBG8zvkoL2zuPpoVX OPTION=Garage GROUP=Parking
PATH NAME=Driveway FROM=Drive TO=Carport WIDTH=3m OPTION=Carport
PATH NAME=Driveway FROM=Drive TO=Garage WIDTH=3m OPTION=Garage
```

A `BUILDING` takes its plan as the plan's own defaults pick its options. To offer a building's options on the plot, give each version a `BUILDING` line with an option of its own. The [carport example](../../examples/carport/) offers its garage this way.

## Changing a plan

A plan already written is changed with a changeset: `DELETE`, `REPLACE` and `APPEND` lines that pick the plan's lines by what they say, followed by the plan lines to put in. It is written in PlanDL, so a model writes the change instead of the whole plan again:

```plandl
DELETE SOFA IN=Living
REPLACE DOOR BETWEEN=[Hall,Bath]
DOOR BETWEEN=[Hall,Bath] WIDTH=900mm
APPEND IN=Bath
WINDOW WALL=Bath_BOTTOM OFFSET=600mm WIDTH=600mm
```

`plandl apply` writes the changed plan, and `--changes` on `check`, `png` and the other commands checks or draws it first. A plot spec is changed the same way, its buildings, paths and gates picked by `NAME`. [Changing a plan](../changes/) has the rules.
