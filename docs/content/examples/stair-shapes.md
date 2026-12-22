---
title: Stair shapes
seoTitle: "Stair shapes: L, C and U stairs, landings, winders"
description: "PlanDL stairs that turn: L stairs with a landing or winders, C stairs that turn twice, and a U stair with winders, each joining two storeys and passing check."
weight: 10
images: ["/og/examples/stair-shapes.png"]
imageAlt: "PlanDL plan of a living room with five stairs: two L stairs along the top, two C stairs and a U stair along the bottom, each rising to its own bedroom"
---

{{< plandl-view name="stair-shapes" alt="PlanDL plan of a living room with five stairs: two L stairs along the top, two C stairs and a U stair along the bottom, each rising to its own bedroom" source=true >}}

Five stairs rise from one living room, each to its own bedroom on the storey above. Every stair is one grid rectangle; `shape`, `turn`, and `winders` say how the flights sit in it. Each one ends with you stepping off the top step straight through the bedroom door ahead.

- **LLanding** is an L: `"up":"left","shape":"l","turn":"left"`. You step on from the bay at the right end of its top side and climb leftward along the top side to a landing in the top-left corner. Then you turn left onto the second flight, which runs down the left side, and arrive facing the bottom of the plan at the door of BedroomA. The rest of the rectangle, the floor inside the L, is floor on both storeys.
- **LWinders** is its mirror image, `"up":"right","shape":"l","turn":"right","winders":true`: rightward along the top side, three winder steps across the top-right corner instead of a landing, then down to BedroomB. The two Ls share the bay between them, the part of the living room that reaches up to their feet.
- **CLanding** is a C: `"up":"bottom","shape":"c","turn":"left"`. The first flight runs down the left side to a landing in the bottom-left corner. You turn left onto the second flight, rightward along the bottom end, to a landing in the bottom-right corner, and turn left again onto the third flight, up the right side, to the door of BedroomC.
- **CWinders** is the same C with `"winders":true`: three winders fan out across each corner instead of a landing, so more of the climb happens in the turns.
- **UWinders** is a U: `"shape":"u","turn":"left","winders":true`. The first flight runs down the left half, six winders turn across the bottom end, and the second flight climbs back up the right half, to the door upstairs.

An L ends at the far corner from where it starts, facing across the stair, so it suits a room that sits beyond that corner. Here the Ls climb along the top side and turn down, toward the bedrooms over the living room. A C or a U turns all the way round and ends facing the way you came in.

Each drawing shows the treads, the edges where flights meet the floor, and the walking line: a dot in the doorway you step on from, marked UP on the ground storey, and a dot in the doorway you step off at, marked DN upstairs. `plandl check` picks the number of risers for each stair from its flights: here 15 to 18 risers of 156–187 mm with treads of 238–373 mm. It would warn if a stair were entered at the wrong end, too steep, or narrower than 800 mm per flight. A room can use the floor under a flight like these: see [rooms under stairs](../under-stairs/).
