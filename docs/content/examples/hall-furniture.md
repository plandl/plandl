---
title: Hall, utility and storage
seoTitle: "Hall furniture: coat hooks, shoe bench, utility"
description: "PlanDL hall, utility room and pantry: coat hooks over a shoe bench, a coat cupboard, a full-length mirror, a washer and dryer, a utility sink and shelves."
weight: 27
images: ["/og/examples/hall-furniture.png"]
imageAlt: "PlanDL plan of an entrance hall with coat hooks over a shoe bench, a coat cupboard and a full-length mirror, a utility room with a washer and dryer and a sink, a pantry with shelves on two walls, and a living room"
---

{{< plandl-view name="hall-furniture" alt="PlanDL plan of an entrance hall with coat hooks over a shoe bench, a coat cupboard and a full-length mirror, a utility room with a washer and dryer and a sink, a pantry with shelves on two walls, and a living room" source=true clearances=true >}}

An entrance hall, a utility room and a pantry, with **Clearances** on.

| Piece | Standard depth | Typical width | Keeps clear |
|---|---|---|---|
| `HOOKS` | 100 mm | 600–1200 mm | 700 mm in front, for the coats; tall, so not in front of a window |
| `SHOE_BENCH` | 350 mm | 600–1200 mm | 600 mm in front |
| `WARDROBE` | 700 mm, never under 600 | 1000–2400 mm | 900 mm in front |
| `MIRROR TALL=TRUE` | 25 mm | 400–600 mm | nothing may stand in front of it |
| `WASHER` | 600 mm | 600 mm | 900 mm in front |
| `SINK` | 600 mm | 600–1000 mm | 700 mm in front in a utility room |
| `CABINET` | 600 mm | any | 1 m in front |

**The hall.** `HOOKS` is a row of coat hooks on a board, 1600 mm up, so a `SHOE_BENCH` (or a `BENCH`) may stand under it on the same wall, at the same `OFFSET`; any other piece under hooks overlaps them. Beside them, a coat cupboard is a 600 mm `WARDROBE`, and a full-length mirror hangs by the way into the living room.

**The utility room** has a washing machine and a tumble dryer, both `WASHER`, side by side, a utility sink, and a cupboard. A `UTILITY` room needs at least 1.5 m² and 1 m across, and no window.

**The pantry** is `TYPE=STORAGE`, with shelves as 400 mm `CABINET`s on two walls that meet in the corner. A `STORAGE` room has no rules of its own.

The [language reference](../../docs/language/#furniture) has every piece's parameters.
