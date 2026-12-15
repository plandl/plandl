---
title: What a sliding door really saves
seoTitle: "Sliding, pocket or hinged door: what each one needs"
description: "A sliding door sweeps no floor, but it needs free wall as long as its leaf, and the floor in front stays clear. One ensuite door, drawn three ways."
linkTitle: Sliding doors
date: 2026-12-15T12:00:00+05:00
topic: Language
plate: pocket.svg
teaser: "A sliding door sweeps no floor, but it needs free wall beside it. One ensuite door, tried as a hinged, a sliding and a pocket door."
sidebar:
  hide: true
images: ["/og/blog/sliding-doors.png"]
imageAlt: "A small flat drawn by PlanDL: the door between the bedroom and the ensuite slides into a pocket in the wall, behind a wardrobe"
---

{{< review-style >}}

Sliding doors are the usual advice for a tight plan: they don't swing, so they save space. The first half is true. The second depends on what stands beside the door, because the leaf still has to go somewhere, and it goes along the wall.

PlanDL 0.8.0 has sliding and pocket doors, so `plandl check` had to learn what they need. This post tries all three kinds in the same doorway.

## The verdict

**A sliding door gives back the floor its leaf would sweep, and takes free wall as long as the leaf.** It does not free the floor in front of the doorway. People still walk through there, so that floor has to stay clear whichever way the door opens.

<div class="review-stats">
  <div class="review-stat"><b>2 ×</b><span>the door's width: the wall a sliding door uses, for the opening and the open leaf beside it</span></div>
  <div class="review-stat"><b>60 mm</b><span>off the wall: the strip a leaf on the wall's face runs in, where nothing can stand or hang</span></div>
  <div class="review-stat"><b>0 mm</b><span>the change in the landing PlanDL keeps clear, for any door up to 900 mm wide</span></div>
</div>

## One doorway

The flat below has a bedroom with an ensuite. The bedroom door and the ensuite door meet in the same corner, and a 2 m wardrobe fills the rest of the wall between the two rooms.

```plandl
VERSION 1.0
GRID LINES_X=[4m,6.2m] LINES_Y=[3m,6.6m]
ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[0,1]
ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[1,2]
ROOM NAME=Ensuite TYPE=BATHROOM X=[1,2] Y=[1,2]
DOOR BETWEEN=[OUTSIDE,Living] SIDE=LEFT WIDTH=900mm AT=END HINGE=LEFT
DOOR BETWEEN=[Living,Bedroom] WIDTH=900mm AT=END HINGE=RIGHT
# The door this post is about.
DOOR BETWEEN=[Ensuite,Bedroom] WIDTH=800mm AT=START HINGE=RIGHT
WINDOW WALL=Living_BOTTOM OFFSET=2m WIDTH=2m
WINDOW WALL=Bedroom_LEFT OFFSET=1.2m WIDTH=1.5m
WINDOW WALL=Ensuite_TOP OFFSET=1.2m WIDTH=600mm
SOFA WALL=Living_RIGHT OFFSET=200mm WIDTH=2m
BED WALL=Bedroom_TOP OFFSET=700mm WIDTH=1.6m
WARDROBE WALL=Bedroom_RIGHT OFFSET=1.5m WIDTH=2m DEPTH=600mm
SHOWER WALL=Ensuite_TOP OFFSET=0mm WIDTH=900mm DEPTH=900mm
TOILET WALL=Ensuite_RIGHT OFFSET=1.5m WIDTH=400mm
SINK WALL=Ensuite_RIGHT OFFSET=300mm WIDTH=700mm DEPTH=450mm
```

{{< review-sheet src="hinged.svg" alt="A flat whose bedroom door and ensuite door both swing into the same corner of the bedroom, their quarter circles crossing" label="hinged · the two doors collide" src2="sliding.svg" alt2="The same flat with the ensuite door sliding along the bedroom's wall, where its open leaf runs behind the end of the wardrobe" label2="sliding · the wardrobe is in the way" caption="one doorway · compile --clearances" >}}
- **Hinged.** Both doors swing into the same corner of the bedroom, and their sweeps share 0.18 m². Open one while the other is open and they hit.
- **Sliding.** The collision is gone. But the 800 mm leaf now runs along the wall, and the last 200 mm of it would go where the wardrobe stands.
{{< /review-sheet >}}

## Hinged: the floor

As written, the plan gets one warning:

```text
flat.plandl:9:1: warning DOOR_SWINGS_COLLIDE the door on Bedroom_RIGHT (OFFSET 100mm-900mm) and the door on
  Bedroom_BOTTOM (OFFSET 2900mm-3800mm) swing into the same 0.18 m². Move one door, or change HINGE or OPENING.
```

An 800 mm doorway has a 700 mm leaf, because the [frame](../door-sets/) takes 50 mm on each side. Opening, it sweeps a quarter circle of 0.38 m².

That sounds like the floor you would win back with another kind of door, but most of the time it isn't. PlanDL keeps a [landing](../clearances/) clear on both sides of every doorway, 800 mm deep and as wide as the opening, so you can stand there and walk through. A leaf of up to 800 mm swings inside that landing. Furniture had to stay out of it already, and has to stay out of it with a sliding door too.

