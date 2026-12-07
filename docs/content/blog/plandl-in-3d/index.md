---
title: PlanDL in 3D
seoTitle: "PlanDL in 3D: a model, sunlight and a walk through every plan"
description: "Every plan on plandl.org now has a 3D view built from the plan the checker resolves, sunlight for any place, day and time, a walk mode, and a lit house at night. How the model and the sunlit floor are worked out, and what they leave out."
linkTitle: PlanDL in 3D
date: 2026-12-06T18:00:00+05:00
topic: Tool
plate: plate.png
teaser: "A 3D view of every plan on the site, built from the resolved plan rather than the drawing, with the sun for any place, day and time."
sidebar:
  hide: true
images: ["/og/blog/plandl-in-3d.png"]
imageAlt: "3D view of a PlanDL house on a fenced plot: a garage, open-topped rooms, a terrace with a pool, trees and flower beds"
---

{{< review-style >}}

Every plan on plandl.org, in the examples, the tutorial and the playground, now has a **2D | 3D** switch under it, and sunlight. 3D swaps the drawing for a model you can turn, cut open storey by storey, and walk through. The sun lights it for a place, a day and a time. Try it on the [two-storey example](../../examples/two-storey/): turn 3D on, then **Walk**, and go up the stairs.

{{< plandl-view name="two-storey" alt="A two-storey house with a porch, a half-turn stair and two bedrooms upstairs" >}}

The pictures in this post are of the [sauna, pool and garage example](../../examples/sauna-pool-garage/), which has a garden round it.

All of it landed on 5 and 6 December. It runs in the browser only: the `plandl` package on npm is the command-line tool and has none of it.

## Built from the plan, not the drawing

The model is not traced from the SVG. A drawing is lines and fills: it does not say which line is a wall, how high anything is, or which side of a wall is outside. The checker already knows all of that. It resolves a plan into walls with their thicknesses and sides, openings at their offsets, stairs with their risers and landings, and furniture with its footprint. The 2D renderer draws that resolved plan, and `buildScene` in `modules/renderer-3d/src/scene.ts` turns the same resolved plan into a model. So the model cannot disagree with the drawing or with `plandl check`, and a plan with errors gets no model at all.

`buildScene` returns plain data, not three.js objects. Each solid is a floor polygon in plan millimetres, raised between two heights, and named after the plan line it comes from. For this plan:

```text
VERSION 1.0
GRID LINES_X=[5m] LINES_Y=[4m]
ROOM NAME=Studio TYPE=LIVING X=[0,1] Y=[0,1]
DOOR BETWEEN=[OUTSIDE,Studio] SIDE=BOTTOM WIDTH=900mm AT=START
WINDOW WALL=Studio_TOP OFFSET=1.5m WIDTH=2m
SOFA WALL=Studio_TOP OFFSET=1.4m WIDTH=2.2m
TV_STAND WALL=Studio_BOTTOM OFFSET=1.7m WIDTH=1.6m
```

it returns 37 solids. Some of them:

```text
slab:0:0        slab       floor     -250..0
wall::3:0:sill  wall       wall-top     0..900
wall::3:0:head  wall       wall-top  2100..2750
door@4          door       door         0..2050   5 parts
window@5        window     glass      900..2100   8 parts
furniture@6     furniture  soft         0..850   12 parts
slab:1:0        roof       roof      2750..3000
```

