---
title: Carport
seoTitle: "Carport: a covered parking space with a car"
description: "A PlanDL carport on a plot: a roof on posts beside a small house, placed from the house's corner, with a car and a drive routed to it from the road."
weight: 14
images: ["/og/examples/carport.png"]
imageAlt: "PlanDL plot spec: a small house with a hall, WC, living room and kitchen, a carport beside it with a car parked nose to its bottom, and a drive and a path from the road along the top"
---

{{< plandl-view name="carport" alt="A small house with a hall, WC, living room and kitchen, a carport beside it with a car parked nose to its bottom, and a drive and a path from the road along the top" source=true >}}

A carport stands on the plot, not in the house. `CARPORT NAME=Carport SIZE=[3.5m,6m]` is a structure the compiler builds itself: a roof on 120 mm posts over its 3.5 × 6 m, open on every side, with a post at each corner and more along an edge longer than 6 m. Its edges are drawn dashed: they are the edge of the roof overhead, not walls.

It is placed as a `BUILDING` is. `FROM=House_TOP_LEFT ANCHOR=TOP_RIGHT AT=(-1m,0m)` puts its top-right corner 1 m left of the house's top-left corner, so it stays beside the house whatever house is placed there. `ENTRANCE=TOP` is the side the car drives in from, the road's side, and the car parks nose to the side away from it, 700 mm clear across its nose and beside its doors. Turn on **Clearances**, the dashed-square icon under the drawing, to see that floor.

`PATH NAME=Driveway FROM=Drive TO=Carport WIDTH=3m` is the drive, routed from a 3.5 m gate in the road fence. The house is a plan of its own, `carport/house.plandl`, with its front door at the top.

**A garage instead.** The plot offers a choice: open **Options** under the drawing and pick **Garage**. `GROUP NAME=Parking DEFAULT=Carport` makes the carport and the garage radio buttons. The carport's line ends with `OPTION=Carport GROUP=Parking`, and a `BUILDING NAME=Garage ... OPTION=Garage GROUP=Parking` at the same corner plugs in `carport/garage.plandl`, a single garage behind a sectional door. Each has its own `PATH NAME=Driveway`, so the drive leads to whichever is picked. `plandl check` checks the plot with each, and `plandl png carport.plandl --option Garage` draws the garage.

`plandl check` warns when a carport is smaller than 3.0 × 5.5 m, when its posts leave no way in 2.4 m wide, and when the drive to it is narrower than 3 m or comes from no road. The [language reference](../../docs/language/#carports) describes carports, and the [Defaults](../../docs/defaults/#carports-and-cars) page gives the sizes and where they come from.