So the swing itself costs something in two cases:

- **Two doors share a corner,** as here. Two landings may overlap, since you use one at a time. Two leaves may not cross.
- **The door is wide.** A 1 m doorway has a 900 mm leaf, so on the side it opens to, the landing grows to 900 mm. A sliding door of the same width keeps it at 800 mm.

## Sliding: the wall

A sliding door hangs on the face of the wall. Change the door to `TYPE=SLIDING`:

```plandl
DOOR BETWEEN=[Ensuite,Bedroom] WIDTH=800mm AT=START TYPE=SLIDING
```

```text
flat.plandl:15:1: warning SLIDING_DOOR_BLOCKED WARDROBE on Bedroom_RIGHT (OFFSET 1500mm, WIDTH 2000mm) stands where
  the SLIDING door on Bedroom_RIGHT (OFFSET 100mm-900mm) slides open. Its leaf runs 800mm past the opening's END
  (high-OFFSET) edge, within 60mm of the wall's face. Pull it 60mm off the wall with PADDING=60mm, move it clear of
  it, or write TYPE=POCKET.
```

The leaf of a sliding door is as wide as the opening, 800 mm here, so that it covers the frame when it is shut. Open, it needs the same again beside the doorway: 1.6 m of wall for an 800 mm door. The strip is shallow, only 60 mm, but it is the 60 mm where wardrobes, shelves, pictures and radiators go.

The other direction is worse. The doorway starts 100 mm from the corner, so with `SLIDE=START` the warning becomes `SLIDING_DOOR_NO_WALL`: the leaf needs 800 mm and has 100. A doorway tucked into a corner, which is where a hinged door works best, can only slide one way.

Either fix in the message works. Pulled 60 mm off the wall, the wardrobe lets the leaf run behind it. Or start it 200 mm further along and make it 1.8 m wide, which is the real price of this door: 200 mm of wardrobe.

## Pocket: inside the wall

A pocket door slides into the wall itself, so the wardrobe can stay where it is:

```plandl
DOOR BETWEEN=[Ensuite,Bedroom] WIDTH=800mm AT=START TYPE=POCKET
```

{{< review-sheet src="pocket.svg" alt="The same flat with the ensuite door sliding into a pocket in the wall, behind the wardrobe" caption="pocket · no warnings" >}}
- **The slot** is drawn white inside the wall, with the leaf half out of it and an arrow showing which way it opens.
- **The wardrobe** keeps its 2 m, because the leaf passes behind it, inside the wall.
- **The landings** are the same green squares as before. Only the sweep has gone.
{{< /review-sheet >}}

This version passes with no warnings. What it asks for is the right wall, and there are two ways to have the wrong one:

- **Too thin.** Pocket door kits finish a wall 100 to 125 mm thick. PlanDL's inner walls are 100 mm unless you say otherwise. Set them to 80 mm and the door is `POCKET_WALL_TOO_THIN`.
- **Carrying load.** A pocket leaves the wall hollow for the length of the leaf, so whatever is above has to be held up over 1.6 m instead of 800 mm. It can be done with an engineer's beam, but a plan should not assume one. Add `BEARING X=[1]` and the warning is `POCKET_IN_BEARING_WALL`. It suggests `TYPE=SLIDING`, which leaves the wall whole.

## The fourth option

There is a cheaper answer for this flat: keep the hinged door and swing it into the ensuite.

```plandl
DOOR BETWEEN=[Bedroom,Ensuite] WIDTH=800mm AT=START HINGE=RIGHT
```

That passes with no warnings too. The ensuite already keeps a landing there, and the leaf swings inside it. A bathroom door that opens inward has its own drawback, which is that someone who falls behind it can block it. But it is worth trying before paying for a pocket.

## Which one

| | Needs | Choose it when |
|---|---|---|
| **Hinged** | floor for the sweep, which the landing covers up to a 900 mm doorway | nothing else swings into the same floor |
| **Sliding** | free wall beside the doorway as long as the leaf, 60 mm deep | doors would collide, or the wall is bearing |
| **Pocket** | an inner wall that carries nothing, at least 100 mm thick, with room for the whole leaf | something has to stand against the wall beside the door |

A pair of sliding leaves, `LEAVES=2`, parts in the middle and needs half as much wall on each side.

## Limits

- **Things fixed to a pocket's wall.** Screws and pipes can't go where the leaf slides. PlanDL 0.8.0 says nothing about a basin or a wall cabinet there. Later versions warn with `POCKET_WALL_FIXTURE`. A mirror is light enough to glue on, so it passes.
- **An open leaf in front of another doorway.** In the first draft of this plan the bedroom door was hinged on the other side, and stood open right across the ensuite's doorway. The drawing showed it and `check` didn't. Versions after 0.8.0 warn with `DOOR_BLOCKS_DOORWAY` and give the `HINGE` that clears it.
- **The numbers are guidance.** Tracks and kits differ, so check the maker's drawings before you build.

The rules are in the language reference under [sliding and pocket doors](../../docs/language/#sliding-and-pocket-doors), the numbers and where they come from on the [Defaults](../../docs/defaults/#sliding-and-pocket-doors) page, and all the door kinds together in the [doors and openings example](../../examples/doors-and-openings/).
