---
title: Checks
seoTitle: "Checks: unreachable rooms, blocked doors, windows"
description: "What plandl check reports: errors that reject a floor plan, and warnings for unreachable rooms, blocked doors, and missing windows or fixtures."
weight: 6
---

`plandl check` reports three kinds of findings. **Errors** reject the plan: it cannot be resolved or drawn. **Warnings** leave the plan valid but mark what an architect would redline: a room nobody can enter, a wardrobe in the way of a door, a bedroom without a window. **Advice** is a matter of judgement, such as a bedroom that opens straight off the living room: `check` prints it after the warnings and counts it apart (`valid, 3 warnings in 3 places, 1 piece of advice`), and `--strict` never fails on it. The checks that give advice are marked *advice* below. Every message names the lines involved and gives numbers (offsets, widths, areas) so it can be fixed in one edit. For an agent's prompt, the same checks are in plain text: [spec/checks.txt](../../spec/checks.txt), the text `plandl spec checks` prints, and, for [the add-ons](../language/#add-ons), [addons.txt](../../addons.txt). The rules behind them are in [guide.txt](../../guide.txt), which names no code. [How to check a floor plan an AI made](../check-ai-floor-plans/) shows the checks at work on one plan.

```console
$ plandl check house.plandl
house.plandl: valid, 13 warnings
house.plandl:2:1: warning NO_WINDOW Kitchen (KITCHEN) has no window. It has outer walls on side LEFT, BOTTOM, TOP; add for example WINDOW WALL=Kitchen_LEFT OFFSET=500mm WIDTH=1200mm.
house.plandl:4:1: warning UNREACHABLE_ROOM Bedroom2 (BEDROOM) has no door or opening. It borders: Bedroom (BEDROOM) LEFT, outside RIGHT/BOTTOM/TOP.
house.plandl:6:1: warning WINDOW_IN_INNER_WALL The window on Kitchen_RIGHT is in the inner wall shared with Bedroom. Windows belong in outer walls.
...
ROOM      TYPE     INNER SIZE   AREA      ACCESS   WINDOWS
Kitchen   KITCHEN  3.9 x 3.9 m  15.21 m²  OUTSIDE  1
Bedroom   BEDROOM  2.9 x 3.9 m  11.31 m²  OUTSIDE  0
Bedroom2  BEDROOM  1.2 x 3.9 m  4.68 m²   none     0
Net area 31.2 m².
```

This is a deliberately broken 13-line plan with a defect on almost every line. After the warnings, `check` says which families of checks ran, ran in part, or were skipped, and why: `rooms` (the rules of each room type, partial when a room has no `TYPE`), `furniture` (clearances, partial for a living room, kitchen, dining room, bedroom, office, bathroom or WC with no furniture), `routes` (from the front door, skipped with no door in from outside), `home` (the house as a whole, skipped without a bedroom and a kitchen), `garden` (skipped without a `PLOT`) and, with storeys, `storeys`. A clean result then says what it covers:

```console
Coverage:
  rooms      partial  Playroom (Study) has no TYPE: no size, window or fixture checks there
  furniture  ran
  routes     ran
  home       ran
  garden     skipped  no PLOT: no gate, walkway or driveway checks
```

When every family ran, it is one line, `Coverage: every check ran (rooms, furniture, routes, home, garden)`. `check --json` gives the same as `coverage`, a list of `{family, status, reason}`. Then `check` prints a table of every room with its type, inner size, area, the spaces it opens onto, and its window count, followed by the net area and the share taken by circulation. `--quiet` leaves the table out, `--json` returns everything as data, each diagnostic with its `severity` (`error`, `warning` or `advice`) and the counts as `warnings` and `advice`, and `--strict` makes warnings (not advice) fail the command, which suits automated pipelines and agents. `plandl lint` is the same command.

