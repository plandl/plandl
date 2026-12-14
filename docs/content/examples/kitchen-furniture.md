---
title: Kitchen furniture
seoTitle: "Kitchen furniture: cabinets, island and hood"
description: "Two kitchens in a PlanDL floor plan: base and wall cabinets, a hood over the oven, sink, fridge, dishwasher and washer, an island with stools, and clearances."
weight: 21
images: ["/og/examples/kitchen-furniture.png"]
imageAlt: "PlanDL plan of two kitchens either side of a hall: an island kitchen with a run of units along its top wall and an island with four stools, and a galley kitchen with units on both long walls"
---

{{< plandl-view name="kitchen-furniture" alt="PlanDL plan of two kitchens either side of a hall: an island kitchen with a run of units along its top wall and an island with four stools, and a galley kitchen with units on both long walls" source=true clearances=true >}}

Two kitchens either side of a hall. The page opens with **Clearances** on, so you see the work aisle each unit keeps; turn it off under the drawing for a cleaner plan, or turn on 3D to see the units at their heights.

| Piece | Standard depth | Typical width | Keeps clear |
|---|---|---|---|
| `CABINET` | 600 mm | 600 mm a unit, any run | 1 m in front, the work aisle |
| `SINK` | 600 mm | 600–1000 mm | 1 m in front |
| `OVEN` | 600 mm | 600 mm | 1 m in front, for its door |
| `FRIDGE` | 700 mm | 600–700 mm | 1 m in front; it is tall, so not in front of a window |
| `DISHWASHER` | 600 mm | 450–600 mm | 1 m in front, to load it |
| `WASHER` | 600 mm | 600 mm | 900 mm in front |
| `WALL_CABINET` | 350 mm | 300–1000 mm a unit | nothing: it hangs 1450–2170 mm up |
| `HOOD` | 500 mm | 600–900 mm, at least the hob's | nothing: its canopy hangs 1550 mm up |
| `ISLAND` | 900 mm | 1200–2000 mm | 1 m on both long sides, 1.1 m behind its stools |

**The island kitchen** has one run along the top wall: the fridge in the corner, the sink under the window, the dishwasher beside it, and the oven between base units. A `KITCHEN` needs a `SINK`, an `OVEN` and a `FRIDGE`. `WALL_CABINET` units and a 900 mm `HOOD` hang over the run, the hood centred on the oven; `plandl check` says the `OFFSET` that centres it if it is not. Neither may hang in front of a window, so the run stops at its edge. They take no floor and are drawn dashed. `ISLAND ... PADDING=1.6m STOOLS=FRONT` stands free past the 1 m aisle, with a stool per 600 mm of its far side (`SEATS=n` for fewer), where the worktop overhangs 300 mm for knees. Write `STOOLS=BACK` to seat the side toward its wall.

**The galley** has units on both long walls, 1.5 m apart; units that face each other across a galley must keep at least 1 m between them. Units on two walls that meet in a corner may share their aisles, as an L kitchen does.

The [language reference](../../docs/language/#wall-cabinets-and-hoods) has wall cabinets and hoods, and [defaults](../../docs/defaults/) every standard size.
