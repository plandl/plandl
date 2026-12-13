---
title: Outdoor furniture and pools
seoTitle: "Outdoor furniture: pools, loungers, barbecues"
description: "A PlanDL pool terrace: a pool with steps, a plunge pool, sun loungers, a gas and a kettle barbecue, a table, a bench, and a car in a carport, with clearances."
weight: 28
images: ["/og/examples/outdoor-furniture.png"]
imageAlt: "PlanDL plan of a small house with a pool terrace behind it: a swimming pool with entry steps, a plunge pool, three sun loungers, two barbecues, a table and a bench, and a car in a carport beside the house"
---

{{< plandl-view name="outdoor-furniture" alt="PlanDL plan of a small house with a pool terrace behind it: a swimming pool with entry steps, a plunge pool, three sun loungers, two barbecues, a table and a bench, and a car in a carport beside the house" source=true clearances=true >}}

A pool terrace behind a small house, with a carport beside it, and **Clearances** on. These pieces stand on a `TERRACE` or a garden `PLOT`; a pool may also stand in an untyped room, a pool hall.

| Piece | Standard depth | Typical width | Keeps clear |
|---|---|---|---|
| `POOL` | 4000 mm | 6–10 m, a plunge pool 2–3 m | a 1.2 m deck on its front and both ends |
| `LOUNGER` | 1900 mm | 650–750 mm | 600 mm on both sides |
| `BARBECUE` | 600 mm | 600 mm a kettle, 1200–1500 mm a gas grill | 600 mm all round, from anything that burns |
| `TABLE` | 900 mm | 1200–1800 mm | 1.1 m on every side with chairs |
| `BENCH` | 600 mm | 600 mm a person | 600 mm in front |
| `CAR` | 4700 mm long | 1700–1900 mm | 700 mm beside its doors and across its nose |

**The pool** is placed like furniture, `WIDTH` along its wall and `DEPTH` out from it, the water. It keeps a 1.2 m deck clear on its front and both ends, and nothing behind, so it may stand against a wall or at the terrace's edge; `PADDING` gives it a deck there too. `STEPS=START` puts entry steps across its start end. The plunge pool has no `STEPS`, so it has a ladder.

**Loungers** stand with their backrests against the edge, 600 mm clear on both sides to get on and off. **A barbecue** under 900 mm wide is a round kettle grill, wider a gas grill with side shelves. Anything that burns keeps 600 mm from it, the house wall, a bush and a tree's crown included, and it stands in the open air: on a terrace under a roof or in a carport it is `MISPLACED_FIXTURE`.

**The car** parks nose to its wall in a carport (`TERRACE TYPE=CARPORT`) or a garage, and drives in from the open side; see the [carport](../carport/) and [garages](../garages/) pages.

The [language reference](../../docs/language/#swimming-pools) has pools, and [barbecues](../../docs/language/#gardens-trees-bushes-flowers-and-barbecues).
