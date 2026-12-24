---
title: Basement and window wells
seoTitle: "Basement floor plan with window wells"
description: "A bungalow over a basement in PlanDL: a storey below the ground with a guest room, a hobby room, a store and a utility room, lit through window wells."
weight: 10
images: ["/og/examples/basement.png"]
imageAlt: "PlanDL plan of a basement and the ground floor above it: a guest room, lobby, hobby room, store and utility room around a stair, with window wells outside three windows"
---

{{< plandl-view name="basement" alt="PlanDL plan of a basement and the ground floor above it: a guest room, lobby, hobby room, store and utility room around a stair, with window wells outside three windows" source=true >}}

A bungalow on an 11.2 × 9.4 m footprint over a full basement. The basement is a storey like any other, marked below the ground and written first:

```json
"storey:Basement":{"height":2700,"basement":true}
```

The ground floor's `storey` comes after it, and its floor stays at elevation 0; the basement's is 2.7 m below. Use the **Storey** menu under the drawing to show one floor at a time. In 3D, pick the basement to cut the house away above it and look down into it, or **Walk** in and go down the stair.

- **The stair** is written under the basement, the storey it starts from, and rises to the ground floor, where it arrives in the entry beside the front door. A basement with no stair to it is `STOREY_NOT_REACHED`.
- **The basement lies under the house.** Here every room of it is under a room of the ground floor. It could reach further, out under the garden, as the [shelter](../shelter/) does. It has no terrace and no door to the outside: the one way in from outside a basement can have is a [garage door, with a ramp down to it](../basement-garage/).
- **Window wells.** The guest room, the hobby room and the utility room have windows in the outer walls, on the left and right. Each looks out into a well dug out of the ground in front of it: 1 m out from the wall, 200 mm wider than the window on each side, with concrete retaining walls round it. A basement window's sill is 1100 mm up, and the well's floor is at the sill, so these wells are 2.7 − 0.25 − 1.1 = 1.35 m deep. The drawing shows each well outside its wall; nothing is written for one, it comes with the window.
- **A guest bedroom in a basement** needs a window like a bedroom upstairs (`NO_WINDOW`), and its well is also its way out in a fire. The store and the utility room need none, but the utility room has one anyway.

Only the storey just below the ground storey can have windows: on a second basement under this one they would be `BASEMENT_WINDOW_TOO_DEEP`. A well that would run into a terrace or another well is `WINDOW_WELL_BLOCKED`.

The [language reference](../../docs/language/#basements-and-window-wells) has basements and window wells, and [defaults](../../docs/defaults/#basements) their sizes.
