---
title: Plot, fences and gates
seoTitle: "Plot, fences, gates and paths round a house"
description: "A PlanDL plot: the land round a house, a solid fence with an open one to the street, two gates, a walkway to the front door, and trees, bushes and flowers."
weight: 16
images: ["/og/examples/plot-and-garden.png"]
imageAlt: "PlanDL plan of a fenced plot: a small house with a hall and a living room, a path from a gate in the open street fence to the front door, a side gate, two trees, a hedge of three bushes and a flower bed"
---

{{< plandl-view name="plot-and-garden" alt="PlanDL plan of a fenced plot: a small house with a hall and a living room, a path from a gate in the open street fence to the front door, a side gate, two trees, a hedge of three bushes and a flower bed" source=true >}}

**`PLOT NAME=Garden X=[0,4] Y=[0,3]`** is the land the house stands on: a rectangle of grid cells round the house and its terraces. It is not a room. It has no walls, and its area is not in the plan's totals.

**Fences.** The plot's edge is a fence, except where a wall of the house stands on it. `FENCE=SOLID`, the default, is close-boarded; `FENCE=OPEN` is rails and pickets you can see through. `FENCE` sets every side and `FENCE_BOTTOM=OPEN` one side, here an open fence to the street and a solid one round the rest. The drawing shows a post every 2.4 m.

**Gates.** `GATE WALL=Garden_BOTTOM OFFSET=4.5m WIDTH=1m` stands in a side of the plot, at `OFFSET` along it, and opens into the plot: one leaf up to 1.5 m wide, a pair above. A fence needs a gate, and `plandl check` says where to add one.

**Walkways.** `WALKWAY NAME=Path X=[1,2] Y=[0,1]` is a paved path or drive, at least 900 mm across. One must lead from a gate to an entrance door, and a garage door needs a 3 m gate in line with it.

**Plants** grow on the plot's open land, placed from a side of its fence as furniture is from a wall: `TREE WALL=Garden_TOP OFFSET=2m PADDING=1.5m WIDTH=4m`. Trees and bushes are round, `WIDTH` across; a flower bed is `WIDTH` along the fence and `DEPTH` out from it. Every kind of tree and bush is on the [garden plants](../garden-plants/) page.

The [language reference](../../docs/language/#gardens-the-plot-its-fence-gates-and-walkways) has plots, gates and walkways.
