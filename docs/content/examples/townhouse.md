---
title: Townhouse
seoTitle: "Three-storey townhouse: one stair over another"
description: "A three-storey PlanDL townhouse with one stair straight over the other and a roof terrace that reaches over the upper stair's first steps."
weight: 34
images: ["/og/examples/townhouse.png"]
imageAlt: "PlanDL plan of a three-storey townhouse, its floors side by side: a straight stair along the left wall, the next stair straight over it with a break line where the plan is cut, and a roof terrace across the front of the top floor"
---

{{< plandl-view name="townhouse" alt="PlanDL plan of a three-storey townhouse, its floors side by side: a straight stair along the left wall, the next stair straight over it with a break line where the plan is cut, and a roof terrace across the front of the top floor" source=true >}}

A house 6.2 m wide on three floors, with one stairwell along its left wall. Turn on **3D** and walk up from the hall to the roof terrace.

**One stair over the other.** `stair:Lower` rises from the hall to the first floor, and `stair:Upper` starts there in the same cells, with the same `up`:

```json
"stair:Upper":{"x":[0,1],"y":[1,2],"up":"top"}
```

Both storeys are 3 m high, so the two flights run 3 m apart and leave well over 2 m between them. On the first floor you come off the lower stair at the back, walk along the gallery beside the stairwell to the front, and step onto the upper one. The drawing of that floor shows the upper stair as far as the break line, and the lower one past it.

**The roof terrace.** The top floor is set back, and `terrace:Roof` lies over the front of the house. It reaches 700 mm past the foot of the upper stair, over its first steps, to the grid line `TerraceEdge`. There 2 m stays free under its floor, which is taken as 400 mm thick. The outer wall of the top floor stands at its edge, over the stair.

The [language reference](../../docs/language/#one-stair-over-another) has the rules for both.
