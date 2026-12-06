---
title: Sauna, pool and garage
seoTitle: "Sauna, pool and garage: a house with a garage door, a sauna and a pool"
description: "A PlanDL house with a garage behind a sectional garage door, a sauna whose door opens outward into a washroom with a shower, and an outdoor pool with a clear deck, a tree, bushes and a barbecue."
---

{{< plandl-view name="sauna-pool-garage" alt="A house with a garage on the left holding a car behind a sectional door, a hall, a washroom and a sauna side by side, a living room and a kitchen, and a terrace above with a pool, entry steps at its left end, two loungers under a tree, two bushes, and a barbecue by the kitchen door" source=true >}}

The garage is `ROOM NAME=Garage TYPE=GARAGE`, a room with walls where a car parks, as in a carport. At 3.3 × 6.9 m inside it is more than the 3.2 × 6.0 m one car needs: the 1.8 m car keeps 750 mm beside each side to open its doors and 700 mm across its nose. Its way in is `DOOR ... WIDTH=2500mm TYPE=SECTIONAL`, a garage door. It opens overhead, so it has no hinge and no swing: the drawing shows the shut door across the opening on the inside face and, dashed, the door lying open under the ceiling, 2.1 m back. The car's tail stands in the door's landing, which a car may do, since it drove in through it. A hinged door joins the garage to the hall and swings into the garage, so it does not swing into the corridor.

The sauna is `ROOM NAME=Sauna TYPE=SAUNA`, with a `BENCH` for four along its inner wall and a `HEATER` on the far wall. Turn on **Clearances** to see the heater's 500 mm safety distance in front of it, clear of the bench. `DOOR BETWEEN=[Sauna,Washroom]` lists the sauna first, so the door swings out of it, into the washroom: a bather who faints cannot block a door that opens outward. The washroom has the shower bathers use before and after, and a door straight out to the pool.

The pool is `POOL WALL=Terrace_TOP ... WIDTH=7m DEPTH=3.5m STEPS=START`, placed on the terrace like furniture: 7 m of water along the terrace's top edge, with entry steps across its left end. It keeps a 1.2 m deck clear on its front, at both ends and round the front corners, and the loungers stand beyond it. `PADDING=1.2m` leaves a deck behind it too.

The garden has a `TREE` with a 3 m crown in the corner, shading the loungers: only its trunk stands on the ground, so they may stand under the crown, which is drawn over them. Two `BUSH` lines plant a bush in the far corner and one by the house. The `BARBECUE` is a 1.4 m gas grill on the terrace's open right edge, near the kitchen door; anything that burns keeps 600 mm from it on every side, so it stands clear of the bushes, the tree and the house wall. Turn on **Clearances** to see it.

`plandl check` warns when a door swings into a sauna, when no shower is next to it, when a garage has no garage door to the outside, when a garage door is narrower than 2.4 m or does not lead outside, when furniture stands on a pool's deck, and when a bush, a tree's crown or the house wall is too near a barbecue. The [language reference](../../docs/language/#saunas) describes saunas, pools, garages and [gardens](../../docs/language/#gardens-trees-bushes-and-barbecues), and the [Defaults](../../docs/defaults/#saunas-pools-and-garages) page gives the sizes and where they come from.
