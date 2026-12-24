---
title: An open stair
seoTitle: "An open L stair with a railing and a void"
description: "A PlanDL house whose L stair has no walls beside its steps: the hall runs on inside it, with a void over the hall and a wardrobe over the first steps."
weight: 10
images: ["/og/examples/open-stair.png"]
imageAlt: "PlanDL plan of a two-storey house whose L stair stands open to the hall, with a void over the floor inside it and a bedroom's wardrobe over its first steps"
---

{{< plandl-view name="open-stair" alt="PlanDL plan of a two-storey house whose L stair stands open to the hall, with a void over the floor inside it and a bedroom's wardrobe over its first steps" source=true >}}

A stair takes a whole rectangle of the grid on both storeys, but an L leaves the floor inside it free, and there is height to spare over its first steps. Here both are used, and the stair stands open.

- **The floor inside the L** belongs to the hall: `room:Nook` takes those cells of the stair and is merged into `Hall`.
- **The steps are bare.** An `opening` between `Nook` and `Stair` takes away the wall beside each flight. Nobody goes through it: a railing follows the steps, 900 mm over them. `"side"` tells the two apart.
- **Upstairs a void** lies over the same floor, `void:Well`, so the light of the landing's window falls into the hall.
- **The landing is open at the corner.** `opening:Landing-Stair` at the head of the stair and `opening:Landing-Well` onto the void are each as wide as their walls are clear, so no post is left where they meet.
- **Over the first steps** stands the bedroom's wardrobe. `room:Closet` reaches 780 mm over the stair, as far as 2 m stays free under its floor. A line further in is an error, which says how far it may go.

The [language reference](../../docs/language/#the-floor-a-stair-leaves-free) has the rules, and [rooms under stairs](../under-stairs/) shows the space under the later flights.
