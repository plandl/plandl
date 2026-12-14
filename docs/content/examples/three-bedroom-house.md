---
title: Square three-bedroom house
seoTitle: "Square three-bedroom house: one-storey floor plan"
description: "A square single-storey PlanDL house on a fenced plot: three bedrooms (one a study), two bathrooms, an island kitchen and a terrace."
weight: 31
aliases:
  - /reference-house/
  - /examples/reference-house/
images: ["/og/examples/three-bedroom-house.png"]
imageAlt: "PlanDL plan of a square single-storey three-bedroom house on a fenced plot with a path, a terrace and a garden"
---

{{< plandl-view name="three-bedroom-house" alt="A square single-storey house on a fenced plot: a path to the front door from a gate in the street fence; inside, an entrance hall with coat hooks over a shoe bench, a utility room, storage, a shower room, a walk-in wardrobe, a study, two bedrooms, a bathroom and a living room with an island kitchen, a round dining table and a sofa facing a TV; behind, a terrace with a table, a barbecue and two loungers, and a lawn with two trees, bushes and flower beds" source=true >}}

This single-storey house on an 11.3 m square grid has three bedrooms, one of them furnished as a study, a bathroom, a shower room, a utility room, storage, a walk-in wardrobe, two halls, and a living room with an open kitchen. It began as a [raster floor plan converted to PlanDL](../../blog/raster-to-plandl/), and every room keeps its converted size. Every room has a `TYPE`, and the plan passes `plandl check --strict` with no warnings. Open **Source** under the drawing to read it: its comments explain each construct as it appears, and the choices it could have made instead.

**The plot.** The house stands on `PLOT NAME=Garden`, 13.8 × 21 m of land, behind an open fence to the street (`FENCE_BOTTOM=OPEN`) and a board fence elsewhere. A `GATE` in the street fence opens onto a `WALKWAY`, a paved path to the front door, which swings out onto it. A tree and two flower beds stand in the front garden, bushes along the side under the utility and study windows, and a tree and a long bed behind the terrace. Plants are placed from the fence, as furniture is from a wall.

**The entrance hall.** Just inside the front door, `HOOKS` over a `SHOE_BENCH` stand on the wall between the storage and utility doors, clear of every door's landing.

**The kitchen** is `ROOM NAME=Kitchen TYPE=KITCHEN`, merged into the living room (`MERGE=[Kitchen]`), so it is checked as a kitchen while it stays open to the living room. Its units form an L along the outer wall and the study wall: the oven between base cabinets, the sink under a window, and a dishwasher, a cabinet and the fridge along the study wall. `WALL_CABINET` runs hang over the worktops and a 900 mm `HOOD` over the 810 mm hob; both stop short of the window, since neither may hang in front of one. An `ISLAND` 1.8 m long stands 1 m from the counters, with three stools on its living-room side (`STOOLS=FRONT`) and 1.1 m of floor behind them.

**The living room** has a round table for five by a [French window](../../docs/language/#french-windows) onto the terrace (`TALL=TRUE OPENING=INWARD`), a pair of glazed leaves that swing into the room clear of the table's chairs, a TV on the right wall with a sofa facing it from 1.5 m away, and an armchair between them. A 1 m door at the end of the same wall opens onto the terrace.

**The terrace** runs the width of the kitchen and the living room, 8.5 × 3.2 m, with a table for six, a gas `BARBECUE` that keeps 600 mm clear on every side, and two `LOUNGER`s by the door.

**Curtains.** The living-room window and both bedroom windows have `CURTAINS=TRUE`. Curtains take 150 mm from the wall and run 200 mm past each side of the window; `plandl check` warns `CURTAINS_BLOCKED` if furniture stands there. The kitchen, study and bathroom windows have none.

**The rest.** Both bedrooms have a double bed with a nightstand on each side and a wardrobe that runs to the wall. The walk-in wardrobe has two units meeting in its corner. Both bathrooms use a `QUADRANT` corner shower, which keeps only a 700 × 700 mm square of floor in front of its curved door, so the 4.9 m² bathroom fits a shower, a bath, a toilet and a basin with every clearance kept. A [`MIRROR`](../../docs/language/#mirrors) hangs over each basin, and a full-length one (`TALL=TRUE`) in the main bedroom faces the foot of the bed; walk in the 3D view to see them reflect the room. The utility room has a washer and a dryer, a utility sink and a tall cupboard. Turn on **Clearances** under the drawing to see the floor each piece, door and window keeps free.

The same definition is editable in the [front-page playground](../../#try-plandl).
