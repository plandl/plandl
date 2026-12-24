---
title: Garages and garage doors
seoTitle: "Garages: sectional, roller and tilt doors"
description: "PlanDL garages: three garages in a row with a sectional, a roller and a tilt door, one for two cars, the cars parked with room to open their doors."
weight: 15
images: ["/og/examples/garages.png"]
imageAlt: "PlanDL plan: three garages in a row behind their garage doors, a single garage with a sectional door, one with a roller door and a double garage with a tilt door and two cars, and a workshop behind them"
---

{{< plandl-view name="garages" alt="PlanDL plan: three garages in a row behind their garage doors, a single garage with a sectional door, one with a roller door and a double garage with a tilt door and two cars, and a workshop behind them" source=true >}}

A `room` with `"type":"garage"` is a room with walls where a car parks. It needs at least 3.2 × 6 m inside for one car, and a garage door to the outside.

**Garage doors** are a `door` with `"type":"sectional"`, `"roller"` or `"tilt"`. They open overhead, so they have no hinge and sweep no floor: the drawing shows the shut door on the inside face and, dashed, where it lies open. A sectional door folds up in panels under the ceiling, a roller door rolls up onto a drum over the opening, and a tilt door swings up in one piece, partly outside. A garage door is at least 2.4 m wide for one car and 4.8 m for two. Ordinary doors are `"type":"hinged"`, the default.

**Cars.** `"car":{"wall":"top","offset":750,"padding":850,"width":2000}` in the garage parks a car nose to the back wall: `width` is its width without mirrors, 2 m for a large SUV and 1.8 m for a family car, `depth` its length, 5 m by default, 4.7 m for the family car beside it in the double garage and 4.2 m for the small one. It keeps 700 mm beside its doors and across its nose, and drives in from the side away from its wall, so its tail may stand in the garage door's landing. Turn on **Clearances** to see them.

A carport, a roof on posts with no walls, is on the [carport page](../carport/); a garage in a whole house, with a drive and a gate, is in [sauna, pool and garage](../sauna-pool-garage/).

The [language reference](../../docs/language/#garages-and-garage-doors) has garages and their doors.
