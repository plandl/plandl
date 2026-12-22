---
title: Indoor plants and flowers
seoTitle: "Indoor plants and flowers in a floor plan"
description: "A PlanDL living and dining room with potted plants of every type, a planter as a low divider, more on the terrace, and flowers on the tables."
weight: 26
images: ["/og/examples/indoor-plants.png"]
imageAlt: "PlanDL plan of a living and dining room with a leafy plant, a palm, an upright and a flowering plant in its corners, a planter behind the sofa, flowers on the coffee and dining tables, and a terrace with plants and a planter"
---

{{< plandl-view name="indoor-plants" alt="PlanDL plan of a living and dining room with a leafy plant, a palm, an upright and a flowering plant in its corners, a planter behind the sofa, flowers on the coffee and dining tables, and a terrace with plants and a planter" source=true clearances=true >}}

A living and dining room, a hall and a terrace, with every kind of indoor plant. Turn on **3D** to see how tall each stands.

| Piece | `type` | Typical width | Height |
|---|---|---|---|
| `plant` | `"leafy"` (default): ficus, monstera, fern | 500–900 mm | 1.8 × its width |
| `plant` | `"palm"`: kentia, areca, yucca | 800–1200 mm | 2 × its width |
| `plant` | `"upright"`: snake plant, cactus | 300–500 mm | 2.5 × its width |
| `plant` | `"flowering"`: orchid, peace lily | 300–500 mm | 1.4 × its width |
| `planter` | | 750–1200 mm, or a longer row, 300 mm deep | a 450 mm box, 1 m with its plants |
| `table` with `"flowers":true` | | the table's own | a 300 mm vase in the middle |

**A potted plant is round**: `width` is how far its leaves spread, and it takes no `depth`. It needs no clear floor of its own, but it stands on the floor, so keep it off the doors, the ways through and the floor other pieces need. The corners of a room and the light by a window suit it, and it may stand in front of any window that has no curtains.

**A planter** is a long box of plants. Behind the sofa it is a low divider between the living and the dining end: `padding` holds it off the wall it is measured from. On the terrace one stands along the open edge.

**Flowers on a table** are part of the table: `"flowers":true` stands a vase in the middle of a dining, coffee or garden table of any shape. It moves and turns with the table and takes no floor.

In 3D, potted plants and cut flowers look the same in every season, on the terrace too. What grows in the ground is on the [garden plants](../garden-plants/) page.

The [language reference](../../docs/language/#indoor-plants-and-flowers) has the parameters.
