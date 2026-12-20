---
title: Grid and rooms
seoTitle: "Grid and rooms: laying out a PlanDL floor plan"
description: "PlanDL's grid: lines written absolute, +x or -x, a named line added later, rooms as rectangles of cells, room types and labels, and the walls."
weight: 3
images: ["/og/examples/grid-and-rooms.png"]
imageAlt: "PlanDL plan on a numbered grid: a bedroom, a hall, a study, a box room and a linen cupboard along the bottom, and a living room across the whole top row"
---

{{< plandl-view name="grid-and-rooms" alt="PlanDL plan on a numbered grid: a bedroom, a hall, a study, a box room and a linen cupboard along the bottom, and a living room across the whole top row" source=true >}}

Every PlanDL plan starts with a grid. `"grid"` lists the lines after the one at 0, across (`lines_x`) and up (`lines_y`), and every room is a rectangle of the cells between them. The drawing numbers the lines; those numbers are what a room's `x` and `y` use.

**Writing the lines.** A line is absolute (`"3.6m"`), `"+1.4m"` from the line before, or `"-1.2m"` back from the line after. So `"lines_x":["3.6m","+1.4m","8.4m"]` puts lines at 0, 3.6, 5 and 8.4 m, and `"lines_y":["-1.2m","4.2m","+3m"]` at 0, 3, 4.2 and 7.2 m. Use whichever says what you mean: a 1.4 m hall is `"+1.4m"`, a 1.2 m box room under a fixed line is `"-1.2m"`.

**Rooms by index.** `"x":[0,1]` runs from line 0 to line 1, so the bedroom is 3.6 m across on the grid. x runs to the right and y up the drawing, so `"y":[2,3]` is the top row, and a room's `top` wall is at its high y. A room may span several cells, as the living room spans the whole top row across lines 1 and 2. No two rooms overlap, every cell inside the house belongs to a room, and every line is the edge of something.

**Adding a line later.** The linen cupboard was cut off the box room after the plan was written. A line put into `lines_x` would have renumbered line 3 and every `x` that names it, so it is a named line instead: `"gridline:Closet":{"x":"-1.1m","from":3}` stands 1.1 m before line 3, takes no index, and the rooms on it write `"x":[2,"Closet"]` and `"x":["Closet",3]`. Nothing else in the plan changes. An agent [changing a plan](../changeset/) adds a line this way, with one object in its patch.

**Walls on the lines.** Walls stand only on grid lines: inner walls 100 mm thick centred on the line, outer walls 400 mm with 50 mm inside the line, so a room is 100 mm smaller inside than its cells each way. `plandl check` prints each room's inner size; open **Source** and then **Check** under the drawing to read them.

**Names, labels and types.** The name in a room's key, `Study` in `"room:Study"`, is how the rest of the plan refers to it (`Study.right`, `"between":["Hall","Study"]`); `"label":"Box room"` is what the drawing shows instead. `type` says what the room is for: `living`, `kitchen`, `dining`, `bedroom`, `bathroom`, `wc`, `circulation`, `storage`, `utility`, `office`, `sauna` or `garage`. A typed room is held to its type's rules: a bedroom needs a window and a bed, a kitchen a sink, an oven and a fridge. An untyped room gets only the geometric checks.

**Sides, not compass points.** `top`, `bottom`, `left` and `right` are sides of the drawing, so a plan can be turned without renaming anything: `plandl orient --rotate 90` turns the source, and the viewer's **Sun** panel sets where north is.

The [language reference](../../docs/language/#grid) has the whole of `grid`, [`gridline`](../../docs/language/#named-grid-lines) and `room`.
