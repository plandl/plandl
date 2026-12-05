---
title: Checks
seoTitle: "Checks: unreachable rooms, blocked doors, windows"
description: "What plandl check reports: errors that reject a floor plan, and warnings for unreachable rooms, blocked doors, and missing windows or fixtures."
weight: 6
---

`plandl check` reports two kinds of problems. **Errors** reject the plan: it cannot be resolved or drawn. **Warnings** leave the plan valid but mark what an architect would redline: a room nobody can enter, a wardrobe in the way of a door, a bedroom without a window. Every message names the lines involved and gives numbers (offsets, widths, areas) so it can be fixed in one edit.

```text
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

This is a deliberately broken 13-line plan with a defect on almost every line. After the warnings, `check` prints a table of every room with its type, inner size, area, the spaces it opens onto, and its window count, followed by the net area and the share taken by circulation. `--quiet` leaves the table out, `--json` returns everything as data, and `--strict` makes warnings fail the command, which suits automated pipelines and agents. `plandl lint` is the same command.

Each diagnostic reads `file:line:column: error|warning CODE message`, in source order, so problems can be fixed from the top down. A plan with errors is reported on standard error with a summary line first:

```text
$ plandl check house.plandl
house.plandl: invalid, 2 errors
house.plandl:5:1: error UNKNOWN_ROOM DOOR BETWEEN names unknown room Livng. Did you mean Living?
house.plandl:8:1: error UNKNOWN_COMMAND Unknown command WINDWO. Did you mean WINDOW?
```

A misspelt room, wall or command is answered with the closest name in the plan. The exit status is `0` for a valid plan (with `--strict`, one without warnings), `1` for a plan with errors (with `--strict`, also warnings), and `2` for bad arguments or a file that cannot be read.

## Errors

Errors cover syntax (including a name with a misplaced dash, `INVALID_NAME`, and a backslash escape other than `\"` or `\\` in quoted text, `INVALID_ESCAPE`), a [`VERSION`](../language/#version) this compiler does not read (`UNSUPPORTED_VERSION`, `INVALID_VERSION`) or that is not the first line (`VERSION_NOT_FIRST`, `DUPLICATE_VERSION`), unknown names and walls, the grid (unresolvable or non-increasing lines), overlapping spaces, rooms with no interior once walls are applied, invalid merges, furniture and openings that do not fit their wall or room, and `BETWEEN` spaces that share no wall or too little of it. [Half rooms](../language/#diagonal-walls) add one: furniture on a diagonal wall (`FURNITURE_ON_DIAGONAL`, which names the room's legs to use instead). A rectangle shared by anything but two opposite halves is `ROOM_OVERLAP`, which names the `HALF` that may share it. See [Geometry and validation](../geometry/#validation).

