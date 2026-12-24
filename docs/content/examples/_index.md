---
title: Examples
seoTitle: "Floor plan examples, validated at every build"
description: "PlanDL floor plan examples: one page per language construct, furniture by room with its clearances, and complete houses, all validated at every build."
---

Every plan here passes `plandl check --strict` each time this site is built. Each page has the plan in 2D and 3D, its source and the check's output.

## Language constructs

One small plan per idea, its source annotated with notes to teach it. The [language reference](../docs/language/) has every rule.

<ul class="pd-examples">
{{< plandl-example href="step-by-step/" plan="step-by-step/07-bedroom-furniture" title="Step by step" >}}Start here: one house built up in seven validated steps, a single room, a door, windows, a second room, its openings, and furniture, with the check after each.{{< /plandl-example >}}
{{< plandl-example href="grid-and-rooms/" plan="grid-and-rooms" title="Grid and rooms" >}}Grid lines in millimetres from line 0, a named line added later as an offset, rooms as rectangles of cells by line index, names and labels, room types, and the walls on the lines.{{< /plandl-example >}}
{{< plandl-example href="doors-and-openings/" plan="doors-and-openings" title="Doors and openings" >}}Doors between rooms and from outside, placed with SIDE and AT, hinged left or right, double, sliding and pocket doors, a WC door opening outward, and a doorway with no door.{{< /plandl-example >}}
{{< plandl-example href="glass-doors/" plan="glass-doors" title="Glass doors" >}}A glass entrance in a glass wall up to the ceiling, glass double and pocket doors inside, a sliding patio door, and a balcony door beside a window.{{< /plandl-example >}}
{{< plandl-example href="windows/" plan="windows" title="Windows" >}}A window with curtains, a tall pane behind a sofa, glass up to the ceiling with a pair of doors in it, and a glass door beside a window with a sill.{{< /plandl-example >}}
{{< plandl-example href="auto-extend/" plan="auto-extend" title="Compound rooms" >}}A bedroom and its wardrobe alcove merged into one L-shaped room with "merge", each part keeping its own walls and type.{{< /plandl-example >}}
{{< plandl-example href="diagonal-walls/" plan="diagonal-walls" title="Diagonal walls" >}}Half rooms behind diagonal walls: an angled inner wall with a door between the bedroom and the living room, and a corner of the house cut off by an outer diagonal with a window.{{< /plandl-example >}}
{{< plandl-example href="walls/" plan="walls" title="Wall thickness, bearing walls and columns" >}}"default" sets thicker inner, bearing and outer walls for the whole plan, "bearing" marks whole grid lines as load-bearing, and a column stands where one crosses the open living room.{{< /plandl-example >}}
{{< plandl-example href="partitions/" plan="partitions" title="Partitions" >}}Walls that stand inside a room without dividing it: behind a bed, at a wardrobe's end, a glass screen by a shower, a low wall behind a sofa and a screen of slats.{{< /plandl-example >}}
{{< plandl-example href="storeys/" plan="storeys" title="Storeys, voids and balconies" >}}Two storeys on one grid joined by a straight stair, a double-height living room under a void, a balcony, and a bedroom overhanging the floor below.{{< /plandl-example >}}
{{< plandl-example href="basement/" plan="basement" title="Basement and window wells" >}}A bungalow over a basement with a guest room, a hobby room, a store and a utility room, reached by a stair and lit through window wells dug out of the ground.{{< /plandl-example >}}
{{< plandl-example href="basement-garage/" plan="basement-garage" title="Garage in the basement" >}}A house on a long plot with a garage in its basement: a garage door, the ramp that comes with it from the street down to the door, and a stair up from the lobby.{{< /plandl-example >}}
{{< plandl-example href="shelter/" plan="shelter" title="Underground shelter" >}}Three storeys below the ground under a small stair cabin: an airlock and showers, a mess and kitchen, bunk rooms for twelve, and vents that come out of the grass.{{< /plandl-example >}}
{{< plandl-example href="stair-shapes/" plan="stair-shapes" title="Stair shapes" >}}L stairs with a landing and with winders, C stairs that turn twice, and a U with winders, each rising from a living room to its own bedroom.{{< /plandl-example >}}
{{< plandl-example href="uneven-stair/" plan="uneven-stair" title="Stair with uneven flights" >}}A U stair with a short first flight: the floor left in front of it holds the living room's door downstairs and the bedroom's upstairs.{{< /plandl-example >}}
{{< plandl-example href="open-stair/" plan="open-stair" title="Open stair" >}}An L stair with no walls beside its steps, only a railing: the hall runs on inside it, a void lies over the hall, and a wardrobe stands over the first steps.{{< /plandl-example >}}
{{< plandl-example href="under-stairs/" plan="wc-under-stairs" title="Rooms under stairs" >}}A WC and a corner for a washing machine under a U stair, and a bedroom's wardrobe under a C stair, each with enough height over it.{{< /plandl-example >}}
{{< plandl-example href="roofs/" plan="site-roofs" title="Roofs" >}}One house placed five times on a plot spec, with a hip roof, a hip roof with gable ends, a gable roof, a shed roof and a flat roof, side by side in 3D.{{< /plandl-example >}}
{{< plandl-example href="terrace/" plan="terrace" title="Terrace" >}}A terrace with outdoor furniture, its ground flush with where outer walls would stand.{{< /plandl-example >}}
{{< plandl-example href="veranda/" plan="veranda" title="Veranda and pavilion" >}}A cottage with a lean-to veranda along its garden side and a hipped pavilion on its own: terraces with a roof over them, on posts.{{< /plandl-example >}}
{{< plandl-example href="terrace-under-roof/" plan="terrace-under-roof" title="Terrace under the house's roof" >}}A terrace in a notch between two wings, under one hip roof with the rest of the house, carried by a column in the middle of its open edge.{{< /plandl-example >}}
{{< plandl-example href="steps-and-railings/" plan="steps-and-railings" title="Outside steps and railings" >}}A porch with steps along its front, a deck behind a slatted screen, a parapet and glass, a wall on each, a side door with steps of its own, and a glass balcony.{{< /plandl-example >}}
{{< plandl-example href="carport/" plan="carport" title="Carport" >}}A carport on the plot beside a small house: a roof on posts placed from the house's corner, a car parked with room to open its doors, and a garage instead as an option.{{< /plandl-example >}}
{{< plandl-example href="garages/" plan="garages" title="Garages and garage doors" >}}Three garages in a row behind a sectional, a roller and a tilt door, one of them for two cars, with a workshop behind.{{< /plandl-example >}}
{{< plandl-example href="plot-and-garden/" plan="plot-and-garden" title="Plot, fences and gates" >}}The land round a house: a solid fence with an open one to the street, two gates, a path to the front door, and trees, bushes and flowers.{{< /plandl-example >}}
{{< plandl-example href="house-and-shed/" plan="house-and-shed" title="House and studio in one file" >}}A plot spec that holds its buildings' plans: a house and a garden studio written beside the plot in its file, each building built to its plan by name.{{< /plandl-example >}}
{{< plandl-example href="site-three-houses/" plan="site-three-houses" title="Three houses on a plot" >}}A plot spec that places three house plans by their hash: one as written, one turned, and one mirrored and turned, between a shared path and a shared garden.{{< /plandl-example >}}
{{< plandl-example href="options/" plan="options" title="Options" >}}One small house built and furnished several ways: a bedroom for a couple, a child or a guest, and a porch, its roof and a back terrace, each to switch on or off.{{< /plandl-example >}}
{{< plandl-example href="changeset/" plan="changeset" title="A patch, before and after" >}}A JSON Merge Patch next to the plan it changes: two armchairs for a sofa, a wider door, a window, and a terrace out to a named grid line.{{< /plandl-example >}}
{{< plandl-example href="open-plan/" plan="open-plan" title="Open plan and inference" >}}A living room and a kitchen with every value plandl infer writes in "inferred": sizes, areas, access, and where a door went.{{< /plandl-example >}}
</ul>

