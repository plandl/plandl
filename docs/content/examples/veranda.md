---
title: Veranda and pavilion
seoTitle: "Veranda and pavilion: covered terraces in PlanDL"
description: "A PlanDL cottage with a lean-to veranda along its garden side and a hipped pavilion on its own: terraces with a roof over them, on posts."
weight: 13
images: ["/og/examples/veranda.png"]
imageAlt: "PlanDL plan: a cottage with a bedroom, living room and kitchen, a covered veranda along its garden side with a table and two loungers, and a square pavilion with a round table"
---

{{< plandl-view name="veranda" alt="A cottage with a bedroom, living room and kitchen, a covered veranda along its garden side with a table and two loungers, and a square pavilion with a round table" source=true >}}

The veranda is an open `terrace` with a roof over it: `"roof:1":{"over":"Veranda"}`. Without `type`, a roof over a terrace is a lean-to, one slope falling away from the house wall it is fixed to, here towards the garden. The dashed line round it is the edge of the roof overhead, 300 mm out past the posts. The house wall carries the roof along the top, and posts carry it along the open edges: one at each corner away from the house, and two more along the 9.2 m garden edge, since no span between posts is longer than 4.5 m. [Glass doors](../../docs/language/#glass-doors) from the living room and the kitchen open onto it (`"glass":true`), and a tall window between them looks out on it. Its table stands against the house wall, its chairs and loungers clear of the posts.

In the [3D view](../../docs/3d-view/) the lean-to starts at 2.4 m over its posts and rises at 10°. A 3.5 m deep veranda would then meet the house wall above the house's own eaves, so its eaves come down to 2.1 m, a door's height, and it rises at 6.8° to stop just under them. Turn on the sun: the roof shades the veranda and the glass of the doors and the tall window behind it.

The pavilion stands on its own at the end of the garden: `"roof:2":{"over":"Pavilion","type":"hip","pitch":30}`, a hip roof at 30° on four corner posts over a round table for six. A roof over a terrace takes a [`roof`](../../docs/language/#roofs)'s `type`, `pitch`, `overhang`, and `down`.

`plandl check` treats the posts as it treats a carport's: a piece of furniture standing on one, or a post in the clear floor a piece or a door needs, is a warning that says how far to move it. A `barbecue` under a roof is `MISPLACED_FIXTURE`. Neither the veranda nor the pavilion counts in the 51.48 m² net area. For a terrace under the house's own roof, see the [next example](../terrace-under-roof/). The [language reference](../../docs/language/#covered-terraces) describes roofs over terraces, and the [Defaults](../../docs/defaults/#covered-terraces) page gives their sizes and where they come from.
