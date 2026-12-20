---
title: Two-storey house
seoTitle: "Two-storey house: storeys, a stair, and a porch"
description: "A two-storey house in PlanDL: two storeys on one grid, a half-turn stair with two flights and a landing, and a porch, passing plandl check --strict."
weight: 32
images: ["/og/examples/two-storey.png"]
imageAlt: "PlanDL plan of a two-storey house, ground and upper storeys side by side, joined by a two-flight stair"
---

{{< plandl-view name="two-storey" alt="PlanDL plan of a two-storey house, ground and upper storeys side by side, joined by a two-flight stair" source=true >}}

This is a schematic two-storey house on a 10 × 10 m block, with an entrance porch at the bottom of the plan. Use the **Storey** menu under the drawing to show one storey at a time; in 3D it lets you look down into that storey.

- **Ground** (3.2 m floor to floor): a hall from the porch to the foot of the stair and on into the living room, with coat hooks over a shoe bench inside the front door, a boiler room, a pantry off the kitchen, a guest shower room, a guest bedroom, and a living room with an open L-shaped kitchen and a wall of glass to the garden, a `window` with `"tall":true` whose glass reaches the floor.
- **Upper** (2.8 m): a landing at the head of the stair, a main bedroom with its own bathroom and dressing room and a Juliet balcony: a pair of [glass doors](../../docs/language/#glass-doors) (`"leaves":2,"glass":true`) that open into the room behind a glass guard, two more bedrooms, a family bathroom, and a linen store.

Both storeys share the building's one `grid`, so every wall of the upper storey stands on a grid line of the ground storey. Each floor is a `storey`, and every room, door, window, and piece of furniture written in one belongs to it. Room names are unique across the house, so `Master.bottom` and `"between":["Landing","Master"]` need no storey prefix.

The stair has two flights and a landing between them. It is written once, in the storey it starts from:

```json
"stair:Stair":{"x":[3,4],"y":[3,4],"up":"right","turn":"right"}
```

`turn` without `shape` makes a U stair. Upstairs, the walking line starts with a dot in the doorway from the landing, marked DN: that is where you step off the stair.

You step on at the left end of its top half, straight from the hall, climb toward the right, turn right on the landing at the right end, and climb back along the bottom half to the landing upstairs. The stair occupies the same cells on the storey above, where it is the stairwell, and keeps its name there. An opening on each storey connects it, both on its left side, facing along the flight: `"opening:Hall-Stair":{"between":["Hall","Stair"],"at":"end"}` at the foot, and `"opening:Landing-Stair":{"between":["Landing","Stair"]}` at the head. An opening in the long side of a flight would open onto its steps. The stair's window is upstairs only, where it lights the stairwell over the landing at the turn; on the ground floor that landing would cut across it. `plandl check` follows the stair from the porch to every room upstairs, and works out the steps: 19 risers of 168 mm, 300 mm treads, flights 1.05 m wide. The stair counts toward the circulation share on the ground storey; the stairwell above it has no floor area.

The upper storey has a `roof`, so the house is not hipped at the default 35° but gabled, at 40°, with gables over its whole left and right sides. `gables` names each side by one wall along it, of Bedroom 2 and Bedroom 3:

```json
"roof:1":{"type":"gable","pitch":40,"gables":["Bedroom2.left","Bedroom3.right"]}
```

The ridge runs from left to right between the two gables, and the eaves along the top and bottom stand out the default 400 mm. Press **3D** under the plan to see it. The ground storey needs no `roof`: the upper storey covers all of it.

Every upper room stands over a ground-floor room, so no `overhang` is needed. The plan passes `plandl check --strict`.
