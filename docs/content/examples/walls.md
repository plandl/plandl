---
title: Wall thickness, bearing walls and columns
seoTitle: "Wall thickness, bearing walls and columns"
description: "PlanDL walls: default sets the wall thicknesses for the plan, bearing marks whole grid lines as load-bearing, and a column stands where two lines cross."
weight: 8
images: ["/og/examples/walls.png"]
imageAlt: "PlanDL plan with thick walls: a large living room with a round column in the middle, a bearing wall, a hall, and a study and a bedroom on the right"
---

{{< plandl-view name="walls" alt="PlanDL plan with thick walls: a large living room with a round column in the middle, a bearing wall, a hall, and a study and a bedroom on the right" source=true >}}

Walls stand on grid lines, so changing their thickness never moves a room on the grid: it only changes how much floor each room keeps inside.

**`"default"`** sets the three thicknesses for the whole plan. Without it, inner walls are 100 mm, bearing walls 250 mm and outer walls 400 mm. This plan has 120 mm inner walls, 300 mm bearing walls and 500 mm outer walls, written `"default":{"inner_thickness":"120mm","bearing_thickness":"300mm","outer_thickness":"500mm"}`. Inner walls may not be thicker than bearing walls, nor bearing walls than outer ones.

**`"bearing:1":{"x":[2],"y":[1]}`** marks a whole vertical and a whole horizontal grid line as bearing: the walls between the living room and the hall, and between the study and the bedroom, carry the floor or roof above, and are drawn thicker. Inner and bearing walls are centred on their line, so the rooms on either side each give up 150 mm to it instead of 60 mm.

**`"column:1":{"x":1,"y":1}`** stands where x line 1 crosses y line 1, and at least one of the two lines must be bearing. Line y 1 is bearing but has no wall on it in the open living room: a beam there rests on this round column, 300 mm across (`"shape":"round","width":"300mm"`), and on `"column:2":{"x":0,"y":1}`, which is part of the outer wall. In an outer wall a column's outer face lines up with the wall's, so this one, 700 mm in a 500 mm wall, stands 200 mm out into the room as a pier. A column is 250 mm square unless you write `width` along x and `depth` along y. It is as solid as a wall, so `plandl check` reports furniture, doors, windows and clearances it gets in the way of. The room's area does not change.

**Outer walls** stand mostly outside their grid line: half the inner thickness inside (60 mm here), the rest outside (440 mm). A terrace's ground reaches past its grid lines by the same rule, so it lines up with the outer face of the house.

Open **Source** and then **Check** under the drawing to see each room's inner size, and compare it with the [grid and rooms](../grid-and-rooms/) plan, which keeps the default walls.

The [language reference](../../docs/language/#wall-defaults-and-bearing-lines) has the rules, for [columns](../../docs/language/#columns) too.
