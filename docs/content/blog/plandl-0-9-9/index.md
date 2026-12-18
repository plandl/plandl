---
title: "PlanDL 0.9.9: basements, fireplaces and a house dressed for Christmas"
seoTitle: "PlanDL 0.9.9: basements, fireplaces, Christmas"
description: "PlanDL 0.9.9 adds basements with window wells, fireplaces with chimneys and vent channels, a fire you light in 3D, and Christmas lights until 25 January."
linkTitle: PlanDL 0.9.9
date: 2026-12-18T15:00:00+05:00
topic: Release
plate: plate.png
teaser: "A storey below the ground with light in its windows, a chimney that rises through every floor, a fire you light with a click, and lights under the eaves until 25 January."
sidebar:
  hide: true
images: ["/og/blog/plandl-0-9-9.png"]
imageAlt: "A one-storey house in PlanDL's 3D view at dusk: warm lights under the eaves and round the front door, a bare tree wound with lights in the front garden, and a tall conifer behind the house lit in colours with a gold star on top"
---

{{< review-style >}}

PlanDL 0.9.9 goes down a storey and up a chimney. A house can now have a basement, with window wells dug out in front of its windows. A fireplace can stand in any room, with a chimney behind it that rises through every floor and out of the roof. In 3D you can light it.

It is also December, so until 25 January the 3D house wears its Christmas lights.

## The verdict

**Two things an ordinary house has that PlanDL couldn't write: a storey below the ground, and a fire.** Each takes one more line, and the checks know what goes wrong with them.

<div class="review-stats">
  <div class="review-stat"><b>1</b><span>word, <code>BASEMENT=TRUE</code>, puts a storey below the ground</span></div>
  <div class="review-stat"><b>6</b><span>new warnings, for window wells, flues and chimney stacks</span></div>
  <div class="review-stat"><b>3</b><span>kinds of fireplace: against a wall, in a corner, or a stove in the room</span></div>
</div>

## Basements

A basement is a storey with `BASEMENT=TRUE`, written before the storeys above it:

```plandl
STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE
```

The ground floor stays at level 0 and the basement goes down from it. A window on the storey just below the ground looks out into a window well. That is a pit dug in front of it, open to the sky and walled round, reaching 1 m out from the wall, with its floor at the sill. You write the window as usual and PlanDL digs the well.

{{< review-sheet src="wells.jpg" alt="A bungalow with a red tiled roof from outside: below a ground-floor window, a concrete-lined pit is dug into the lawn in front of a basement window" label="from outside" src2="basement.jpg" alt2="Inside the basement's hobby room: white walls, a dining table, and a window high in the far wall looking out at the concrete side of its well" label2="from inside" caption="the basement example · 3D" >}}
- **Outside:** the lawn dug away for the well, down to the basement window's sill.
- **Inside:** the same window from the hobby room, with daylight coming down the well.
{{< /review-sheet >}}

`check` keeps a basement under the house, with no door straight outside. It warns when a well would be more than 2 m deep, and gives the `HEIGHT` that keeps it within that. It also warns when a well runs into a terrace, a walkway, the plot's fence or another well. In 3D you can walk down the stair into the basement.

{{< plandl-view name="basement" alt="A bungalow over a basement: a living room, kitchen and bedrooms on the ground floor, and below it a guest room, hobby room, utility room and store round a lobby, with three window wells" >}}

## Fireplaces, chimneys and vent channels

A chimney and a vent channel are shafts in a wall. You write each one once, on the storey it starts from, and it rises through every storey above and out of the roof:

```plandl
CHIMNEY WALL=Living_LEFT OFFSET=4.2m WIDTH=1.4m DEPTH=200mm
FIREPLACE WALL=Living_LEFT OFFSET=4.3m PADDING=200mm WIDTH=1.2m
VENT WALL=Kitchen_RIGHT OFFSET=1.6m WIDTH=300mm
```

A `FIREPLACE` stands against its wall with a hearth in front of it. `CORNER=START` or `CORNER=END` sets it across a corner, and `TYPE=FREESTANDING` makes it a stove standing out in the room. The [fireplaces example](../../examples/fireplaces/) has all three.

`check` asks for a chimney behind every fireplace indoors, and writes the line to add if there is none. It warns when a door or a window cuts a shaft on any floor it passes through, and when a shaft rises through a stair. It also warns when a stack would have to stand too tall: a chimney has to clear the roof by 900 mm, and any roof within 3 m by 600 mm.

## Light the fire

In 3D, click a fireplace to light it, walking or from above. Its flames flicker and its warm light fills the room. Click it again to put it out.

![The living room of the three-storey house by night, seen from its corner: an armchair, a coffee table and a sofa round a lit fireplace, whose warm glow spreads over the floor and the wall beside it](fireplace.jpg)

This is the [three-storey house](../../examples/three-storey-house/), with its chimney in the living room's outer wall and vent channels from the kitchen and both bathrooms. Its rooms by lamplight are new in this release too. They used to be a muddy orange-brown at night, with near-black ceilings. Now the lamps light at 3500 K, as warm white bulbs do. While you walk, a fill of the same colour stands for the light thrown back off the walls.

## Christmas

From 25 November to 25 January the 3D house is dressed for Christmas, north and south of the equator alike. Lights hang under the eaves and a garland goes round the front door. Conifers in the garden are lit in colours with a star on top, and other trees in warm white. Set the sun to an evening in December and they glow. This is the [three-bedroom house](../../examples/three-bedroom-house/), which has a conifer in its back garden:

![The three-bedroom house at dusk in late December: warm lights along the eaves and round the front door, a bare tree in the front garden wound with warm white lights, and a tall conifer behind the house with coloured lights spiralling up to a gold star](christmas.jpg)

You don't write anything for this. The date in the Sun panel decides it, and on 26 January the lights come down.

## Smaller fixes in 3D

- **Clicks.** In some plans, the three-storey house among them, the fireplace and some doors couldn't be clicked. A drawer knob as wide as twice its rounding came out with broken corners, and the click took it for something in the way.
- **Stairs.** Walking, a click on a stair's riser or side now climbs it, not only a click on a tread.
- **Shading.** Ambient occlusion no longer leaves a dark smudge on a wall behind a chair that stands half a metre off it. Only what stands within about 20 cm of a surface shades it.
- **The year.** In the Sun panel, playing through the year keeps the time you chose, by night too. It used to jump back to 14:00.

## If you have plans from before

- **Nothing changes.** A plan without a basement or a fireplace draws and checks as it did.
- **Packages.** `@plandl/core` exports `groundStorey(plan)`, the first storey that isn't a basement. Use it where you took the first storey to be the ground floor. On the `@plandl/3d` viewer, `hasFires` says whether there is a fireplace to light.

## Limits

- **Every well is the same shape.** It reaches 1 m out from the wall and a little past each end of its window. You can't make one bigger or slope its sides.
- **No flue sizing.** PlanDL checks where a chimney goes and how high its stack stands, not whether its flue is big enough for the fire. Ask an installer.
- **The fire is for looks.** It lights the room in 3D. It doesn't count as heating, and it changes no check.

Version 0.9.9 is [on npm](https://www.npmjs.com/package/plandl), and the [release notes](https://github.com/plandl/plandl/releases/tag/v0.9.9) list what changed. The rules are in the language reference, under [basements and window wells](../../docs/language/#basements-and-window-wells) and [fireplaces, chimneys and vent channels](../../docs/language/#fireplaces-chimneys-and-vent-channels).
