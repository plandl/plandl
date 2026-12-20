---
title: Fireplaces and chimneys
seoTitle: "Fireplaces, wood stoves and chimneys"
description: "PlanDL fireplaces: one on its chimney breast, a corner fireplace and a wood stove, each with its hearth and chimney, and a bathroom vent channel."
weight: 26
images: ["/og/examples/fireplaces.png"]
imageAlt: "PlanDL plan of three living rooms and a bathroom off a hall: a fireplace in front of its chimney breast, a corner fireplace, and a wood stove with its flue pipe running back to a chimney, each with its hearth, and a vent channel in the bathroom wall"
---

{{< plandl-view name="fireplaces" alt="PlanDL plan of three living rooms and a bathroom off a hall: a fireplace in front of its chimney breast, a corner fireplace, and a wood stove with its flue pipe running back to a chimney, each with its hearth, and a vent channel in the bathroom wall" source=true clearances=true >}}

Three living rooms, one kind of fireplace in each, and a bathroom, with **Clearances** on. Fireplaces, chimneys and vent channels are an [add-on](../../docs/language/#fireplaces-chimneys-and-vent-channels): an ordinary home does without them.

| Piece | Standard depth | Typical width | Keeps clear |
|---|---|---|---|
| `fireplace` | 500 mm | 900–1500 mm | 900 mm in front: the hearth, 500 mm of fireproof floor, and room beyond |
| `fireplace` with `"corner":"start"` or `"end"` | as deep as it is wide | 800–1100 mm along each wall | 900 mm in front of its front |
| `fireplace` with `"type":"freestanding"` | 500 mm | 450–700 mm, 300–500 mm off its wall | 900 mm in front |
| `chimney` | 400 mm with its wall | at least 400 mm | stands in its wall on every storey above |
| `vent` | 250 mm with its wall | at least 250 mm | stands in its wall on every storey above |

**A fireplace** stands against its wall, its fire in the middle of its front, and its flue joins the `chimney` behind it. A chimney stands in a wall, `width` along it from `offset`, through the whole wall and `depth` out into the room as a chimney breast; without `depth` it stands out as far as it needs to be 400 mm deep with its wall, here 300 mm out of a 100 mm inner wall. This fireplace stands 300 mm out (`padding`), in front of the breast.

**A corner fireplace**, `"corner":"end"`, stands in the corner at the high-`offset` end of its wall, its front cut across the corner; its flue joins the chimney behind the corner. **A wood stove**, `"type":"freestanding"`, is a metal stove on legs, standing off its wall, its flue pipe rising from its top and running back into the chimney. Each keeps a hearth of fireproof floor in front of its fire, 150 mm wider on each side.

**A vent channel**, `vent`, draws the bathroom's stale air up through the walls and out over the roof. Chimneys and vents written on a storey rise through every storey above it; the [three-storey house](../three-storey-house/) has a chimney and vent channels through all its floors.

The chimneys stand in the wall down the middle of the house, under the ridge. Above the roof a chimney's stack rises 900 mm, and 600 mm above any roof within 3 m; one low on a slope needs a tall stack, which `check` warns about. In the **3D** view, click a fireplace to light its fire.

The [language reference](../../docs/language/#fireplaces-chimneys-and-vent-channels) has every parameter.