To see where the warnings are, run `plandl png house.plandl --issues`: it draws the plan with a numbered red mark at each one, and a quieter blue one at each piece of advice after them, and prints the list with [the same numbers](../tooling/#where-a-warning-is).

Each diagnostic reads `file:line:column: error|warning|advice CODE message`, in source order, so problems can be fixed from the top down. A plan with errors is reported on standard error with a summary line first:

```console
$ plandl check house.plandl
house.plandl: invalid, 2 errors
house.plandl:5:1: error UNKNOWN_ROOM DOOR BETWEEN names unknown room Livng. Did you mean Living?
house.plandl:8:1: error UNKNOWN_COMMAND Unknown command WINDWO. Did you mean WINDOW?
```

A misspelt room, wall or command is answered with the closest name in the plan. The exit status is `0` for a valid plan (with `--strict`, one without warnings), `1` for a plan with errors (with `--strict`, also warnings), and `2` for bad arguments or a file that cannot be read.

## Errors

Errors cover syntax (including a name with a misplaced dash, `INVALID_NAME`, and a backslash escape other than `\"` or `\\` in quoted text, `INVALID_ESCAPE`), a [`VERSION`](../language/#version) this compiler does not read (`UNSUPPORTED_VERSION`, `INVALID_VERSION`) or that is not the first line (`VERSION_NOT_FIRST`, `DUPLICATE_VERSION`), unknown names and walls, the grid (unresolvable or non-increasing lines), overlapping spaces, rooms with no interior once walls are applied, invalid merges, furniture and openings that do not fit their wall or room, and `BETWEEN` spaces that share no wall or too little of it. [Half rooms](../language/#diagonal-walls) add one: furniture on a diagonal wall (`FURNITURE_ON_DIAGONAL`, which names the room's legs to use instead). A rectangle shared by anything but two opposite halves is `ROOM_OVERLAP`, which names the `HALF` that may share it. See [Geometry and validation](../geometry/#validation).

Plans with [storeys](../language/#storeys-stairs-and-voids) add a few more: a space, door, column, or furniture line before the first `STOREY`; `DEFAULT` or `BEARING` inside a storey; a name used on two storeys; a line that names a room on another storey (`WRONG_STOREY`, which says where to move it); a `STAIR` on the top storey, with nowhere to rise to; a `VOID` on the first storey; and a room on the storey above a stair that uses the stair's cells.

[Basements](../language/#basements-and-window-wells) add theirs: a basement above a storey that is not one, or a plan of basements only (`BASEMENT_ORDER`); a terrace, or a door or opening to `OUTSIDE`, in a basement (`BASEMENT_OUTDOORS`); a basement space that reaches past the storey above it (`BASEMENT_PAST_HOUSE`, which gives the cells); a window on a storey deeper than the one just below the ground storey (`BASEMENT_WINDOW_TOO_DEEP`); and a window whose well would be dug under a room or stair of the storey above (`BASEMENT_WINDOW_UNDER_HOUSE`). `STAIR` and `VOID` in a plan without `STOREY` lines are rejected with `STOREY_REQUIRED`.

A [`ROOF`](../language/#roofs) adds its own: a second `ROOF` on one storey (`DUPLICATE_ROOF`), a `PITCH` outside 5–60° (`ROOF_PITCH_RANGE`), an `OVERHANG` over 1 m (`ROOF_OVERHANG_RANGE`), a parameter its `TYPE` does not take (`CONFLICTING_PARAMETERS`), a wall in `GABLES` that is unknown (`UNKNOWN_ROOF_WALL`) or on another storey (`WRONG_STOREY`), a wall in `GABLES` that is not along an eave, an outer wall with open air above it (`ROOF_GABLE_NOT_EAVE`, which lists the walls that are), and two gables that meet at a corner (`ROOF_GABLES_ADJACENT`). A `ROOF OVER=` line, a roof on posts over a [terrace](../language/#covered-terraces), is rejected when `OVER` names no terrace (`UNKNOWN_ROOF_TERRACE`, which lists the terraces) or one on another storey (`WRONG_STOREY`), when a second covers the same terrace or one merged with it (`DUPLICATE_ROOF`), when it gives `GABLES`, and when a lean-to falls towards a side that is all house wall (`ROOF_DOWN_TO_WALL`, which names the open sides). [`ROOF COVERS=`](../language/#under-the-houses-roof), the house's roof carried on over terraces, is rejected when it names something that is not a terrace (`UNKNOWN_ROOF_TERRACE`), one on another storey (`WRONG_STOREY`), one with a `ROOF OVER=` of its own (`DUPLICATE_ROOF`), one twice (`DUPLICATE_PARAMETER`), or one that is not beside any room this roof covers (`ROOF_TERRACE_APART`), and when it stands on a `ROOF OVER=` line (`CONFLICTING_PARAMETERS`).

A site that [places plans](../language/#placing-plans) with `PLAN` lines adds these:

| Code | Reported when |
|---|---|
| `PLAN_NOT_FOUND` | No plan has the `HASH`. The message says where `plandl` looked: the `.plandl` files in the site's folder and below it, the plan cache, and plandl.com (or that `--offline` kept it from asking). Any edit to a plan gives it a new hash, so run `plandl hash` on its file and write what it prints. |
| `PLAN_INVALID` | The placed plan has errors of its own. The message counts them and quotes the first, with its line in the placed plan's file. |
| `PLAN_OUTSIDE_GRID` | The placed plan, at its corner and after its turn, runs past the grid's outer lines, the edge of the plot. The message gives its size, how far it runs over, the lowest index that fits, and where the last grid line would have to be. |
| `PLAN_OVERLAP` | The placed plan overlaps another placed plan, or a space of the site with its walls (a room's outer walls reach past its grid lines). The message gives both rectangles and the overlap. Touching is not overlapping. |
| `PLAN_NESTED` | The placed plan places plans itself. One level is allowed: place those plans in the site directly. |
| `PLAN_WITH_STOREYS` | The site has `STOREY` lines. A site is on one level; the plans it places may have storeys. |
| `DUPLICATE_PLAN` | A `PLAN` has the name of a space or of another `PLAN`. |

A [plot](../language/#gardens-the-plot-its-fence-gates-and-walkways) adds its own: a space that reaches outside it (`OUTSIDE_PLOT`, which gives the ranges to write), a second `PLOT` (`DUPLICATE_PLOT`), a `PLOT`, `GATE` or `WALKWAY` off the first storey (`PLOT_NOT_ON_FIRST_STOREY`), a walkway on a space (`WALKWAY_OVERLAP`) or with no plot (`WALKWAY_NO_PLOT`), a gate with no plot (`GATE_NO_PLOT`), on a wall that is not a side of the plot (`UNKNOWN_GATE_WALL`), past the end of its side (`GATE_OUTSIDE_FENCE`), or in a house wall built on the plot's edge (`GATE_IN_WALL`), and a plant or garden furniture standing on the house or a terrace (`FURNITURE_OUTSIDE_ROOM`, which gives the `PADDING` that keeps it clear).

## Warnings

| Code | Reported when |
|---|---|
| `MISSING_VERSION` | The plan has no `VERSION` line. It is read as PlanDL 1.0; start it with `VERSION 1.0`. |
| `QUOTED_NAME` | A `NAME` is quoted text that is not a bare word, such as `NAME="Main bedroom"`, so every reference has to quote it too. Give it a bare name and draw the text with [`LABEL`](../language/#names-and-labels). |
| `NO_ENTRANCE` | No door or opening leads outside. |
| `UNREACHABLE_ROOM` | A room has no door or opening, or its doors lead only to rooms that cannot be reached from an entrance. The message lists what the room borders. |
| `ACCESS_THROUGH_ROOM` | A typed room is entered only through a bathroom, WC, storage room, or (for bedrooms) a kitchen or another bedroom. |
| `PRIVATE_THROUGH_DAY_ROOM` | *Advice.* Every route from the front door to a bedroom, office or bathroom goes through a living room, dining room or kitchen, so guests and family share one way through the room people sit and eat in (the intimacy gradient of *A Pattern Language*, pattern 127). Given when the stair to the bedrooms is entered only from that room, or when a bedroom or bathroom opens off it alone while other bedrooms open off a hall. A living room that leads on to a hall serving the bedrooms is a plan many homes have, and is left alone; so is a small home whose bedrooms all open off the living room, which is its hall. The front door is the door from outside, or from a terrace, into a hall, else the first door in; routes do not go out of the house and back in, so a carport door does not count. A front door into the living room starts there. The message gives the route and the door that gives the rooms a way round, or where to put the front door. |
| `ROOM_ONLY_FROM_OUTSIDE` | A living room, kitchen, dining room, bedroom, office, utility room or hall has doors only to the outside, a terrace or a carport, so nobody gets to it from inside the house. The message gives a door to a room beside it. A garage, store, sauna, bathroom or WC may belong to an outbuilding and is not reported. |
| `DAY_ROOM_DEEPER` | A living room or kitchen is two or more doorways deeper from the front door than the nearest bedroom: the rooms everyone uses are usually nearer the door than the bedrooms. The message gives both routes, and a door from a hall or another day room that brings it nearer, when there is one. |
| `WET_ROOM_OFF_KITCHEN` | A bathroom or WC opens directly off a kitchen. |
| `NO_DINING_PLACE` | A home with a kitchen and three or more bedrooms has nowhere indoors to eat: no `DINING` room, and no `TABLE` (other than a coffee table) or `ISLAND` with `STOOLS` in a living room, kitchen, hall or untyped room. A table on a terrace does not count, and the message says when that is the only one. It is checked once the living room or kitchen has furniture; the message gives the room to put a table in and its width for the household. |
| `FEW_BATHROOMS` | In a home with a kitchen, four or more bedrooms on a storey share one bathroom, or two or more bedrooms have no bathroom on their storey. A convention rather than a code, as the message says: it suggests an en-suite off the largest bedroom. |
| `DOOR_INTO_CORRIDOR` | A door swings into a `CIRCULATION` room instead of into the room it serves. A passage that can only be reached through that room is exempt, such as a dressing passage off a bedroom: its door opens into the space it leads to. So are WCs, storage rooms and saunas, whose doors open outward. |
| `DEAD_END_CORRIDOR` | A long `CIRCULATION` room, at least twice as long as it is wide, runs on past its last door or opening, more than 1 m and more than it is wide, and nothing is at that end: no window, no door, no furniture. That floor is walked to by no one. Make the hall shorter and give the floor to a room beside it, or give the end a use. |
| `NO_WINDOW` | A `LIVING`, `KITCHEN`, `DINING`, `BEDROOM`, or `OFFICE` room has no window, and no [glass door](../language/#glass-doors), in an outer wall. When it has a solid door there, the message says to write `GLASS=TRUE` on it. In a [basement](../language/#basements-and-window-wells) the window gets a well; on a storey deeper down the room can have none, and the message says to make it a store or utility room. |
| `WINDOW_IN_INNER_WALL` | A window sits in a wall between two rooms. |
| `MISSING_FIXTURE` | A typed room lacks its fixtures (see below). `MERGE` members with the same `TYPE` are one room and share them. |
| `MISPLACED_FIXTURE` | A toilet, bidet, shower, or bathtub stands in a dry room, a bed in a kitchen, bathroom, WC, or hall, a `CAR` anywhere but a [carport](../language/#carports) or a [garage](../language/#garages-and-garage-doors), a `HEATER` outside a [sauna](../language/#saunas), a [`POOL`](../language/#swimming-pools) in a typed room or a carport, a [`TREE`, `BUSH`, or `FLOWERS`](../language/#gardens-trees-bushes-flowers-and-barbecues) anywhere but on the plot, a `BARBECUE` in a room or under a carport's or a [covered terrace's](../language/#covered-terraces) roof, a [`MIRROR`](../language/#mirrors) on a terrace, or indoor furniture on the plot. |
| `ROOM_TOO_SMALL` | A typed room is below its minimum area or width, or a garage below its minimum length. `MERGE` members with the same `TYPE` count as one room: their areas add up, and a strip open along its whole long side is measured with the part it widens. A leg joined at its end must be wide enough itself. |
| `BEDROOM_SMALL_FOR_BED` | *Advice.* A bedroom with a bed 1300 mm or wider, or with two beds, is a double, and is under the UK's space standard for one: 11.5 m² and 2.55 m wide, and in a home with a kitchen one double bedroom 2.75 m wide. Doubles of 10–11 m² are common elsewhere, so this is advice, not a warning. The message says how much wider or longer a rectangular room must be to meet it, or to make its one bed a single (`WIDTH=900mm` on the bed's line), or to take one of its beds out. |
| `CARPORT_TOO_SMALL` | A carport's [ground](../language/#a-terraces-ground) is smaller than 3.0 × 5.5 m, the least for one car with room to open its doors and walk round it. The ground reaches past its grid lines on its open edges, 350 mm with the default walls, and stops at the house wall's outer face. |
| `CARPORT_NO_ENTRY` | A carport has no edge to the outside with a way in at least 2.4 m wide between its posts, so no car can drive in. |
| `CARPORT_NOT_ON_GROUND` | A carport is on an upper storey, where no car can reach it. |
| `SAUNA_DOOR_OPENS_IN` | A door swings into a `SAUNA`. A sauna door opens outward, so a bather who faints against it cannot block it; the message gives the `BETWEEN` order or the `OPENING` that turns it. Sauna builders and suppliers give this rule; check your local code too. |
| `SAUNA_NO_SHOWER` | No space next to a `SAUNA`, through its doors and openings, has a `SHOWER`. Bathers wash before the sauna and cool off after it. |
| `GARAGE_NO_DOOR` | A `GARAGE` has no garage door (`DOOR TYPE=SECTIONAL`, `ROLLER` or `TILT`) to the outside or a terrace, so no car can drive in. The message gives a door to add on one of its outer sides. |
| `GARAGE_DOOR_TOO_NARROW` | A garage door is narrower than 2400 mm, the standard single door (2.4 m in Australia and New Zealand; US singles are 8–9 ft, 2.44–2.74 m). A double door is 4800 mm. |
| `GARAGE_DOOR_MISPLACED` | A garage door does not join a `GARAGE` or a carport to the outside or a terrace: it is between two rooms, or on a room that is not a garage. |
| `PLOT_NO_GATE` | The fence round a [`PLOT`](../language/#gardens-the-plot-its-fence-gates-and-walkways) has no `GATE`, so nobody can come in from the street. The message gives a gate in line with the front door. |
| `PLOT_NO_WALKWAY` | No `WALKWAY`, or chain of walkways and terraces, leads from a gate to an entrance door, so visitors walk over the garden. The message gives the walkway to add. |
| `PLOT_NO_DRIVEWAY` | A garage door to the outside, or a carport's open edge, has no gate on the same side of the plot in line with it, or that gate is narrower than 3 m. The message gives the gate to add or the width to make it. |
| `WALKWAY_TOO_NARROW` | A walkway is less than 900 mm across. The message gives how much to widen it. |
| `WALKWAY_BLOCKED` | Furniture, a bush, or a tree's trunk stands on a walkway. |
| `CARPORT_NO_WAY_IN` | On a plot, a carport or `GARAGE` has no door into a room the front door leads to, and no walkway or terrace, alone or in a chain, runs from it to a door of the house, so whoever leaves the car walks over the garden. The message gives how far that is, and the door or walkway to add. |
| `POOL_NO_SURROUND` | An outdoor [`POOL`](../language/#swimming-pools) stands on the lawn, or its terrace (with any terrace or walkway beside it) reaches less than its 1.2 m deck past it on a side not against a wall. Paving all round lets the edge be walked round, and nobody steps out of the water onto grass. The message gives the `PADDING` or `OFFSET` that moves it clear, or how much larger to make the terrace. |
| `BARBECUE_NEAR_HOUSE` | A `BARBECUE` on the ground stands less than 3 m from an outer wall of the house, where its smoke blows in at the windows and doors and its heat reaches the wall. The message names the nearest window or door, and the least `OFFSET` or `PADDING` that stands it 3 m from every outer wall, on the plot. |
| `CIRCULATION_SHARE` | `CIRCULATION` rooms and stairs take more than 20% of the net area. Typical homes use 10–15%. |
| `FURNITURE_OVERLAP` | Two pieces of furniture overlap, most often in a corner between perpendicular walls, or a piece stands on a post of a carport or a covered terrace, or on a [chimney or vent channel](../language/#fireplaces-chimneys-and-vent-channels) on any storey it rises through. A `FIREPLACE` may stand into its chimney's breast. A `SINK` or `COOKTOP` wholly inside a `CABINET` or `ISLAND` is [set into its worktop](../language/#sinks-and-cooktops-in-a-worktop) and does not count; for one half in it, the message gives the `OFFSET` and `PADDING` that set it in. A `SHOE_BENCH` or `BENCH` under `HOOKS` on the same wall does not count, nor does a `WALL_CABINET`, `HOOD` or `MIRROR` hanging over anything but tall furniture (`FRIDGE`, `WARDROBE`, `HOOKS`). A full-length mirror (`MIRROR TALL=TRUE`) comes down almost to the floor, so any piece in front of it counts. A `MIRROR` that hangs behind the mirror of a [`DESK TYPE=VANITY`](../language/#furniture) is hidden by it: remove the `MIRROR`. |
| `FURNITURE_IN_DOOR_SWING` | Furniture stands in the quarter circle a door leaf sweeps. |
| `WARDROBE_TOO_SHALLOW` | A `WARDROBE` is less than 600 mm deep, too shallow for coat hangers. 700 mm is usual. |
| `BIDET_TOO_SHALLOW` | A [`BIDET` with `BOXED=TRUE`](../language/#bidets) is less than 630 mm deep. Its `DEPTH` counts the box it hangs on (150 mm) as well as the bidet (480 mm at least); 690 mm is usual. |
| `BENCH_TOO_SHALLOW` | A [sauna `BENCH` in tiers](../language/#saunas) is too shallow for them: the upper bench takes at least 500 mm, and the lower bench and the footstep 350 mm each. The message gives the `DEPTH` the tiers need, or `TIERS` one fewer. |
| `ISLAND_TOO_MANY_STOOLS` | An `ISLAND`'s `SEATS` asks more stools than fit along it at 600 mm of counter each. The message gives the `SEATS` that fit and the `WIDTH` the stools need. |
| `ISLAND_TOO_SHALLOW` | An `ISLAND` with `STOOLS` is less than 600 mm deep: its worktop overhangs 300 mm on the stools' side for knees, over a base at least 300 mm deep. 900 mm is usual. |
| `HANGS_OVER_WINDOW` | A `WALL_CABINET`, `HOOD` or `MIRROR` hangs in front of a window on its wall, over its glass and where you reach to open it. The message gives how much of the window it covers; stop the run at the window's edge. For a mirror it gives the `OFFSET`s that move it clear on either side. The mirror of a [`DESK TYPE=VANITY`](../language/#furniture) within 300mm of a window's wall covers its glass too, and the message gives the `OFFSET`s of the desk. |
| `HANGS_OVER_DOOR` | A [`MIRROR`](../language/#mirrors) hangs across a door or an opening on its wall, from either side of the wall. The message gives how much of the doorway it covers and the `OFFSET`s that move it clear on either side. |
| `COOKTOP_NO_LANDING` | A `COOKTOP` has less than 300 mm of worktop on one side or 380 mm on the other, to put hot pans down on, or on an `ISLAND` less than 230 mm behind its glass. The units beside it count as long as they touch, also round the corner of an L; a sink, an oven, a tall unit, a gap or a wall ends the worktop. The message gives both lengths, and the `OFFSET`, `PADDING` or width that fixes it. |
| `COOKTOP_UNDER_WINDOW` | A `COOKTOP` stands under a window on its wall, which is then opened over hot pans. The message gives the `OFFSET`s clear of it. Fixed glass, a window with `CLEARANCE=0`, does not count. |
| `BED_HEAD_AT_WINDOW` | *Advice.* A `BED`'s head stands against a window: the window, in the wall at most 300 mm behind the bed's back, runs more than 50 mm across the bed's width. A head under a window lies in the cold and the draught off the glass, and the window is hard to reach to open, shut or curtain; many small bedrooms do it anyway, so it is advice. A window behind a nightstand, or on another wall, is fine; with several windows on the wall, every one is cleared. PlanDL windows all have their sill at the standard height, so a high window counts too. The message gives the window's and the bed's stretch of the wall, the least `OFFSET` along it that clears every window there and leaves the bed standing, and the walls of a plain rectangular room with no window or door and room for the bed and its nightstands. |
| `HOOD_NOT_OVER_OVEN` | A `HOOD` hangs over no `OVEN` or `COOKTOP`, or covers only part of its hob. A hood is at least as wide as the hob and centred over it, so the message gives the `OFFSET` and `WIDTH` that put it there. |
| `WARDROBE_WALL_GAP` | A `WARDROBE` end stops less than 150 mm short of a wall, a slot too narrow to use or clean. The message gives the `OFFSET` and `WIDTH` that run it to the wall. A piece of furniture standing in the gap is fine. |
| `SHOWER_NOT_IN_CORNER` | A `QUADRANT`, `PENTAGON` or `CORNER` shower is not in a room corner: its back stands off its wall (`PADDING`), or its named end stops short of the wall beside it. These showers are entered across the corner, so the message gives the `OFFSET` that puts them in it. |
| `BATH_NOT_IN_CORNER` | A [corner bath](../language/#corner-baths), `BATHTUB` with `QUADRANT` or `PENTAGON`, is not in a room corner. The message gives the `OFFSET` that puts it there. |
| `SLIDING_DOOR_NO_WALL` | A [`SLIDING` or `POCKET` door](../language/#sliding-and-pocket-doors) has less free wall beside its opening than its leaf is wide (half that on each side for a pair) before the wall ends, another wall meets it, or another door, opening or window is in the way, or two doors slide open onto the same stretch of wall. The message gives the free length, and the `SLIDE` or `OFFSET` that has room, or the widest door that fits. |
| `SLIDING_DOOR_BLOCKED` | Furniture stands, or a wall cabinet, hood or mirror hangs, within 60 mm of the wall where a `SLIDING` door's leaf runs. The message gives the `PADDING` that clears it, and the other `SLIDE` when that end is free. |
| `POCKET_WALL_TOO_THIN` | A `POCKET` door slides into a wall less than 100 mm thick, the thinnest finished wall a pocket kit fits in. |
| `POCKET_IN_BEARING_WALL` | A `POCKET` door is cut into a bearing or an outer wall, which would have to span the opening and the pocket, twice the door's width. `TYPE=SLIDING` leaves the wall whole. |
| `POCKET_WALL_FIXTURE` | A `SINK`, `TOILET`, `BIDET`, `SHOWER` or `BATHTUB` has its pipes, or a `WALL_CABINET`, `HOOD` or `HOOKS` its screws, in the wall a `POCKET` door slides into, on either side of it. The message gives the `OFFSET`s clear of the pocket. |
| `DOOR_SWINGS_COLLIDE` | Two door leaves sweep the same floor. |
| `DOOR_BLOCKS_DOORWAY` | A hinged door between two rooms stands open within 600 mm in front of another doorway and covers more than half of it. The message gives the `HINGE` that clears it, when the other side does. |
| `DOOR_HINGE_SIDE` | A door's written `HINGE` puts its handle within 500 mm of a wall on the side it opens to, so open, its leaf sticks out into the room with a dead pocket behind it. The message gives the `HINGE` that hangs it from that side, where it folds back against the wall; it is said only when that leaf swings clear of everything. Without `HINGE`, such a door is hung from that side to begin with. |
| `BALCONY_UNSUPPORTED` | A [balcony](../language/#overhangs-balconies-and-double-height), a `TERRACE` above the ground storey, reaches more than 1.5 m out from the house with no room of the storey below and no `COLUMN` there under its outer part. The message writes the `COLUMN` lines for its outer corners and the `BEARING` line they need. |
| `DOOR_OVER_DROP` | A door above the first storey opens `OUTWARD`, or slides on the outside of its wall, with no floor outside it, where a [guard](../language/#glass-doors) stands across it. Write `OPENING=INWARD`, or put a terrace outside it. |
| `FRENCH_WINDOW_REPLACED` | A `WINDOW` has `OPENING`, the old way to write a [French window](../language/#french-windows). Windows no longer open: the message gives the `DOOR` line with `GLASS=TRUE` to write instead, and the `WINDOW` line that keeps its curtains. |
| `CLEARANCE_BLOCKED` | Furniture stands in another item's [clearance](../language/#clearances): the aisle in front of a counter, the space round a table or a bed, the landing at a door. What stands behind a wall does not count. In front of a straight `SHOWER` or `BATHTUB` it is reported when less than 700 mm of the width is left free, and the message says how much is; beside a single bed, when less than 800 mm of its length is; and in front of a sauna `BENCH`, when less than 600 mm of its length is, so the heater may stand before the rest. A bench nearer to the `HEATER` than its safety distance is always reported. Behind the chairs of a `TABLE` it is reported under 900 mm, though 1100 mm is what to plan. Something no more than 300 mm wide and at least 700 mm away, such as a chair's corner or a thin post, is walked round and not reported; a `BARBECUE` and a `HEATER` keep their whole distance. A coffee table nearer than 300 mm to its seat gets the distance too. For a piece beside a [`BIDET`](../language/#bidets), which is sat astride, it gives the `OFFSET` that leaves room between them. The posts of a carport or a [covered terrace](../language/#covered-terraces) count too, and so does a chimney or vent channel standing out of its wall: a post in the strip beside a car where its doors open, or in a door's landing. The message gives the `OFFSET` that moves the door or the furniture so the post stands beside it, when there is room for that. For a window, only tall furniture (`WARDROBE`, `FRIDGE`) and `HOOKS` count; for a [tall window](../language/#tall-windows), which reaches the floor, every piece does. A `WALL_CABINET` or `HOOD` takes no floor, so it blocks only a door's landing; a `MIRROR`, flat on the wall, blocks no clearance at all. |
| `CLEARANCE_INTO_WALL` | A clearance runs into a wall. The message says how far away the wall is, or how much it cuts off the side, and the `PADDING` or `OFFSET` that moves the piece clear when it fits there. A [corner bath](../language/#corner-baths) needs 700 mm free only in front or at its open end. For a `TOILET`, whose activity space is 800 mm wide and centred, it gives the `OFFSET` that centres it; a squat toilet and a `BIDET` keep that width beside them too. |
| `CURTAINS_BLOCKED` | Furniture stands where a window's curtains hang. |
| `OPENINGS_OVERLAP` | Two openings overlap on the same wall. A door may stand [inside a window](../language/#doors-in-windows); one that sticks out of it gets the `OFFSET` or `WIDTH` that fits it in. |
| `OPENING_SPANS_ROOMS` | A door or opening spans the walls of two different rooms. |
| `ENCLOSED_EMPTY_CELL` | A grid cell surrounded by rooms belongs to no room. |
| `UNUSED_GRID_LINE` | A [grid line](../language/#grid) is the edge of no `ROOM`, `TERRACE`, `STAIR`, `VOID`, `PLOT` or `WALKWAY` on any storey, and on a site neither the plot's edge nor the corner of a `PLAN`: it draws no wall and can go. Plans converted from drawings or edited by hand often keep one. A line between `MERGE` members, or with a `COLUMN` on it, counts as used; a `BEARING` index alone does not. The message gives the `LINES_X` or `LINES_Y` to write without the line (relative entries rewritten so the other lines stay put) and says to lower the indices above it by one. Line 0 always exists, so for it the message moves the grid down to start at the lowest used line. |
| `STOREY_NOT_REACHED` | No space on a storey can be reached from an entrance, because no connected stair arrives there. Reported once instead of a warning per room. For a basement, the message says to write a `STAIR` under it, rising to the storey above. |
| `WINDOW_WELL_TOO_DEEP` | A basement window's well is deeper than 2 m from the ground to its sill (a `TALL` window's, to the floor). The message gives the depth and the `HEIGHT` that keeps it within 2 m. |
| `WINDOW_WELL_BLOCKED` | A basement window's well runs into a terrace, carport or walkway of the ground storey, another window's well, or the plot's fence. The message names what is in the way; move the window along its wall or to another wall. |
| `STAIR_NOT_CONNECTED` | A stair has no door or opening on one of the two storeys it joins. The message lists what it borders there. |
| `STAIR_WRONG_END` | On the lower storey a stair is entered only away from its foot, or on the upper storey left only away from its head. An opening in the wall across the end of a flight counts; one in the wall along a flight's side counts only with its middle within one tread of the first or last step. The message says where the foot or head is (an end, the half of a U, or the side of an L or C and the floor inside it) and gives the tread depth. |
| `STAIR_TOO_STEEP` | Even with risers of 200 mm, the straight flights leave treads shallower than 220 mm. The message gives the length needed. |
| `STAIR_TOO_NARROW` | A flight is narrower than 800 mm: the stair's clear width, half of it for a U, or `WIDTH` for an L or C. |
| `UNSUPPORTED_ROOM` | A room on an upper storey stands, at least in part, over no room or stair of the storey below, and is not marked `OVERHANG=TRUE`. |
| `ROOF_NOTHING_TO_COVER` | A [`ROOF`](../language/#roofs) is on a storey with nothing open to the sky, because the storey above covers all of it. The message names the storey to move it to. A `ROOF OVER=` a terrace whose cells the storey above stands over gets it too, and so does such a terrace in `COVERS`: that storey's floor is its roof. |
| `VOID_NOT_OVER_ROOM` | A `VOID` does not open onto a room of the storey below. |
| `BEARING_NOT_STACKED` | A wall on a `BEARING` line of an upper storey has no wall under it on the storey below, and no `COLUMN` under its ends. |
| `WET_ROOM_NOT_STACKED` | A `BATHROOM` or `WC` above the ground storey has no wet room under it, nor within 1 m of it, on the storey below: no `BATHROOM`, `WC`, `KITCHEN` or `UTILITY` room, and no room with a toilet, shower, bath, sink or washer. Its soil pipe then runs across the ceiling of a dry room to reach a stack; over a wet room, or beside one with the stack in the wall between, it drops straight down. A convention of plumbing (short drains, few boxed-in pipes), so the message names the nearest wet room below and how far away it is. |
| `COLUMN_NOT_STACKED` | A [`COLUMN`](../language/#columns) on an upper storey has no column, bearing wall or outer wall under it on the storey below. |
| `COLUMN_IN_OPENING` | A column stands in a door, an opening or a window, or where a leaf of one swings. The message says how far to move the opening. |
| `COLUMN_IN_STAIR` | A column stands inside a stair. The message gives the grid lines at the stair's edges. |
| `COLUMN_OUTSIDE` | A column stands outside every `ROOM`, `TERRACE`, `STAIR` and `VOID` of its storey. |
| `FIREPLACE_NO_CHIMNEY` | A [`FIREPLACE`](../language/#fireplaces-chimneys-and-vent-channels) indoors has no `CHIMNEY` behind it for its flue to join, on its storey or rising from one below: behind the middle of a fireplace or a stove, behind the corner of a corner fireplace. The message writes the `CHIMNEY` line to add, and, when there is a chimney on the same wall, how far to move the fireplace onto it. |
| `SHAFT_IN_OPENING` | A door, an opening or a window cuts a [chimney or vent channel](../language/#fireplaces-chimneys-and-vent-channels), on the storey it is written on or one it rises through, or a door's leaf swings into one. The message gives the `OFFSET`s that move the opening clear. |
| `SHAFT_IN_STAIR` | A chimney or vent channel rises through a stair's flights or stairwell. Move it to a wall clear of the stair. |
| `CHIMNEY_STACK_TALL` | A chimney leaves the roof so low beside a higher roof that its stack must stand more than 4.5 times its least width above the roof: 900 mm above where it leaves the roof and 600 mm above any roof within 3 m. The message gives the heights, the stack's rise, and the width that would stand it; or move it nearer the ridge. |
| `PLAN_WARNINGS` | A plan placed with `PLAN` has warnings of its own. One warning on the `PLAN` line counts them and quotes the first, with its line in the placed plan's file, so `check --strict` on a site fails until its plans pass `--strict` too. |
| `INFER_MISMATCH` | A value written after `INFER` differs from the computed one. |

Overlaps smaller than 0.01 m² are treated as touching and not reported.

With storeys, reachability, the circulation share, and the room table cover the whole building: a stair joins the storeys it connects, so `check` follows it from the entrance to every room upstairs. A terrace on the first storey is outdoor ground; one on an upper storey is a balcony and does not count as an entrance. The room, window, fixture, size, and collision checks run on each storey on its own. The room table gains a `STOREY` column and the net area of each storey.

## Room type rules

| Type | Window | Fixtures | Minimum |
|---|---|---|---|
| `LIVING` | required | | 10 m², 2.8 m wide |
| `KITCHEN` | required | `SINK`, `OVEN` or `COOKTOP`, `FRIDGE` | 4 m², 1.5 m wide |
| `DINING` | required | | 5 m², 2.0 m wide |
| `BEDROOM` | required | `BED` | 7.5 m², 2.15 m wide; with a double bed or two beds, advice up to 11.5 m², 2.55 m wide (`BEDROOM_SMALL_FOR_BED`) |
| `BATHROOM` | | `SINK` and `SHOWER` or `BATHTUB` | 2.5 m², 1.4 m wide |
| `WC` | | `TOILET` | 0.9 m², 0.8 m wide |
| `CIRCULATION` | | | 0.9 m wide; counts toward the circulation share |
| `STORAGE` | | | |
| `UTILITY` | | | 1.5 m², 1.0 m wide |
| `OFFICE` | required | | 4 m², 1.8 m wide |
| `SAUNA` | | `BENCH`, `HEATER` | 1.8 m², 1.2 m wide; doors open outward, a `SHOWER` next door |
| `GARAGE` | | | 19.2 m², 3.2 m wide, 6.0 m long; a garage door to the outside |

Fixtures count when their footprint's centre lies in the room, so an open kitchen merged into a living room is checked on its own, while members of one `TYPE`, such as a bathroom and its bay, are checked together. These are deliberately modest defaults for catching mistakes, not a building code.

The bedroom, sauna and garage sizes come from these sources:

- **Bedroom:** the UK's *Technical housing standards – nationally described space standard* (DCLG, 2015), 10(c)–(e): a single bedroom at least 7.5 m² and 2.15 m wide, a double or twin bedroom at least 11.5 m², one double at least 2.75 m wide and every other 2.55 m. PlanDL counts a bedroom as a double when its bed is 1300 mm or wider, or it has two beds.

- **Sauna:** sauna guides give 600 mm of bench a person, on benches in two or three tiers: an upper bench 500–600 mm deep (Harvia makes them 500 or 600 mm), about 1–1.1 m up and at most 1.2 m under the ceiling, and a lower bench 400–500 mm deep, or 350 mm where space is tight, about 410–460 mm below it. A sauna `BENCH` is 1050 mm deep in two tiers and keeps 600 mm clear in front of the lower one. The smallest home saunas, for two, are about 1.2 × 1.5 m. Heater manuals give the safety distance in front of the heater, free of benches and anything else that burns: 50–870 mm depending on the model (Helo's Himalaya asks 870 mm, the Saunum Spa Session 50 mm). PlanDL keeps 500 mm; write the figure from your heater's manual with `CLEARANCE`.
- **Garage:** the UK's *Manual for Streets* (DfT, 2007) asks at least 3.0 × 6.0 m inside a garage for one car. PlanDL asks 3.2 m wide, so the 1.8 m `CAR` keeps its 700 mm on each side to open its doors. Standard garage doors are 2.4 m wide for one car and 4.8 m for two, 2.1 m high.
- **Barbecue:** Weber's grill manuals ask that no combustible material be within 24 in (610 mm) of the grill; PlanDL keeps 600 mm on every side. The US fire codes (IFC 308.1.4, NFPA 1) keep open-flame cooking 10 ft (3 m) from combustible construction at flats, and fire services advise the same at houses, which the codes exempt; `BARBECUE_NEAR_HOUSE` keeps 3 m from the house's outer walls.
- **Plot:** the UK's Approved Document M asks 900 mm clear on an approach route to a dwelling, and the US ADA 36 in (915 mm) for an accessible route, so a `WALKWAY` is at least 900 mm wide. Gate makers ask 10–12 ft (3.0–3.7 m) clear for a car to drive through, so a gate in line with a garage door or carport is at least 3 m wide.
- **Trees:** NHBC Standards chapter 4.2, *Building near trees*, sets foundation depths on shrinkable soils by a tree's mature height and its distance from the house.
- **Pool:** US public-pool codes ask a continuous deck at least 4 ft (1.2 m) wide round the water (for example Idaho 16.02.14, Massachusetts 105 CMR 435.13, Oklahoma 310:315-7-6). A `POOL` keeps 1.2 m clear on its front and ends, and has paving 1.2 m deep on every side not against a wall (a convention: coping and a walkway all round); see [Defaults](../defaults/#saunas-pools-and-garages).
