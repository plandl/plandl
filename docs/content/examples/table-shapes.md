---
title: Table shapes
seoTitle: "Table shapes: rectangular, round and oval tables"
description: "PlanDL dining table shapes: a rectangle, a round table for 4, an oval for 6 and a small round table against a wall, each with the clear floor its chairs need."
weight: 26
images: ["/og/examples/table-shapes.png"]
imageAlt: "PlanDL plan of four dining rooms either side of a hall, one table shape in each: a rectangular and an oval table along the top, a round table and a small round table against its wall along the bottom"
---

{{< plandl-view name="table-shapes" alt="PlanDL plan of four dining rooms either side of a hall, one table shape in each: a rectangular and an oval table along the top, a round table and a small round table against its wall along the bottom" source=true >}}

Four dining rooms open off one hall, one table in each, so the only thing that changes from room to room is the table. Each room is just large enough for its table and the clear floor round it, 3.8 or 4 × 3.2 m inside; a door landing may overlap a table's clear floor, since clearances may share floor. Turn on **Clearances**, the dashed-square icon under the drawing, to compare the clear floor each one needs.

- **Rectangle** is a plain table, `"width":"1600mm","depth":"900mm"`: two chairs on each long side, one at each end, and 1.1 m of clear floor on every side, corners included.
- **Oval** is `"width":"1800mm","shape":"oval"`, 1000 mm deep by default. It is drawn as a stadium, two semicircles joined by straight sides, and seats 6: one chair at each end and two on each side.
- **Round** is `"width":"1000mm","shape":"round"`, a circle 1 m across with four chairs, one per 650 mm of its edge. Its clear floor is a ring 1.1 m deep round the top rather than a square, so the corners of the room stay free.
- **Nook** has a 900 mm round table pushed against its wall, `"chairs":["front","start","end"]`. With no chairs at its back it needs no floor there, so its three chairs spread round the rest of the edge and its ring stops level with the wall.

`"padding":"1.1m"` stands the first three tables free of their wall, with room behind the chairs on that side. `plandl check` warns when a table's clear floor runs into a wall or another piece of furniture, and says which side to take the chairs off. The [Defaults](../../docs/defaults/#round-and-oval-tables) page lists typical sizes and the seats each one gets, and the [language reference](../../docs/language/#furniture) describes `shape` and `chairs`.
