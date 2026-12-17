---
title: Bedroom furniture
seoTitle: "Bedroom furniture: beds, wardrobes, desks, a vanity"
description: "PlanDL bedrooms: a double bed with nightstands, a vanity desk with a mirror, a single bed, wardrobes, a desk and a full-length mirror, with clearances."
weight: 24
images: ["/og/examples/bedroom-furniture.png"]
imageAlt: "PlanDL plan of a main bedroom with a double bed, a vanity desk with a mirror, a wardrobe and a full-length mirror, a single bedroom with a bed and a desk, and a walk-in wardrobe, off one hall"
---

{{< plandl-view name="bedroom-furniture" alt="PlanDL plan of a main bedroom with a double bed, a vanity desk with a mirror, a wardrobe and a full-length mirror, a single bedroom with a bed and a desk, and a walk-in wardrobe, off one hall" source=true clearances=true >}}

A main bedroom, a single bedroom and a walk-in wardrobe off one hall, with **Clearances** on. A `BEDROOM` needs a `BED` and a window, and a bed belongs only in a bedroom.

| Piece | Standard depth | Typical width | Keeps clear |
|---|---|---|---|
| `BED` | 2000 mm | 900 mm single, 1400–1800 mm double | 600 mm at the foot and both sides; a single bed one side |
| `BED NIGHTSTANDS=START\|END\|BOTH` | 400 mm | 450 mm each, beyond `WIDTH` | part of the bed |
| `WARDROBE` | 700 mm, never under 600 | 1000–2400 mm | 900 mm in front, for its doors |
| `DESK` | 600 mm | 1200–1600 mm | 900 mm in front, for the chair |
| `DESK TYPE=VANITY` | 450 mm | 800–1200 mm | 900 mm in front, for the chair |
| `MIRROR TALL=TRUE` | 25 mm | 400–600 mm | nothing may stand in front of it |

**The main bedroom** has a 1.6 m double bed with its headboard on the top wall and `NIGHTSTANDS=BOTH`, a 450 mm nightstand each side, beyond its `WIDTH`. A double bed keeps 600 mm at its foot and on both sides, to walk round it and make it. The wardrobe runs right to the side wall; an end that stops less than 150 mm short of a wall is `WARDROBE_WALL_GAP`. A full-length mirror, `MIRROR ... TALL=TRUE`, hangs 300 mm to 2 m up by the door.

**The vanity desk** beside the bed, `DESK ... TYPE=VANITY`, is a dressing table for make-up and manicure. Its mirror is part of it, so there is no `MIRROR` line for it. The mirror would cover the glass of a window behind it (`HANGS_OVER_WINDOW`), so the desk stands against a plain wall.

**The single bedroom** has a 900 mm bed against the outer wall: a bed under 1.3 m wide needs its clear floor on one side only, the side with more free wall. Its desk draws a chair in front and keeps 900 mm to pull it out.

**The walk-in wardrobe** has two wardrobes on walls that meet in the corner, an L of rails; they share the corner without blocking each other.

The [language reference](../../docs/language/#furniture) has every piece's parameters.
