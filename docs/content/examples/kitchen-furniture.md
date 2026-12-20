---
title: Kitchen furniture
seoTitle: "Kitchen furniture: units, cooktop, sink, island"
description: "Two kitchens in a PlanDL floor plan: worktops with a sink and a cooktop set in, wall cabinets and a hood, an oven, fridge and dishwasher, and an island."
weight: 21
images: ["/og/examples/kitchen-furniture.png"]
imageAlt: "PlanDL plan of two kitchens either side of a hall: an island kitchen with a run of units along its top wall and an island with four stools, and a galley kitchen with units on both long walls"
---

{{< plandl-view name="kitchen-furniture" alt="PlanDL plan of two kitchens either side of a hall: an island kitchen with a run of units along its top wall and an island with four stools, and a galley kitchen with units on both long walls" source=true clearances=true >}}

Two kitchens either side of a hall. The page opens with **Clearances** on, so you see the work aisle each unit keeps; turn it off under the drawing for a cleaner plan, or turn on 3D to see the units at their heights.

| Piece | Standard depth | Typical width | Keeps clear |
|---|---|---|---|
| `cabinet` | 600 mm | 600 mm a unit, any run | 1 m in front, the work aisle |
| `sink` | 600 mm | 600–1000 mm | 1 m in front |
| `oven` | 600 mm | 600 mm | 1 m in front, for its door |
| `cooktop` | 600 mm | 600 mm, 750–900 mm with five zones | 1 m in front; 300 and 380 mm of worktop beside it |
| `fridge` | 600 mm | 600–700 mm | 1 m in front; it is tall, so not in front of a window |
| `dishwasher` | 600 mm | 450–600 mm | 1 m in front, to load it |
| `washer` | 600 mm | 600 mm | 900 mm in front |
| `wall_cabinet` | 350 mm | 300–1000 mm a unit | nothing: it hangs 1450–2170 mm up |
| `hood` | 500 mm | 600–900 mm, at least the hob's | nothing: its canopy hangs 1550 mm up |
| `island` | 900 mm | 1200–2000 mm | 1 m on both long sides, 1.1 m behind its stools |

**The island kitchen** has one run along the top wall: the fridge in the corner, the sink under the window, the dishwasher beside it, the cooktop, and the oven at the end. A `kitchen` needs a `sink`, an `oven` or a `cooktop`, and a `fridge`.

A `sink` or `cooktop` written wholly inside a `cabinet` or an `island`, on the same wall, is [set into its worktop](../../docs/language/#sinks-and-cooktops-in-a-worktop), and the units are drawn as one plain top. Here `"cooktop:1":{"offset":"3.4m",...}` lies inside `"cabinet:2":{"offset":"2.8m","width":"1.7m",...}`, with more than the 300 mm and 380 mm of worktop it needs beside it for hot pans. The oven, apart from the cooktop, is a built-in one with no hob of its own. The island holds a small second sink, used from the side away from the stools.

`wall_cabinet` units and a 900 mm `hood` hang over the run, the hood centred on the cooktop; `plandl check` says the `offset` that centres it if it is not. Neither may hang in front of a window, so the run stops at its edge. They take no floor and are drawn dashed. An `island` with `"padding":"1.6m"` and `"stools":"front"` stands free past the 1 m aisle, with a stool per 600 mm of its far side (`"seats":n` for fewer), where the worktop overhangs 300 mm for knees. Write `"stools":"back"` to seat the side toward its wall.

**The galley** has an `oven` with its hob on top, under a hood, and units on both long walls, 1.5 m apart; units that face each other across a galley must keep at least 1 m between them. Units on two walls that meet in a corner may share their aisles, as an L kitchen does.

The [language reference](../../docs/language/#wall-cabinets-and-hoods) has wall cabinets and hoods, and [defaults](../../docs/defaults/) every standard size.
