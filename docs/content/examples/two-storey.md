---
title: Two-storey house
seoTitle: "Two-storey house: storeys, a stair, and a porch"
description: "A two-storey house in PlanDL: two storeys on one grid, a half-turn stair with two flights and a landing, and a porch, passing plandl check --strict."
weight: 32
images: ["/og/examples/two-storey.png"]
imageAlt: "PlanDL plan of a two-storey house, ground and upper storeys side by side, joined by a two-flight stair"
---

{{< plandl-view name="two-storey" alt="PlanDL plan of a two-storey house, ground and upper storeys side by side, joined by a two-flight stair" source=true >}}

This is a schematic two-storey house on a 10 × 10 m block, with an entrance porch at the bottom of the plan. Use the **Storey** menu under the drawing to show one storey at a time, and in 3D the **▾** beside **Top** to look down into it.

- **Ground** (3.2 m floor to floor): a hall from the porch to the foot of the stair and on into the living room, with coat hooks over a shoe bench inside the front door, a boiler room, a pantry off the kitchen, a guest shower room, a guest bedroom, and a living room with an open L-shaped kitchen and a wall of glass to the garden, a `WINDOW ... TALL=TRUE` whose glass reaches the floor.
- **Upper** (2.8 m): a landing at the head of the stair, a main bedroom with its own bathroom and dressing room and a [French window](../../docs/language/#french-windows) (`TALL=TRUE OPENING=INWARD`) whose pair of leaves opens into the room, behind a glass guard: a Juliet balcony, two more bedrooms, a family bathroom, and a linen store.

Both storeys share one `GRID`, so every wall of the upper storey stands on a grid line of the ground storey. `STOREY` lines start each floor, and every room, door, window, and piece of furniture after one belongs to it. Room names are unique across the house, so `Master_BOTTOM` and `DOOR BETWEEN=[Landing,Master]` need no storey prefix.

The stair has two flights and a landing between them. It is written once, on the storey it starts from:

```plandl
STAIR NAME=Stair X=[3,4] Y=[3,4] UP=RIGHT TURN=RIGHT
```

`TURN` without `SHAPE` makes a U stair. Upstairs, the walking line starts with a dot in the doorway from the landing, marked DN: that is where you step off the stair.

You step on at the left end of its top half, straight from the hall, climb toward the right, turn right on the landing at the right end, and climb back along the bottom half to the landing upstairs. The stair occupies the same cells on the storey above, where it is the stairwell, and keeps its name there. An opening on each storey connects it, both on its left side, facing along the flight: `OPENING BETWEEN=[Hall,Stair] AT=END` at the foot, and `OPENING BETWEEN=[Landing,Stair]` at the head. An opening in the long side of a flight would open onto its steps. The stair's window is upstairs only, where it lights the stairwell over the landing at the turn; on the ground floor that landing would cut across it. `plandl check` follows the stair from the porch to every room upstairs, and works out the steps: 19 risers of 168 mm, 300 mm treads, flights 1.05 m wide. The stair counts toward the circulation share on the ground storey; the stairwell above it has no floor area.

The upper storey has a `ROOF` line, so the house is not hipped at the default 35° but gabled, at 40°, with gables over its whole left and right sides. `GABLES` names each side by one wall along it, of Bedroom 2 and Bedroom 3:

```plandl
ROOF TYPE=GABLE PITCH=40 GABLES=[Bedroom2_LEFT,Bedroom3_RIGHT]
```

The ridge runs from left to right between the two gables, and the eaves along the top and bottom stand out the default 400 mm. Press **3D** under the plan to see it. The ground storey needs no `ROOF`: the upper storey covers all of it.

Every upper room stands over a ground-floor room, so no `OVERHANG` is needed. The plan passes `plandl check --strict`.
