---
title: Shower shapes
seoTitle: "Shower shapes: quadrant, pentagon and walk-in"
description: "PlanDL shower shapes side by side: tray, quadrant, offset quadrant, pentagon, corner and walk-in showers, each with the clear floor its entry needs."
weight: 23
images: ["/og/examples/shower-shapes.png"]
imageAlt: "PlanDL plan of six shower rooms on either side of a deck, one shower shape in each: a plain tray, a quadrant and an offset quadrant along the top, a pentagon, a corner shower and a walk-in along the bottom"
---

{{< plandl-view name="shower-shapes" alt="PlanDL plan of six shower rooms on either side of a deck, one shower shape in each: a plain tray, a quadrant and an offset quadrant along the top, a pentagon, a corner shower and a walk-in along the bottom" source=true >}}

Six shower rooms face each other across a deck, like beach cabins. Each room is 2.1 × 2.3 m inside and holds the same three fixtures, a shower, a toilet and a basin, so the only thing that changes from room to room is the shower. The top row stands its showers in the top-left corner and the bottom row in the bottom-left corner, since each row is entered from the deck. Turn on **Clearances**, the dashed-square icon under the drawing, to compare the clear floor each one needs.

- **Tray** is a plain shower: `"shower:1":{"wall":"top","offset":"0mm","width":"900mm","depth":"900mm"}`. Its door runs along the whole front, so it keeps a 700 mm strip across that front, as wide as the tray.
- **Quadrant** stands in the corner with a curved door: `"quadrant":"start"` puts it at the start of its wall, the corner where `offset` 0 is. You enter across the corner, so it keeps only a 700 × 700 mm square in front of the door, turned to face it.
- **Offset** is a quadrant longer along the wall than it is deep, `"width":"1200mm","depth":"800mm"`, for a room too narrow for a square tray.
- **Pentagon** has a straight door across the corner, `"pentagon":"start"`, with the same square of clear floor in front of it.
- **Corner** has two sliding doors that meet at the outer corner, `"corner":"start"`, and is entered where they meet.
- **WalkIn** has a fixed screen along its front and an open end, `"walk_in":"start"`. It needs clear floor only in front of that opening, 700 mm out from it and exactly as wide as it: 500 mm on this 1.2 m tray, a third of a longer one.

A shaped shower must stand in a room corner, the end its value names. `plandl check` warns `SHOWER_NOT_IN_CORNER` when it does not, and reports any fixture that stands in a shower's clear floor. The sizes follow BS 6465-2's shower activity space; the [Defaults](../../docs/defaults/#clearances) page lists them, and the [language reference](../../docs/language/) describes each shape.
