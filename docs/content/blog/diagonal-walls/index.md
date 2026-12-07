---
title: Diagonal walls in a grid language
seoTitle: "Diagonal walls in a grid language: ROOM HALF and Name_DIAGONAL in PlanDL"
description: "PlanDL puts every wall on a grid line. Diagonal walls keep it that way: a ROOM with HALF keeps one triangle of a grid rectangle, and the wall between its corners is Name_DIAGONAL. Why the grid stays, how a rectangle is split, what the checks and renderers do with a diagonal, and what is still out of scope."
linkTitle: Diagonal walls
date: 2026-12-06T16:00:00+05:00
topic: Language
plate: diagonal-walls.svg
teaser: "`ROOM HALF` keeps one triangle of a grid rectangle, so a wall can run at an angle without leaving the grid."
sidebar:
  hide: true
images: ["/og/blog/diagonal-walls.png"]
imageAlt: "A PlanDL house with diagonal walls: an angled wall with a door between the bedroom and the living room, and the top-right corner cut off by a diagonal wall with a window"
---

{{< review-style >}}

In PlanDL every wall stands on a grid line. A room is a rectangle of grid cells, or several merged into one, and its walls are made from the lines round it. That rules out a wall at an angle: a bay with its corner cut off, or a bedroom that gives a triangle of floor to the living room next door. Since 5 December a room can be half a rectangle, and the wall between its corners runs on the diagonal.

## Why the grid stays

Most of what PlanDL does rests on the grid. Rooms are written as index ranges, `X=[1,2] Y=[0,1]`, not coordinates, which is what makes plans short and hard for a model to get wrong. Walls are generated cell by cell from the lines round each room. `BETWEEN` finds the wall two spaces share by looking at the lines they have in common. `plandl orient` turns a plan by rewriting its indices, and many checks count cells.

So a diagonal had to fit the grid rather than replace it. Three other designs were looked at and set aside:

- **Rooms as polygons,** with a list of corner points. They would leave the grid, and every check that counts cells or finds shared walls would need rewriting.
- **A separate `DIAGONAL` command** drawn across rooms. It would need its own rules for which rooms it divides and how its sides are named.
- **A `CHAMFER` on a rectangular room.** It cuts a corner off, but it cannot hand the cut-off triangle to the room next door.

## Half a rectangle

```text
VERSION 1.0
GRID LINES_X=[4m,7m] LINES_Y=[3m,6m]
ROOM NAME=Bedroom TYPE=BEDROOM X=[0,1] Y=[0,1] MERGE=[BedNook]
ROOM NAME=BedNook X=[1,2] Y=[0,1] HALF=BOTTOM_LEFT
ROOM NAME=LivingNook X=[1,2] Y=[0,1] HALF=TOP_RIGHT
ROOM NAME=Living TYPE=LIVING X=[0,2] Y=[1,2] MERGE=[LivingNook]
DOOR BETWEEN=[OUTSIDE,Living] SIDE=TOP WIDTH=1m AT=CENTER
DOOR BETWEEN=[Living,Bedroom] WIDTH=900mm AT=CENTER
WINDOW WALL=Bedroom_LEFT OFFSET=700mm WIDTH=1.5m
WINDOW WALL=Living_LEFT OFFSET=700mm WIDTH=1.5m
BED WALL=Bedroom_BOTTOM OFFSET=600mm WIDTH=1.6m NIGHTSTANDS=BOTH
WARDROBE WALL=BedNook_BOTTOM OFFSET=300mm WIDTH=1.2m DEPTH=600mm
SOFA WALL=Living_TOP OFFSET=300mm WIDTH=2.2m
```

{{< review-sheet src="nook.svg" alt="A bedroom below and a living room above, with the wall between them running straight from the left and then at 45° down to the bottom right corner; a door in the diagonal part, a bed and a wardrobe in the bedroom, a sofa in the living room" caption="the plan above · plandl compile" >}}
- **`HALF` keeps one triangle** of its `X`/`Y` rectangle: the one with its right angle at the corner it names. `BedNook` keeps the bottom-left one.
- **The other half** is `LivingNook`, with the opposite `HALF` and the same `X` and `Y`, so the diagonal between them is an inner wall.
- **Each half merges** into the room it belongs to, with the `MERGE` that compound rooms already use. The bedroom gains the lower triangle, the living room the upper one, and the wall between them turns 45° at the grid line.
- **The door** is in the diagonal. `BETWEEN=[Living,Bedroom]` finds it, as it finds any shared wall.
{{< /review-sheet >}}

The other half of a rectangle is either another room, as here, or nothing: then the diagonal is an outer wall, and a window can go in it. Merging both halves into one space removes the diagonal. Anything else in the rectangle is an error, and the message says what may share it. Save the plan above as `nook.plandl` and add `ROOM NAME=Store X=[1,2] Y=[0,1]` at its end, and the first of two errors is:

```text
nook.plandl:14:1: error ROOM_OVERLAP BedNook and Store overlap. BedNook is HALF=BOTTOM_LEFT of X=[1,2] Y=[0,1]:
  only a room with HALF=TOP_RIGHT and the same X and Y may share that rectangle.
```

The rectangle may span several cells, and its proportions set the angle. Here it is 3 m by 3 m, so the diagonal runs at 45°. In the [diagonal walls example](../../examples/diagonal-walls/), the bay is 2 m wide and 3.5 m tall, so its outer diagonal is steeper, about 60° from the horizontal. The grid lines inside a split rectangle get no walls.

