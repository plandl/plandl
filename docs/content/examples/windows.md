---
title: Windows
seoTitle: "Windows: tall, French windows and curtains"
description: "PlanDL windows: a window with a sill, a floor-to-ceiling pane, French windows with one leaf or a pair opening in or out, curtains, and the floor they keep free."
weight: 5
images: ["/og/examples/windows.png"]
imageAlt: "PlanDL plan: a living room and a bedroom with a terrace behind, a curtained window, a tall fixed pane behind a sofa, a pair of French windows onto the terrace and a single French window in the bedroom"
---

{{< plandl-view name="windows" alt="PlanDL plan: a living room and a bedroom with a terrace behind, a curtained window, a tall fixed pane behind a sofa, a pair of French windows onto the terrace and a single French window in the bedroom" source=true >}}

`WINDOW WALL=Living_LEFT OFFSET=1.4m WIDTH=1.6m` puts a window in a wall, `WIDTH` along it from `OFFSET`. Windows go only in outer walls, onto the outside or onto a terrace; a window between two rooms is `WINDOW_IN_INNER_WALL`. Living rooms, bedrooms, kitchens, dining rooms and studies each need one.

- **A window with a sill** keeps 600 mm in front of it free of tall furniture, a wardrobe, a fridge or coat hooks. Low furniture, a sofa, a bed or a desk, may stand under it.
- **`CURTAINS=TRUE`** hangs curtains 150 mm into the room, running 200 mm past each side of the glass. Nothing may stand where they hang.
- **`TALL=TRUE`** takes the glass down to the floor, with no sill. Nothing may stand in front of it, unless it is fixed glass with `CLEARANCE=0`, as the pane behind the sofa is here.
- **A French window**, `TALL=TRUE OPENING=OUTWARD`, has leaves that swing like a door's, a pair by default, here out onto the terrace. Its leaves keep their swing clear, as a door's do. It lets light in but connects nothing: the way out is still a `DOOR`.
- **One leaf**: `LEAVES=1 HINGE=LEFT`, hinged on the left as seen from inside, here opening into the bedroom.

Above the first storey, a tall window with no floor outside gets a guard across it, a Juliet balcony; the [two-storey house](../two-storey/) has one. Turn on **Clearances** to see the floor each window keeps free, and 3D to see the glass.

The [language reference](../../docs/language/#tall-windows) covers tall and French windows and curtains.
