---
title: Compound rooms
seoTitle: "Compound rooms: L-shaped rooms with merge"
description: "Compound rooms in PlanDL: `merge` joins rectangles into one L-shaped space, drops the walls between them, and keeps each member's walls named."
weight: 6
aliases:
  - /auto-extend/
  - /compound-rooms/
  - /examples/compound-rooms/
images: ["/og/examples/auto-extend.png"]
imageAlt: "PlanDL plan: bedroom with a merged wardrobe"
---

{{< plandl-view name="auto-extend" alt="Bedroom with a merged wardrobe" source=true >}}

`Bedroom` merges `Wardrobe`, so the wall between them is omitted and the bedroom's area includes both rectangles. Each member is its own rectangle; the parent lists its members in `"merge":["Wardrobe"]` rather than covering them. The wardrobe keeps its own name for its walls (`Wardrobe.top`) and its own `type`. The values in each `"inferred"` are what `plandl infer` writes: the compiler's sizes, areas and access, not part of the design.

Rooms merge only rooms, and terraces only terraces. A space has at most one parent. Furniture may stand across the members, on the compound's floor: a piece on one member's wall may run on past where the wall steps. Larger compounds are in the complete plans: the [three-bedroom house](../three-bedroom-house/) merges its open kitchen into the living room, as a member with its own `"type":"kitchen"`, so it is still checked as a kitchen, and the [storeys](../storeys/) plan merges a corner of the living room beside the stair. A wall at an angle between two rooms is a [diagonal wall](../diagonal-walls/), made of half rooms merged in the same way.

The [language reference](../../docs/language/#compound-rooms) has the rules.
