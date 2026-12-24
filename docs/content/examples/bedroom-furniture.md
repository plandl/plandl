---
title: Bedroom furniture
seoTitle: "Bedroom furniture: beds, a cot, a bench, wardrobes"
description: "PlanDL bedrooms: a double bed with nightstands and a foot bench, a cot, a vanity desk, a single bed, wardrobes and a full-length mirror, with clearances."
weight: 24
images: ["/og/examples/bedroom-furniture.png"]
imageAlt: "PlanDL plan of a main bedroom with a double bed with a bench at its foot, a cot, a vanity desk with a mirror, a wardrobe and a full-length mirror, a single bedroom with a bed and a desk, and a walk-in wardrobe, off one hall"
---

{{< plandl-view name="bedroom-furniture" alt="PlanDL plan of a main bedroom with a double bed with a bench at its foot, a cot, a vanity desk with a mirror, a wardrobe and a full-length mirror, a single bedroom with a bed and a desk, and a walk-in wardrobe, off one hall" source=true clearances=true >}}

A main bedroom, a single bedroom and a walk-in wardrobe off one hall, with **Clearances** on. A `bedroom` needs a `bed` or a `cot` and a window, and both belong only in a bedroom.

| Piece | Standard depth | Typical width | Keeps clear |
|---|---|---|---|
| `bed` | 2000 mm | 900 mm single, 1400–1800 mm double | 600 mm at the foot and both sides; a single bed one side only |
| `bed` with `"nightstands":"start"`, `"end"` or `"both"` | 400 mm | 450 mm each, beyond `width` | part of the bed |
| `bed` with `"foot_bench":true` | 400 mm past the foot | the bed's less 200 mm | part of the bed: its 600 mm start from the bench |
| `cot` | 700 mm | 1250 mm; a cot bed 1450 mm | 600 mm along one long side; none right against a bed's side |
| `wardrobe` | 700 mm, never under 600, or 450 in a walk-in | 1000–2400 mm | 700 mm in front, best 900 mm for hinged doors |
| `desk` | 600 mm | 1200–1600 mm | 900 mm in front, for the chair |
| `desk` with `"type":"vanity"` | 450 mm | 800–1200 mm | 900 mm in front, for the chair |
| `mirror` with `"tall":true` | 25 mm | 400–600 mm | nothing may stand in front of it |

**The main bedroom** has a 1.6 m double bed with its headboard on the top wall and `"nightstands":"both"`, a 450 mm nightstand each side, beyond its `width`. `"foot_bench":true` puts a bench across its foot, always centred on it. A double bed keeps 600 mm at its foot, here from the front of the bench, and on both sides, to walk round it and make it. The wardrobe runs right to the side wall; an end that stops less than 150 mm short of a wall is `WARDROBE_WALL_GAP`. A full-length mirror, a `mirror` with `"tall":true`, hangs 300 mm to 2 m up by the door.

**The cot** has a long side on the wall by the vanity desk, away from both windows: one within 300 mm of a window is advised to move (`COT_AT_WINDOW`). It keeps 600 mm clear in front, to lift the child out. It could stand end-on instead (`"width":700,"depth":1250`), or right against the bed's side as a bedside cot, which is reached from the bed. In a room of its own, a cot with no bed makes a nursery.

**The vanity desk** beside the bed, a `desk` with `"type":"vanity"`, is a dressing table for make-up. Its mirror is part of it, so there is no `mirror` for it. The mirror would cover the glass of a window behind it (`HANGS_OVER_WINDOW`), so the desk stands against a plain wall.

**The single bedroom** has a 900 mm bed against the outer wall: a bed under 1.3 m wide needs its clear floor on one side only, the side with more free wall. Its desk draws a chair in front and keeps 900 mm to pull it out.

**The walk-in wardrobe** has two wardrobes on walls that meet in the corner, an L of rails; they share the corner without blocking each other.

The [language reference](../../docs/language/#furniture) has every piece's parameters.
