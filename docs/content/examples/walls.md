---
title: Wall thickness and bearing walls
seoTitle: "Wall thickness and bearing walls"
description: "PlanDL walls: DEFAULT sets inner, bearing and outer wall thickness for the plan, BEARING marks whole grid lines as load-bearing, and rooms lose floor to them."
weight: 8
images: ["/og/examples/walls.png"]
imageAlt: "PlanDL plan with thick walls: a living room on the left behind a thick bearing wall, a hall, and a study and a bedroom on the right"
---

{{< plandl-view name="walls" alt="PlanDL plan with thick walls: a living room on the left behind a thick bearing wall, a hall, and a study and a bedroom on the right" source=true >}}

Walls stand on grid lines, so changing their thickness never moves a room on the grid: it only changes how much floor each room keeps inside.

**`DEFAULT`** sets the three thicknesses for the whole plan. Without it, inner walls are 100 mm, bearing walls 250 mm and outer walls 400 mm. This plan has 120 mm inner walls, 300 mm bearing walls and 500 mm outer walls, written `DEFAULT INNER_THICKNESS=120mm BEARING_THICKNESS=300mm OUTER_THICKNESS=500mm`. Inner walls may not be thicker than bearing walls, nor bearing walls than outer ones.

**`BEARING X=[1]`** marks the whole vertical grid line 1 as bearing: the wall between the living room and the hall carries the floor or roof above, and is drawn thicker. Inner and bearing walls are centred on their line, so the rooms on either side each give up 150 mm to it instead of 60 mm. `BEARING Y=[...]` marks horizontal lines.

**Outer walls** stand mostly outside their grid line: half the inner thickness inside (60 mm here), the rest outside (440 mm). A terrace's ground reaches past its grid lines by the same rule, so it lines up with the outer face of the house.

Open **Source** and then **Check** under the drawing to see each room's inner size, and compare it with the [grid and rooms](../grid-and-rooms/) plan, which keeps the default walls.

The [language reference](../../docs/language/#wall-defaults-and-bearing-lines) has the rules.