The diagonal is `Name_DIAGONAL`, as in `WINDOW WALL=Bay_DIAGONAL OFFSET=700mm WIDTH=2.4m`, and `SIDE=DIAGONAL` picks it in `BETWEEN` when two rooms share more than one wall. `OFFSET` runs along its inner face from the end with the lower X. The legs, the two sides on grid lines, keep the names they would have on a rectangle. `check` lists a triangle's inner size as its two legs:

```text
ROOM         TYPE         INNER SIZE              AREA      ACCESS                         WINDOWS
BedroomNook  -            triangle 2.89 x 3.37 m  4.88 m²   LivingNook                     0
LivingNook   -            triangle 2.88 x 3.36 m  4.85 m²   Hall, BedroomNook              0
Bay          -            triangle 1.91 x 3.35 m  3.2 m²    none                           1
```

The two halves of one rectangle differ by a few millimetres, because each leg is moved in by its own wall's thickness. The usable length of the bay's diagonal, the hypotenuse of its legs, is 3.86 m, and `plandl describe` gives it as `wallLengths.DIAGONAL`.

## What the checks do with a diagonal

A diagonal is never bearing, and it has the inner or the outer wall thickness. Windows go in an outer diagonal, and doors and openings in an inner one. A door in an inner diagonal has its counterpart on the other half's face, as on any inner wall, and both faces must have room for it.

Furniture stands against straight walls only. Write the wardrobe as `WARDROBE WALL=BedNook_DIAGONAL OFFSET=500mm WIDTH=1.2m`, and the error names the legs to use instead:

```text
nook.plandl:12:1: error FURNITURE_ON_DIAGONAL WARDROBE cannot stand on BedNook_DIAGONAL: furniture stands against
  straight walls only. Put it on BedNook_BOTTOM or BedNook_LEFT.
```

On a leg, the floor in front of a piece narrows toward the diagonal, so its depth has to fit along its whole width. Move the wardrobe in the plan above from `OFFSET=300mm` to `OFFSET=1.5m`, toward the narrow end:

```text
nook.plandl:12:1: error FURNITURE_OUTSIDE_ROOM WARDROBE on BedNook_BOTTOM (OFFSET 1.5m, WIDTH 1.2m) is 600mm deep,
  but Bedroom has only 179mm of floor in front of it. Make DEPTH at most 179mm, or put it on another wall.
```

The rest works on halves without being told: adjacency and access, reachability, clearances, the room table, and `plandl orient`. The example's test turns it all seven other ways with `orient`, and each turn checks clean with the same net area.

## What the renderers do

On the drawing, a half room's floor is a triangle. Where a diagonal meets other walls, the renderer mitres the join: it fills the polygon through the corners of the wall ends and the points where their faces cross, so the angled faces meet cleanly. Doors and windows are drawn along the diagonal, with door leaves square to it. Joins without a diagonal are drawn as before, so plans without `HALF` render byte for byte as they did.

In the [3D view](../plandl-in-3d/), the floor and roof slabs are worked out per grid cell, and a cell a diagonal crosses is cut into its triangles. The diagonal wall is cut into pieces along its own direction, so windows and doors open in it where the plan puts them. Its joins use the same mitred outline as the drawing.

The [sunlight](../../docs/sunlight/) on the drawing keeps a half room's patch to its triangle, and light through a window in a diagonal falls at the diagonal's slant:

{{< review-sheet src="sunlight.svg" alt="The diagonal walls example with sunlight: an orange patch slanting across the living room from the window in the bay's diagonal wall, small patches in the kitchen and at the living room's top window, and one in the bathroom" caption="diagonal-walls.plandl · London, 21 March, 11:00 · north 270°" >}}
- **North is set to 270°,** to the left on the drawing, so the bay's diagonal faces south-east.
- **The sun is 37° up,** from 159°, a little east of south, within 25° of square to the diagonal window.
- **The long patch** is the light through the 2.4 m window in `Bay_DIAGONAL`, cast onto the living room floor and cut off at the room's edge.
{{< /review-sheet >}}

## What it cost

The change touched 19 files, with 776 lines added and 108 removed. The largest share, 336 changed lines, is in the resolver: a triangle branch for floors, areas and inner sizes, and opening geometry that no longer assumes a wall runs along X or Y. Seven tests in the core cover it, and the 3D view added its own. In the specification that `plandl spec` prints, diagonal walls are one `ROOM` parameter, one `SIDE` value and a section of 17 lines and 223 words, in a specification of 8,553 words.

## Still out of scope

- **One diagonal per rectangle, corner to corner.** A wall at an angle that does not run between a rectangle's corners, or one diagonal across two rectangles, cannot be written. Neither can a curved wall.
- **Rooms only.** `HALF` is not for terraces, carports, stairs or voids.
- **No furniture on the diagonal,** only on the legs.
- **Storeys count whole cells.** The checks between storeys, such as `UNSUPPORTED_ROOM`, `VOID_NOT_OVER_ROOM` and `ENCLOSED_EMPTY_CELL`, treat a half room as covering every cell of its rectangle.
- **Approximations.** A leg that opens onto its own room for only part of its length is treated as walled when the floor is measured, which can be a few millimetres off. `ROOM_TOO_SMALL` takes a triangle's narrow side to be its shorter leg.

The rules are in the language reference under [diagonal walls](../../docs/language/#diagonal-walls), and the geometry in [half rooms and diagonal walls](../../docs/geometry/#half-rooms-and-diagonal-walls).
