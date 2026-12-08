---
title: 3D view
seoTitle: "3D view of a PlanDL floor plan"
description: "The 3D view of a PlanDL floor plan: real wall thicknesses, doors and windows, storeys and stairs, and furniture. Orbit, zoom and cut away the upper storeys."
weight: 8
---

Every plan on plandl.org, in the examples, the tutorial and the playground, has a **2D | 3D** switch at the start of the line of controls under it. **3D** swaps the drawing for a model of the same plan that you can turn around and look into. The Grid, Labels and Clearances icons only change the drawing, so they leave the line in 3D. Try it on the two-storey example:

{{< plandl-view name="two-storey" alt="A two-storey house with a porch, a half-turn stair and two bedrooms upstairs" >}}

## Full screen

The four-corners icon in the bottom-right corner, of the drawing or of the model, shows the plan filling the screen; the same icon, now four corners pointing in, or <kbd>Esc</kbd> brings the page back as it was. Where a phone cannot show a page element full screen (Safari on iPhone), the plan fills the browser window instead.

Full screen is the viewer on the page, enlarged, and laid out the same way in 2D and 3D. The drawing or the model fills the screen, with its own buttons in its bottom-right corner, the four-corners icon last, where it was on the page. Under it runs the same line of controls as under the plan on the page, in the same order: **2D | 3D**, **Sun**, **Storey** in 2D, the Grid, Labels and Clearances icons in 2D, and the **⋯** menu, which opens upwards. With the sun on, its timeline lies under the line, as on the page. Only **Source** stays behind, since its panel is under the figure. Switching between 2D and 3D, or walking in from the drawing, stays full screen, and moves nothing but the icons that belong to one view.

The drawing fills the screen at the largest size that fits. With the sun on, the icon steps left of the drawing's compass. The compass still turns north as you drag it, and a press on a floor still [walks in](#walking-in-from-the-drawing).

In full screen the drawing zooms and pans:

| Do this | To |
|---|---|
| Scroll, or pinch | Zoom in or out, about the pointer or between your fingers |
| <kbd>+</kbd> or <kbd>−</kbd> | Zoom in or out, about the middle |
| Drag, once zoomed in, from a spot that is not a floor you could walk in on: a wall, furniture, the margin | Move the drawing. A drag from a floor still puts a person there to walk in |
| Drag with one finger, once zoomed in | Move the drawing. Hold the finger still a moment first to put a person there instead |
| **Fit**, beside the four-corners icon while zoomed in; double-click such a spot; or <kbd>0</kbd> | Fit the whole drawing again |

Leaving full screen fits it again, and so does a drawing of another shape: the plan turned, or one storey in place of all of them. Going to 3D and back keeps the zoom.

## Top, Outside and Walk

The model's bottom-right corner holds its three modes, side by side, with the one you are in filled. The mode decides the roofs:

- **Top**, where the model opens each time you turn 3D on, looks straight down on it, the top of the drawing up, with the roofs off, so you see into every room. Where there are storeys, the **▾** beside it chooses the one to look down on; see [Storeys](#storeys).
- **Outside** looks at the whole house from the front left and above, with the roofs on.
- **Walk** takes you inside, at eye height, with the roofs on; see [Walking through](#walking-through).

Click the mode you are in again to put its view back: **Top** looks straight down again and **Outside** goes back to the front left. You can still turn the model round in either; the roofs stay as the mode has them.

## Moving around

| Do this | To |
|---|---|
| Drag | Turn the model round its middle |
| Right-drag, or drag with two fingers | Move it |
| Click it, then scroll; or pinch | Zoom. Until you click the model, scrolling scrolls the page |
| Click or tap a door's handle | Open the door, or shut it again; a garage door opens and shuts on a click on its panel, a French window's pair of leaves together on a click on either handle, and a car's four doors all together on a click on any of their handles |
| **Top** or **Outside**, in the model's corner, again | Put that mode's view back: straight down, or from the front left and above |
| **▾**, beside **Top** | Choose the storey to look down on; see [Storeys](#storeys) |
| **Full screen**, the four-corners icon at the right | Show the model filling the screen, with the line of controls under it; the icon or <kbd>Esc</kbd> brings the page back. See [Full screen](#full-screen) |

The camera glides from one view to the next rather than jumping; if your system asks for reduced motion, it moves at once.

Doors are shut from outside, so they block the sunlight, but you can open one where you can see it, with the roof off or through a window: the pointer turns into a hand over a handle you can click, and the leaf swings open on its hinges in a little over half a second, letting the sun through. A car's four side doors open together: click any of their handles and all four swing out on their front hinges, their windows and mirrors with them, until each one's back edge stands 700mm out from the side, as far as the car's [clearance](../defaults/#carports-and-cars) beside its doors reaches (or its `CLEARANCE`). The doors stand over the same stretch of each side as that clearance, so open doors show the floor it keeps free, and whether a wall, a post or another car is in their way; inside is a dark cabin with seats. Click a handle again to shut the door, or a car's four doors. A door on a storey you have cut away, or behind a wall, cannot be clicked.

With the sun on, a compass in the model's bottom-left corner shows where north is and turns with the camera; drag it to turn north. In full screen it is larger, so it is easy to grab.

## Storeys

Under the drawing, a plan with storeys has a **Storey** menu, which shows one storey at a time, or **All storeys** side by side. In 3D it leaves the line, and a **▾** beside **Top**, in the model's corner, opens a menu of the same storeys instead; it is there in full screen and on a phone too. Choose a storey and the model is cut away above it, so you look down into it from above; **All storeys** shows the whole building, its top storey uppermost. The storey you are looking at is ticked. Choosing one from **Outside**, or while you walk, takes you to **Top** first. The menu works with the arrow keys, <kbd>Home</kbd> and <kbd>End</kbd>, and <kbd>Esc</kbd> closes it.

The two menus keep the same choice: the storey shown in 2D is the one **Top** opens on, and the one you choose in **Top** is the one the drawing shows when you go back to 2D. **Outside** always shows the whole house, every roof and ceiling on: the roof over the top storey, and the roof of a one-storey wing or porch beside a taller part. **Top** remembers its storey meanwhile and shows it again when you come back. In **Top** every roof and ceiling comes off, so you can look into every room shown. Storeys and roofs you have cut away still cast their shadows when the [sun](../sunlight/) is on.

On a [site](../language/#placing-plans), every house stands with all its storeys, and **Top**'s menu cuts all of them away above one level, as high as the tallest house. The levels take the houses' storey labels when the houses agree on them, and are named **Ground floor**, **First floor** and so on otherwise. **Top** takes the roofs off every house at once, and **Outside** puts them back. In 2D a site draws each house's ground floor, so it has no **Storey** menu there; the level you choose in **Top** stays for the next time you turn 3D on.

## Walking through

**Walk**, in the model's corner after **Top** and **Outside**, puts you inside the house, at eye height (1.6m), in the biggest room of a storey; to start somewhere else, press that spot on the drawing (see [Walking in from the drawing](#walking-in-from-the-drawing)). Where there is something to choose, it first opens a menu over itself. On a site with two or more houses it lists the houses, by their `LABEL` (or `NAME`): choose one and you walk into it, on the level **Top** shows, or on its ground floor if it is not that high, and the menu stays open on that house's storeys if it has two or more. A house with two or more storeys lists its storeys, and walks you onto the one you choose. With one house of one storey there is nothing to choose, and **Walk** walks in at once. The menu works with the arrow keys and <kbd>Esc</kbd> too. The camera glides down into the room, then the roof goes on and the doors open: each leaf swings a quarter turn on its hinges into the room it opens into, handles and all, and a garage door rolls or tilts up under its head. With a mouse, a line along the top of the view says how to move for the first few seconds; on a touch screen it is left out. With the sun on the compass turns as you do, its needle straight up when you face north.

| Do this | To |
|---|---|
| Drag | Look round, and up and down |
| <kbd>W</kbd> <kbd>S</kbd> or <kbd>↑</kbd> <kbd>↓</kbd> | Walk forward and back; hold <kbd>Shift</kbd> to run |
| <kbd>A</kbd> <kbd>D</kbd> | Step sideways |
| <kbd>←</kbd> <kbd>→</kbd> | Turn |
| Click or tap a floor | Walk there, in a straight line; with **Walking** on **Free**, through furniture and inner walls on the way |
| **Walking** in the **⋯** menu under the plan | **Free**: walk through furniture, inner walls and shut doors. **Solid**: they stop you. See below |
| Click or tap a door's handle | Shut the door, or open it again; a garage door shuts and opens on a click on its panel, and a car's four doors open and shut together on a click on any of their handles |
| **▾**, beside **Walk** | Open the menu again, to fly to another house or storey; where you are is ticked |
| <kbd>Esc</kbd> or **Walk** again | Stop walking and glide back out, to **Top** or **Outside**, whichever you came from |
| **Top** or **Outside** | Stop walking and glide out to that view |
| A storey in the **▾** menu beside **Top** | Stop walking and glide out to **Top**, cut away above that storey |

### Walking in from the drawing

You can also walk in from the 2D drawing, at a spot you choose. Press on a floor you could stand on: a room, a terrace or carport, a plot's lawn and walkways, or a step of a stair. A small person appears there, seen from above, with a wedge showing which way they look: at first the way that is clearest from there, or up the stair on a step. Drag to turn them: they face the pointer, and the wedge follows. Let go and the drawing turns into the model, which opens on **Top** as always and flies down to the person's eyes, facing the way they faced; with reduced motion you go straight there. Over such a floor a mouse pointer becomes a small person, and the drawing's tooltip says what a click does, to show you can walk in there.

Where storeys stand side by side, the person stands on the storey you pressed; with one storey shown, on that one. On a stair they stand on the step you pressed, at its height, whether you press it on the storey it climbs from or in the stairwell of the storey above. On a site you walk into the house you pressed, or onto its shared garden or path. A press on a wall, on furniture or a pool, outside the plot, or on the compass does nothing, and the compass still turns as you drag it. Before you let go, <kbd>Esc</kbd> puts the person away and nothing happens. Then <kbd>Esc</kbd>, as from any walk, takes you out to **Top**, and **2D** back to the drawing.

On a phone or tablet the page still scrolls under your finger: press and hold the spot still for a moment until the person appears, then drag to turn them and lift your finger to walk in. A quick tap or a swipe does nothing here. There is no way to do this from the keyboard; **3D**, then **Walk**, walks in from the keyboard instead.

How walls and furniture meet you is up to **Walking**, in the **⋯** menu under the plan, with the **Shading** switch; it is dimmed in 2D, and you can change it while you walk. **Free**, the default, lets you walk through furniture, inner walls and doors, shut or open, with no bumping and no sliding, as you move round a plan rather than play a game in it. The house's envelope still stops you: its outer walls and windows, so you go in and out through a door or an opening, and the railings of a terrace or balcony. Outside, you walk through the pool, at the height of the deck round it, through a car and the trees, and the posts of a carport or a covered terrace; a plot's fence still stops you, and you leave through a gate. Walk into a wall or a tall cupboard and stop there, and you glide out of it to the nearest spot where you can see, rather than looking at its inside. **Solid** is the other way: walls, furniture, the pool and shut doors stop you, and you slide along a wall you walk into; turn it on while you stand inside something and you can still walk out of it. The choice is remembered on this site, for every plan and the playground. Either way, a press on the drawing to [walk in](#walking-in-from-the-drawing) is refused on furniture or in a wall.

You step up a stair's risers and a door's threshold, so you can walk up the stairs to the next storey and out through a door to the garden, but not off a balcony or down a stairwell. Choose another storey or house in **Walk**'s menu and the camera flies there. To another house it rises from your eyes up through the roof, crosses above the roofs looking down at the house ahead, higher the further it goes, and comes down into its biggest room, facing the way you will walk. To another storey of the same house it rises or drops through the floors instead. A flight takes one to two seconds, longer the further it goes, and you cannot walk or look round until it lands. Choose again while it flies and it turns towards the new choice without stopping. With reduced motion you go straight there.

Each door keeps the state you give it. A door you shut while walking is still shut when you walk in again, and a door you opened from outside stays open after you walk out. The doors you have not clicked stand open while you walk and shut from outside, and swing there when you walk in or out; a car's doors stand shut until you open them. With **Walking** on **Solid**, a car is in your way, its doors open or shut. A door swings on its hinges, and a garage door rolls up into its head, rather than jumping. You cannot shut a door while you stand in its doorway, nor a car's doors while you stand where one of them swings. Click a handle you can see; the lever does not have to be hit exactly. With reduced motion, doors open and shut at once. Gates in a plot's fence are always shut, and you walk through them.

## What the model shows

The model is built from the plan the checker resolves, the same one the drawing comes from, not from the drawing itself:

- **Walls** stand on the grid lines at their real thicknesses: inner, bearing and outer walls are placed exactly as in the drawing, including the outer wall's inner part. A half room's diagonal wall runs along its diagonal, mitred where it meets the others. Their tops are dark, like the walls of the drawing.
- **Windows** are cut through their wall from the sill to the head and glazed, with a frame, a glazing bar about every 0.9m, a stone sill outside and a board inside. A [tall window](../language/#tall-windows) is glazed down to the floor, with no sill; above the first storey, with no floor outside it, it has a glass guard across it outside. A [French window](../language/#french-windows) has a frame round the opening and a low threshold, and glazed leaves with a lever handle inside: they open and shut like a door's, shut from outside and open while you walk, swinging a quarter turn into the room (or out of it) on a click on a handle, a pair together. A window with [curtains](../language/#curtains) has a dark rod along the wall 150mm above its head, or just under a low ceiling, running 200mm past each side, and the curtains drawn open: a stack of off-white linen at each side, gathered in soft folds, hanging from the rod to just above the floor. They reach the floor for every window, as the floor under them is kept clear of furniture, and always for a tall one. You can walk up to the glass between them, but not through a stack. **Doors** are cut from the floor to the head and shown closed until you open them, in a frame that lines the opening, with a lever handle on both faces, away from the hinges. A 70mm casing (architrave) trims the frame on both faces of an inner wall and on the inside face of an outer wall; where a wall stands close beside the door, the casing is cut back to it. A garage door is shut across its opening, in sections, slats or one ribbed sheet for a sectional, roller or tilting door, with no casing. **Openings** are cut from the floor to their head, with no frame or casing.
- **Floors** are slabs under every room and stair: wooden boards, tiles in a bathroom, WC, utility room or sauna, and concrete in a garage. They are cut along the diagonal under a half room. Each storey stands at its elevation, `HEIGHT` apart, and its floor slab is the ceiling of the storey below. A stairwell and a `VOID` leave a hole in the floor. Where a lower storey has nothing above it, a flat slab is its ceiling, under the roof.
- **Stairs** are solid steps, one riser up from the last, with the risers, goings, landings and winders that `plandl check` worked out. The last riser is the step onto the floor above.
- **Furniture** is drawn from simple shapes that fill its exact footprint, up to its standard height: a bed has a frame, mattress, duvet, pillows and headboard; a sofa has arms, seat and back cushions, and a corner or chaise end; kitchen units have a plinth, worktop and door fronts, with a hob, oven, sink and tap where the plan puts them. Wall units hang 1.45m up, 550mm over the worktop, with a handle near the bottom of each door, and a cooker hood's steel canopy hangs 650mm over the hob, its chimney up to the ceiling. A table has the chairs the drawing shows round it, and a desk one chair. A shower is a tray with glass on its open sides and a head on the wall, a tree a trunk under a crown. A car is a hatchback drawn to its `WIDTH` and length: a body with a sloping bonnet and open wheel arches, tinted windows set in pillars and a roof in the body's colour, round wheels, mirrors, and lamps at the nose and the tail. Nothing is a downloaded model, so each piece fits its footprint, whatever its size.
- **Terraces** are paved, and the ground round the building is grass. A terrace's paving covers its [ground](../language/#a-terraces-ground): past its grid lines on its open edges, flush with the outer walls' faces, and up to the house wall. A `POOL` is water a little below the deck, in a hole in the terrace or floor; it casts no shadow. A terrace above the first storey, a balcony, gets a 1m guard along the open edges of its ground.
- **Roofs** cover every part of a storey that has nothing above it, as its [`ROOF`](../language/#roofs) line says: hipped, gabled, a single shed slope, or flat behind a parapet. Without a `ROOF` line the roof is hipped, of clay tiles at 35°. The eaves stand out past the outer walls, 400 mm unless `OVERHANG` says otherwise, with a fascia along them and a soffit underneath; gable walls are rendered like the walls below them. A hip roof slopes up from every eave at the same pitch, so it fits any outline, an L, a courtyard or a diagonal wall; it is worked out by the straight skeleton of the outline. A roof that leans against the wall of the storey above it is made flatter, so it stays below that storey's windows.
- **Carports** stand on their posts, at the edges of their ground, with a flat roof over the whole of it, from the house wall's outer face to its open edges.
- **Covered terraces** ([`ROOF OVER`](../language/#covered-terraces)) stand on their posts in the same way, each post reaching up to the roof's underside. Their eaves are 2.4m up. A lean-to against the house keeps 50mm under the house's eaves, or under the sills of the storey above, by bringing its eaves down to 2.1m and then flattening; a hipped or gabled one over a free-standing terrace keeps its pitch. Below 15° the roof is a grey metal sheet, from 15° clay tiles, with a soffit underneath. Like the house's roofs it is off in **Top**, where its shadow still falls on the terrace if the sun is on, and on in **Outside** and **Walk**, where you see its underside from the terrace.
- **Plots** are lawn round the house, with their walkways paved, fenced by a 1.2m board fence on posts. A side with `FENCE=OPEN` has a see-through fence instead, which casts no shadow. Gates stand shut, and you walk through them.

It is a preview, not a model for construction. Roofs have no dormers or roof windows, doors are shut from outside unless you open them, and walls have no lintels or skirting. Stairs have no handrails.

## Light and surfaces

The model is lit by a sky and a soft light from all round, the three.js room environment, with soft shadows from the [sun](../sunlight/) or from a fixed light. Colours go through neutral tone mapping, so white walls stay white in bright light. Inside, walls and ceilings are painted white, outer walls included, with the render only on their outside. The renderer does not follow light from one wall to the next, so the paint takes more of the soft light, as white rooms throw light about, and while you walk the view is exposed a little brighter, as the eye opens up under a roof. The sun's own light follows its altitude: nearly white high in the sky, golden and then orange-red near the horizon, and weaker as it crosses more air, by Kasten and Young's air mass and Meinel's attenuation through it. The sky follows the sun too: it dims and warms towards sunset, turns from pink to blue through dusk, and at night leaves only a faint, cool moonlight.

Behind the model is a sky with clouds, worked out in a shader from the same sun that lights the model by the Preetham daylight model: blue overhead, paler and hazier at the horizon, brightest round the sun and glowing at sunset, so it never contradicts the shadows. Without the sun turned on it is lit from where the fixed light comes from. Once the sun is a degree from setting it hands over to the twilight and night colours above, with an afterglow along the horizon on the sun's side: orange as the sun sets, red and then crimson as it sinks, fading to purple and out by 12° below the horizon, the end of nautical twilight. Facing away from the sun, a blue-grey band, the Earth's shadow, rises from the horizon as the sun sets, under a pink band, the Belt of Venus, with a dusky blue above. Dawn runs the same way back. The clouds stand still, so a view looks the same every time. The grass reaches out to the horizon in broad lighter, darker and drier patches, so it does not look tiled, and fades into the haze in the distance.

As the sun nears the horizon the house lights come on, fully on once it is 6° down, at the end of civil twilight. Each room has a warm lamp under the middle of its ceiling, so rooms seen from above with the roof off are lit. From outside the window panes glow, and light from the first storey's windows falls on the ground or terrace outside them; walking inside, the windows stay clear and show the dark outside. A car's headlights and tail lights come on with them, and its headlights light the floor ahead of it, up to the wall it faces. A lamp's light does not cast shadows. To keep phones smooth, a phone lights at most the 8 largest rooms on the storeys shown, and a computer the 12 largest.

Ambient occlusion darkens the corners where walls meet floors and furniture stands on them, and stays on while you drag the model or walk through it. **Shading**, in the **⋯** menu under the plan, turns it on or off. **Auto**, the default, turns it on on a wide screen with a mouse and leaves it off on phones and tablets, where it costs a large part of each frame; **On** adds it there too, at a lower frame rate, and **Off** leaves it out on a computer, for a faster view. The choice is remembered on this site, for every plan and the playground, and **Auto** goes back to the default. The number of lamps lit at night follows the device, not this choice.

The floorboards, tiles, paving, plaster, grass, fabric and wood grain are pictures drawn in code when the 3D view opens. Nothing is downloaded for them or for the sky, and each is drawn from a fixed seed, so a plan looks the same every time.

## Heights

A plan states one height: each storey's floor-to-floor `HEIGHT`, which is 3m by default. The model uses fixed values for the rest, listed on the [defaults page](../defaults/#heights). Doors and windows go up to 2.1m, sills are at 0.9m, and the floor structure is 250mm deep. They are not part of the language: no line changes them, and `plandl check` does not use them.

## In the repository

The model lives in `modules/renderer-3d`. `buildScene(plan)` turns a resolved plan into plain data: storeys, and solids that are floor polygons raised between two heights. A solid's footprint and heights are its envelope, which the sunlight uses; a solid can also list the parts drawn in its place, each a footprint between two heights with a material and a shape (rounded, round, an ellipsoid or a roller). Every solid is named after the plan line it comes from, for example `window@12` or `furniture@31`, and the scene lists every height it assumed. `PlanViewer3D` draws a scene with [three.js](https://threejs.org/) and its MIT-licensed add-ons: the room environment, the sky (`Sky`, the Preetham model with drawn clouds), orbit controls and the effect composer with its ambient occlusion pass (GTAO). The model is drawn in one mesh per material and storey, except the doors that open and shut: each is drawn on its own, so its leaf can turn about its `hinge`, and a click on its `grip`, a box round its handles, shuts or opens it. A car's doors are solids of their own (`furniture@31:door:0` to `:door:3`) in the same way, and so are a French window's leaves (`window@12:leaf:0` and `:leaf:1`). The site loads three.js only when someone first turns 3D on: it is about 145KB gzipped. The tests in `modules/renderer-3d/test` build models from small plans and from every example, and check that every part stays within its piece of furniture.

The design borrows two ideas from [`@chanmeng666/archlang-3d`](https://www.npmjs.com/package/@chanmeng666/archlang-3d), the MIT-licensed 3D preview for [ArchLang](https://github.com/ChanMeng666/archlang). The first is a plain scene description between the plan and the meshes, with each solid named for its plan element and every assumed value listed. The second is a cut-away view that hides the storeys above the one you look at. No code is copied from it.