`window@5` is the window on line 5, and `furniture@6` the sofa on line 6. The wall it sits in is cut into a sill below it and a head above it. The heights come from fixed values: a 3 m storey unless `HEIGHT` says otherwise, a 250 mm floor slab, sills at 900 mm, doors and windows up to 2.1 m. They are not part of the language, and the scene lists every one it assumed, so a test or a reader can see them. The [defaults page](../../docs/defaults/#heights) has the list.

Floors are worked out per grid cell. At each level there is one slab: the floor of whatever stands above it, and a roof over any part of the storey below that has nothing above it. A stairwell or a `VOID` leaves a hole, a `POOL` cuts its water into the terrace, and a [half room](../diagonal-walls/) splits its cells along the diagonal. A solid can also list parts, the shapes the viewer draws in its place: the sofa above is 12 of them, arms, seat and back cushions fitted to its exact footprint. Nothing is a downloaded model, and the floorboards, tiles, grass and fabric are drawn in code from fixed seeds, so the same plan looks the same every time. The sauna-pool-garage house is 241 solids; the two-storey example is 515.

The newer pieces of the language have their shapes: a sauna's benches at 900 mm and its heater, a pool's water 150 mm below the deck, garage doors in sections, slats or ribs, a `FENCE=OPEN` side as a see-through panel. In [U.S. units](../../docs/language/#lexical-rules) only the drawing changes; the model has no numbers on it, so **m / ft**, like Grid, Clearances and Labels, is dimmed in 3D.

## Moving round and walking in

Drag to turn the model, right-drag to move it, and click and scroll to zoom. **Top** looks straight down, and **Reset view** goes back to the first view. The **Storey** menu cuts the model away above the storey you pick, and **Roof** puts the roof back.

**Walk** puts you in the biggest room of the storey, at an eye height of 1.6 m. You walk with <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or the arrow keys, or click a floor to walk there. The rules live in `walk.ts` and have their own tests. You are a cylinder 150 mm in radius and 1.8 m tall. You step up at most 300 mm, a stair riser or a door's threshold, and drop at most 600 mm, so you can climb the stairs and walk out into the garden but cannot fall down a stairwell or off a balcony. Walls, tall furniture and the pool stop you. While you walk, doors stand open: a leaf turns a quarter on its hinges into the room it opens into, and a garage door rolls or tilts up under its head.

{{< review-sheet src="walk.png" alt="Walk mode in the living room of the sauna-pool-garage house: a sofa under a wide window onto the flower bed and the fence, a smaller window in the far wall, and low sunlight on the side wall" caption="walk mode · the living room, 21 March, 17:10" >}}
- **Eye height 1.6 m**, in the living room, facing its longest clear view.
- **The light on the left-hand wall** comes in through the window over the sofa, with the sun 9° above the horizon. At that angle it lands on the wall, not the floor, which matters below.
{{< /review-sheet >}}

## Sunlight for a place, a day and a time

Sunlight needs four settings: a place, given by its latitude and longitude, which way north points, a day and a time. PlanDL has no north. A room's walls are `TOP`, `BOTTOM`, `LEFT` and `RIGHT` as drawn, because [`plandl orient`](../../docs/tooling/) can turn a plan to suit its site. North belongs to the site, so it is a setting of the viewer, in degrees clockwise from the top of the drawing, and not a line in the plan.

The sun's position comes from the equations of NOAA's Solar Calculator, which follow Jean Meeus's *Astronomical Algorithms*. The tests in `sun.test.mjs` check them against the worked example of NREL's Solar Position Algorithm, Golden, Colorado, on 17 October 2003 at 12:30:30 local time: zenith 50.112°, azimuth 194.340°. The time is the place's standard time, without daylight saving.

In 3D the sun is a light that casts shadows from every solid: the house, the fence, the trees, and the storeys you have cut away. On the drawing, `insolation.ts` works out where the sun reaches the floor:

1. It takes each window, and each opening without a door, that lies between a room and the outside or a terrace. Doors count as closed.
2. It casts the window's outer face and its inner face onto the floor along the sun's rays: a window from its 900 mm sill to its 2.1 m head, an opening from the floor to its head.
3. Light has to pass both faces of the wall, so the lit patch is where the two cast faces overlap. A deeper wall lets in a smaller patch.
4. It clips the patch to the room the light falls into, and for a half room to its triangle.

{{< review-sheet src="sunlight.svg" alt="The sauna-pool-garage plan with three orange patches of sunlight: through the window in the bottom wall of the living room, and through the windows in the right walls of the living room and the kitchen" caption="London, 21 March, 12:40 · north 315°" >}}
- **The sun is 38° up**, from the south (190°). North is set to 315°, up and to the left on the drawing, so the sun comes from below and to the left.
- **Three patches,** one for each window it reaches: two in the living room and one in the kitchen.
- **At 17:10 there are none.** With the sun 9° up, light through a window from 0.9 m to 2.1 m reaches the floor between 5.5 m and 12.8 m from it. The living room is 4.1 m deep, so the light falls on the far wall, as in the walk view above, and the drawing, which shows floors, shows nothing.
{{< /review-sheet >}}

## Dawn, dusk and night

The light follows the sun's altitude. Its colour temperature is 1900 K at the horizon, about 3400 K at 5°, 4300 K at 10° and 6000 K from 40° up. Its strength comes from the air mass it crosses, by Kasten and Young's formula, and Meinel's attenuation through it: a quarter of the overhead strength at 5°, and less than half at 10°. The sky follows too, through set colours at 90°, 25°, 8°, 2°, 0°, −3°, −6° and −12°: it warms and dims towards sunset, goes from pink to blue through dusk, and leaves a faint, cool light at night.

The house lights come on as the sun goes down. They start at 3° above the horizon and are fully on at 6° below it, the end of civil twilight. Each room gets one warm 2700 K lamp under the middle of its ceiling, window panes glow, and light from the ground-floor windows falls on the ground or terrace outside them.

{{< review-sheet src="noon.png" alt="The sauna-pool-garage house in 3D at midday, roof off: bright lawn, the pool behind the house, short shadows" label="12:40 · sun 38° up" src2="night.png" alt2="The same view at night: a dark garden, the rooms lit warm from inside, and light from the windows on the drive and the lawn" label2="20:00 · sun 17° below" caption="London, 21 March · north 315°" >}}
- **The same model, two times of day.** Only the light changes: the sun's colour and strength, the sky, and the lamps.
- **Six lamps** at night, one for each room. The scene places them, and the viewer lights at most the 12 largest rooms on a computer and the 8 largest on a phone.
- **Three patches of window light** on the ground, one for each ground-floor window.
{{< /review-sheet >}}

## Limits

- **It is a preview, not a model for construction.** Roofs are flat. Doors are closed except while you walk. Walls have no lintels or skirting, and stairs have no handrails.
- **The drawing's sunlight is floor only.** It shows no shade from other parts of the building, such as an overhang, a storey above or a carport roof, and none from furniture. Light that falls into a void or a stairwell, or onto a wall, is not drawn. The 3D view shows all of these.
- **No daylight saving,** and north is a setting of the site, not a line in the plan.
- **Lamps cast no shadows,** so a little lamp light reaches past walls. On a phone, rooms beyond the 8 largest stay dark at night, and seen from inside, the panes glow too.
- **The 3D code loads on the first click.** three.js and the model's code come to 649 KB minified, 165 KB gzipped, and a page that never turns 3D on never loads them.

The controls and the model are described in [3D view](../../docs/3d-view/), and the sun, north and the sunlit floor in [Sunlight](../../docs/sunlight/).
