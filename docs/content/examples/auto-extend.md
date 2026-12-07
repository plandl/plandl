---
title: Compound rooms
seoTitle: "Compound rooms: L-shaped rooms with MERGE"
description: "Compound rooms in PlanDL: MERGE joins rectangles into one L-shaped space, drops the walls between them, and keeps each member's walls named."
aliases:
  - /auto-extend/
  - /compound-rooms/
images: ["/og/examples/auto-extend.png"]
imageAlt: "PlanDL plan: bedroom with a merged wardrobe"
---

{{< plandl-view name="auto-extend" alt="Bedroom with a merged wardrobe" source=true >}}

`Bedroom` merges `Wardrobe`, so the wall between them is omitted and the bedroom's area includes both rectangles. Each member is its own rectangle; the parent lists its members in `MERGE` rather than covering them. The wardrobe keeps its own name for its walls (`Wardrobe_TOP`) and its own type.
