---
title: Underground shelter
seoTitle: "Underground shelter plan on three storeys"
description: "A shelter for twelve in PlanDL: three wide basements under a small stair cabin, with an airlock, bunk rooms, a mess, and vents up to the open air."
weight: 10
images: ["/og/examples/shelter.png"]
imageAlt: "PlanDL plan of a shelter on four storeys: bunk rooms on the deepest, a mess room and kitchen over them, an airlock, showers and a generator over those, and a small stair cabin above the ground"
---

{{< plandl-view name="shelter" alt="PlanDL plan of a shelter on four storeys: bunk rooms on the deepest, a mess room and kitchen over them, an airlock, showers and a generator over those, and a small stair cabin above the ground" source=true >}}

A shelter for twelve people. All that shows above the ground is a cabin with a door, a bit of floor and the head of a stair. Under it are three storeys of 14.9 × 9.5 m each. Use the **Storey** menu under the drawing to see them one at a time. In 3D, pick a storey to take away the ground and everything above it, or **Walk** in at the door and go down.

- **Three basements, the deepest first.** Each `storey` has `"basement":true`, and the first one without it is the ground storey. The floors are 3, 6 and 9 m below the cabin's.
- **Wider than the house.** A basement may reach past the storey above it. In 3D the ground lies over it, level with the cabin's floor, and falls away in a low bank at the edge.
- **The stairs take turns.** A stair's cells stay free on the storey it rises to, so the next stair starts in the well beside it. Each is written in the storey it starts from.
- **The way in.** The first stair ends in a small arrival room, and the only door on leads to the airlock. With clean air outside people walk straight on to the lobby. Otherwise they go round: changing room, showers, clean clothes.
- **No windows.** Only the storey just below the ground can have window wells. A living room, kitchen, bedroom or office deeper down is `NO_WINDOW` unless a vent stands in one of its walls. The vent brings it air, not daylight: everyone here lives by lamplight.
- **Five vents.** Each is written once, on the lowest storey it starts from, and is drawn on every storey it passes:

| Vent | Starts in | Comes out |
| --- | --- | --- |
| Fresh air to the bunk rooms, the mess and the kitchen | the wall between the bunk rooms | of the grass by the door |
| Stale air from the WCs, the washroom and the control room | the WC on the deepest storey | of the grass |
| Air for the day room | the day room | of the grass |
| The generator's exhaust | the generator room | of the cabin's roof |
| The air intake | the filter room | of the grass |

A vent in the wall between two rooms serves both, so the first one is enough for four rooms. A vent that comes out of the ground stands 500 mm above the cabin's floor.

This is a drawing example, not a design to build. A real shelter also needs a second way out, blast doors, and an engineer. PlanDL has no kinds for bunk beds, water tanks or generators, so the beds are single ones and the plant rooms keep their floor free.

The [language reference](../../docs/language/#basements-and-window-wells) has basements, and [vent channels](../../docs/language/#fireplaces-chimneys-and-vent-channels). The [basement example](../basement/) is an ordinary house with window wells.
