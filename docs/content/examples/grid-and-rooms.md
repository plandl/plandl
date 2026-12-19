---
title: Grid and rooms
seoTitle: "Grid and rooms: laying out a PlanDL floor plan"
description: "PlanDL's grid: lines written absolute, +X or -X, a named line added later, rooms as rectangles of cells, room types and labels, and the walls."
weight: 3
images: ["/og/examples/grid-and-rooms.png"]
imageAlt: "PlanDL plan on a numbered grid: a bedroom, a hall, a study, a box room and a linen cupboard along the bottom, and a living room across the whole top row"
---

{{< plandl-view name="grid-and-rooms" alt="PlanDL plan on a numbered grid: a bedroom, a hall, a study, a box room and a linen cupboard along the bottom, and a living room across the whole top row" source=true >}}

Every PlanDL plan starts with a grid. `GRID` lists the lines after the one at 0, across (`LINES_X`) and up (`LINES_Y`), and every room is a rectangle of the cells between them. The drawing numbers the lines; those numbers are what `X` and `Y` use.

**Writing the lines.** A line is absolute (`3.6m`), `+1.4m` from the line before, or `-1.2m` back from the line after. So `LINES_X=[3.6m,+1.4m,8.4m]` puts lines at 0, 3.6, 5 and 8.4 m, and `LINES_Y=[-1.2m,4.2m,+3m]` at 0, 3, 4.2 and 7.2 m. Use whichever says what you mean: a 1.4 m hall is `+1.4m`, a 1.2 m box room under a fixed line is `-1.2m`.

**Rooms by index.** `X=[0,1]` runs from line 0 to line 1, so the bedroom is 3.6 m across on the grid. X runs to the right and Y up the drawing, so `Y=[2,3]` is the top row, and a room's `TOP` wall is at its high Y. A room may span several cells, as the living room spans the whole top row across lines 1 and 2. No two rooms overlap, every cell inside the house belongs to a room, and every line is the edge of something.

**Adding a line later.** The linen cupboard was cut off the box room after the plan was written. A line put into `LINES_X` would have renumbered line 3 and every `X` that names it, so it is a named line instead: `GRIDLINE NAME=Closet X=-1.1m FROM=3` stands 1.1 m before line 3, takes no index, and the rooms on it write `X=[2,Closet]` and `X=[Closet,3]`. Nothing else in the plan changes. An agent [changing a plan](../changeset/) adds a line this way, in one line of its changeset.

**Walls on the lines.** Walls stand only on grid lines: inner walls 100 mm thick centred on the line, outer walls 400 mm with 50 mm inside the line, so a room is 100 mm smaller inside than its cells each way. `plandl check` prints each room's inner size; open **Source** and then **Check** under the drawing to read them.

**Names, labels and types.** `NAME` is how other lines refer to a room (`WALL=Study_RIGHT`, `BETWEEN=[Hall,Study]`); `LABEL="Box room"` is what the drawing shows instead. `TYPE` says what the room is for: `LIVING`, `KITCHEN`, `DINING`, `BEDROOM`, `BATHROOM`, `WC`, `CIRCULATION`, `STORAGE`, `UTILITY`, `OFFICE`, `SAUNA` or `GARAGE`. A typed room is held to its type's rules: a bedroom needs a window and a bed, a kitchen a sink, an oven and a fridge. An untyped room gets only the geometric checks.

**Sides, not compass points.** `TOP`, `BOTTOM`, `LEFT` and `RIGHT` are sides of the drawing, so a plan can be turned without renaming anything: `plandl orient --rotate 90` turns the source, and the viewer's **Sun** panel sets where north is.

The [language reference](../../docs/language/#grid) has the whole of `GRID`, [`GRIDLINE`](../../docs/language/#named-grid-lines) and `ROOM`.