## Furniture and equipment

Every kind of furniture and equipment PlanDL has, grouped by room. Each page lists its pieces' standard depths, typical widths and the floor each keeps clear, and opens with **Clearances** on, so you see the work aisle in front of a counter, the room to pull out a chair, the landing at a door. Each piece stands inside its room on one of its walls, `width` along it from `offset` and its standard `depth` into the room; the [furniture reference](../docs/language/#furniture) has every parameter, and [defaults](../docs/defaults/) every standard size.

<ul class="pd-examples">
{{< plandl-example href="kitchen-furniture/" plan="kitchen-furniture" title="Kitchen furniture" >}}An island kitchen and a galley: a worktop with a sink and a cooktop set into it, wall cabinets, a hood, a built-in oven, a fridge, a dishwasher, and an island with a sink and four stools.{{< /plandl-example >}}
{{< plandl-example href="bathroom-furniture/" plan="bathroom-furniture" title="Bathroom furniture" >}}A bath and two corner baths, seated and squat toilets, a floor-standing and a wall-hung bidet, basins with mirrors over them, a shower, a washing machine, and a sauna with its bench and heater.{{< /plandl-example >}}
{{< plandl-example href="shower-shapes/" plan="shower-shapes" title="Shower shapes" >}}Six shower rooms, one per enclosure: a plain tray, quadrants, a pentagon, a corner shower and a walk-in, each with the clear floor its entry needs.{{< /plandl-example >}}
{{< plandl-example href="bedroom-furniture/" plan="bedroom-furniture" title="Bedroom furniture" >}}A double bed with nightstands and a bench at its foot, a cot, a single bed against the wall, wardrobes, an L of wardrobes in a walk-in, a desk, a vanity desk with its mirror and a full-length mirror.{{< /plandl-example >}}
{{< plandl-example href="living-room-furniture/" plan="living-room-furniture" title="Living room furniture" >}}A corner sofa, a chaise sofa, a sofa between two armchairs, TV stands with their viewing zone, and a dining table for eight.{{< /plandl-example >}}
{{< plandl-example href="indoor-plants/" plan="indoor-plants" title="Indoor plants and flowers" >}}Leafy plants, palms, upright and flowering plants in their pots, planters as a divider and along a terrace, and flowers on a dining, a coffee and a terrace table.{{< /plandl-example >}}
{{< plandl-example href="table-shapes/" plan="table-shapes" title="Table shapes" >}}Four dining rooms, one per table: a rectangle, an oval for 6, a round table for 4, and a small round table against its wall, each with the clear floor its chairs need.{{< /plandl-example >}}
{{< plandl-example href="fireplaces/" plan="fireplaces" title="Fireplaces and chimneys" >}}A fireplace on its chimney breast, a corner fireplace, and a wood stove whose flue pipe runs back to its chimney, each with its hearth, and a bathroom's vent channel.{{< /plandl-example >}}
{{< plandl-example href="hall-furniture/" plan="hall-furniture" title="Hall, utility and storage" >}}Coat hooks over a shoe bench, a coat cupboard and a full-length mirror; a washer and a dryer, a utility sink; a pantry's shelves.{{< /plandl-example >}}
{{< plandl-example href="outdoor-furniture/" plan="outdoor-furniture" title="Outdoor furniture and pools" >}}A pool with steps and a plunge pool, sun loungers, a gas and a kettle barbecue, a table and a bench, and a car in a carport.{{< /plandl-example >}}
{{< plandl-example href="garden-plants/" plan="garden-plants" title="Garden plants" >}}Deciduous, conifer, birch, fruit and palm trees, deciduous, evergreen and flowering bushes, a hedge, and flower beds, in every season in 3D.{{< /plandl-example >}}
</ul>