Plans with [storeys](../language/#storeys-stairs-and-voids) add a few more: a space, door, or furniture line before the first `STOREY`; `DEFAULT` or `BEARING` inside a storey; a name used on two storeys; a line that names a room on another storey (`WRONG_STOREY`, which says where to move it); a `STAIR` on the top storey, with nowhere to rise to; a `VOID` on the first storey; and a room on the storey above a stair that uses the stair's cells. `STAIR` and `VOID` in a plan without `STOREY` lines are rejected with `STOREY_REQUIRED`.

## Warnings

| Code | Reported when |
|---|---|
| `MISSING_VERSION` | The plan has no `VERSION` line. It is read as PlanDL 1.0; start it with `VERSION 1.0`. |
| `QUOTED_NAME` | A `NAME` is quoted text that is not a bare word, such as `NAME="Main bedroom"`, so every reference has to quote it too. Give it a bare name and draw the text with [`LABEL`](../language/#names-and-labels). |
| `NO_ENTRANCE` | No door or opening leads outside. |
| `UNREACHABLE_ROOM` | A room has no door or opening, or its doors lead only to rooms that cannot be reached from an entrance. The message lists what the room borders. |
| `ACCESS_THROUGH_ROOM` | A typed room is entered only through a bathroom, WC, storage room, or (for bedrooms) a kitchen or another bedroom. |
| `WET_ROOM_OFF_KITCHEN` | A bathroom or WC opens directly off a kitchen. |
| `DOOR_INTO_CORRIDOR` | A door swings into a `CIRCULATION` room instead of into the room it serves. WCs and storage rooms are exempt. |
| `NO_WINDOW` | A `LIVING`, `KITCHEN`, `DINING`, `BEDROOM`, or `OFFICE` room has no window in an outer wall. |
| `WINDOW_IN_INNER_WALL` | A window sits in a wall between two rooms. |
| `MISSING_FIXTURE` | A typed room lacks its fixtures (see below). |
| `MISPLACED_FIXTURE` | A toilet, shower, or bathtub stands in a dry room, a bed in a kitchen, bathroom, WC, or hall, or a `CAR` anywhere but a [carport](../language/#carports). |
| `ROOM_TOO_SMALL` | A typed room is below its minimum area or width. |
| `CARPORT_TOO_SMALL` | A carport is smaller inside than 3.0 × 5.5 m, the least for one car with room to open its doors and walk round it. |
| `CARPORT_NO_ENTRY` | A carport has no edge to the outside with a way in at least 2.4 m wide between its posts, so no car can drive in. |
| `CARPORT_NOT_ON_GROUND` | A carport is on an upper storey, where no car can reach it. |
| `CIRCULATION_SHARE` | `CIRCULATION` rooms and stairs take more than 20% of the net area. Typical homes use 10–15%. |
| `FURNITURE_OVERLAP` | Two pieces of furniture overlap, most often in a corner between perpendicular walls, or a piece stands on a carport post. |
| `FURNITURE_IN_DOOR_SWING` | Furniture stands in the quarter circle a door leaf sweeps. |
| `WARDROBE_TOO_SHALLOW` | A `WARDROBE` is less than 600 mm deep, too shallow for coat hangers. 700 mm is usual. |
| `WARDROBE_WALL_GAP` | A `WARDROBE` end stops less than 150 mm short of a wall, a slot too narrow to use or clean. The message gives the `OFFSET` and `WIDTH` that run it to the wall. A piece of furniture standing in the gap is fine. |
| `SHOWER_NOT_IN_CORNER` | A `QUADRANT`, `PENTAGON` or `CORNER` shower is not in a room corner: its back stands off its wall (`PADDING`), or its named end stops short of the wall beside it. These showers are entered across the corner, so the message gives the `OFFSET` that puts them in it. |
| `DOOR_SWINGS_COLLIDE` | Two door leaves sweep the same floor. |
| `CLEARANCE_BLOCKED` | Furniture stands in another item's [clearance](../language/#clearances): the aisle in front of a counter, the space round a table or a bed, the landing at a door. A carport's posts count too: a post in the strip beside a car where its doors open. For a window, only tall furniture (`WARDROBE`, `FRIDGE`) counts. |
| `CLEARANCE_INTO_WALL` | A clearance runs into a wall. The message says how far away the wall is, or how much it cuts off the side. |
| `CURTAINS_BLOCKED` | Furniture stands where a window's curtains hang. |
| `OPENINGS_OVERLAP` | Two openings overlap on the same wall. |
| `OPENING_SPANS_ROOMS` | A door or opening spans the walls of two different rooms. |
| `ENCLOSED_EMPTY_CELL` | A grid cell surrounded by rooms belongs to no room. |
| `UNUSED_GRID_LINE` | A [grid line](../language/#grid) is the edge of no `ROOM`, `TERRACE`, `STAIR` or `VOID` on any storey: it draws no wall and can go. Plans converted from drawings or edited by hand often keep one. A line between `MERGE` members counts as used; a `BEARING` index alone does not. The message gives the `LINES_X` or `LINES_Y` to write without the line (relative entries rewritten so the other lines stay put) and says to lower the indices above it by one. Line 0 always exists, so for it the message moves the grid down to start at the lowest used line. |
| `STOREY_NOT_REACHED` | No space on a storey can be reached from an entrance, because no connected stair arrives there. Reported once instead of a warning per room. |
| `STAIR_NOT_CONNECTED` | A stair has no door or opening on one of the two storeys it joins. The message lists what it borders there. |
| `STAIR_WRONG_END` | On the lower storey a stair is entered only away from its foot, or on the upper storey left only away from its head. The message says where the foot or head is: an end, the half of a U, or the side of an L or C and the floor inside it. |
| `STAIR_TOO_STEEP` | Even with risers of 200 mm, the straight flights leave treads shallower than 220 mm. The message gives the length needed. |
| `STAIR_TOO_NARROW` | A flight is narrower than 800 mm: the stair's clear width, half of it for a U, or `WIDTH` for an L or C. |
| `UNSUPPORTED_ROOM` | A room on an upper storey stands, at least in part, over no room or stair of the storey below, and is not marked `OVERHANG=TRUE`. |
| `VOID_NOT_OVER_ROOM` | A `VOID` does not open onto a room of the storey below. |
| `BEARING_NOT_STACKED` | A wall on a `BEARING` line of an upper storey has no wall under it on the storey below. |
| `INFER_MISMATCH` | A value written after `INFER` differs from the computed one. |

Overlaps smaller than 0.01 m² are treated as touching and not reported.

With storeys, reachability, the circulation share, and the room table cover the whole building: a stair joins the storeys it connects, so `check` follows it from the entrance to every room upstairs. A terrace on the first storey is outdoor ground; one on an upper storey is a balcony and does not count as an entrance. The room, window, fixture, size, and collision checks run on each storey on its own. The room table gains a `STOREY` column and the net area of each storey.

## Room type rules

| Type | Window | Fixtures | Minimum |
|---|---|---|---|
| `LIVING` | required | | 10 m², 2.8 m wide |
| `KITCHEN` | required | `SINK`, `OVEN`, `FRIDGE` | 4 m², 1.5 m wide |
| `DINING` | required | | 5 m², 2.0 m wide |
| `BEDROOM` | required | `BED` | 6.5 m², 2.1 m wide |
| `BATHROOM` | | `SINK` and `SHOWER` or `BATHTUB` | 2.5 m², 1.4 m wide |
| `WC` | | `TOILET` | 0.9 m², 0.8 m wide |
| `CIRCULATION` | | | 0.9 m wide; counts toward the circulation share |
| `STORAGE` | | | |
| `UTILITY` | | | 1.5 m², 1.0 m wide |
| `OFFICE` | required | | 4 m², 1.8 m wide |

Fixtures count when their footprint's centre lies in the room, so an open kitchen merged into a living room is checked on its own. These are deliberately modest defaults for catching mistakes, not a building code.
