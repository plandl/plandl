---
title: A stair with uneven flights
seoTitle: "A U stair with flights of different lengths"
description: "A PlanDL house with a half-turn stair whose first flight is short, so a room's door stands on the floor in front of it, on both storeys."
weight: 10
images: ["/og/examples/uneven-stair.png"]
imageAlt: "PlanDL plan of a two-storey house whose U stair has four treads in its first flight and ten in its second, with the living room's door in front of the short one"
---

{{< plandl-view name="uneven-stair" alt="PlanDL plan of a two-storey house whose U stair has four treads in its first flight and ten in its second, with the living room's door in front of the short one" source=true >}}

A half-turn stair usually has two flights of the same length, and both start at the hall. Here the living room has no wall on the hall, only on the stair, so the first flight is made short and the door stands in front of it.

- **The stair** is `"up":"top","shape":"u","turn":"left","first":1100`: four treads up along the living room's wall, a landing across the back, and ten treads back along the outer wall. `"first"` is the length of the first flight without the landing. Treads are equally deep in both flights, so it comes out at 1040 mm, in whole treads.
- **The floor in front of the foot** is 1.56 m deep and belongs to the stair. The hall opens onto it across the stair's whole width, and `door:Stair-Living` stands at the side.
- **Upstairs** the same floor is there again, over the one below. The bedroom's door opens onto it, `door:Stair-Bedroom`. The landing meets the stair at its head, on the left, where the long flight ends.

With `"last":1100` instead, the head would be further in and the foot at the hall. The [language reference](../../docs/language/#flights-of-different-lengths) has the rules, and [stair shapes](../stair-shapes/) the other stairs.
