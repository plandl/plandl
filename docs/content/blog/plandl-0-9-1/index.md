---
title: "PlanDL 0.9.1: nobody walks through a window"
seoTitle: "PlanDL 0.9.1: glass doors, bidets, a shorter spec"
description: "French windows are doors in PlanDL 0.9.1, so check keeps a way through them. Also glass entrances, doors set into windows, bidets and a shorter spec."
linkTitle: PlanDL 0.9.1
date: 2026-12-16T14:00:00+05:00
topic: Release
plate: entrance.png
teaser: "French windows used to be windows that open. Now they are glass doors, and the first plan that failed the new check was our own. Also bidets, and a specification in two parts."
sidebar:
  hide: true
images: ["/og/blog/plandl-0-9-1.png"]
imageAlt: "The corner of a house in PlanDL's 3D view: a glass entrance door set into a wall of glass that goes up to the ceiling, with the hall behind it"
---

{{< review-style >}}

On 8 December we [gave PlanDL windows that open](../walk-in-french-windows-verandas/#french-windows): French windows, with leaves that swing like a door's. Eight days later we are taking them back. PlanDL 0.9.1 has glass doors instead, and windows are only glass.

## The verdict

**If people walk through it, it has to be a door, because a door comes with floor you can't put furniture on.** A French window written as a window looked right on the drawing, but `plandl check` never asked for room to walk through it.

<div class="review-stats">
  <div class="review-stat"><b>100 mm</b><span>how far the dining table moved in our own example house, once its French windows became a door</span></div>
  <div class="review-stat"><b>3</b><span>kinds of bidet: on the floor, on the wall, and on a box</span></div>
  <div class="review-stat"><b>73 KB</b><span>the main specification, down from 90 KB for everything</span></div>
</div>

## Our own house failed

The [square three-bedroom house](../../examples/three-bedroom-house/) has a 2 m pair of French windows from the living room to the terrace. In 0.9.0 they were one line:

```plandl
WINDOW WALL=Living_TOP OFFSET=4.2m WIDTH=2m TALL=TRUE OPENING=INWARD CURTAINS=TRUE
```

That version kept the leaves' swing clear, and the plan passed. In 0.9.1 the leaves are a glass door, set into a window that carries the curtains:

```plandl
WINDOW WALL=Living_TOP OFFSET=4.2m WIDTH=2m TALL=TRUE CURTAINS=TRUE
DOOR WALL=Living_TOP OFFSET=4.2m WIDTH=2m LEAVES=2 GLASS=TRUE
```

A door also needs a [landing](../clearances/): clear floor as wide as the doorway on both sides, here 950 mm deep inside, because that is how far the leaves reach.

{{< review-sheet src="landing.svg" alt="The living room and terrace of the three-bedroom house: the glass doors open into the room, and two of the round dining table's chairs are marked in red where they stand in the doors' landing" caption="three-bedroom-house · png --issues" >}}
- **1.** Two dining chairs stand in the landing, by 0.04 m². The leaves miss them, so 0.9.0 said nothing.
- **The fix.** We moved the table 100 mm into the room, and the armchair behind it 90 mm.
{{< /review-sheet >}}

It is a small overlap, and you could squeeze past. The terrace side was worse. The leaves open inward, so 0.9.0 kept nothing clear outside them. We put a 1.6 m bench right across a pair of French windows, and it passed. With a glass door, the same bench gets a warning:

```text
garden-room.plandl:7:1: warning CLEARANCE_BLOCKED BENCH on Terrace_BOTTOM (OFFSET 2200mm, WIDTH 1600mm) stands by 0.84 m² in
  the 800mm landing on the Terrace side of the double door on Living_TOP (OFFSET 2000mm-3600mm).
```

## A door in a window

Glass doors need one new word, `GLASS=TRUE`. It works on hinged, double, sliding and pocket doors, inside the house or out.

Setting a door into a window needs no new word at all. Write the window, then write a door that fits inside it on the same wall:

```plandl
WINDOW WALL=Hall_BOTTOM OFFSET=400mm WIDTH=2.4m TALL=CEILING
DOOR WALL=Hall_BOTTOM OFFSET=1.1m WIDTH=1m GLASS=TRUE
```

{{< review-sheet src="entrance.png" alt="The corner of a house in 3D: a glass door with a handle, glass on both sides of it and a row of glass over it, up to the eaves" caption="glass-doors · 3D, Outside" >}}
- **The window** is 2.4 m wide. `TALL=CEILING` is new too: the glass runs from the floor to the ceiling.
- **The door** is 1 m wide and 2.1 m high, like every door in PlanDL. That leaves 700 mm of glass on each side and 650 mm over it.
{{< /review-sheet >}}

The same idea covers other doors:

- **A balcony door beside a window:** put the door at one end of a window with a sill. The sill and the wall under it go on from the door.
- **A patio door:** put a `TYPE=SLIDING` door in half of a `TALL=TRUE` window. The leaf slides along the other half.
- **A Juliet balcony:** upstairs, with no floor outside, a glass door gets a guard across it and stops counting as a way out.

Here is the example with most of them. Switch it to 3D and click a door to open it:

{{< plandl-view name="glass-doors" alt="A hall with a glass entrance in a glass wall, a glass double door to the living room, a glass pocket door to the study, a sliding patio door and a balcony door onto a terrace" >}}

A glass door in an outer wall also counts as daylight. If a bedroom has no window but has a solid door to the garden, the `NO_WINDOW` warning now offers to make that door glass.

## Bidets

`BIDET` stands on the floor unless you say otherwise. `TYPE=WALL_HUNG` hangs it on the wall, 100 mm clear of the floor. `BOXED=TRUE` puts a wall-hung one on a box 150 mm deep, so that it lines up with a wall-hung toilet, which needs such a box for its cistern.

{{< review-sheet src="bidets.jpg" alt="Three bidets in 3D, each beside a toilet: one standing on a foot, one hanging on the wall clear of the floor, and one hanging on a white box in front of the wall" caption="BIDET · TYPE=WALL_HUNG · BOXED=TRUE" >}}
- **On the floor:** 570 mm from the wall.
- **Wall-hung:** 540 mm.
- **On a box:** 690 mm, the box included.
- **All three** are 360 mm wide and keep 800 mm of width clear, 400 mm each side of the middle.
{{< /review-sheet >}}

The sizes come from makers' sheets, and the clear floor from US code with some room added. Both are [on the Defaults page](../../docs/defaults/#bidets).

## A specification in two parts

People paste PlanDL's specification into a prompt so that a model can write plans. It had grown to 90 KB, and about a quarter of that was roofs, carports, swimming pools and garden plants. A flat needs none of it.

So it is now in two parts:

- **[The main specification](https://plandl.org/spec/main.txt)**, 73 KB, has everything an ordinary home needs. `npx plandl spec --main` prints it.
- **[The add-ons](https://plandl.org/addons.txt)**, 25 KB, are roofs and covered terraces, cars and garages, pools, plots and gardens, and several houses on one site. `npx plandl spec --addons --all` prints them.

Only the text is split. The `plandl` command reads everything, add-ons included, with nothing to turn on. If you only want the basics, `npx plandl spec` still prints a 14 KB core.

## If you have plans from before

Old plans still open, and draw exactly as they did. Two things may be new in what `check` says:

- **`FRENCH_WINDOW_REPLACED`.** A window with `OPENING` gets this warning, with the exact lines to write instead. If your build runs `check --strict`, it will fail until you change them.
- **Upstairs doors.** A door to `OUTSIDE` with no floor outside it gets a guard and no longer counts as an entrance.

If you copy `spec.txt` or `guide.txt` into a prompt and your plans have garages, pools or gardens, add `addons.txt`.

## Limits

- **Houses on a slope.** If the basement has its own outside door, the front door on the storey above gets a guard, as if it opened onto a drop. PlanDL can't yet say that the ground comes up to it.
- **Windows you open for air.** A plan doesn't say which windows have a sash that opens. `check` plays safe and keeps a cooktop away from all of them.
- **We haven't measured the shorter specification.** It should leave a model more room for the plan. Whether the plans get better is something we have yet to test.

Version 0.9.1 is [on npm](https://www.npmjs.com/package/plandl), and the [release notes](https://github.com/plandl/plandl/releases/tag/v0.9.1) have the details for packages. The rules for [glass doors](../../docs/language/#glass-doors), [doors in windows](../../docs/language/#doors-in-windows) and [bidets](../../docs/language/#bidets) are in the language reference.
