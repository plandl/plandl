---
title: Walking in, French windows and verandas
seoTitle: "PlanDL: walk-in, French windows, covered terraces"
description: "Walk into a PlanDL plan from the 2D drawing, French windows that open, roofs over terraces, dimension strings on the grid, and a Claude Code plugin."
linkTitle: Walking in, French windows and verandas
date: 2026-12-08T12:00:00+05:00
topic: Tool
plate: plate.png
teaser: "Press a floor in the drawing to walk in there, then walk through walls; flights between houses; French windows that open; `ROOF OVER` for verandas; distances between grid lines; PlanDL highlighted; a Claude Code plugin."
sidebar:
  hide: true
images: ["/og/blog/walk-in-french-windows-verandas.png"]
imageAlt: "The veranda example in 3D: a cottage under a hipped tile roof, a veranda along its garden side under a grey lean-to roof on posts, and a pavilion with a hipped roof over a round table"
---

{{< review-style >}}

[Yesterday's post](../roofs-sky-tall-windows/) put roofs on every plan and brought floor-length windows. Today those windows open: `OPENING` on a tall window makes it a French window, with leaves that swing like a door's. A terrace can have a roof of its own on posts, a veranda or a pavilion, and terraces and carports now reach past their grid lines the way outer walls do. In the browser you can walk into a plan straight from the drawing, at the spot you press, walk through furniture and inner walls, and fly between storeys and houses instead of jumping. The grid in the drawing gets dimension strings, as on a builder's drawing. PlanDL code is now highlighted on plandl.org and in the playground, and Claude Code can install PlanDL as a plugin. Here is the new veranda example; press **Walk**, then a floor in the drawing, to walk in there (since 17 December a drag on the drawing moves it, and [the controls have changed](../viewer-controls/) from what this post describes):

{{< plandl-view name="veranda" alt="A cottage with a veranda along its garden side and a pavilion at the end of the garden" >}}

`ROOF OVER`, French windows, the wider terrace ground and the grid's dimension strings are in [plandl 0.5.0](https://www.npmjs.com/package/plandl) on npm, published today: `npx plandl spec` describes the language, `npx plandl check` reads it, and `npx plandl compile --grid` draws the dimension strings. Walking in, walking through walls and the flights are in the viewer on plandl.org.

## Walk in from the drawing

Until today, walking started from **Walk** in the model's corner, in the biggest room of a storey. Now you can start from the 2D drawing too. Press a floor you could stand on: a room, a terrace or carport, a plot's lawn or path, or a step of a stair. A small person appears there with a wedge for the way they look, at first the clearest view from that spot, or up the stair on a step. Drag and they turn to face the pointer. Let go and the drawing turns into the model, which opens on **Top** and flies down to the person's eyes, facing the way they faced.

Over such a floor the mouse pointer becomes a small person, and the drawing's tooltip reads "Click to walk in here; drag to face a way". Pressing a wall, furniture, a pool or anywhere outside the plot does nothing, and <kbd>Esc</kbd> before you let go puts the person away. On a phone or tablet, a quick tap or a swipe still scrolls the page: press and hold still until the person appears, then drag. Where storeys are drawn side by side you walk in on the one you pressed, and on a site into the house you pressed.

{{< review-sheet src="walk-in-press.jpg" alt="The square three-bedroom house's drawing with a small blue person standing in the living room and a translucent blue wedge pointing up at the round dining table and the French windows behind it" label="press and drag" src2="walk-in-land.jpg" alt2="Walk mode, standing in the living room facing the round table, with the pair of French windows open inward onto the terrace, its loungers, barbecue and flower bed, under a curtain rod" label2="let go" caption="square three-bedroom house · the living room" >}}
- **The person and the wedge.** The press set the spot, and the drag turned the wedge towards the table and the French windows.
- **Letting go** turned 3D on and flew down from **Top** to eye height, facing that way.
- **The French windows** stand open while you walk, as the doors do: a pair of leaves opening into the room, with the curtains drawn back.
{{< /review-sheet >}}

## Walking through walls and furniture

Walking used to stop you at every wall and piece of furniture, and you slid along whatever you walked into. Now the ⋯ menu under the plan has a **Walking** setting, next to **Shading**: **Free** or **Solid**. **Free** is the default. It lets you walk through furniture, inner walls and doors, shut or open, with no bumping and no sliding, so you can cross a plan the short way to look at it. The house's envelope still stops you: its outer walls and windows, so you go in and out through a door or an opening, and the railings of a terrace or balcony. Outside you pass through the pool, at the height of its deck, through a car, the trees and the posts of a carport or covered terrace, but a plot's fence still stops you and you leave by a gate. A click on the floor walks you there in a straight line, through furniture and inner walls on the way.

If you stop with your eyes inside a wall or a tall cupboard, the view glides out to the nearest spot where you can see. **Solid** is the old behaviour: walls, furniture, the pool and shut doors stop you. The setting is dimmed in 2D, can be changed while you walk, and is remembered on the site for every plan and the playground. Pressing the drawing to walk in still refuses furniture and walls, whichever is set.

{{< review-sheet src="walk-free-before.jpg" alt="Walk mode in the square three-bedroom house's living room, facing the white wall between it and the main bedroom, with a television on a low cabinet and a sofa on the right and the dining chairs on the left" label="holding W" src2="walk-free-after.jpg" alt2="A moment later, through that wall in the main bedroom: a double bed between two bedside tables, a curtained window on the left and a wall of wardrobes on the right" label2="through the wall" caption="square three-bedroom house · Walking: Free" >}}
- **Before:** in the living room, facing the wall it shares with the main bedroom.
- **After:** about 1.7 seconds of holding <kbd>W</kbd> later, through the wall and into the bedroom, with no door on the way. With **Solid** the wall would have stopped you.
{{< /review-sheet >}}

## Flights between storeys and houses

**Walk**'s ▾ lists the storeys of the house you are in and, on a site, the other houses. Choosing one used to jump you there; now the camera flies. To another house it rises from your eyes up through the roof, crosses over the roofs looking down at the house ahead, higher the further it goes, and comes down into that house's biggest room, facing the way you will walk. To another storey of the same house it rises or drops through the floors. A flight takes one to two seconds, longer the further it goes, and you cannot walk or look round until it lands. If you choose again mid-flight it turns towards the new choice without stopping, and with reduced motion you still go there at once. The path and its timing are one pure function, so they are tested without a browser.

{{< review-sheet src="flight.jpg" alt="Four frames of a flight on the three-house site: the carport house's living room, a view down onto the tiled roofs from above, the descent over the corner house's roof, and a room of the corner house with a sofa and a television" caption="site-three-houses · Walk ▾ · Corner house" >}}
- **Top left:** walking in the carport house.
- **Top right and bottom left:** up through the roof, over the roofs and down towards the corner house, looking down at it.
- **Bottom right:** landed in the corner house's biggest room, facing the way to walk.
{{< /review-sheet >}}

**Top** has a ▾ of its own now, for the storeys. In 3D the **Storey** select leaves the line of controls under the model, and the ▾ beside **Top** opens the same list of storeys, or a site's levels, in the model's corner, so it stays in reach in full screen and at phone width. The storey ticked there is the one **Top** cuts away above. Choosing one from **Outside**, or while walking, takes you to **Top**. The two lists keep one choice, so the storey you look down on in 3D is the one the drawing shows when you go back to 2D, and the other way round.

{{< review-sheet src="top-menu.jpg" alt="The two-storey example in 3D, seen straight down with the roof cut away above the first floor: the bedrooms, bathrooms, landing and stair, with the Storey menu open over the Top button, listing All storeys, Ground floor and First floor, with First floor ticked" caption="two-storey · Top ▾ · First floor" >}}
- **The menu** opens upwards over **Top**, **Outside** and **Walk**. It works with the arrow keys, <kbd>Home</kbd>, <kbd>End</kbd> and <kbd>Esc</kbd>.
- **First floor** is ticked, so the model is cut away above it.
- **The shadow** on the grass is the whole house's, roof included: storeys and roofs you cut away still cast theirs when the sun is on.
{{< /review-sheet >}}

## French windows

Yesterday's `TALL=TRUE` took a window's glass down to the floor, but the glass was fixed. `OPENING` on a tall window now makes it a French window, with glazed leaves on hinges. (Since 0.9.1 a French window is [a glass door](../plandl-0-9-1/), `DOOR ... LEAVES=2 GLASS=TRUE`, and `check` gives the lines to write in place of these.)

```plandl
WINDOW WALL=Living_TOP OFFSET=4.2m WIDTH=2m TALL=TRUE OPENING=INWARD
WINDOW WALL=Bedroom_TOP OFFSET=1m WIDTH=900mm TALL=TRUE OPENING=OUTWARD LEAVES=1 HINGE=RIGHT
```

It takes a door's words with a door's meaning: `OPENING=INWARD` swings the leaves into the named room and `OUTWARD` out of it, and `HINGE` is `LEFT` or `RIGHT` as seen from inside. `LEAVES=2`, the default, is a pair meeting in the middle; `LEAVES=1` is one leaf, hung on `HINGE`. The frame takes 50 mm on each side, as a door's does, so a pair in a 2 m window has two 950 mm leaves. Only a tall window opens this way. A window with a sill opens over the sill and sweeps no floor, so `OPENING`, `LEAVES` or `HINGE` on one is an error.

`plandl check` keeps the swing clear as it does a door's: furniture where a leaf sweeps is `FURNITURE_IN_DOOR_SWING`, and a leaf and a door that sweep the same floor are `DOOR_SWINGS_COLLIDE`. The window's 600 mm clearance still applies in front of the glass. Above the first storey, a tall window with no floor outside has a guard across it, so a French window there opens inward, and `OUTWARD` is the new warning `FRENCH_WINDOW_OVER_DROP`. A French window does not connect the room to the garden, so every room still needs a `DOOR` or `OPENING`. In 3D its leaves open and shut like a door's, together on a click on either handle.

The drawing of tall windows changed with them. A tall window is now drawn like the other windows: a white gap between grey jamb lines, its glass doubled in the middle of the wall in the window blue, no sill lines, and a thin grey threshold just inside the outer face. A French window adds its leaves, open at 90° with their dashed swing, in blue where a door's are green. The veranda example's living room has a pair opening onto the veranda, in the drawing below; the square three-bedroom house has a pair onto its terrace, and the two-storey example's main bedroom a pair behind its Juliet balcony.

## Covered terraces: ROOF OVER

`ROOF OVER=` puts a roof on posts over a terrace: a veranda, a covered patio, a porch or a pavilion. `OVER` names the `TERRACE`, and the rest of the line is the `ROOF` line from yesterday, here describing that roof alone:

```plandl
ROOF OVER=Terrace [TYPE=SHED|FLAT|HIP|GABLE] [PITCH=10] [OVERHANG=0] [DOWN=TOP|BOTTOM|LEFT|RIGHT]
```

Without `TYPE` it is a lean-to, `TYPE=SHED` at 10°, falling away from the house: to the side opposite the one where most of the terrace meets the house wall, or towards `BOTTOM` for a free-standing terrace. `TYPE=FLAT` is flat like a carport's, and `HIP` and `GABLE` are pitched at 35° unless `PITCH` says otherwise. `OVERHANG` is 0 by default, up to 1 m. The roof stands on 120 mm posts along the open edges, one at each corner and more where an edge is longer than 4.5 m. Where the terrace meets the house, the wall carries the roof and no post stands there.

The new [veranda example](../../examples/veranda/) has one of each kind of use:

```plandl
TERRACE NAME=Veranda X=[1,3] Y=[2,3]
ROOF OVER=Veranda                          # a lean-to against the house, falling away from it at 10°
TERRACE NAME=Pavilion X=[2,3] Y=[0,1]
ROOF OVER=Pavilion TYPE=HIP PITCH=30       # a free-standing hipped roof on four posts
```

In 3D the eaves stand 2.4 m above the terrace. A lean-to has to fit under the house's own eaves, so its top stays 50 mm below their underside, or 150 mm below the sills of the storey above. To fit, its eaves come down to 2.1 m, and if that is not enough its slope flattens. Below 15° the roof is a grey metal sheet, from 15° clay tiles. Like the house's roofs it is off in **Top** and on in **Outside** and **Walk**.

A post is as solid as a wall. Furniture on one is `FURNITURE_OVERLAP`, and a post in a door's landing or in furniture's clearance is `CLEARANCE_BLOCKED`, with the `OFFSET` that moves the door or the piece clear of it. A `BARBECUE` under the roof is `MISPLACED_FIXTURE`. A `DOWN` towards a side that is all house wall is `ROOF_DOWN_TO_WALL`, which names the open sides; `OVER` must name a terrace on the line's own storey (`UNKNOWN_ROOF_TERRACE`, `WRONG_STOREY`); and a terrace the storey above already covers is `ROOF_NOTHING_TO_COVER`.

{{< review-sheet src="veranda.jpg" alt="The veranda example in 3D on a spring afternoon: the cottage under a hipped clay-tile roof, the veranda along its front under a grey lean-to on dark posts, with a dining table and two loungers, and the pavilion to the right under a hipped tile roof on four corner posts with a round table for six" label="16:40" src2="veranda.svg" alt2="The veranda example's drawing with dimension strings: bedroom, living room and kitchen in a row, the veranda below them shaded with a dashed open edge and four posts, the living room's French windows open inward onto it, and the pavilion at the bottom right with a post at each corner" label2="plandl compile --grid" caption="veranda · ROOF OVER=Veranda · ROOF OVER=Pavilion TYPE=HIP PITCH=30" >}}
- **The lean-to** falls away from the house at 10° and is a metal sheet. Its posts stand along the open edge, at the corners and in between, none against the house.
- **The pavilion** stands free under a 30° hip roof of tiles, on a post at each corner.
- **In the drawing** the covered ground is shaded, the open edges dashed and the posts drawn, as for a carport.
- **The French windows** open from the living room onto the veranda, drawn as a pair of blue leaves.
{{< /review-sheet >}}

## Terraces and carports reach past their grid lines

An outer wall stands on its grid line with most of its thickness outside: 350 mm with the default walls, 275 mm on a bearing line. A terrace used to stop at its grid lines, so the paving ended 350 mm short of the house's corner. Now a terrace's or carport's ground reaches past its grid lines by the same rule, so its edges line up with the building's outer faces. Each stretch of its edge goes by what lies beyond it. Facing open ground, it reaches 350 mm out, as a wall's outer face would. Against the house, it stops at the wall's outer face. Where it meets another terrace, a walkway or a half room, it stays on the shared grid line. A terrace on its own on a 6 × 4 m grid is now 6.7 × 4.7 m.

The drawing, the 3D decks, carport roofs, posts, balcony guards, the terrace's area and the carport checks all follow the new ground, and furniture on a terrace is placed from its edge. Walkways keep to their grid lines, and so do terraces on a [site](../../docs/language/#buildings-on-a-plot), where houses stand with their outer faces on the grid lines.

## Dimension strings on the grid

The grid used to be drawn with numbered markers, the indexes `X=[..]` and `Y=[..]` count. With `--grid`, `plandl compile` and `plandl png` now draw it as a builder's drawing does. A dimension string runs along the top and another down the left, with a slash at each grid line and the distance between neighbouring lines written between them, in metres to the millimetre or, with `--units us`, in feet and inches. Outside it a second line gives the overall size, measured from the outer faces of the walls, or of a terrace's ground flush with them: the grid's `OUTER_DIMENSIONS`. On a plot or a site, where nothing stands beyond the outer grid lines, the overall line runs between those lines. A spacing too narrow for its text, such as a 900 mm path, has its label moved beside its neighbours' with a short leader back to it.

`--grid-labels numbers` gives the numbered markers back, and either value draws the grid without `--grid`. plandl.com's viewer shows distances. plandl.org, where readers are learning the language, keeps the numbers.

```sh
plandl compile examples/veranda.plandl --grid -o veranda.svg
plandl png examples/three-bedroom-house.plandl --grid-labels numbers
```

In the veranda drawing above, the three bays are 3.5, 5 and 3.5 m between grid lines, and the house is 12.7 m from outer face to outer face, 350 mm more at each end.

The [square three-bedroom house](../../examples/three-bedroom-house/) shows the other case. It stands on a fenced plot, so its overall lines run between the plot's edges, and its grid now uses all three ways of writing a grid line: from 0, as a width after the line before (`+3.425m`), and as a width back from the next line written from 0 (`-2.045m`). The source fixes the outer walls from 0 and gives the rooms between them as widths. The syntax is from November; the example is the first to use all of it.

```plandl
GRID LINES_X=[1.5m,+3.425m,+1.8m,9.4m,-2.045m,12795mm,+1m] LINES_Y=[4m,+1.8m,-2.9m,10925mm,15295mm,+3.205m,+2.5m]
```

{{< review-sheet src="grid.svg" alt="The square three-bedroom house on its plot with dimension strings along the top and down the left: 1.5, 3.425, 1.8, 2.675, 1.35, 2.045 and 1 m across, 13.795 m overall, and 21 m overall down the side; the terrace with a table, barbecue and loungers above the house, the French windows onto it, the kitchen and island, trees, bushes, flower beds and the path to the street gate" caption="three-bedroom-house · plandl compile --grid" >}}
- **The spacings** match the `GRID` line: `+3.425m` is the 3.425 m bay, and `-2.045m` the 2.045 m bay before the line at 12.795 m.
- **The plot**, a fence round the garden, open on the street side, with a gate and a path to the front door. The overall lines run between its edges.
- **New in the example:** the terrace with a table, a barbecue and loungers; French windows onto it; curtains; wall cabinets and a hood in the kitchen; hooks over a shoe bench by the front door; a washer, dryer and sink in the utility room; trees, bushes and flower beds.
{{< /review-sheet >}}

The example's comments were rewritten as well. Instead of notes left over from converting a raster plan, they now explain each construct where it first appears: the grid, rooms on grid ranges, `TYPE` and `LABEL`, compound rooms, plots, gates and walkways, both ways to write a door, windows with `TALL` and `CURTAINS`, and furniture placed with `OFFSET`, `PADDING` and `DEPTH`.

## Car doors

Click any of a car's door handles and all four doors swing out together on their front hinges. They cover the stretch of each side that the car's 700 mm door clearance keeps free, from just behind the front wheel arch to just ahead of the rear one. On a 4.7 m car that is a 1.1 m front door and a 1.0 m rear one, each opening until its back edge stands 700 mm out from the side, about 37° and 45°. So open doors show the floor the clearance keeps, and whether a wall, a post or another car is in their way.

{{< review-sheet src="car-doors.jpg" alt="The carport example in 3D: a blue car under a flat carport roof on dark posts beside the house wall, seen from the front left, with both doors on the near side open, and the side door of the house behind it" caption="carport · a click on a handle" >}}
- **All four doors** open on one click. The two on the far side open towards the house wall, which stands 1 m from the car, more than their 700 mm.
- **The carport's slab** now reaches 350 mm past its grid lines on its open sides, in line with the house's outer faces, and the posts stand at its edges.
{{< /review-sheet >}}

## PlanDL, highlighted

PlanDL code on plandl.org is coloured now, as it is in this post. One highlighter in `modules/parser` sorts tokens into commands, furniture, `INFER`, `KEY=`, ranges, lengths, strings, constants, wall sides and comments, built from the parser's own lists of commands and value words, so a new word is coloured as soon as the parser knows it. Hugo colours the code blocks marked `plandl` when the site is built, so docs pages load no script for it, and the examples' Source tabs use it too. The playground paints the same colours under its text box, so typing, the caret, selection and undo stay the browser's own. The site build fails if Hugo and the playground colour a block differently.

## A Claude Code plugin

The repository is now a Claude Code plugin. It installs the PlanDL skill together with the [plandl.com MCP server](https://plandl.com/mcp), which loads, saves, checks and renders plans with no sign-in:

```text
/plugin install plandl --marketplace plandl/plandl
```

The skill now says what the MCP tools are for, with the CLI command each one stands for, and warns that the render tools save the plan where anyone with the link can read it, unless they are called with `link: false`. `npx skills add plandl/plandl` still installs the skill alone, for Codex, Cursor and other agents. The plugin is at version 0.4.0.

## Also since the last post

Some changes shipped late on 7 December, after the last post:

- **Top, Outside and Walk.** The model's corner now has three modes. **Top**, where 3D opens, looks straight down with the roofs off; **Outside**, the old **Reset view**, looks from the front left with the roofs on. The **Roof** button is gone: the mode decides. Click the mode you are in to put its view back.
- **Walk on a site** asks which house to walk into, by `LABEL` or `NAME`, then which storey.
- **Doors open and shut** on a click on the handle, from outside or while walking, and each keeps the state you gave it. With **Walking** on **Solid**, a shut door stops you.
- **The car** is shaped like a car, with round wheels, mirrors and lamps, and at night its headlights light the floor ahead of it.
- **Shading** in the ⋯ menu turns the 3D view's ambient occlusion on or off, or leaves it on Auto.
- **Sun's Play** runs from deep night to deep night. Facing away from the sunset, the Earth's shadow rises from the horizon under the pink Belt of Venus.
- **`WALL_CABINET` and `HOOD`,** kitchen wall units and a cooker hood, with `HANGS_OVER_WINDOW` and `HOOD_NOT_OVER_OVEN`. They came out in plandl 0.4.0 on npm.
- **`plandl spec` and `plandl guide`.** The specification is split in two: `spec` prints the language, `guide` the workflow, commands, sizes, clearances and checks, and `spec --all` both.

## Limits

- **Walking in from the drawing needs a pointer.** There is no keyboard way to choose the spot; **3D** then **Walk** walks in from the keyboard instead. On touch, the press has to be held still.
- **French windows are windows.** They do not connect a room to the terrace, and only a `TALL=TRUE` window opens.
- **One roof per terrace.** One `ROOF OVER` covers a terrace and every terrace merged with it; a second is `DUPLICATE_ROOF`.
- **plandl.org numbers its grids.** The dimension strings are in the CLI with `--grid` and on plandl.com; the docs keep the markers that `X=[..]` and `Y=[..]` count.

`ROOF OVER` and French windows are in the [language reference](../../docs/language/#covered-terraces), walking in and the flights in [3D view](../../docs/3d-view/#walking-in-from-the-drawing), the grid options in [Tooling](../../docs/tooling/), and the checks in [Checks](../../docs/checks/).
