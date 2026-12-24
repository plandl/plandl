---
title: 3D view
seoTitle: "3D view of a PlanDL floor plan"
description: "The 3D view of a PlanDL floor plan: real wall thicknesses, doors and windows, storeys and stairs, and furniture. Orbit, zoom and cut away the upper storeys."
weight: 8
---

Every plan on plandl.org, in the examples, the tutorial and the playground, has the same bar of controls under it. It starts with four views: **2D**, the drawing; **3D**, the model from above with its roofs off; **Outside**, the whole house; and **Walk**, inside it at eye height. Try them on the two-storey example:

{{< plandl-view name="two-storey" alt="A two-storey house with a porch, a half-turn stair and two bedrooms upstairs" >}}

The same viewer, with its 2D drawing and its 3D model, can show a plan on any web page: see [Embed a plan](../embed/).

## The controls

The bar is the same in every view, in the page and in full screen, with every button in the same order:

| Control | What it does |
|---|---|
| **2D**, **3D**, **Outside**, **Walk** | Change the view |
| **Sun** | Open the [sunlight](../sunlight/) timeline |
| **Storey** | Choose the [storey](#storeys) to show, or while you walk, [where to walk](#walking-through). The button shows the current one |
| **Options** | On a plan with [options](../language/#options) only: pick how it is built and furnished, each group of options as radio buttons or checkboxes. The drawing, the model and the walk show the plan as picked |
| The grid, **Aa** and the dotted square | Show the grid, the labels and the clearances on the drawing. The playground has a fourth, for the issues |
| **⋯** | **Rotate**, **Mirror**, **Units**, **Shading**, **Walking** and **Open in editor**, as far as the page has them |
| The four corners | [Full screen](#full-screen) |

What does nothing in the view you are in is greyed and stays where it is: the grid, the labels and the clearances in 3D, for instance, or **Storey** on a plan with one.

On a phone the bar takes two rows. **Source**, on the example pages, is on a line of its own under the bar.

## Moving the drawing

| Do this | To |
|---|---|
| Drag with a mouse | Move the drawing |
| <kbd>Ctrl</kbd> or <kbd>⌘</kbd> and the wheel, or a pinch on a trackpad | Zoom about the pointer |
| Two fingers on a touch screen | Zoom and move |
| **−** and **+**, at the bottom left of the plan | Zoom about the middle |
| **Fit**, beside them, or a double-click | Fit the whole drawing again |

The plain wheel and one finger always scroll the page, never the drawing. In full screen there is no page to scroll, so they are the drawing's: the wheel zooms, one finger moves it, and <kbd>+</kbd>, <kbd>−</kbd> and <kbd>0</kbd> zoom and fit.

## Full screen

The four corners at the end of the bar show the plan filling the screen. The same button, its corners now pointing in, or <kbd>Esc</kbd> brings the page back. Where a phone cannot show a page element full screen (Safari on iPhone), the plan fills the browser window instead.

The bar runs along the foot of the screen, and its menus and the sun's timeline open above it, so it never moves. On a phone held sideways it stands at the right, so that the plan keeps the screen's height. Changing the view, or walking in from the drawing, stays in full screen.

The drawing opens at the largest size that fits. It fits again when you leave full screen, and when it changes shape: when you turn the plan, or show one storey in place of all of them.

## 3D, Outside and Walk {#top-outside-and-walk}

The view decides the roofs:

- **3D** looks straight down on the model, the top of the drawing up, with the roofs off, so you see into every room. Where there are storeys, **Storey** chooses the one to look down on; see [Storeys](#storeys).
- **Outside** looks at the whole house from the front left and above, with the roofs on, and then flies slowly round it, low past the back and close along the sides, until you press on the model, turn the wheel or press a key; it stays still if your system asks for reduced motion.
- **Walk** takes you inside, at eye height, with the roofs on; see [Walking through](#walking-through).

Press the view you are in again, or **Fit**, to put it back as it began. You can turn the model round in **3D** and **Outside**; the roofs stay as the view has them.

## Moving around

| Do this | To |
|---|---|
| Drag | Turn the model round its middle |
| Right-drag, or drag with two fingers | Move it |
| <kbd>Ctrl</kbd> or <kbd>⌘</kbd> and the wheel; pinch; or **−** and **+** | Zoom. The plain wheel scrolls the page; in full screen it zooms |
| Click or tap a door | Open the door, or shut it again: click anywhere on its leaf or its handle. A garage door opens and shuts on a click on its panel, a double door's or a sliding pair's two leaves together on a click on either, a car's four doors all together on a click on any of them, and a wardrobe's doors all together on a click on any of its doors |
| Click or tap a fireplace | Light its fire, or put it out: flames over the logs in its firebox, flickering, and a warm light on the room round it |
| **3D** or **Outside** again, or **Fit** | Put the view back: straight down, or from the front left and above |

The camera glides from one view to the next rather than jumping; if your system asks for reduced motion, it moves at once.

Doors are shut from outside, so they block the sunlight, but you can open one where you can see it, with the roof off or through a window: the pointer turns into a hand over a door you can click, and the leaf swings open on its hinges in a little over half a second, letting the sun through. A car's four side doors open together: click any of their handles and all four swing out on their front hinges, their windows and mirrors with them, until each one's back edge stands 700mm out from the side, as far as the car's [clearance](../defaults/#carports-and-cars) beside its doors reaches (or its `clearance`). The doors stand over the same stretch of each side as that clearance, so open doors show the floor it keeps free, and whether a wall, a post or another car is in their way; inside is a dark cabin with seats. A wardrobe's doors open the same way, all of one wardrobe's together: each turns on the hinges at its outer edge, a pair of them away from the middle, a quarter turn out into the room, or less where a wall or a piece of furniture in front stops it (a door with no room to open at all stays shut). Inside is a dark back, a hat shelf over a hanging rail with clothes on it behind each pair of doors, and shelves of folded clothes behind a single door. A wardrobe has a door about every 450 to 600mm of its `width`, in pairs where they fit, and one door when it is 700mm wide or less. Click a handle again to shut the door, a car's four doors, or a wardrobe's. A door on a storey you have cut away, or behind a wall, cannot be clicked. A [fireplace](../language/#fireplaces-chimneys-and-vent-channels) lights the same way: click it anywhere, its surround, its hearth or a stove's flue pipe, and flames rise over the logs in its firebox, flickering (steady with reduced motion), and cast a warm light on the room. Click it again to put the fire out. Each chimney and vent channel rises through the storeys it passes and out of the roof as a brick stack with a concrete cap, a chimney's with a clay pot, as high as the rules ask; with the roof off, the stacks go with it.

With the sun on, a compass stands at the bottom right and turns with the camera. [Pull an arrow out of it](../sunlight/#setting-north) to set north.

## Storeys

**Storey** shows one storey at a time, or **All storeys**. In 2D they stand side by side. In 3D the model is cut away above the storey you choose, so you look down into it; **All storeys** shows the whole building, its top storey uppermost. The menu works with the arrow keys, <kbd>Home</kbd> and <kbd>End</kbd>, and <kbd>Esc</kbd> closes it.

2D and 3D keep the same choice. **Outside** always shows the whole house, every roof and ceiling on: the roof over the top storey, and the roof of a one-storey wing or porch beside a taller part. Choose a storey there and you go to **3D**, where you can see into it. Storeys and roofs that are cut away still cast their shadows when the [sun](../sunlight/) is on.

On a [plot](../language/#plot-specs), **Storey** cuts every house away above one level, as high as the tallest house. The levels take the houses' storey labels when the houses agree on them, and are named **Ground floor**, **First floor** and so on otherwise. In 2D a plot spec draws each house's ground floor, so **Storey** is greyed there; the level you choose in 3D stays for the next time.

## Walking through

From **3D** or **Outside**, **Walk** puts you inside the house at once, at eye height (1.6m), in the biggest room of the storey shown. From **2D** you choose the spot; see [Walking in from the drawing](#walking-in-from-the-drawing). On a site you start in the house with the biggest room.

While you walk, **Storey** says where you are, and its menu takes you elsewhere: to another storey, on a plot to another house, by its `label` (or the name in its key), or to **Outside, at the front door**. Outside, you stand on the ground about 5m in front of the house's way in, facing it, and walk in through the door. The way in is a door from a room to the outside, or to a porch or veranda; where there are several, the one a walkway leads to comes first, then one a gate in the fence lies ahead of, then a door from a hall (`"type":"circulation"`), and a garage door or a door onto a carport last. With a plot you start on its lawn or path, inside the fence. Where there is no room in front of the door, you start nearer, or a little to one side; a plan with no door to the outside puts you in front of the middle of its bottom side. On a site it is the front door of the house you are in, or with none chosen yet, a gate in the site's own fence (**Outside, at the gate**) or the most fitting door among the houses. A house with one storey has **Indoors** in the menu, to go back in. The camera glides down into the room, then the roof goes on and the doors open: each leaf swings a quarter turn on its hinges into the room it opens into, handles and all, and a garage door rolls or tilts up under its head. A line along the top of the view says how to move for the first few seconds. With the sun on the compass turns as you do, its needle straight up when you face north.

| Do this | To |
|---|---|
| Drag | Look round, and up and down |
| <kbd>W</kbd> <kbd>S</kbd> or <kbd>↑</kbd> <kbd>↓</kbd> | Walk forward and back; hold <kbd>Shift</kbd> to run |
| <kbd>A</kbd> <kbd>D</kbd> | Step sideways |
| <kbd>←</kbd> <kbd>→</kbd> | Turn |
| Click or tap a floor | Walk there, in a straight line; with **Walking** on **Free**, through furniture and inner walls on the way |
| **Walking** in the **⋯** menu under the plan | **Free**: walk through furniture, inner walls and shut doors. **Solid**: they stop you. See below |
| Click or tap a door's handle | Shut the door, or open it again; a garage door shuts and opens on a click on its panel, and a car's four doors, or a wardrobe's doors, open and shut together on a click on any of their handles |
| Click or tap a fireplace | Light its fire, or put it out |
| **Storey** | Fly to another storey or house, or to the front door outside; where you are is ticked |
| <kbd>Esc</kbd> or **Walk** again | Stop walking and glide back out, to **3D** or **Outside**, whichever you came from |
| **2D**, **3D** or **Outside** | Stop walking and go to that view |

### Walking in from the drawing

In 2D, press **Walk**, then a floor: you walk in at that spot. It works the same with a mouse and with a finger. **Walk** turns light blue and a line along the top of the drawing says what to do. Press a floor you could stand on: a room, a terrace or carport, a plot's lawn and walkways, the ground round a house with no plot, or a step of a stair. With a mouse, the pointer is a small person over such a floor.

A person appears where you press, seen from above, with a wedge showing which way they look: at first the way that is clearest from there, or up the stair on a step. Drag to turn them to face the pointer. Let go and the drawing turns into the model, and the camera flies down to the person's eyes, facing the way they faced; with reduced motion you go straight there.

**Walk** again or <kbd>Esc</kbd> cancels. A press anywhere else, on a wall, furniture or a pool, outside the plot, or more than 10m from the house, moves the drawing and leaves **Walk** on. It lasts for one walk. Afterwards <kbd>Esc</kbd> takes you out to **3D**, and **2D** back to the drawing.

Where storeys stand side by side, you walk in on the storey you pressed; with one storey shown, on that one. On a stair you stand on the step you pressed, at its height, whether you press it on the storey it climbs from or in the stairwell of the storey above. On a site you walk into the house you pressed, or onto its shared garden or path. From the keyboard, go to **3D** first and then **Walk**.

How walls and furniture meet you is up to **Walking**, in the **⋯** menu under the plan, with the **Shading** switch; it is greyed in 2D, and you can change it while you walk. **Free**, the default, lets you walk through furniture, inner walls, columns and doors, shut or open, with no bumping and no sliding, as you move round a plan rather than play a game in it. The house's envelope still stops you: its outer walls and windows, so you go in and out through a door or an opening, and the railings of a terrace or balcony. Outside, you walk through the pool, at the height of the deck round it, through a car and the trees, and the posts of a carport or a covered terrace; a plot's fence still stops you, and you leave through a gate. Walk into a wall or a tall cupboard and stop there, and you glide out of it to the nearest spot where you can see, rather than looking at its inside. **Solid** is the other way: walls, furniture, the pool and shut doors stop you, and you slide along a wall you walk into; turn it on while you stand inside something and you can still walk out of it. The choice is remembered on this site, for every plan and the playground. Either way, a press on the drawing to [walk in](#walking-in-from-the-drawing) is refused on furniture or in a wall.

You step up a stair's risers and a door's threshold, so you can walk up the stairs to the next storey, and in under a stair as far as you can stand, where its underside is 1.8m up or more, and out through a door to the garden, but not off a balcony or down a stairwell. Outside you walk on the grass round the house, with or without a plot, as far as 10m past the furthest of the house, its eaves, its plot's fence or a site's edge; you slow down over the last 2m towards that edge, and stop at it. Choose another storey or house under **Storey** and the camera flies there; choose **Outside, at the front door** and it flies up over the roof and down to the spot in front of the door, as it does between the inside and out the other way. To another house it rises from your eyes up through the roof, crosses above the roofs looking down at the house ahead, higher the further it goes, and comes down into its biggest room, facing the way you will walk. To another storey of the same house it rises or drops through the floors instead. A flight takes one to two seconds, longer the further it goes, and you cannot walk or look round until it lands. Choose again while it flies and it turns towards the new choice without stopping. With reduced motion you go straight there.

Each door keeps the state you give it. A door you shut while walking is still shut when you walk in again, and a door you opened from outside stays open after you walk out. The doors you have not clicked stand open while you walk and shut from outside, and swing there when you walk in or out; a car's and a wardrobe's doors stand shut until you open them. With **Walking** on **Solid**, a car is in your way, its doors open or shut, and so is a wardrobe, but not its open doors, which you can walk round or stand between. A door swings on its hinges, and a garage door rolls up into its head, rather than jumping. You cannot shut a door while you stand in its doorway, nor a car's doors while you stand where one of them swings. Click a handle you can see; the lever does not have to be hit exactly. With reduced motion, doors open and shut at once. Gates in a plot's fence are always shut, and you walk through them.

## What the model shows

The model is built from the plan the checker resolves, the same one the drawing comes from, not from the drawing itself:

- **Walls** stand on the grid lines at their real thicknesses: inner, bearing and outer walls are placed exactly as in the drawing, including the outer wall's inner part. A half room's diagonal wall runs along its diagonal, mitred where it meets the others. Their tops are dark, like the walls of the drawing.
- **Windows** are cut through their wall from the sill to the head and glazed, with a frame, a glazing bar about every 0.9m, a stone sill outside and a board inside. A [tall window](../language/#tall-windows) is glazed down to the floor, with no sill; above the first storey, with no floor outside it, it has a glass guard across it outside. A `"tall":"ceiling"` window's glass runs on up to the ceiling. Where a [door is set into a window](../language/#doors-in-windows), the glass stands beside the door and, under `"tall":"ceiling"`, in a row over it, with its bars in line with the door's sides. A window with [curtains](../language/#curtains) has a dark rod along the wall 150mm above its head, or just under a low ceiling, running 200mm past each side, and the curtains drawn open: a stack of off-white linen at each side, gathered in soft folds, hanging from the rod to just above the floor. They reach the floor for every window, as the floor under them is kept clear of furniture, and always for a tall one. You can walk up to the glass between them, but not through a stack. **Doors** are cut from the floor to the head and shown closed until you open them, in a frame that lines the opening, with a lever handle on both faces, away from the hinges. A [glass door](../language/#glass-doors) has a pane in a frame for a leaf: you see through it, the sun shines through it, and at night the light of the house falls out through it. Above the first storey, a door with no floor outside has a glass guard across it. A [sliding door](../language/#sliding-and-pocket-doors) hangs from a rail on its side of the wall and slides along it, a pocket door slides into the wall, each on a click anywhere on its leaf; 40mm of the open leaf stays in the doorway, so you can click it shut. A 70mm casing (architrave) trims the frame on both faces of an inner wall and on the inside face of an outer wall; where a wall stands close beside the door, the casing is cut back to it. A garage door is shut across its opening, in sections, slats or one ribbed sheet for a sectional, roller or tilting door, with no casing. **Openings** are cut from the floor to their head, with no frame or casing; one [onto a stair or a void](../language/#openings-onto-stairs-and-voids) goes up to the ceiling, and upstairs has a 1m glass railing across it wherever there is a drop, which stops you as you walk.
- **Floors** are slabs under every room and stair: wooden boards, tiles in a bathroom, WC or utility room, slatted duckboards in a sauna, and concrete in a garage. They are cut along the diagonal under a half room. Each storey stands at its elevation, `height` apart, and its floor slab is the ceiling of the storey below. A stairwell and a `void` leave a hole in the floor. Where a lower storey has nothing above it, a flat slab is its ceiling, under the roof.
- **Stairs** are flights of steps, one riser up from the last, with the risers, goings, landings and winders that `plandl check` worked out, and open underneath: a smooth plastered underside runs 300mm below the line through a flight's nosings and below a landing's top, level under each quarter turn of winders, with the floor running on below it. The last riser is the step onto the floor above. A room [under the stair](../language/#under-a-stair), such as a closet or a WC, keeps its walls, and the rest is open; a wall under the flight ends at it, a wardrobe there is built to the slope, its doors hinged on their higher edge so they open clear of it, and a door too tall for its place is made lower. Where a room runs on under the flight, a wall closes the stairwell above. Along every open side a glass railing follows the steps, 900mm over their nosings: where an `opening` takes the wall beside them away, beside a void, between the two flights of a U and beside the floor inside an L or C. It ends at a ceiling or a flight over it, and leaves the way onto the first step and off the last one open. A flight between walls has none, and no handrail is drawn on a wall.
- **Furniture** is drawn from simple shapes that fill its exact footprint, up to its standard height: a bed has a frame, mattress, duvet, pillows and headboard; a sofa has arms, seat and back cushions, and a corner or chaise end; kitchen units have a plinth, worktop and door fronts, with a hob, oven, sink and tap where the plan puts them. Wall units hang 1.45m up, 550mm over the worktop, with a handle near the bottom of each door, and a cooker hood's steel canopy hangs 650mm over the hob, its chimney up to the ceiling. A [mirror](../language/#mirrors) is silvered glass in a thin steel frame, 1.15m up over a basin or from 0.3m at full length. From outside and from above its glass shows the soft light of the sky; while you walk, the nearest mirrors facing you reflect the room behind you, two at a time on a computer and one on a phone, since each one draws the scene a second time. A table has the chairs the drawing shows round it, and a desk one chair; a vanity desk (`desk` with `"type":"vanity"`) also has its oval mirror standing on it, which reflects the room as a wall mirror does. A [potted plant](../language/#indoor-plants-and-flowers) stands in its pot with the leaves of its `type`, and a table with `"flowers":true` has a vase of flowers on it. A shower is a tray with glass on its open sides and a head on the wall. A tree is drawn as its [`type`](../language/#trees-bushes-flowers-and-barbecues): a broadleaf's crown of leafy clumps on branches, a conifer's stacked cones, a birch's white trunk under a high, light crown, a low fruit tree, or a palm's fronds on a tall bare trunk. A car is a hatchback drawn to its `width` and length: a body with a sloping bonnet and open wheel arches, tinted windows set in pillars and a roof in the body's colour, round wheels, mirrors, and lamps at the nose and the tail. Nothing is a downloaded model, so each piece fits its footprint, whatever its size.
- A **doormat** lies on the floor just inside the front door, a little narrower than the doorway: coir with a dark rubber edge. Each house on a plot has its own. The plan does not write it, the drawing does not show it, and the checks do not count it. Where furniture, a wall or a stair stands too near the door for it, there is none.
- **Terraces** are paved, and the ground round the building is grass. A terrace's paving covers its [ground](../language/#a-terraces-ground): past its grid lines on its open edges, flush with the outer walls' faces, and up to the house wall. A `pool` is water a little below the deck, in a hole in the terrace or floor; it casts no shadow. A terrace above the first storey, a balcony, gets a 1m guard along the open edges of its ground, where it has no [`railing`](../language/#outside-steps-and-railings) of its own.
- **Roofs** cover every part of a storey that has nothing above it, as its [`roof`](../language/#roofs) says: hipped, gabled, a single shed slope, or flat behind a parapet. Without a `roof` the roof is hipped, of clay tiles at 35°. The eaves stand out past the outer walls, 400 mm unless `overhang` says otherwise, with a fascia along them and a soffit underneath; gable walls are rendered like the walls below them. A hip roof slopes up from every eave at the same pitch, so it fits any outline, an L, a courtyard or a diagonal wall; it is worked out by the straight skeleton of the outline. A roof that leans against the wall of the storey above it is made flatter, so it stays below that storey's windows.
- **Columns** ([`column`](../language/#columns)) stand from the floor to the ceiling, or up to the roof of a covered terrace, their tops cut to its slope, and one in a wall is part of it. **Walking: Solid** stops at them.
- **Partitions** ([`partition`](../language/#partitions)) stand from the floor to the ceiling, or to their `height`. You see through a glass one, and light comes through it, between slats and over a low wall. **Walking: Solid** stops at every kind. One [on a terrace](../language/#walls-on-a-terrace) is finished as the outer walls are, reaches the roof over it, its top cut to the slope, or stands 2m high under the open sky, and stops you however you walk.
- **Carports** on a plot stand on their posts, at the corners and edges of their `size`, with a flat roof over the whole of it.
- **Covered terraces** ([a `roof` with `over`](../language/#covered-terraces)) stand on their posts in the same way, each post reaching up to the roof's underside. Their eaves are 2.4m up. A lean-to against the house keeps 50mm under the house's eaves, or under the sills of the storey above, by bringing its eaves down to 2.1m and then flattening; a hipped or gabled one over a free-standing terrace keeps its pitch. Below 15° the roof is a grey metal sheet, from 15° clay tiles, with a soffit underneath. Like the house's roofs it is off in **Top**, where its shadow still falls on the terrace if the sun is on, and on in **Outside** and **Walk**, where you see its underside from the terrace. A terrace under the house's own roof ([`covers`](../language/#under-the-houses-roof)) has a flat ceiling at the height of the rooms' instead, with the house's roof over it, its eaves out past the edge of the ground.
- **Outside steps and railings** ([`steps`, `railing`](../language/#outside-steps-and-railings)) stand along a terrace's edge. The steps go down in equal rises to the ground, 250mm below the floor of a house on its own. On a plot, a building with outside steps stands 250mm above the lawn; the others stay level with it. A railing is 1m high, open, a parapet in the outer walls' plaster or glass under a handrail, and a slatted screen is 1.8m of wooden slats. You walk up the steps, and no railing lets you through.
- **Garden terraces** ([`"type":"garden"`](../language/#a-terrace-that-is-a-garden)) are lawn where other terraces are paved, level with the paving beside them, with their trees, bushes and flower beds growing on it. The house's roof leaves a courtyard open to the sky, so a tree stands up through it, and you walk into it through any door onto it.
- **Plots** are lawn round the buildings, with their paths and the paving round the buildings laid in it, a building with no plan yet a bare pad, and what lies beyond the fence (a road, a field, a forest, a neighbour's garden) round it. They are fenced by a 1.2m board fence on posts. A side whose `fence` has `"type":"open"` has a see-through fence instead, which casts no shadow. Gates stand shut, and you walk through them.

It is a preview, not a model for construction. Roofs have no dormers or roof windows, doors are shut from outside unless you open them, and walls have no lintels or skirting. Stairs have no handrails.

## Light and surfaces

The model is lit by a sky and a soft light from all round, the three.js room environment, with soft shadows from the [sun](../sunlight/) or from a fixed light. Colours go through neutral tone mapping, so white walls stay white in bright light. Inside, walls and ceilings are painted white, outer walls included, with the render only on their outside. A `room` with `"type":"sauna"` is lined instead: its walls and ceiling with pale softwood boards, tongue and groove about 100mm wide, upright on the walls; the other side of a wall it shares keeps the other room's paint. The renderer does not follow light from one wall to the next, so the paint takes more of the soft light, as white rooms throw light about, and while you walk the view is exposed a little brighter, as the eye opens up under a roof. The sun's own light follows its altitude: nearly white high in the sky, golden and then orange-red near the horizon, and weaker as it crosses more air, by Kasten and Young's air mass and Meinel's attenuation through it. The sky follows the sun too: it dims and warms towards sunset, turns from pink to blue through dusk, and at night leaves only a faint, cool moonlight.

Behind the model is a sky with clouds, worked out in a shader from the same sun that lights the model by the Preetham daylight model: blue overhead, paler and hazier at the horizon, brightest round the sun and glowing at sunset, so it never contradicts the shadows. Without the sun turned on it is lit from where the fixed light comes from. Once the sun is a degree from setting it hands over to the twilight and night colours above, with an afterglow along the horizon on the sun's side: orange as the sun sets, red and then crimson as it sinks, fading to purple and out by 12° below the horizon, the end of nautical twilight. Facing away from the sun, a blue-grey band, the Earth's shadow, rises from the horizon as the sun sets, under a pink band, the Belt of Venus, with a dusky blue above. Dawn runs the same way back. The clouds stand still, so a view looks the same every time. The grass reaches out to the horizon in broad lighter, darker and drier patches, so it does not look tiled, and fades into the haze in the distance.

As the sun nears the horizon the house lights come on, fully on once it is 6° down, at the end of civil twilight. Each room has a warm lamp under the middle of its ceiling, so rooms seen from above with the roof off are lit. From outside the window panes glow, and light from the first storey's windows falls on the ground or terrace outside them; walking inside, the windows stay clear and show the dark outside. A car's headlights and tail lights come on with them, and its headlights light the floor ahead of it, up to the wall it faces. A lamp's light does not cast shadows. To keep phones smooth, a phone lights at most the 8 largest rooms on the storeys shown, and a computer the 12 largest.

Ambient occlusion darkens the corners where walls meet floors and furniture stands on them, and stays on while you drag the model or walk through it. **Shading**, in the **⋯** menu under the plan, turns it on or off. **Auto**, the default, turns it on on a wide screen with a mouse and leaves it off on phones and tablets, where it costs a large part of each frame; **On** adds it there too, at a lower frame rate, and **Off** leaves it out on a computer, for a faster view. The choice is remembered on this site, for every plan and the playground, and **Auto** goes back to the default. The number of lamps lit at night follows the device, not this choice.

The floorboards, tiles, a sauna's boards and duckboards, paving, plaster, grass, fabric and wood grain are pictures drawn in code when the 3D view opens. Nothing is downloaded for them or for the sky, and each is drawn from a fixed seed, so a plan looks the same every time.

## Seasons

With the [sun](../sunlight/) on, the model shows the season of the timeline's day at its place. Without the sun it shows summer.

- **Winter**: snow lies on the ground, the lawn, the roofs, carports and covered terraces, and on fence tops, in patches at first and then all over. It lies in a courtyard as in the garden. None falls under a roof or a floor, so a room, a covered terrace and the ground under the eaves stay as they are. Broadleaf trees and bushes are bare, showing their branches, flower beds lie dormant, and conifers, palms and evergreen bushes carry snow on their tops. Potted plants and the flowers on a table stay as they are all year, and no snow lies on them. The sky is paler and hazier, and the sun's light colder.
- **Spring**: fruit trees blossom in pink and white before their leaves come, the other broadleaves come into fresh, light-green leaf, and flowering bushes and flower beds bloom.
- **Summer**: everything is in full, dark-green leaf; fruit trees carry fruit late in the summer.
- **Autumn**: the leaves turn yellow, orange and red, each clump in its own time and its own colour, fixed by where the tree stands, so a garden looks the same every time. The leaves fall into a ring under each tree, and the flower beds fade.

The season follows the place. South of the equator it is six months on, so July in Sydney is winter. Spring comes about three days later, and autumn earlier, for each degree further from the equator than 50°, so Helsinki is still bare when London is in leaf. Snow lies only from about 40° up: a winter further south, as in Rome or Sydney, is bare and grey, with no snow. Within about 25° of the equator there is no winter, only a wet season and a dry one, when the grass and the trees are drier, and near the equator it is green all year.

From 25 November to 25 January the house is dressed for Christmas, north and south of the equator alike:

- A string of warm-white lights hangs under the eaves of every roof. On a flat roof it runs along the top.
- A garland of greenery, with lights on it, goes round the front door.
- Lights wind up every conifer in the garden to a gold star on its top, in many colours.
- Every other tree has warm-white lights up its trunk and through its crown.

By day the bulbs are small coloured beads. They come on as the house lights do, at dusk, and glow at night. They are in the model only in that season: nothing in a plan puts them there, and a plan cannot turn them off.

The seasons blend over weeks, so a day's change is small. To watch them go by, press the date in the timeline and then [**▶**](../sunlight/#the-timeline): it plays the year in 16 seconds. With the time pressed it plays a single day. Changing the season keeps the model and recolours it: no shape is rebuilt, so it is quick on a phone.

## Heights

A plan states one height: each storey's floor-to-floor `height`, which is 3m by default. The model uses fixed values for the rest, listed on the [defaults page](../defaults/#heights). Doors and windows go up to 2.1m, sills are at 0.9m, and the floor structure is 250mm deep. They are not part of the language: no line changes them, and `plandl check` does not use them.

## In the repository

The model lives in `modules/renderer-3d`. `buildScene(plan)` turns a resolved plan into plain data: storeys, and solids that are floor polygons raised between two heights. A solid's footprint and heights are its envelope, which the sunlight uses; a solid can also list the parts drawn in its place, each a footprint between two heights with a material and a shape (rounded, round, an ellipsoid or a roller). Every solid is named after the plan line it comes from, for example `window@12` or `furniture@31`, and the scene lists every height it assumed. `PlanViewer3D` draws a scene with [three.js](https://threejs.org/) and its MIT-licensed add-ons: the room environment, the sky (`Sky`, the Preetham model with drawn clouds), orbit controls and the effect composer with its ambient occlusion pass (GTAO). The model is drawn in one mesh per material and storey, except the doors that open and shut: each is drawn on its own, so its leaf can turn about its `hinge` or move by its `slide`, and a click on its `grip`, a box round its handles, shuts or opens it. A car's doors and a wardrobe's are solids of their own (`furniture@31:door:0` to `:door:3`) in the same way, and so are a pair of doors' leaves (`door@9:leaf:0` and `:leaf:1`). The site loads three.js only when someone first turns 3D on: it is about 145KB gzipped. The tests in `modules/renderer-3d/test` build models from small plans and from every example, and check that every part stays within its piece of furniture.

The design borrows two ideas from [`@chanmeng666/archlang-3d`](https://www.npmjs.com/package/@chanmeng666/archlang-3d), the MIT-licensed 3D preview for [ArchLang](https://github.com/ChanMeng666/archlang). The first is a plain scene description between the plan and the meshes, with each solid named for its plan element and every assumed value listed. The second is a cut-away view that hides the storeys above the one you look at. No code is copied from it.
