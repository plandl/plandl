---
title: Outside steps and railings
seoTitle: "Porch steps, deck railings and a balcony in PlanDL"
description: "A PlanDL house with steps down from its porch, deck and side door, and along their edges a railing, a parapet, glass and a slatted screen."
weight: 13
images: ["/og/examples/steps-and-railings.png"]
imageAlt: "PlanDL plan of a two-storey house with steps along its front porch, a deck behind a slatted screen, a parapet and glass, steps at the side door and a glass balcony upstairs"
---

{{< plandl-view name="steps-and-railings" alt="PlanDL plan of a two-storey house with steps along its front porch, a deck behind a slatted screen, a parapet and glass, steps at the side door and a glass balcony upstairs" source=true >}}

A terrace is open along its edge unless it says what stands there. `steps` and `railing` are parts of the `terrace`, each on one of its sides.

- **The porch** has `"steps":{"wall":"bottom"}` along its whole front, two treads down to the ground, and `"railing":{}`. A railing without a `wall` takes every open side the steps leave, here the two short ones. It stops at the columns that carry the balcony.
- **The deck** has a different edge on each side: a slatted screen on the left, 1.8 m high (`"type":"slats"`), a parapet along the top (`"solid"`) and glass on the right (`"glass"`). Its steps are 2.4 m wide with three treads, and the parapet leaves them out by itself.
- **The side door** has no terrace before it, so it takes its steps itself: `"steps":2` on `door:outside-Kitchen`.
- **The balcony** has `"railing":{"type":"glass"}` on its three open sides. It takes no steps, since there is no ground outside it.

Steps lie outside the edge and a railing just inside it, so the areas are the same with and without them. In the [3D view](../../docs/3d-view/) the house stands 250 mm above the grass, and **Walk** takes you up the steps to the front door. The [language reference](../../docs/language/#outside-steps-and-railings) has the rules, and the [Defaults](../../docs/defaults/#outside-steps-and-railings) page the sizes.
