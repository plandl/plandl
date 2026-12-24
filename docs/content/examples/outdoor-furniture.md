---
title: Outdoor furniture and pools
seoTitle: "Outdoor furniture: pools, loungers, barbecues"
description: "A PlanDL plot with a pool and its deck, a plunge pool, sun loungers, a gas and a kettle barbecue, a bench, and a car in a carport, with clearances."
weight: 28
images: ["/og/examples/outdoor-furniture.png"]
imageAlt: "PlanDL plot spec: a small house with a terrace, a swimming pool with entry steps behind it and a plunge pool beside that, three sun loungers, two barbecues, a bench by the back fence, and a car in a carport beside the house"
---

{{< plandl-view name="outdoor-furniture" alt="PlanDL plot spec: a small house with a terrace, a swimming pool with entry steps behind it and a plunge pool beside that, three sun loungers, two barbecues, a bench by the back fence, and a car in a carport beside the house" source=true clearances=true >}}

A plot round a small house, with **Clearances** on. Garden furniture stands on the plot's land, `at` a point or along a fence, a path or a building's side; the house, `"plan:House"` in the same file, has a table on its own terrace.

| Piece | Standard depth | Typical width | Keeps clear |
|---|---|---|---|
| `pool` | its `size`, the water | 6–10 m, a plunge pool 2–3 m | a 1.2 m deck all round, paved |
| `lounger` | 1900 mm | 650–750 mm | 600 mm on one side |
| `barbecue` | 600 mm | 600 mm a kettle, 1200–1500 mm a gas grill | 600 mm all round, from anything that burns, and 3 m from a building |
| `bench` | 600 mm | 600 mm a person | 600 mm in front |
| `car` | 5000 mm long | 2000 mm, a family car 1800 mm | 700 mm beside its doors and across its nose |

**The pool** is a structure the compiler builds: `"pool:Pool":{"size":[7000,4000],"from":"House.top_left","at":[0,2000],"steps":"start"}` is 7 × 4 m of water with a 1.2 m deck paved all round it, 2 m behind the house, and it moves with the house. `"steps":"start"` puts entry steps across its left end. The plunge pool, placed from the pool's corner, has no `steps`, so it has a ladder. Paths join the house, the pool and the plunge pool.

**Loungers** stand along the pool's top side, `"wall":"Pool.top"`, their backrests to it, 600 mm clear beside each to get on and off. **A barbecue** under 900 mm wide is a round kettle grill, wider a gas grill with side shelves. Anything that burns keeps 600 mm from it, and it stands 3 m from every building.

**The car** parks in the `carport` beside the house, nose to the side away from the road; see the [carport](../carport/) and [garages](../garages/) pages.

The [language reference](../../docs/language/#swimming-pools) has pools, and [barbecues](../../docs/language/#trees-bushes-flowers-and-barbecues).
