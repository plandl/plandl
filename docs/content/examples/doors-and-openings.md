---
title: Doors and openings
seoTitle: "Doors and openings: connecting rooms in a plan"
description: "PlanDL doors and doorways: DOOR BETWEEN two rooms, the entrance from OUTSIDE, double, sliding and pocket doors, a door on a named wall, and OPENING."
weight: 4
images: ["/og/examples/doors-and-openings.png"]
imageAlt: "PlanDL plan: a hall from the front door with a bathroom, a bedroom, a WC and a dining room off it, a living room across the top and a terrace behind"
---

{{< plandl-view name="doors-and-openings" alt="PlanDL plan: a hall from the front door with a bathroom, a bedroom, a WC and a dining room off it, a living room across the top and a terrace behind" source=true >}}

Rooms are joined by doors and doorways, and every room needs one. The plan also needs a door from `OUTSIDE`, the name for the world beyond the walls.

- **`DOOR BETWEEN=[Hall,Bedroom]`** finds the wall the two spaces share and swings into the second one, so list the hall first and the doors open into the rooms, not across the hall. `AT` places it along that wall: `START`, the default, 100 mm from its low end, `CENTER` or `END`.
- **The entrance**, `DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM`, swings into the hall. The hall meets the outside on three sides, so `SIDE` picks the one.
- **`HINGE=LEFT|RIGHT`** says which jamb the leaf hangs on, as you go through into the room it swings into. The entrance and the bedroom door hang on their right.
- **A door on a named wall**, `DOOR WALL=WC_LEFT OFFSET=1.2m`, goes exactly where you put it. `OPENING=OUTWARD` swings it out of the WC into the hall, the usual way for a WC door, so nobody who falls inside can block it.
- **`LEAVES=2`** makes a double door, a leaf on each jamb, here from the terrace into the living room. Each leaf is half as wide, so it sweeps a smaller quarter circle.
- **`TYPE=POCKET`** slides the bathroom door into the wall, so it sweeps no floor in a small room. `SLIDE=END` opens it toward the high end of the wall, where 1.2 m of wall takes the 800 mm leaf.
- **`TYPE=SLIDING`** runs along the face of the wall. With `LEAVES=2` the dining room's pair parts in the middle, and each 700 mm leaf needs 700 mm of free wall on its own side.
- **`OPENING BETWEEN=[Hall,Living]`** is a doorway with no door: it connects the two rooms and has no swing.
- **A door onto a terrace** on the first storey is a second entrance, and a window onto a terrace counts as daylight.

`WIDTH` is the opening in the wall: a hinged leaf is 100 mm narrower, and the drawing shows it open at 90° with the quarter circle it sweeps. A sliding leaf is drawn open along the wall, with the place it shuts over dashed, and a pocket leaf half out of its slot, each with an arrow the way it opens. Furniture must keep out of that circle, and every door and opening keeps an 800 mm landing clear on each side; turn on **Clearances** under the drawing to see them. Garage doors that open overhead are on the [garages page](../garages/).

The [language reference](../../docs/language/#windows-doors-and-openings) has every parameter.
