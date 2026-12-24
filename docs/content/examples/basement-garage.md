---
title: Garage in the basement
seoTitle: "House plan with a garage in the basement"
description: "A house in PlanDL with a garage in its basement: a garage door the plan writes, the driveway ramp the compiler digs down to it, and the plot round them."
weight: 10
images: ["/og/examples/basement-garage.png"]
imageAlt: "PlanDL plot spec: a house on a long plot, with a ramp from the street gate down to the garage in its basement, and a path beside it to the front door"
---

{{< plandl-view name="basement-garage" alt="PlanDL plot spec: a house on a long plot, with a ramp from the street gate down to the garage in its basement, and a path beside it to the front door" source=true >}}

A bungalow over a full basement, with a garage for one car at the front of the basement. A car drives in from the street at the gate, down a ramp, and through a garage door 2.7 m below the ground floor. From the garage a door leads to the basement lobby, and the stair goes up from there.

The plan writes a garage in the basement, and a garage door from `outside` into it:

```json
"room:Garage":{"type":"garage","x":[0,3],"y":[3,4]},
"door:outside-Garage":{
  "between":["outside","Garage"],
  "side":"left",
  "width":2500,
  "at":"center",
  "type":"sectional"
}
```

The plot's drawing shows the house's ground floor, with the ramp running down past it. Here is the same house by itself, both its storeys: the car stands in the garage behind the door at the foot of the ramp, and the garage's inner door leads to the lobby. The **Storey** menu shows one floor at a time.

{{< plandl-view name="basement-garage/house" alt="The basement and the ground floor of the house side by side: a garage with a car behind its sectional door at the foot of the ramp, a lobby, a store, a hobby room and a utility room below, and a living room, kitchen, bedroom and bathroom above" >}}

**The ramp is not written.** It comes with the garage door, as a window well comes with a basement window. It runs straight out from the door:

- **Slope.** It climbs at 20%, and half that over the first and the last 2 m of the slope, so a car does not scrape at either end. The metre next to the door is level, with a drain across it for the rain that runs down.
- **Length.** It is five times the height of the basement storey and 3 m more: 5 × 2.7 + 3 = 16.5 m. A lower basement has a shorter ramp. The least a garage door fits under is 2.35 m, whose ramp is 14.75 m long.
- **Width.** It is 3 m wide, or the door and 300 mm on each side when that is more, between retaining walls 200 mm thick.

**The plot has to have room for it.** This one is 36 m long, and the ramp takes 16.5 m of the 18.6 m in front of the house. A ramp that reaches past the plot is `BUILDING_OUTSIDE_PLOT`, which says by how much, and what a lower basement would save. A ramp that runs under a terrace, into a window well or across the front door's step is `BASEMENT_RAMP`.

**Two paths lead to the house**, and their widths tell them apart. A path 3 m wide or more to a house with a ramp is its drive, and ends at the top of the ramp. The narrower one leads to the front door:

```json
"path:1":{"from":"Drive","to":"House","width":3000},
"path:2":{"from":"Walk","to":"House"}
```

In 3D, **Walk** down the ramp from the gate to the garage door. A ramp is dug open to the sky, and a railing guards its sides where it is deep.

20% suits a house's own drive in many places, but not in all: some allow 15% for a ramp in the open, and some want a longer level stretch before the street. Check the local rules before you build one.

The [language reference](../../docs/language/#a-garage-in-the-basement) has garages in basements, and [defaults](../../docs/defaults/#basements) the ramp's sizes with their sources. [Basement and window wells](../basement/) has a basement without a garage.
