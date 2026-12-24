---
title: Partitions
seoTitle: "Partitions: walls that do not divide a room"
description: "PlanDL partitions: a wall behind a bed, a glass screen by a shower, a wardrobe's end, a low wall and a slatted screen, each inside one room."
weight: 9
images: ["/og/examples/partitions.png"]
imageAlt: "PlanDL plan of a house with five partitions: a wall behind the bed, glass beside the shower, a wall at the end of the hall wardrobe, a low wall behind the sofa and a slatted screen"
---

{{< plandl-view name="partitions" alt="PlanDL plan of a house with five partitions: a wall behind the bed, glass beside the shower, a wall at the end of the hall wardrobe, a low wall behind the sofa and a slatted screen" source=true >}}

A `partition` is a wall that stands inside a room without dividing it. It takes no grid line, and the room stays one room with one area. It is written in its room and placed as furniture is, from one of the room's walls. You write the length it runs, and the other size is its thickness, which has a default.

- **At the end of the hall's wardrobe**, `"partition":{"wall":"top","offset":2200,"depth":600}` stands out from the wall by its `depth`. It is as thick as an inner wall, 100 mm.
- **Between the shower and the toilet**, `"type":"glass"` makes it a sheet of glass 10 mm thick. The shower draws no glass of its own on that side.
- **Behind the bed**, the partition runs along the top wall by its `width`, held 1700 mm off it by `padding`. The wardrobe behind it keeps its clear floor, and there is a way round at both ends. The bed is written from the same wall, with `"padding":1800`, so its head is against the partition's far face.
- **Behind the sofa**, `"height":1100` makes a low wall. A partition without `height` reaches the ceiling.
- **Beside the way in from the hall**, `"type":"slats"` is a screen of upright battens.

Switch to **3D** to see light pass through the glass, between the slats and over the low wall.

`plandl check` treats each of them as a wall: furniture may touch one but not overlap it, and none may stand in the floor a door, a window or a piece needs. It also warns when a partition leaves no way 600 mm wide between two parts of its room. A wall that closes a room off belongs on a grid line instead, between two rooms, as in [grid and rooms](../grid-and-rooms/).

The [language reference](../../docs/language/#partitions) has the rules. On a terrace a `partition` is a [wall outside](../../docs/language/#walls-on-a-terrace); the [porch and deck](../steps-and-railings/) example has two.
