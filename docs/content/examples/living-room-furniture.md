---
title: Living room furniture
seoTitle: "Living room furniture: sofas, armchairs, TV"
description: "PlanDL living rooms: a corner sofa, a chaise sofa, a sofa with armchairs, TV stands with their viewing zone, and a dining table for eight, with clearances."
weight: 25
images: ["/og/examples/living-room-furniture.png"]
imageAlt: "PlanDL plan of three living rooms and a dining room round a hall: a corner sofa facing a TV, a chaise sofa facing a TV, a sofa between two armchairs facing a TV, and a table for eight with a sideboard"
---

{{< plandl-view name="living-room-furniture" alt="PlanDL plan of three living rooms and a dining room round a hall: a corner sofa facing a TV, a chaise sofa facing a TV, a sofa between two armchairs facing a TV, and a table for eight with a sideboard" source=true clearances=true >}}

Three living rooms, one kind of sofa in each, and a dining room, with **Clearances** on.

| Piece | Standard depth | Typical width | Keeps clear |
|---|---|---|---|
| `SOFA` | 900 mm | 1800–2600 mm | 600 mm in front |
| `SOFA CORNER=START\|END` | 900 mm, return 1700 mm | 2400–3000 mm | 600 mm in front of both seats |
| `SOFA CHAISE=START\|END` | 900 mm, return 1600 mm | 2400–3000 mm | 600 mm in front |
| `ARMCHAIR` | 850 mm | 800–950 mm | 600 mm in front |
| `TV_STAND` | 450 mm | 1200–2000 mm | 1200 mm in front: the viewing zone |
| `TABLE` | 900 mm | 1200–1800 mm | 1.1 m on every side with chairs |

**A corner sofa**, `CORNER=START`: `WIDTH` is its whole length on the wall, and a second seated side runs `RETURN` (1700 mm by default) out along the bottom wall. Put its corner end in the room's corner. **A chaise sofa**, `CHAISE=START`, has a lounge seat at that end instead, `RETURN` 1600 mm by default. **A plain sofa** sits under the window with an armchair at each side. Each faces a `TV_STAND`, whose 1.2 m viewing zone keeps the seats about 2–3 m from the screen.

**The dining table** seats eight: chairs at the front and back, one per 650 mm of `WIDTH`, and one at each end of a table at least 700 mm deep, with 1.1 m clear all round to pull them out. `CHAIRS=[FRONT,START,END]` leaves the back empty so a table can stand against its wall. A low `CABINET` stands as a sideboard. Round and oval tables are on the [table shapes](../table-shapes/) page.

The [language reference](../../docs/language/#furniture) has every piece's parameters.
