---
title: Rooms under stairs
seoTitle: "Under the stairs: a WC, a laundry, a wardrobe"
description: "Using the space under a stair in PlanDL: a WC and a washing machine under a U stair, and a bedroom wardrobe under a C stair, with headroom checked."
weight: 10
images: ["/og/examples/wc-under-stairs.png"]
imageAlt: "PlanDL plan of a two-storey house with a WC and a washing machine under the upper flight and landing of a U stair"
---

The floor under a stair's landing and later flights can be part of a room. The room takes the stair's cells there in its own `x` and `y`; no other key says so. `plandl check` works out how high the stair is over them. Walk into the ground storey in 3D to see the flight overhead.

## A WC under a U stair

{{< plandl-view name="wc-under-stairs" alt="PlanDL plan of a two-storey house with a WC and a washing machine under the upper flight and landing of a U stair" source=true >}}

- **The stair** is `"x":[0,2],"y":[1,2],"up":"top","shape":"u","turn":"right"`: up along the outer wall, round a landing, and back toward the hall. `x` line 1 runs down its middle, between the flights.
- **The WC** is `"x":[1,2],"y":[1,"WCEnd"]`, the half under the flight that comes back. That flight's underside is 2.7 m up at the hall and slopes down to 1.4 m at the landing, so the door is at the hall end and the toilet at the far one, facing the door. Its [named grid line](../../docs/language/#named-grid-lines), `WCEnd`, ends the room behind the toilet.
- **LowStore**, under the landing, is 1.2 m high. It is a part of the utility room, by `"merge":["LowStore"]`, and holds the washing machine.
- **Upstairs** the stair keeps its whole rectangle as the stairwell, and the landing meets it at the head.

## A wardrobe under a C stair

{{< plandl-view name="wardrobe-under-stairs" alt="PlanDL plan of a two-storey house with a C stair whose last flight passes over the wardrobe of the bedroom behind it" source=true >}}

- **The stair** starts at the hall, climbs left along the front wall and up along the left one, and comes back right along the bedroom's side, to the landing over the hall. Both ends face an opening.
- **The alcove** is `"x":[1,2],"y":[1,2]`, the stair's cells under its last flight, and the bedroom merges it. No wall stands between them. The underside slopes from 1.65 m at the stair's second landing to 2.7 m at the hall.
- **The wardrobe** fills it from end to end. A wardrobe is built to the slope, so the low end is no problem; a bed or a desk there would get a warning.

The drawing shows the flight over a room in dashed lines. The [language reference](../../docs/language/#under-a-stair) has the rules and the heights, and [stair shapes](../stair-shapes/) the other stairs.
