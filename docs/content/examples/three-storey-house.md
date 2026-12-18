---
title: Three-storey house
seoTitle: "Three-storey house: a chimney and vent channels"
description: "A three-storey PlanDL house: two stairs, a fireplace whose chimney rises through both floors and out of the roof, and vents from kitchen and bathrooms."
weight: 33
images: ["/og/examples/three-storey-house.png"]
imageAlt: "PlanDL plan of a narrow three-storey house, its three floors side by side: two straight stairs side by side, a fireplace on its chimney breast in the living room, and the chimney and three vent channels in the walls of every floor above"
---

{{< plandl-view name="three-storey-house" alt="PlanDL plan of a narrow three-storey house, its three floors side by side: two straight stairs side by side, a fireplace on its chimney breast in the living room, and the chimney and three vent channels in the walls of every floor above" source=true >}}

A narrow house, 6.2 m wide and 11 m deep, on three floors. Use the **Storey** menu under the drawing to show one floor at a time, and turn on **3D** to see the chimney and the vent channels come out of the roof.

- **Ground floor** (3 m): a hall, a living room with a fireplace, a kitchen and dining room across the back with a glass door to the garden, and a store beside the stair.
- **First floor** (2.8 m): a landing across the middle of the house, a main bedroom with a dressing room, a second bedroom and a bathroom.
- **Second floor** (2.8 m), under a gable roof: a third bedroom, a study, a shower room and a box room off a landing and corridor.

**Two stairs.** A `STAIR` takes the same cells on the storey it starts from and on the one above, so the second stair cannot stand where the first one's well is. They stand side by side: the first rises from the hall toward the back, `UP=TOP`, to the landing; the second starts beside its head and climbs back toward the front, `UP=BOTTOM`, to the second floor. Each opens across its end, so you step on and off facing along it.

**The chimney.** The living room's `FIREPLACE` stands in front of a `CHIMNEY` in the outer wall:

```plandl
CHIMNEY WALL=Living_LEFT OFFSET=4.2m WIDTH=1.4m DEPTH=200mm
FIREPLACE WALL=Living_LEFT OFFSET=4.3m PADDING=200mm WIDTH=1.2m
```

The chimney is written once, on the ground floor, and rises through every storey above that stands over it: it is drawn in the left wall of the main bedroom and of bedroom 3, a 200 mm breast standing into each, and nothing there may stand on it. It stands halfway back, under the ridge of the gable roof, so its stack need only rise 900 mm above the roof. One at the eaves would have to stand 600 mm above the ridge within 3 m of it, a stack too tall for its width, which `check` warns about as `CHIMNEY_STACK_TALL`.

**Vent channels.** The kitchen, the bathroom and the shower room each have a `VENT` in the right wall, side by side: the kitchen's rises through both floors, the bathroom's through the floor above, and all three come out of the roof. In the **3D** view, click the fireplace to light the fire.

The [fireplaces example](../fireplaces/) has a corner fireplace and a wood stove, and the [language reference](../../docs/language/#fireplaces-chimneys-and-vent-channels) every parameter.
