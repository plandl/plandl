---
title: Carport
seoTitle: "Carport: a covered parking space with a car"
description: "A PlanDL carport, a terrace with a roof on posts, beside a small house, with a car parked so its doors open and the posts stay clear."
weight: 14
images: ["/og/examples/carport.png"]
imageAlt: "PlanDL plan: a small house with a hall, WC, living room and kitchen, and a carport along its left wall with a car parked nose to the carport's top edge"
---

{{< plandl-view name="carport" alt="A small house with a hall, WC, living room and kitchen, and a carport along its left wall with a car parked nose to the carport's top edge" source=true >}}

The carport is `TERRACE NAME=Carport TYPE=CARPORT`, a terrace with a roof. It has no walls of its own, so its edges are drawn dashed: they are the edge of the roof overhead, not walls. Its ground reaches past its grid lines as the house's outer walls do: 350 mm past them on its open edges, flush with the house's outer faces, and on the right up to the house wall's outer face, 3.8 × 7.2 m in all. The house wall on its right carries the roof on that side. On the open edges the roof stands on posts, one at each corner away from the house and one halfway along the 7.2 m left edge, since no span may be longer than 6 m. A side door joins the carport to the hall. Like any terrace on the first storey, the carport is outdoor ground, so that door is a second entrance. Its 27.36 m² are not part of the 44.1 m² net area.

`CAR WALL=Carport_TOP OFFSET=1m PADDING=700mm WIDTH=1800mm` parks a 1.8 × 4.7 m car nose to the carport's top edge. It drives in from the open bottom edge. Turn on **Clearances**, the dashed-square icon under the drawing, to see the floor it keeps free: 700 mm across its nose to walk round it, and 700 mm beside the middle of each long side where the doors open. `OFFSET` counts from the carport's left edge, where the posts stand: the left strip stays clear of them, and the right one stops 300 mm short of the house wall. The side door is at the top end of the hall, so its landing in the carport lies beside the car's nose, clear of the car.

`plandl check` warns when a car's clear floor runs into a post or a wall, when a car stands anywhere but a carport, and when a carport is smaller than 3.0 × 5.5 m or has no way in 2.4 m wide between its posts. The [language reference](../../docs/language/#carports) describes carports, and the [Defaults](../../docs/defaults/#carports-and-cars) page gives the sizes and where they come from.
