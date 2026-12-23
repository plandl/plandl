---
title: Clearances
seoTitle: "Clearances: the floor furniture needs to be used"
description: "Why a floor plan with no overlapping furniture can still be unusable, and how PlanDL checks the free floor in front of counters, beds, desks, doors and windows."
linkTitle: Clearances
date: 2026-11-30
topic: Language
plate: after.svg
teaser: "`check` now models the free floor that furniture, doors and windows need, and keeps everything else out of it."
sidebar:
  hide: true
images: ["/og/blog/clearances.png"]
imageAlt: "A small flat drawn by PlanDL with clearances shaded: a galley kitchen, a bedroom and a desk, with nothing standing in the free floor furniture needs"
---

{{< review-style >}}

A plan can pass every geometric check and still be a place nobody can live in. The kitchen counter fits, and so does the run of appliances opposite it, but there are 600 mm between them and the oven door opens into the sink. The bed fits beside the wardrobe, but the wardrobe doors open onto the mattress. Nothing overlaps, and nothing works.

What is missing is the floor that furniture needs to be used. PlanDL now models that floor, calls it a **clearance**, and checks it.

## The verdict

**Footprints are not enough; every piece of furniture also owns some empty floor.** Until now `plandl check` looked at what furniture *is*: its rectangle, the chairs drawn round a table, the quarter circle a door leaf sweeps. It now also looks at what furniture *needs*: the aisle in front of a counter, room to pull out a desk chair, space to walk round a double bed, a landing on each side of a door.

When the check was switched on, every one of the seven example plans on this site failed it, with 39 warnings between them, and so did the last two steps of the tutorial. The hand-written examples had dining tables too close to sofas and counters, and beds tight against wardrobes. The two plans converted from real drawings had bedside tables measured into the beds' widths and bathrooms with more fixtures than floor. All seven pass again, after the edits described below.

<div class="review-stats">
  <div class="review-stat"><b>7 / 7</b><span>example plans with at least one clearance warning when the check was switched on</span></div>
  <div class="review-stat"><b>39</b><span>clearance warnings across them, all fixed by moving or resizing furniture, or by one explained override</span></div>
  <div class="review-stat"><b>3</b><span>rules: nothing stands in a clearance, no clearance runs into a wall, clearances may overlap</span></div>
</div>

## The name

The first name for this was "isolation area". Interior and kitchen planners say **clearance**, or clear floor space; the British bathroom standard says *activity space*. "Clearance" won because it is the word an architect would use, it reads naturally in a warning ("stands in the 1000mm clearance in front of the CABINET"), and it works as a parameter: `CLEARANCE=700mm`.

## Three rules

A clearance is a rectangle of floor attached to a piece of furniture, a door, an opening or a window. `plandl check` applies three rules to it:

1. **No other furniture may stand in it** (`CLEARANCE_BLOCKED`). An oven in the aisle in front of the opposite counter, or a wardrobe beside a double bed, is reported with the overlap in square metres.
2. **It may not run into a wall** (`CLEARANCE_INTO_WALL`). A counter needs a metre of floor in front of it, not a wall at 800 mm. The message says how far away the wall is, or how much it cuts off the side.
3. **Clearances may overlap each other.** One aisle serves the counters on both sides of a galley. The strip at the foot of a bed can be the same strip a wardrobe is opened from. You use one at a time.

The third rule is what separates this from padding every footprint. Padding would double-count shared floor and condemn every galley kitchen in Europe. A clearance only has to be free of *furniture* and *walls*.

{{< review-sheet src="before.svg" alt="A galley kitchen with 600mm between its counters, a bed with a wardrobe in its side clearance, and a desk under curtains" label="before · 6 warnings" src2="after.svg" alt2="The same flat with a wider kitchen and the bedroom furniture rearranged" label2="after · no warnings" caption="a small flat · compile --clearances" >}}
- **Kitchen.** The galley is 1.9 m wide, so the two runs leave 600 mm between them. The sink, oven and fridge all stand in the 1 m clearance in front of the opposite cabinets. Moving the grid line to 2.4 m gives an aisle of 1.1 m.
- **Bed.** The wardrobe stands in the 600 mm beside the double bed, and the desk in the 600 mm on its other side.
- **Desk.** It stands under a window with `CURTAINS=TRUE`, flush against the wall, where the curtains hang.
- **After.** The bed moves under the window, 150 mm off the wall so the curtains still close behind it. The wardrobe takes the corner by its foot, and the desk the opposite wall. Amber clearances overlap freely; nothing stands in one.
{{< /review-sheet >}}

## How deep

Each furniture type has a standard clearance, measured from its footprint. The values follow common guidance (Neufert's *Architects' Data*, the NKBA kitchen planning guidelines, the activity spaces of BS 6465), rounded to numbers you can plan with:

| Item | Clearance |
|---|---|
| Kitchen units, fridge, oven, dishwasher | 1000 mm in front, the work aisle (NKBA asks for 42 in, about 1070 mm, for one cook) |
| Island | 1000 mm on both long sides |
| Desk | 900 mm in front, to pull the chair out and stand up |
| Dining table | 1100 mm on each side of the top that has chairs, 700 mm on a side without (900 mm on every side when this post was written) |
| Wardrobe | 900 mm in front, for the open doors |
| Bed | 600 mm at the foot, and on both sides of a double bed (1200 mm wide or more) |
| Sofa, armchair | 600 mm in front |
| Toilet | 600 mm deep and at least 800 mm wide, centred |
| Shower, bath, bathroom basin | 700 mm in front |
| Door, opening | an 800 mm landing on each side that has a room, as wide as the opening |
| Window | 600 mm in front, kept free of tall furniture only |

