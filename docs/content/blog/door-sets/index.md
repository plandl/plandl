---
title: Door sets
seoTitle: "Door sets: doors with frames, a real leaf, and the swing it makes"
description: "PlanDL doors now have a frame on each side and a leaf 100 mm narrower than the opening and 40 mm thick. The drawing, the swing checks and the landing in front of a door all use the real leaf."
linkTitle: Door sets
date: 2026-12-03
topic: Language
plate: reference-house.svg
teaser: "Doors now have a frame on each side and a real leaf, 100 mm narrower than the opening, and the checks use that leaf."
sidebar:
  hide: true
images: ["/og/blog/door-sets.png"]
imageAlt: "The PlanDL reference house with its doors drawn as door sets: a frame on each side, a real leaf and its swing"
---

{{< review-style >}}

Until now, a PlanDL door was a line. `DOOR ... WIDTH=900mm` cut a 900 mm hole in the wall and drew a 900 mm leaf, hinged right at the corner of the hole and as thin as a pencil stroke, sweeping a quarter circle 900 mm across. Nobody builds a door like that, and it showed: next to the furniture symbols, the doors looked like a diagram.

A real door is a **door set**: a frame fixed into the opening, and a leaf hung on that frame. The leaf is narrower than the opening, because the frame takes some of the width, and it is thick enough to see on a plan. PlanDL now draws doors that way, and its checks use the same leaf.

## The verdict

**`WIDTH` still means the hole in the wall, so no plan changes.** What changed is what stands in that hole:

- A **frame** (jamb) 50 mm wide on each side, lining the reveal from one wall face to the other.
- A **leaf** `WIDTH` − 100 mm wide and 40 mm thick, hinged on the inner edge of one jamb and drawn open at 90°.
- A **swing** as wide as the leaf, from its free end back to the other jamb.

<div class="review-stats">
  <div class="review-stat"><b>826 / 926</b><span>mm: a typical interior leaf and the structural opening it hangs in</span></div>
  <div class="review-stat"><b>40 mm</b><span>leaf thickness; interior leaves are 35–44 mm</span></div>
  <div class="review-stat"><b>0</b><span>example plans whose check result changed</span></div>
</div>

{{< review-sheet src="close-up-before.svg" alt="Two doors off the hall of the reference house, each drawn as a thin line as long as the opening, hinged at the corner of the wall" label="before · a line as wide as the hole" src2="close-up-after.svg" alt2="The same two doors drawn with a jamb on each side, a thick leaf hinged on one jamb, and a smaller swing ending on the other jamb" label2="after · jambs, leaf, swing" caption="reference house · the hall's doors, close up" >}}
- **Jambs.** Each side of the opening has a frame, drawn as a small outlined rectangle through the wall.
- **Leaf.** A solid bar 40 mm thick, hinged on the inner edge of one jamb at the face of the wall it opens to. Open, its thickness lies inside the opening, which is why the clear way through a real door is narrower than its leaf.
- **Swing.** The arc runs from the leaf's free end back to the other jamb. Its radius is the leaf, 100 mm less than before.
{{< /review-sheet >}}

## The numbers

A door's size is quoted three ways, and they are easy to mix up. The **leaf** is the door you buy. The **door set**, the leaf in its frame, is about 100 mm wider. The **structural opening** is the hole the builder leaves for the set. The most common interior leaf in the UK is 826 mm wide and hangs in an opening of about 926 mm; leaves are usually 35 mm thick, 44 mm for fire doors and front doors.

PlanDL keeps `WIDTH` as the structural opening, because that is what a plan is drawn from and what every existing plan already means. It takes 50 mm of frame off each side, so a `WIDTH=900mm` door has an 800 mm leaf and `WIDTH=926mm` the standard 826 mm one. It draws every leaf 40 mm thick, the middle of the usual range.

These are fixed for now. A front door is a few millimetres thicker and some frames are wider, but neither difference shows at the scale of a plan, and no plan has needed to say otherwise. A per-door override can come when one does. A doorless `OPENING` has no frame: its `WIDTH` is all clear.

## The checks follow the drawing

`plandl check` used the old leaf too: a door of width W swept a quarter circle of radius W. It now uses the real leaf everywhere the swing matters:

- **Furniture in a door swing** (`FURNITURE_IN_DOOR_SWING`) is tested against the leaf's quarter circle, starting at the hinge on the jamb.
- **Two doors swinging into the same floor** (`DOOR_SWINGS_COLLIDE`) are tested the same way.
- **The landing** on the side a door opens to is at least as deep as the leaf, so it still covers the whole swing. For a 900 mm door that is the standard 800 mm landing, where it was 900 mm before.

So the drawing, the checks and the documentation describe the same door. Every rule got slightly smaller and none got stricter. A piece of furniture that stood 50 mm into the old swing may now be clear of it, which is right: the old swing was 100 mm bigger than any real door's. None of the example plans or tutorial steps on this site changed its check result.

{{< review-sheet src="reference-house-before.svg" alt="The whole reference house with doors drawn as thin lines" label="before" src2="reference-house.svg" alt2="The whole reference house with doors drawn as door sets" label2="after" caption="reference house · page scale" >}}
- At the size a plan is usually read, a door now shows as a green bar with a small block at each side of the opening, rather than a hairline.
- Hinge side, swing direction, `Rotate` and `Mirror` work as before: every combination of `HINGE` and `OPENING` on every wall draws its leaf on the right jamb.
{{< /review-sheet >}}

## Limits

- Every door is a single leaf on hinges. Double doors, sliding and pocket doors, and bifolds are not modelled yet.
- The leaf is drawn open at 90° and the checks assume it opens no further. A door that swings back against a wall to 180° needs more floor than `check` asks for.
- The frame is the same 50 mm everywhere, and there is no architrave, stop or threshold.

The rules are on the [Language](../../docs/language/#door-width-and-leaf) page and the landing on the [Defaults](../../docs/defaults/#clearances) page.
