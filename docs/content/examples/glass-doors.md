---
title: Glass doors
seoTitle: "Glass doors, and doors set into windows"
description: "PlanDL glass doors: a glass entrance in a floor-to-ceiling window, glass double and pocket doors, a sliding patio door, and a balcony door beside a window."
weight: 5
images: ["/og/examples/glass-doors.png"]
imageAlt: "PlanDL plan: a hall with a glass entrance in a glass wall, a glass double door to the living room and a glass pocket door to the study, a sliding patio door and a balcony door onto a terrace"
---

{{< plandl-view name="glass-doors" alt="PlanDL plan: a hall with a glass entrance in a glass wall, a glass double door to the living room and a glass pocket door to the study, a sliding patio door and a balcony door onto a terrace" source=true >}}

`"glass":true` makes a door glass, inside the house or in an outer wall. The drawing shows its leaves in the blue of the windows; an ordinary door's are green. A `door` placed inside a `window` on the same wall is set into that window.

- **The entrance** is a 1 m glass door in a 2.4 m window. `"tall":"ceiling"` takes the window from the floor to the ceiling, so its glass stands on both sides of the door and over it.
- **Inside**, a glass double door (`"leaves":2`) opens into the living room, and a glass `"type":"pocket"` door slides into the wall of the study. They let light through, but a door between two rooms is not a room's daylight.
- **The patio door** is a `"type":"sliding"` leaf in one half of a `"tall":true` window. It slides along the fixed glass of the other half, in the window's frame. `"curtains":true` on the window hangs curtains across both.
- **The balcony door** takes one end of a window with a sill. The sill and the wall under it go on from the door.
- **A glass door on its own** in an outer wall, here a pair that opens outward, counts as daylight: a room with one needs no window.

Each door keeps its landings and its swing clear as any door does, and a window keeps its 600 mm only in front of the glass beside the door. Turn on **Clearances** to see both, and 3D to see through the doors, walk through them, and open and shut them with a click.

Windows themselves never open. A pair of French windows is a `door` with `"leaves":2` and `"glass":true`, and upstairs with no floor outside it gets a guard, a Juliet balcony, as in the [two-storey house](../two-storey/). The [language reference](../../docs/language/#glass-doors) has the rules.
