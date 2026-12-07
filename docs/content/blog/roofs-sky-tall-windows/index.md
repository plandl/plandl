---
title: Roofs, sky and tall windows
seoTitle: "PlanDL: a ROOF line, sky, curtains, tall windows"
description: "PlanDL gets a ROOF line for hip, gable, shed and flat roofs, tall windows, island stools and coat hooks. The 3D view gets a sky, white walls and curtains."
linkTitle: Roofs, sky and tall windows
date: 2026-12-07T12:00:00+05:00
topic: Tool
plate: plate.png
teaser: "A `ROOF` line for hip, gable, shed and flat roofs, all from one straight skeleton; a sky lit by the same sun; full screen; curtains, tall windows and stools."
sidebar:
  hide: true
images: ["/og/blog/roofs-sky-tall-windows.png"]
imageAlt: "Three PlanDL houses on one site in the 3D view, each under a hipped clay-tile roof, on grass under a blue sky with clouds"
---

{{< review-style >}}

[Yesterday's post](../plandl-in-3d/) said of the 3D view that "roofs are flat". Since then, every plan has a roof, hipped unless a new `ROOF` line asks for a gable, shed or flat roof. Walls are painted white inside, curtains hang at the windows, a sky with clouds stands over the grass, and doors have casings. The view goes full screen with the sun's timeline over it. The language also gained floor-length windows, stools at a kitchen island, coat hooks and a shoe bench, and the stair check got stricter. Turn 3D on, then **Roof** in the model's corner:

{{< plandl-view name="two-storey" alt="A two-storey house with a porch, a half-turn stair and two bedrooms upstairs" >}}

The `plandl` package on npm is still 0.2.0, from 6 December, and does not have the new language yet.

## Roofs for any outline

Every part of a storey with nothing above it now has a roof. Without a `ROOF` line it is hipped, of clay tiles, at 35°, with the eaves 400 mm out past the outer walls, a fascia along them and a soffit underneath. Where the storey above stands next to it, the roof stops and leans against that storey's wall, made flatter if need be so it stays below the sills of the windows above.

The roofs come from a straight skeleton of the outline. Every eave moves inward at the same speed as the roof rises, and the faces the eaves sweep are the roof's slopes. Where two moving eaves meet, they leave a hip or a valley; where a part of the outline shrinks to nothing, a ridge ends. The method works for any outline, an L, a courtyard, a diagonal wall, and gives one answer for one outline, so a plan looks the same every time. CGAL builds roofs this way, and so do the 3D map renderers that put roofs on building outlines.

The skeleton is weighted: each edge moves at its own speed. An edge with a weight of 0 does not move, and its face stands upright: a gable, the sides of a shed roof, or the wall a lean-to stops against. So hip, gable, shed and lean-to are one algorithm with different weights. The usual libraries were no use: CGAL is GPL, the npm wrappers bundle CGAL, and none of the permissively licensed ones are weighted. PlanDL's own skeleton is about 500 lines of TypeScript with no dependency. It lives in `modules/core` with the roof outlines, because the checker needs them too. The [design note](https://github.com/plandl/plandl/blob/main/docs/notes/roofs.md) has the algorithm, the options and the edge cases.

## The ROOF line

`ROOF` says what roof a storey has. It is written under its `STOREY`, or anywhere in a plan without storeys, at most once per storey:

```text
ROOF [TYPE=HIP|GABLE|SHED|FLAT] [PITCH=35] [OVERHANG=400mm] [DOWN=TOP|BOTTOM|LEFT|RIGHT] [GABLES=[Room_SIDE,...]]
```

- `TYPE=HIP`, the default, slopes up from every eave, so it fits any outline.
- `TYPE=GABLE` ends some eaves in an upright gable wall: the walls `GABLES` names, or without `GABLES` the short ends of each wing, never two side by side.
- `TYPE=SHED` is one slope falling towards `DOWN`, `BOTTOM` by default; its other sides are gables.
- `TYPE=FLAT` is flat behind a 300 mm parapet, with no eaves.
- `PITCH` is in degrees, from 5 to 60: 35 by default, 10 for a shed roof. `OVERHANG` is from 0 to 1 m.

One line of each kind:

```text
ROOF                                  # hipped at 35°, eaves 400mm out: the same as no ROOF line
ROOF PITCH=25 OVERHANG=600mm          # a lower hip roof with deeper eaves
ROOF TYPE=GABLE                       # gables at the short ends of each wing
ROOF TYPE=SHED PITCH=12 DOWN=TOP      # one slope, falling towards the top of the plan
ROOF TYPE=FLAT                        # flat, behind a parapet
```

`GABLES` uses the wall names the language already has. A wall stands for the whole straight edge of the roof it lies along, so one room's wall can make a gable of a side several rooms share. The [two-storey example](../../examples/two-storey/) now has a steeper gable roof over its upper storey, with a gable at each end:

```text
STOREY NAME=Upper LABEL="First floor" HEIGHT=2.8m
ROOF TYPE=GABLE PITCH=40 GABLES=[Bedroom2_LEFT,Bedroom3_RIGHT]
```

`plandl check` rejects a second `ROOF` on a storey (`DUPLICATE_ROOF`), a pitch or overhang out of range (`ROOF_PITCH_RANGE`, `ROOF_OVERHANG_RANGE`), a wall in `GABLES` that is not along an eave (`ROOF_GABLE_NOT_EAVE`, which lists the walls that are), and two gables that meet at a corner (`ROOF_GABLES_ADJACENT`). It warns when a `ROOF` sits on a storey the storey above covers completely (`ROOF_NOTHING_TO_COVER`). `plandl orient` turns `DOWN` and the sides in `GABLES` with the plan.

{{< review-sheet src="day.jpg" alt="The two-storey example in 3D on a spring afternoon: a steep gable roof of clay tiles with white eaves, a gable wall on the right, the porch step, a tall window upstairs behind a glass guard, and French windows on the right at ground level, under a blue sky" label="16:00" src2="night.jpg" alt2="The same view at night: the walls dark, the roof a dark silhouette, every window lit warm, and light falling on the grass under the ground-floor windows" label2="22:30" caption="two-storey · ROOF TYPE=GABLE PITCH=40 · London, 30 April" >}}
- **Gables at both ends,** the walls of Bedroom 2 and Bedroom 3 that `GABLES` names; the eaves along the front and back.
- **The tall windows.** The one upstairs has a glass guard across it, a Juliet balcony; on the right, the ground floor's French windows go down to the floor.
- **At night** the lamps come on, the panes glow from outside, and the ground-floor windows throw light onto the grass.
{{< /review-sheet >}}

{{< review-sheet src="roof-shed.jpg" alt="The sauna, pool and garage house under a single-slope tile roof, with an upright gable at its side, in its fenced garden with the pool and trees" label="ROOF TYPE=SHED PITCH=12 DOWN=TOP" src2="roof-flat.jpg" alt2="The square three-bedroom house under a flat grey roof behind a low parapet, on grass" label2="ROOF TYPE=FLAT" caption="a shed and a flat roof" >}}
- **A shed roof** on the [sauna, pool and garage](../../examples/sauna-pool-garage/) house: one slope at 12°, its high side and ends upright.
- **A flat roof** on the [square three-bedroom house](../../examples/three-bedroom-house/), behind a 300 mm parapet. Its 13 m depth gives a tall hip roof, so it is the plan a flat roof suits best.
- **For these pictures only.** The `ROOF` lines were added to the two examples to render them; the examples themselves keep the hip roof.
{{< /review-sheet >}}

## Inside: white walls, casings, curtains and night windows

Indoors the model used to look grey. In walk mode the roof shuts out the sun, so walls got only the soft light from all round, and the inside face of every outer wall used the beige render of its outside. Now walls and ceilings are painted white, outer walls included, with the render only outdoors. The renderer does not bounce light from wall to wall, so the white paint takes more of the soft light, as white rooms do, and walking is exposed a little brighter, as the eye opens up indoors. A wall seen while walking went from `#90908d` to `#dbdbd8`.

Doors have casings, the trim round the frame: 70 mm wide and 18 mm proud of the wall, on both faces of an inner wall and on the inside of an outer one. Where a wall stands close beside a door, its casing is cut back to it. A garage door and a plain `OPENING` get none.

{{< review-sheet src="hall.jpg" alt="Walk mode, looking from the living room down the two-storey example's hall: white walls, a cased opening, doors with casings on both sides of the hall, coat hooks over a shoe bench on the left wall, and the front door at the far end" caption="walk mode · two-storey, the hall" >}}
- **White walls and ceilings,** with ambient occlusion in the corners where they meet.
- **Casings** round every door along the hall, and round the opening you look through.
- **Coat hooks over a shoe bench** on the left, inside the front door: the new `HOOKS` and `SHOE_BENCH`.
{{< /review-sheet >}}

At night the window panes glow with lamplight, so a lit house shows from outside. Both faces of a pane share one material, so walking indoors, the windows glowed yellow too, as yesterday's post admitted. Now, while you walk, they stay clear and show the dark outside.

Curtains are drawn too. `WINDOW ... CURTAINS=TRUE` used to keep the floor under the curtains clear (`CURTAINS_BLOCKED`) without drawing them. Now the plan shows them open, a track across the window and the fabric gathered in a zigzag at each side. The 3D view hangs a dark rod on brackets 150 mm above the window's head, and at each side a stack of off-white linen to just above the floor. Walking stops at the fabric, but not at the glass between the stacks. The two-storey example has curtains at the living room's and the main bedroom's windows.

{{< review-sheet src="french-windows.jpg" alt="Walk mode in the two-storey living room by day: white walls, a corner sofa with a chaise, floor-length French windows onto the grass with linen curtains gathered at each side, and a curtained window on the left" label="16:00" src2="french-windows-night.jpg" alt2="The same view at night: the room lit warm by its lamp, the curtains lit, and the French windows dark" label2="22:30" caption="walk mode · two-storey, the living room" >}}
- **French windows,** a `WINDOW ... TALL=TRUE`, with no sill and no wall under the glass.
- **Curtains** at both windows, `CURTAINS=TRUE`: a rod over the head and the linen gathered at each side.
- **At night** the lamp lights the room, and the glass shows the dark garden, not a yellow glow.
{{< /review-sheet >}}

Ambient occlusion, the darkening where walls meet floors and furniture stands on them, used to switch off while you dragged the model and come back when you let go, so the shading flickered. It now stays on in every frame, on a wide screen with a mouse. On phones and tablets it is still off.

## Sky and grass

Behind the model is now a sky worked out in a shader from the same sun that lights the model, by three.js's `Sky` add-on and the Preetham daylight model. It is blue overhead, paler and hazier at the horizon, and brightest round the sun, so it never disagrees with the shadows. Its clouds stand still, so a view looks the same every time. Once the sun is a degree from setting, the sky hands over to the twilight and night colours from yesterday. The grass now reaches the horizon, 450 m out, in broad lighter, darker and drier patches so it does not look tiled, and fades into the haze. Neither needs a download: the sky adds 5.2 KB gzipped to the 3D code, and the grass is drawn in code from a fixed seed.

## Full screen, with Sun and Roof in the corner

The model's corner holds the camera buttons: **Roof**, **Walk**, **Top** and **Reset view**, then a four-corners icon for full screen. Full screen shows the model alone, filling the screen. **Sun** joins the buttons there, and with the sun on, its timeline lies across the top of the model, so you can drag through the day without leaving. **Roof** moved into the corner today for the same reason: in the line of controls under the model, full screen left it behind. Where a phone cannot show a page element full screen, Safari on iPhone, the model fills the browser window instead.

{{< review-sheet src="full-screen.jpg" alt="The 3D view in full screen: the two-storey house under its roof in early evening light, with the sun's timeline across the top and the Sun, Roof, Walk, Top, Reset view and full-screen buttons in the bottom-right corner" caption="full screen · 30 April, 18:30" >}}
- **The timeline** across the top: play, the day, the time, and the place and north.
- **The corner:** Sun, Roof, Walk, Top, Reset view and the full-screen icon. Esc, or the icon, brings the page back.
- **The compass** in the bottom-left corner turns with the camera.
{{< /review-sheet >}}

Flights between views turn smoothly now as well. Going from **Walk** to **Top** used to keep the plan turned the way you faced, then flip it upright at the very end; the camera now turns from where it is to where it ends along the shortest rotation.

## Tall windows, stools and coat hooks

`TALL=TRUE` takes a window's glass down to the floor: French windows onto the garden, or a floor-to-ceiling pane. A plan states no heights, so a tall window keeps the usual head, level with the doors, and loses its sill and the wall under it. Above the first storey, with no floor outside, the 3D view puts a glass guard across it. Nothing may stand in front of the glass: the window's 600 mm clearance, which a sofa or a desk may usually use, is kept free of all furniture.

```text
WINDOW WALL=Living_RIGHT OFFSET=2600mm WIDTH=2000mm TALL=TRUE
```

`STOOLS=FRONT` or `STOOLS=BACK` seats counter stools along one long side of an `ISLAND`, one per 600 mm of its `WIDTH`. `SEATS=n` asks for fewer. The worktop overhangs the base by 300 mm on that side for knees, and that side keeps 1100 mm of floor clear instead of the 1000 mm work aisle, so people can walk past behind the stools. The sizes follow the NKBA kitchen planning guidelines. `check` warns `ISLAND_TOO_MANY_STOOLS` when `SEATS` asks for more than fit, and `ISLAND_TOO_SHALLOW` when the island is less than 600 mm deep.

```text
ISLAND WALL=LivingExt_LEFT OFFSET=1665mm PADDING=1680mm WIDTH=1.8m DEPTH=900mm STOOLS=FRONT
```

{{< review-sheet src="island.jpg" alt="Walk mode in the square three-bedroom house's kitchen: an island with a stone worktop overhanging its base, three round counter stools along its front, the kitchen run with a hob and sink under a wide window behind it" caption="walk mode · square three-bedroom house, the kitchen" >}}
- **Three stools,** one per 600 mm of the island's 1.8 m.
- **The overhang** on the stools' side, 300 mm over the base, for knees.
- **The kitchen run** behind, on the other side, keeps its 1000 mm work aisle.
{{< /review-sheet >}}

`HOOKS` is a row of coat hooks on a board, with the hooks 1.6 m up. Its depth, 100 mm, is only the board and the hooks, and it keeps 700 mm in front for the coats and someone taking one. `SHOE_BENCH` is a seat 450 mm high over open shoe shelves, 350 mm deep. The two go together in a hall, so a `SHOE_BENCH` or a sauna `BENCH` may stand under `HOOKS` on the same wall, in each other's clearance; any other piece under the hooks overlaps them.

```text
HOOKS WALL=Hall_RIGHT OFFSET=1100mm WIDTH=1000mm
SHOE_BENCH WALL=Hall_RIGHT OFFSET=1100mm WIDTH=1000mm
```

The [language reference](../../docs/language/#tall-windows) has the details, and the [defaults page](../../docs/defaults/) the sizes and clearances. The example called the reference house is now the [square three-bedroom house](../../examples/three-bedroom-house/), and its island has its stools.

## A stricter stair check

`STAIR_WRONG_END` warns when a stair is entered away from its foot, or left away from its head. It used to accept any opening in the half of the stair nearer the foot. The [two-storey example](../../examples/two-storey/) passed it, and it was wrong: its only way onto the stair was an opening from the living room in the long side of the first flight, onto steps already 0.2 to 0.7 m up.

Now an opening in the wall across the end of a flight still counts. One in the wall along a flight's side counts only with its middle within one tread of the first step, or of the last step upstairs. Further along, it opens onto steps already above the floor, or onto a drop to the storey below. Run on the old plan, the check now says:

```text
warning STAIR_WRONG_END On Ground, Stair (UP=RIGHT SHAPE=U TURN=RIGHT) is entered only
away from its foot, where the steps are already above this floor. Its foot is at the LEFT
end of its TOP half: put the opening in the wall across that end, facing up the flight, or
in the side wall with its middle within one tread (300mm) of the first step; or change UP or TURN.
```

The example now steps onto the stair from the end of the hall, facing up the flight, and the hall opens into the living room. The site plan's porch house got the same fix.

{{< review-sheet src="ground.svg" alt="The two-storey example's ground floor: the porch and hall in the middle, the stair at the end of the hall entered from it, coat hooks over a shoe bench inside the front door, and the living room and kitchen across the top with French windows on the right" caption="two-storey · ground floor · plandl compile --storey Ground" >}}
- **The stair** is entered from the end of the hall, at its foot, by `OPENING BETWEEN=[Hall,Stair] AT=END`.
- **The hall** opens into the living room at its other end.
- **Hooks over a shoe bench** inside the front door, and **French windows** in the living room's right wall, drawn with their glass across the whole wall.
{{< /review-sheet >}}

## The site and plandl.com

- **Titles and descriptions** on plandl.org stay within 60 and 160 characters, and the site build fails if one does not.
- **Every page has a social preview image** for links shared elsewhere: an example's is its plan, a post's its plate.
- **Editor** in the main menu links to plandl.com, and every editor link, **Open in editor** under a plan and what `plandl publish` prints, goes straight to `/edit#` and the plan.
- **[How to get ChatGPT or Claude to draw a floor plan that works](../../docs/chatgpt-claude-floor-plans/),** a new guide: ask for PlanDL text, check it, then render it. The docs introduction is now "PlanDL: a floor plan DSL".
- **The plan viewer keeps its size** from the first paint, so the page no longer shifts when it loads.
- **plandl.com runs the new PlanDL** and accepts site plans. The houses a site plan places are uploaded with it, so all 24 plans on plandl.org, sites included, open in the editor.

## Limits

- **One roof type per storey.** A `ROOF` line sets the type for every roof over its storey; a wing cannot have its own. There are no dormers or roof windows, and a carport keeps its flat roof on posts.
- **Gables without `GABLES` are a guess.** The short ends of each wing suit rectangles and L, T, U and cross shapes; on an odd outline, name the walls.
- **Deep plans get tall roofs.** The square three-bedroom house is about 13 m deep, so a hip roof at 35° puts its ridge 7.2 m above the ground, more roof than house. Write a lower `PITCH`, or `TYPE=FLAT`, as builders do; the default does not lower itself.
- **The drawing does not show the roof.** It is in the 3D view only.
- **The drawing's sunlight ignores the eaves,** as it ignores every shade the building casts on itself. The 3D view's shadows include the roof.
- **It is still a preview.** Doors are closed except while you walk, walls have no lintels or skirting, and stairs have no handrails.
- **The new language is not on npm yet.** `npx plandl` reads 0.2.0's PlanDL, without `ROOF`, `TALL`, `STOOLS`, `HOOKS` and `SHOE_BENCH`.

`ROOF` is described in the [language reference](../../docs/language/#roofs), the controls and the model in [3D view](../../docs/3d-view/), and the checks in [Checks](../../docs/checks/).
