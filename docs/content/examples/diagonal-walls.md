---
title: Diagonal walls
seoTitle: "Diagonal walls: half rooms with angled walls"
description: "A PlanDL floor plan with two diagonal walls: an inner one at an angle between bedroom and living room, and an outer one that cuts off a corner, with a window."
weight: 7
images: ["/og/examples/diagonal-walls.png"]
imageAlt: "PlanDL plan: a small house with a bedroom, hall and bathroom along the bottom, a kitchen and living room above, an angled wall with a door between the bedroom and the living room, and the top-right corner of the house cut off by a diagonal wall with a window"
---

{{< plandl-view name="diagonal-walls" alt="A small house with a bedroom, hall and bathroom along the bottom, a kitchen and living room above, an angled wall with a door between the bedroom and the living room, and the top-right corner of the house cut off by a diagonal wall with a window" source=true >}}

Every wall in PlanDL lies on a grid line, except a diagonal. A `room` with `half` keeps one triangle of its grid rectangle, the one with its right angle at the corner it names, and a diagonal wall runs across the rectangle between the two other corners.

The rectangle `"x":[1,2],"y":[0,1]` holds two half rooms. `BedroomNook` is its `"half":"bottom_left"` and is merged into the bedroom on its left; `LivingNook` is the `"half":"top_right"` and is merged into the living room above it. So the bedroom gains a triangle of floor beyond its right-hand grid line, the living room one below its bottom grid line, and the 100 mm inner wall between them runs at an angle. The two rooms share only that wall, so `"door:Living-Bedroom":{"between":["Living","Bedroom"],"at":"center"}` puts the door in the middle of it. The hall's opening into the living room is in the nook's right leg, a straight wall on a grid line.

The bay in the top-right corner is the `"half":"bottom_left"` of `"x":[3,4],"y":[1,2]` with nothing in the other half, so its diagonal is an outer wall: 50 mm inside the line, like any non-bearing outer wall, and 350 mm outside. `"window:1":{"wall":"diagonal","offset":"700mm","width":"2.4m"}` in the bay puts a window in it, 700 mm along its inner face from the end with the lower x. Where a diagonal meets a straight wall, the corner is mitred.

Furniture stands only against straight walls. The wardrobe stands on the bedroom's bottom wall where it runs on under the nook, and `plandl check` makes sure its 600 mm depth fits in front of the diagonal along its whole width; the armchair in the bay stands against the bay's bottom leg. The room table lists each half by the two legs of its triangle, and its area. The [language reference](../../docs/language/#diagonal-walls) describes half rooms and diagonal walls.
