---
title: Three-storey house
seoTitle: "Three-storey house: a chimney and vent channels"
description: "A three-storey PlanDL house on one grid: two stairs, a chimney and vents straight through every floor, a porch under a balcony, a veranda and a garden."
weight: 33
images: ["/og/examples/three-storey-house.png"]
imageAlt: "PlanDL plan of a narrow three-storey house on a garden plot, its three floors side by side: a porch under a balcony, a veranda and a patio, two straight stairs side by side, a fireplace on its chimney breast in the living room, and the chimney and three vent channels in the walls of every floor above"
---

{{< plandl-view name="three-storey-house" alt="PlanDL plan of a narrow three-storey house on a garden plot, its three floors side by side: a porch under a balcony, a veranda and a patio, two straight stairs side by side, a fireplace on its chimney breast in the living room, and the chimney and three vent channels in the walls of every floor above" source=true >}}

A narrow house, 6.2 m wide and 11 m deep, on three floors, on a narrow fenced plot 12.6 m wide with a garden. Use the **Storey** menu under the drawing to show one floor at a time, and turn on **3D** to see the chimney and the vent channels come out of the roof.

- **Ground floor** (3 m): a porch at the front door, a hall, a living room with a fireplace, a kitchen and dining room across the back with glass doors to a covered veranda and an open patio, and a store beside the stair.
- **First floor** (2.8 m): a landing across the middle of the house, a main bedroom with a dressing room and a balcony over the porch, a second bedroom and a bathroom.
- **Second floor** (2.8 m), under a gable roof: a third bedroom, a study, a shower room and a box room off a landing and corridor.

**One grid for every floor.** The three storeys share one `GRID`, so a wall upstairs can only stand on a grid line, the same lines the walls downstairs stand on. Every wall of the first and second floors stands on a wall of the floor below, as a bearing wall must. Move a grid line and the walls on it move on all three floors at once.

**Round the house.** The plot's fence runs along the first and last grid lines, open to the street, with a gate and a path to the porch. The porch is a `TERRACE` on the ground floor, and the balcony a `TERRACE` on the same cells of the first floor, so the balcony is the porch's roof. At the back, the veranda has a lean-to `ROOF OVER` it, and the patio beside it is open to the sky, with loungers and a barbecue. The garden has fruit trees, a birch, a conifer, bushes and flower beds.

**Two stairs.** A `STAIR` takes the same cells on the storey it starts from and on the one above, so the second stair cannot stand where the first one's well is. They stand side by side: the first rises from the hall toward the back, `UP=TOP`, to the landing; the second starts beside its head and climbs back toward the front, `UP=BOTTOM`, to the second floor. Each opens across its end, so you step on and off facing along it.

**The chimney.** The living room's `FIREPLACE` stands in front of a `CHIMNEY` in the outer wall:

```plandl
CHIMNEY WALL=Living_LEFT OFFSET=4.2m WIDTH=1.4m DEPTH=200mm
FIREPLACE WALL=Living_LEFT OFFSET=4.3m PADDING=200mm WIDTH=1.2m
```

The chimney is written once, on the ground floor, and rises through every storey above that stands over it: it is drawn in the left wall of the main bedroom and of bedroom 3, a 200 mm breast standing into each, and nothing there may stand on it. It stands halfway back, under the ridge of the gable roof, so its stack need only rise 900 mm above the roof. One at the eaves would have to stand 600 mm above the ridge within 3 m of it, a stack too tall for its width, which `check` warns about as `CHIMNEY_STACK_TALL`.

**Vent channels.** The kitchen, the bathroom and the shower room each have a `VENT` in the right wall, side by side: the kitchen's rises through both floors, the bathroom's through the floor above, and all three come out of the roof. In the **3D** view, click the fireplace to light the fire.

The [fireplaces example](../fireplaces/) has a corner fireplace and a wood stove, and the [language reference](../../docs/language/#fireplaces-chimneys-and-vent-channels) every parameter.
