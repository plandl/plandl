---
title: Storeys, voids and balconies
seoTitle: "Storeys, voids and balconies in a floor plan"
description: "PlanDL storeys on one grid: a straight stair, a double-height living room under a void, a balcony, and a bedroom that overhangs the floor below."
weight: 9
images: ["/og/examples/storeys.png"]
imageAlt: "PlanDL plan of two storeys side by side: on the ground floor a living room, a hall, a kitchen and a straight stair; on the first floor a landing, a study with a balcony, a bedroom that projects past the floor below, a bathroom, and a double-height void over the living room"
---

{{< plandl-view name="storeys" alt="PlanDL plan of two storeys side by side: on the ground floor a living room, a hall, a kitchen and a straight stair; on the first floor a landing, a study with a balcony, a bedroom that projects past the floor below, a bathroom, and a double-height void over the living room" source=true >}}

`"storey:Ground":{"height":3000,...}` holds a floor, lowest first, and everything on that floor is written inside it. All the storeys share the plan's one grid, so `x` and `y` name the same place on every floor and walls line up between them. `height` is floor to floor. Use the **Storey** menu under the drawing to show one floor at a time, and 3D to see them stacked.

- **The stair** is written once, in the storey it starts from, and rises to the next. It takes the same cells on both: the flight on the ground floor, the stairwell upstairs. `"up":"left"` is the way you walk going up, so its foot is at the right end, opening off the hall, and its head at the left end, onto the landing. The compiler picks the risers: here a 3 m storey over a 3.4 m run. The [stair shapes](../stair-shapes/) page has stairs that turn.
- **A `void`** leaves the floor out over a room below: the front of the living room is double height, overlooked from the landing through an `opening`, which goes up to the ceiling and has [a railing across it](../../docs/language/#openings-onto-stairs-and-voids). It has no floor area.
- **`"overhang":true`** marks a room that reaches past the storey below. The bedroom projects 1.2 m over the garden. Without it, an upper room must stand over rooms or the stair.
- **A terrace upstairs is a balcony.** It needs nothing under it, and a door onto it is not an entrance.

Names are unique across all storeys, so a door upstairs is written `"door:Landing-Bedroom":{"between":["Landing","Bedroom"]}` in the upper storey, with no storey prefix. Each storey has a roof wherever nothing stands on it; see [roofs](../roofs/).

The [language reference](../../docs/language/#storeys-stairs-and-voids) has storeys, stairs and voids.
