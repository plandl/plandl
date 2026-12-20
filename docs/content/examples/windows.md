---
title: Windows
seoTitle: "Windows: tall windows, doors in windows, curtains"
description: "PlanDL windows: a window with a sill, a pane down to the floor, glass up to the ceiling, doors set into windows, curtains, and the floor they keep free."
weight: 5
images: ["/og/examples/windows.png"]
imageAlt: "PlanDL plan: a living room and a bedroom with a terrace behind, a curtained window, a tall fixed pane behind a sofa, a glass wall with a pair of doors in it onto the terrace and a glass door beside a window in the bedroom"
---

{{< plandl-view name="windows" alt="PlanDL plan: a living room and a bedroom with a terrace behind, a curtained window, a tall fixed pane behind a sofa, a glass wall with a pair of doors in it onto the terrace and a glass door beside a window in the bedroom" source=true >}}

`"window:1":{"wall":"left","offset":"1.4m","width":"1.6m"}`, in the living room, puts a window in its left wall, `width` along it from `offset`. Windows go only in outer walls, onto the outside or onto a terrace; a window between two rooms is `WINDOW_IN_INNER_WALL`. Living rooms, bedrooms, kitchens, dining rooms and studies each need one.

- **A window with a sill** keeps 600 mm in front of it free of tall furniture, a wardrobe, a fridge or coat hooks. Low furniture, a sofa, a bed or a desk, may stand under it.
- **`"curtains":true`** hangs curtains 150 mm into the room, running 200 mm past each side of the glass. Nothing may stand where they hang.
- **`"tall":true`** takes the glass down to the floor, with no sill. Nothing may stand in front of it, unless it is fixed glass with `"clearance":0`, as the pane behind the sofa is here.
- **`"tall":"ceiling"`** takes the glass up to the ceiling as well, so it goes on over the doors, which are 2.1 m high.
- **A window never opens.** What opens is a `door`, and one placed inside a window on the same wall is set into it: here a pair of glass leaves out onto the terrace, and in the bedroom a single one at the end of a window with a sill. The [glass doors](../glass-doors/) page has more of them.

Above the first storey, a tall window with no floor outside gets a guard across it, a Juliet balcony; the [two-storey house](../two-storey/) has one. Turn on **Clearances** to see the floor each window keeps free, and 3D to see the glass.

The [language reference](../../docs/language/#tall-windows) covers tall windows, doors in windows and curtains.
