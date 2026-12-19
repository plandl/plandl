---
title: Garden plants
seoTitle: "Garden plants: every kind of tree and bush"
description: "PlanDL trees and bushes by TYPE: deciduous, conifer, birch, fruit and palm trees, deciduous, evergreen and flowering bushes, a hedge, and flower beds."
weight: 29
images: ["/og/examples/garden-plants.png"]
imageAlt: "PlanDL plan of a fenced garden round a garden room: five trees along the top fence, a deciduous tree, a conifer, a birch, a fruit tree and a palm; three bushes of each kind on the left, a hedge on the right, and two flower beds by the street fence"
---

{{< plandl-view name="garden-plants" alt="PlanDL plan of a fenced garden round a garden room: five trees along the top fence, a deciduous tree, a conifer, a birch, a fruit tree and a palm; three bushes of each kind on the left, a hedge on the right, and two flower beds by the street fence" source=true >}}

Every kind of tree and bush, on a fenced plot round a garden room. Trees, bushes and flowers grow on a [plot spec](../plot-and-garden/)'s land, never on a building. A tree stands `AT` the middle of its trunk, where it grows; bushes and flowers stand `AT` a point or along the fence, a path or a building's side: `WALL=EDGE4`, `OFFSET` along it, `PADDING` out from it.

| Plant | `TYPE` | Width | In 3D |
|---|---|---|---|
| `TREE` | `DECIDUOUS`, the default: oak, maple, rowan | 3–5 m small, 6–10 m large | 6 m tall, bare in winter |
| `TREE` | `CONIFER`: pine, spruce, fir | 2.5–4 m | 9 m, evergreen |
| `TREE` | `BIRCH` | 3–4 m | 8 m, a white trunk |
| `TREE` | `FRUIT`: apple, pear, cherry | 2.5–4 m | 4 m, blossom in spring |
| `TREE` | `PALM` | 3–5 m | 7 m, evergreen |
| `BUSH` | `DECIDUOUS` (default), `EVERGREEN`, `FLOWERING` | 0.5–1.5 m | |
| `FLOWERS` | | any; `DEPTH` 0.6–1.5 m | a bed or border |

**Trees and bushes are round**: `WIDTH` is how far they spread, and they take no `DEPTH`. A tree's whole crown stays on the plot, but only its 400 mm trunk stands on the ground, so furniture may stand under its crown, but not a barbecue. A hedge is a row of bushes, as along the right fence here. **`FLOWERS`** is a bed or border, `WIDTH` along what it stands by and `DEPTH` out from it.

Turn on **3D** and the **Sun**, and pick a day: the broadleaves are bare in winter, in blossom and fresh leaf in spring and turning in autumn, while conifers, palms and evergreens stay green.

The [language reference](../../docs/language/#trees-bushes-flowers-and-barbecues) has plants and barbecues.
