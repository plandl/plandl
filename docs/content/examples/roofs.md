---
title: Roofs
seoTitle: "Roof types: hip, gable, shed and flat roofs"
description: "PlanDL roofs side by side: one L-shaped house five times, with a hip roof, a hip roof with gable ends, a gable roof, a shed roof and a flat roof."
weight: 11
images: ["/og/examples/site-roofs.png"]
imageAlt: "PlanDL plot spec: five copies of the same L-shaped house in two rows, with paths from a gate, each with a different roof"
---

{{< plandl-view name="site-roofs" alt="PlanDL plot spec: five copies of the same L-shaped house in two rows, with paths from a gate, each with a different roof" source=true view="outside" >}}

A roof is drawn in 3D only, so this page opens in **3D**, seen from **Outside**; press **2D** under it for the plan. This plot spec places one small L-shaped house five times, in two rows, each copy with its own `roof`. Each house is a building of the plot's file, `"building:Hip"` to `"building:Flat"`, placed on a spot of its own.

| House | Its roof | The roof |
|---|---|---|
| Hip | `"roof:1":{"type":"hip","pitch":35}` | Slopes up from every eave. The default: a storey with no `roof` has it. |
| Hip with gables | `"roof:1":{"type":"hip","overhang":"600mm","gables":["Living.right","Bedroom.top"]}` | A hip roof whose eaves rise as upright gables on the walls named, here the far end of each wing, with eaves 600 mm out. |
| Gable | `"roof:1":{"type":"gable","pitch":40}` | Gables at the short ends of each wing. |
| Shed | `"roof:1":{"type":"shed","pitch":12,"down":"top"}` | One slope falling towards `down`, 10° by default; its other sides are gables. |
| Flat | `"roof:1":{"type":"flat"}` | Flat behind a parapet, with no eaves. |

`pitch` is the slope in degrees, 5 to 60, 35 by default. `overhang` is how far the eaves stand out past the outer walls, 400 mm by default. A wall named in `gables` stands for the whole straight edge of the roof it lies along, and no two gables may meet at a corner.

A plan has at most one `roof` per storey, written in its `storey` (or in the building, when it has no storeys), and it covers every part of that storey with nothing above it; where the storey above stands, the roof leans against its wall. The [two-storey house](../two-storey/) has a gable roof over its upper floor. A roof over a terrace, on posts, is a `roof` with `"over"`: see the [veranda](../veranda/). `covers` on the storey's `roof` carries the house's roof on over a terrace: see the [terrace under the house's roof](../terrace-under-roof/).

The [language reference](../../docs/language/#roofs) has the rules.
