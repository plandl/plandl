---
title: Kitchen furniture
seoTitle: "Kitchen furniture: cabinets, cooktop, sink and island"
description: "Two kitchens in a PlanDL floor plan: worktops with a sink and a cooktop set in, wall cabinets and a hood, an oven, fridge and dishwasher, and an island."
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
| `COOKTOP` | 600 mm | 600 mm, 750–900 mm with five zones | 1 m in front; 300 and 380 mm of worktop beside it |
| `FRIDGE` | 600 mm | 600–700 mm | 1 m in front; it is tall, so not in front of a window |
| `DISHWASHER` | 600 mm | 450–600 mm | 1 m in front, to load it |
| `WASHER` | 600 mm | 600 mm | 900 mm in front |
| `WALL_CABINET` | 350 mm | 300–1000 mm a unit | nothing: it hangs 1450–2170 mm up |
| `HOOD` | 500 mm | 600–900 mm, at least the hob's | nothing: its canopy hangs 1550 mm up |
| `ISLAND` | 900 mm | 1200–2000 mm | 1 m on both long sides, 1.1 m behind its stools |

**The island kitchen** has one run along the top wall: the fridge in the corner, the sink under the window, the dishwasher beside it, the cooktop, and the oven at the end. A `KITCHEN` needs a `SINK`, an `OVEN` or a `COOKTOP`, and a `FRIDGE`.

A `SINK` or `COOKTOP` written wholly inside a `CABINET` or an `ISLAND`, on the same wall, is [set into its worktop](../../docs/language/#sinks-and-cooktops-in-a-worktop), and the units are drawn as one plain top. Here `COOKTOP ... OFFSET=3.4m` lies inside `CABINET ... OFFSET=2.8m WIDTH=1.7m`, with more than the 300 mm and 380 mm of worktop it needs beside it for hot pans. The oven, apart from the cooktop, is a built-in one with no hob of its own. The island holds a small second sink, used from the side away from the stools.

`WALL_CABINET` units and a 900 mm `HOOD` hang over the run, the hood centred on the cooktop; `plandl check` says the `OFFSET` that centres it if it is not. Neither may hang in front of a window, so the run stops at its edge. They take no floor and are drawn dashed. `ISLAND ... PADDING=1.6m STOOLS=FRONT` stands free past the 1 m aisle, with a stool per 600 mm of its far side (`SEATS=n` for fewer), where the worktop overhangs 300 mm for knees. Write `STOOLS=BACK` to seat the side toward its wall.

**The galley** has an `OVEN` with its hob on top, under a hood, and units on both long walls, 1.5 m apart; units that face each other across a galley must keep at least 1 m between them. Units on two walls that meet in a corner may share their aisles, as an L kitchen does.

The [language reference](../../docs/language/#wall-cabinets-and-hoods) has wall cabinets and hoods, and [defaults](../../docs/defaults/) every standard size.
