---
title: Living room furniture
seoTitle: "Living room furniture: sofas, armchairs, TV"
description: "PlanDL living rooms: a corner sofa, a chaise sofa, a sofa with armchairs, coffee tables, TV stands with their viewing zone, and a dining table for eight."
weight: 25
images: ["/og/examples/living-room-furniture.png"]
imageAlt: "PlanDL plan of three living rooms and a dining room round a hall: a corner sofa, a chaise sofa, and a sofa between two armchairs, each facing a TV across a coffee table, and a table for eight with a sideboard"
---

{{< plandl-view name="living-room-furniture" alt="PlanDL plan of three living rooms and a dining room round a hall: a corner sofa, a chaise sofa, and a sofa between two armchairs, each facing a TV across a coffee table, and a table for eight with a sideboard" source=true clearances=true >}}

Three living rooms, one kind of sofa in each, and a dining room, with **Clearances** on.

| Piece | Standard depth | Typical width | Keeps clear |
|---|---|---|---|
| `sofa` | 900 mm | 1800–2600 mm | 600 mm in front |
| `sofa` with `"corner":"start"` or `"end"` | 900 mm, return 1700 mm | 2400–3000 mm | 600 mm in front of both seats |
| `sofa` with `"chaise":"start"` or `"end"` | 900 mm, return 1600 mm | 2400–3000 mm | 600 mm in front |
| `armchair` | 850 mm | 800–950 mm | 600 mm in front |
| `tv_stand` | 450 mm | 1200–2000 mm | 1200 mm in front: the viewing zone |
| `table` with `"type":"coffee"` | 600 mm | 900–1400 mm | 700 mm to walk past; 300 mm from a sofa or armchair is enough |
| `table` | 900 mm | 1200–1800 mm | 1.1 m on every side with chairs |

**A corner sofa**, `"corner":"start"`: `width` is its whole length on the wall, and a second seated side runs `return` (1700 mm by default) out along the bottom wall. Put its corner end in the room's corner. **A chaise sofa**, `"chaise":"start"`, has a lounge seat at that end instead, `return` 1600 mm by default. **A plain sofa** sits under the window with an armchair at each side, each turned 20 degrees toward the TV. Each faces a `tv_stand`, whose 1.2 m viewing zone keeps the seats about 2–3 m from the screen.

**A turned armchair** has `rotate`: whole degrees clockwise, as drawn, about its middle. `"rotate":20` turns one to its right as it sits, `"rotate":340` the same to its left. Its corners swing out as it turns, so it needs some `padding` from its wall: 100 mm at 15 degrees, 160 mm at 30, 180 mm at 45. Any loose piece turns the same way.

**A coffee table**, `"type":"coffee"`, is a low table without chairs, 420 mm high in the **3D** view. There is a round one in the angle of the corner sofa, an oval one beside the chaise, and a rectangular one, about two-thirds as long as its sofa, between the armchairs. Each stands 400 mm from its sofa, and may stand in front of the TV.

**The dining table** seats eight: chairs at the front and back, one per 650 mm of `width`, and one at each end of a table at least 700 mm deep, with 1.1 m clear all round to pull them out. `"chairs":["front","start","end"]` leaves the back empty so a table can stand against its wall. A low `cabinet` stands as a sideboard. Round and oval tables are on the [table shapes](../table-shapes/) page.

The [language reference](../../docs/language/#furniture) has every piece's parameters.