## Complete plans

Whole homes that put the constructs and the furniture together, each passing `plandl check --strict` with every room typed and every clearance kept. Open **Source** under any of them to read the plan: the three-bedroom house's notes explain each construct as it appears.

<ul class="pd-examples">
{{< plandl-example href="three-bedroom-house/" plan="three-bedroom-house" title="Square three-bedroom house" >}}A square single-storey house: an island kitchen open to the living room, curtained windows and a terrace onto the back garden, with notes that explain the language.{{< /plandl-example >}}
{{< plandl-example href="two-storey/" plan="two-storey" title="Two-storey house" >}}Two storeys on one grid, joined by a two-flight stair with a landing, with a porch and a main bedroom suite.{{< /plandl-example >}}
{{< plandl-example href="three-storey-house/" plan="three-storey-house" title="Three-storey house" >}}Three floors on one grid, joined by two stairs side by side, with a chimney and vent channels straight through them, a porch under a balcony, a veranda and a patio.{{< /plandl-example >}}
{{< plandl-example href="townhouse/" plan="townhouse" title="Townhouse" >}}Three floors round one stairwell, the second stair straight over the first, and a roof terrace that reaches over its first steps.{{< /plandl-example >}}
{{< plandl-example href="sauna-pool-garage/" plan="sauna-pool-garage" title="Sauna, pool and garage" >}}A house on a fenced plot, a garage behind a sectional door, a sauna that opens outward into a washroom with a shower, a pool behind the terrace, a barbecue, and a garden of trees, bushes and flowers.{{< /plandl-example >}}
{{< plandl-example href="courtyard-house/" plan="courtyard-house" title="Courtyard house" >}}A single-storey house round an enclosed courtyard, half of it grass with a small fruit tree, bushes and flowers, half paved, with glass onto it from the living room, the hall and the main bedroom.{{< /plandl-example >}}
{{< plandl-example href="two-bedroom-house/" plan="headline-house" title="Two-bedroom house" >}}The front page's house, converted from a raster floor plan: two bedrooms, a bathroom, a utility room, and a living room open to an island kitchen.{{< /plandl-example >}}
</ul>