The dining table's row was corrected on 15 December 2026. The checker has changed in other ways since this post too, such as 1100 mm behind an island's stools; [Defaults](../../docs/defaults/#clearances) always has the current values.

Two rows needed more than a depth. A toilet's clearance is wider than the toilet, so it catches the most common bathroom mistake: a toilet pushed into a corner with its centre 260 mm from the side wall. A sink is a kitchen sink with a metre of aisle in a kitchen, but a basin with 700 mm in a bathroom, WC or utility room, so the room type decides.

## Exceptions that are not exceptions

A few rules exist because the naive version reported things that are fine.

- **Corners.** In an L-shaped kitchen, the unit in the corner stands in the aisle of the run on the other wall. Every L kitchen does that, so kitchen units on perpendicular walls do not block each other. Neither do two wardrobes, the L of rails in a walk-in wardrobe. Units *facing* each other across a galley still do.
- **Windows.** A desk, a bed, a sofa or a kitchen sink under a window is good planning, not a fault. A window's clearance is only blocked by tall furniture: a wardrobe or a fridge, which would take the light and the reach to open it.
- **Single beds.** A single bed in a corner is normal, so only beds 1200 mm or wider need floor on both sides. (Now [1300 mm](../../docs/defaults/#double-beds).)
- **Pairs.** When two counters stand in each other's clearance across a galley, that is one problem, and `check` reports it once.

## Overriding it

Some plans are tight on purpose. `CLEARANCE` overrides the depth on every side the item has one, and `CLEARANCE=0` turns it off. The convention is to say why in a comment, so the exception is visible to the next reader and to the next agent:

```plandl
# A walk-in dressing room: 700mm in front of the rail is enough, so CLEARANCE narrows the standard 900mm.
WARDROBE WALL=Dressing_TOP OFFSET=200mm WIDTH=2400mm DEPTH=600mm CLEARANCE=700mm
```

The two plans converted from real drawings each have one bathroom that simply does not fit: a bath, a shower, a toilet and a basin in 4.9 m² or 5.9 m², with the basin standing where you would step out of the bath. Moving the basin only puts it in another fixture's way. Those baths carry an override and a comment saying so. That is the honest result: the drawings are of real flats, and real bathrooms are often tighter than the guidance.

{{< review-sheet src="three-bedroom-house-before.svg" alt="The three-bedroom house before the clearance edits, with the dining table in the kitchen aisle" label="before · 15 clearance warnings" src2="three-bedroom-house.svg" alt2="The three-bedroom house after the edits, every clearance free" label2="after · no warnings" caption="three-bedroom house · converted from a raster plan" >}}
- The dining table stood in the kitchen's L, in the aisles of five units. It moved into the living room, by the top window.
- The converter had measured the bedside tables into the beds, making them 2.1 to 2.6 m wide, one of them wall to wall. They are now 1.6 m beds with 600 mm free on each side.
- In the bathroom the toilet moved 115 mm out of its corner and the shower narrowed to 800 mm; the bath's clearance is switched off with a comment.
{{< /review-sheet >}}

## Seeing them

`plandl compile --clearances` shades every clearance: amber for furniture, green for the landings at doors and openings, blue in front of windows. They are translucent, so floor shared by two clearances shows darker, and a piece of furniture standing in one is obvious at a glance. The plan viewers on this site have a **Clearances** toggle under each drawing, and so does the [playground](../../#try-plandl).

Resolved JSON lists each item's clearances as rectangles with the side they are on (`FRONT`, `BACK`, `START`, `END`) and their depth, so a tool or an agent can reason about them without re-deriving the geometry.

## Curtains, and a drawing fix

Curtains take floor too, and the same work added them: `WINDOW ... CURTAINS=TRUE` hangs curtains 150 mm deep that run 200 mm past each side of the window. Furniture there is reported as `CURTAINS_BLOCKED`, which is why the desk in the first example moved.

Looking closely at windows also turned up a drawing bug. Openings were cut a full wall thickness deep on *both* sides of the grid line. On a 400 mm outer wall whose inner face is 50 mm from the line, that drew a white notch with blue edges about 350 mm into every room, which looked like a deep window sill. Openings now cut from one wall face to the other, and door leaves hinge at the wall face.

## Limits

- Clearances are rectangles measured from footprints. A chair pulled out at an angle, or a door that opens 120 degrees, is not modelled.
- A free clearance is not a route. `check` does not yet ask whether you can walk from the door to the far side of the bed without squeezing past something; it only asks that the floor beside the bed is free.
- The numbers are guidance for catching mistakes, not a building code. Accessible design needs more: a 1500 mm turning circle, wider landings, side transfer space at a toilet.

The rules are on the [Language](../../docs/language/#clearances) page, the values on the [Defaults](../../docs/defaults/#clearances) page, and the warnings on the [Checks](../../docs/checks/) page.
