---
title: Defaults
seoTitle: "Wall thickness, furniture and height defaults"
description: "PlanDL defaults: DEFAULT sets inner, bearing and outer walls; plus roof, height, furniture depth and clearance defaults for the checks and 3D view."
weight: 7
---

`DEFAULT` overrides wall thicknesses for the whole plan. Values are lengths and must be greater than zero. Any omitted setting keeps its built-in value.

| Setting | Default | Purpose |
|---|---:|---|
| `INNER_THICKNESS` | 100mm | Non-bearing inner walls and the inside portion of non-bearing outer walls |
| `BEARING_THICKNESS` | 250mm | Bearing inner walls and the inside portion of bearing outer walls |
| `OUTER_THICKNESS` | 400mm | Total outer wall thickness |

An outer wall's outer part, `OUTER_THICKNESS` less half `INNER_THICKNESS` (half `BEARING_THICKNESS` on a `BEARING` line), stands outside its grid line: 350 mm with these defaults, 275 mm on a bearing line. A terrace's or carport's edge to the open lies as far past its grid line, flush with the outer faces (see [A terrace's ground](../language/#a-terraces-ground)).

```plandl
DEFAULT INNER_THICKNESS=120mm BEARING_THICKNESS=300mm OUTER_THICKNESS=450mm
```

`DEFAULT` may appear once. Walls never get thinner from inner to bearing to outer: `INNER_THICKNESS` ≤ `BEARING_THICKNESS` ≤ `OUTER_THICKNESS`, counting the built-in values of any setting left out. So a plan with outer walls thinner than 250mm also sets `BEARING_THICKNESS`, even if it has no bearing lines.

### Columns

| Setting | Default | Why |
|---|---:|---|
| `COLUMN` `WIDTH` | 250mm | the least EN 1992-1-2's table gives a reinforced concrete column for 60 minutes of fire at a usual load, and as thick as the default bearing wall, so it stands flush in an inner one |
| `COLUMN` `DEPTH` | `WIDTH` | square; `SHAPE=ROUND` has no `DEPTH` |

In an outer wall and on the open side of a terrace, a column's outer face [lines up with the outer wall's](../language/#columns), whatever its size. Several storeys usually take 300–400mm columns, and steel ones are 100–200mm. A structural engineer sizes the real one.

## Heights

A plan states one height: each `STOREY`'s floor-to-floor `HEIGHT`. The [3D view](../3d-view/) and the [sunlight](../sunlight/) use the fixed heights below for everything else. They are not part of the language: no line sets them, and `plandl check` does not use them. All are measured up from the storey's finished floor.

| Height | Value | What it is |
|---|---:|---|
| Storey | 3000mm | Floor-to-floor height of a `STOREY` without `HEIGHT`, and of a plan without `STOREY` |
| Floor slab | 250mm | The floor structure at the bottom of each storey, inside its `HEIGHT`: a 3m storey has a 2.75m ceiling |
| Door head | 2100mm | Top of a `DOOR` |
| Opening head | 2100mm | Top of a doorless `OPENING` |
| Window sill | 900mm | Bottom of a `WINDOW`'s glass; a `TALL=TRUE` window's glass reaches the floor |
| Basement window sill | 1100mm | Bottom of a `WINDOW`'s glass in a [basement](../language/#basements-and-window-wells), where its well's floor is |
| Window head | 2100mm | Top of a `WINDOW`'s glass, level with the door heads; a `TALL=CEILING` window's glass reaches the ceiling |
| Balcony guard | 1000mm | On the open edges of a `TERRACE` above the first storey, and across a tall window or a door above it with no floor outside |
| Carport | 2400mm | Underside of a carport's roof, which is 150mm thick |
| Covered terrace | 2400mm | Eaves of the roof over a terrace (`ROOF OVER`), 150mm thick; a lean-to's come down to 2100mm to stay under the house's eaves ([below](#covered-terraces)) |
| Fence | 1200mm | Top of a `PLOT`'s fence, board or open (`FENCE=OPEN`), on posts 100mm taller |

In a storey too low for them, the heads come down to the ceiling, and a window keeps at least 300mm of glass.

Furniture is shown up to its type's standard height, the top of a worktop, a seat back or a mattress; only a bed's headboard and a TV on its stand rise above it:

| Height | Commands |
|---:|---|
| 0 | `POOL`: the water lies 150mm below the deck round it |
| 350mm | `LOUNGER` |
| 20mm | `TOILET TYPE=SQUAT`: the pan's rim, set in the floor; its flush cistern hangs on the wall from 1500mm to 1850mm up |
| 400mm | `TOILET` (the seat), `BIDET` (the rim; a `TYPE=WALL_HUNG` one has its underside 100mm off the floor) |
| 420mm | `TABLE TYPE=COFFEE`, a [coffee table](#coffee-tables) |
| 450mm | `SHOE_BENCH` (the seat) |
| 500mm | `TV_STAND` |
| 550mm | `BED`, `BATHTUB`, and a bed's nightstands |
| 700mm | `HEATER` |
| 750mm | `DESK`, `TABLE`; on a `DESK TYPE=VANITY`, a [vanity desk](#vanity-desks), the mirror stands from 900mm to 1450mm up |
| 850mm | `SOFA`, `ARMCHAIR`, `WASHER`, `DISHWASHER` |
| 900mm | `CABINET`, `SINK`, `OVEN`, `COOKTOP`, `ISLAND`, `BENCH` (a single bench) |
| 1000mm | `BENCH` in a sauna: the upper bench of two tiers, the lower one 550mm; with `TIERS=3` 1150, 700 and 250mm |
| 1000mm | `BUSH`, round |
| 1100mm | `BARBECUE`, its lid shut |
| 1450mm | `CAR` |
| 1700mm | `HOOKS`: a board on the wall with the hooks 1600mm up and coats hanging to 900mm; the floor under them is free |
| 1700mm | `HOOD`: a chimney cooker hood, its canopy from 1550mm up (650mm over the hob), its chimney on up to the ceiling |
| 1850mm | `FRIDGE` |
| 1950mm | `MIRROR`: its glass from 1150mm up, over a basin; a full-length one (`TALL=TRUE`) from 300mm to 2000mm |
| 2000mm | `SHOWER` (a 100mm tray under a glass enclosure) |
| 2100mm | `WARDROBE` |
| 2170mm | `WALL_CABINET`: kitchen wall units 720mm tall, hung from 1450mm up (550mm over the worktop); the worktop under them is free |
| 4000mm | `TREE TYPE=FRUIT`: a low crown from 1600mm up |
| 6000mm | `TREE`: a round crown from 2200mm up, on its 400mm trunk |
| 7000mm | `TREE TYPE=PALM`: fronds from 5200mm up |
| 8000mm | `TREE TYPE=BIRCH`: a light crown from 2800mm up |
| 9000mm | `TREE TYPE=CONIFER`: a cone from 1000mm up |

## Roofs

A [`ROOF`](../language/#roofs) line sets a storey's roof type, pitch and overhang. What it leaves out, and a storey without one, takes these values; the last three are fixed, for the [3D view](../3d-view/) only.

| Setting | Default | What it is |
| --- | --- | --- |
| `TYPE` | `HIP` | Slopes up from every eave |
| `PITCH` | 35° | The slope of a `HIP` or `GABLE` roof; 5° to 60° |
| `PITCH`, `TYPE=SHED` | 10° | The slope of a shed roof |
| `OVERHANG` | 400mm | How far the eaves stand out past the outer walls; 0 to 1m. A `FLAT` roof has none |
| `DOWN` | `BOTTOM` | The side a `SHED` roof falls towards |
| `GABLES` | none | With `TYPE=GABLE`, the short ends of each wing are gables |
| `COVERS` | none | The terraces the roof [carries on over](../language/#under-the-houses-roof); without it a roof covers rooms, stairs and voids only |
| Roof thickness | 250mm | Rafters, battens and tiles, square to the slope; the fascia along the eaves is as deep |
| Parapet | 300mm | Height of a `FLAT` roof's parapet above the top of the storey below it |
| Parapet width | 200mm | Thickness of that parapet, over the outer walls |

## Furniture depths

Each furniture command has a standard depth, used when `DEPTH` is omitted. `plandl infer` writes the depth it used after `INFER`.

| Command | Standard depth | Typical width along the wall |
|---|---:|---|
| `BED` | 2000mm | 900mm single, 1400–1800mm double, plus 450mm for each nightstand (`NIGHTSTANDS=START`, `END` or `BOTH`; a nightstand is 400mm deep) |
| `DESK` | 600mm | 1200–1600mm; `WIDTH` × `DEPTH` is the desktop, and a chair is drawn in front of it, so keep about 600mm clear there |
| `DESK TYPE=VANITY` | 450mm | 800–1200mm, with an oval mirror 400mm wide on it (see [below](#vanity-desks)) |
| `CABINET` | 600mm | any; kitchen base units 600mm each |
| `WALL_CABINET` | 350mm | any; wall units 300–1000mm each, usually 600mm, in a run over the base units; 300–350mm deep (US wall cabinets 12in, 305mm; IKEA METOD 370mm with doors) |
| `SINK` | 600mm | 600–1000mm |
| `FRIDGE` | 600mm | 600–700mm |
| `OVEN` | 600mm | 600mm |
| `COOKTOP` | 600mm | 600mm, 750–900mm with five zones, 300mm with two; set into a `CABINET` or an `ISLAND`, or a unit of its own |
| `HOOD` | 500mm | 600–900mm (600, 700 and 900mm hoods are standard); at least as wide as the `OVEN` (hob) or `COOKTOP` under it; a chimney hood is 450–500mm deep |
| `MIRROR` | 25mm | 400–1200mm; over a basin about as wide as the basin, 500–900mm, and 800mm tall; `TALL=TRUE` a full-length mirror 400–600mm wide and 1700mm tall; 20–30mm deep with its frame |
| `SOFA` | 900mm | 1800–2600mm; a `CORNER` or `CHAISE` sofa 2400–3000mm, its deeper end reaching `RETURN` from the wall (1700mm for a corner, 1600mm for a chaise) |
| `ARMCHAIR` | 850mm | 800–950mm |
| `TV_STAND` | 450mm | 1200–2000mm; a low cabinet with the screen standing at its back, about 200mm wider than the screen |
| `TABLE` | 900mm | 1200–1800mm; `WIDTH` × `DEPTH` is the tabletop, and chairs are drawn around it: one per 650mm on the front and back, and one at each end of a table 700mm or more deep; `CHAIRS=[FRONT,START,END]` lists the sides yourself; `SHAPE=ROUND` 900–1500mm across, `SHAPE=OVAL` 1600–2400mm long (see [below](#round-and-oval-tables)) |
| `TABLE TYPE=COFFEE` | 600mm | 900–1400mm; `SHAPE=ROUND` 700–1000mm across, `SHAPE=OVAL` 1100–1800mm long (see [below](#coffee-tables)) |
| `ISLAND` | 900mm | 1200–2000mm; with `STOOLS`, 600mm of `WIDTH` a stool, and the worktop overhangs the base 300mm on that side |
| `TOILET` | 700mm | 400–600mm; `TYPE=SQUAT` a squat pan 400–450mm wide and 530–630mm long, set about 100mm off its wall (see [below](#squat-toilets)) |
| `BIDET` | 570mm; 540mm with `TYPE=WALL_HUNG`, 690mm with `BOXED=TRUE` too | 350–370mm (see [below](#bidets)) |
| `SHOWER` | 900mm | 800–1000mm; a `QUADRANT`, `PENTAGON` or `CORNER` tray 800×800 to 1000×1000 (write `DEPTH` for an offset one, such as 1200×800), a `WALK_IN` tray 1200–1700mm |
| `BATHTUB` | 800mm; a corner bath as `WIDTH` | 1500–1800mm; a `QUADRANT` or `PENTAGON` corner bath 1200–1500mm, or offset about 1500×1000mm with `DEPTH` written |
| `WARDROBE` | 700mm | 1000–2400mm; never less than 600mm deep |
| `HOOKS` | 100mm | 600–1200mm, a hook about every 150mm; a row of coat hooks on a board, the hooks 1.6m up (guides ask 60–66in, 1.5–1.7m), so `DEPTH` is only the board and hooks; a `SHOE_BENCH` or `BENCH` may stand under them |
| `SHOE_BENCH` | 350mm | 600–1200mm, 600mm a person; a seat 450–500mm high over open shoe shelves, 300–400mm deep (IKEA TJUSIG is 1080 × 340mm, 500mm high, for 8 pairs) |
| `WASHER` | 600mm | 600mm |
| `DISHWASHER` | 600mm | 450–600mm |
| `LOUNGER` | 1900mm | 650–750mm; a sun lounger for a terrace or the garden |
| `CAR` | 4700mm | 1700–1900mm across the car, mirrors not counted; it parks nose to its wall, so `DEPTH` is its length: 4200mm small, 4700mm family, 5000mm large (see [below](#carports-and-cars)) |
| `BENCH` | 600mm | 600mm a person; in a `SAUNA` two tiers by default (`TIERS`), 1050mm deep: an upper bench 600mm deep (500–600mm, 600–900mm to lie on) and a lower one 450mm in front of it; 1450mm with `TIERS=3`, a 400mm footstep in front |
| `HEATER` | 450mm | 400–500mm; a sauna heater (stove), only in a `SAUNA` |
| `POOL` | 4000mm | the water: 6000–10000mm long, 3000–5000mm `DEPTH`; a plunge pool 2000–3000mm (see [below](#saunas-pools-and-garages)) |
| `TREE` | = `WIDTH` | the crown across, by `TYPE`: `DECIDUOUS` 3000–5000mm a small garden tree (rowan, crab apple), 6000–10000mm a large one (oak, maple); `CONIFER` 2500–4000mm; `BIRCH` 3000–4000mm; `FRUIT` 2500–4000mm; `PALM` 3000–5000mm; round, so no `DEPTH` |
| `BUSH` | = `WIDTH` | 500–1500mm across, any `TYPE`; a hedge is a row of them; round, so no `DEPTH` |
| `FLOWERS` | 1000mm | any; a flower bed or border, 600–1500mm deep, on the [plot](#gardens) |
| `BARBECUE` | 600mm | 600mm a kettle grill, 1200–1500mm a gas grill with its side shelves (see [below](#gardens)) |

## Clearances

Each command keeps a [clearance](../language/#clearances): floor no other furniture may take. Where two sides that meet at a corner both have one, the corner is clear too. `CLEARANCE` on the line overrides the depth. The values follow common ergonomic guidance (Neufert's *Architects' Data*, the NKBA kitchen and bath planning guidelines, and BS 6465 activity spaces), rounded to plan in.

| Command | Clearance | Where |
|---|---:|---|
| `BED` | 600mm | at the foot and on both sides of a double bed (`WIDTH` 1300mm or more), with both foot corners; a single bed only on its freer side, with that foot corner, where 800mm of the length free is enough |
| `DESK` | 900mm | in front, to pull out the chair |
| `CABINET`, `OVEN`, `COOKTOP`, `FRIDGE`, `DISHWASHER` | 1000mm | in front: the kitchen work aisle and open doors |
| `SINK` | 1000mm | in front; 700mm for a basin in a `BATHROOM`, `WC`, or `UTILITY` room |
| `SOFA`, `ARMCHAIR` | 600mm | in front; a coffee table (`TABLE TYPE=COFFEE`) may stand there, at least 300mm away |
| `TV_STAND` | 1200mm | in front: the viewing zone, so nothing stands between the screen and the seats and no seat is closer than about 1.6m to the screen; a sofa facing it usually sits 2–3m away. A coffee table (`TABLE TYPE=COFFEE`) may stand there |
| `TABLE` | 1100mm | on every side of the top that has chairs (`CHAIRS`), to pull a chair out and walk behind it (`check` warns under 900mm, the least to edge past: NKBA asks 36in, and 44in to walk past); 700mm on a side without chairs, or none where a wall is nearer than that or the side is pushed against another piece (within 50mm); the corners too; round a `ROUND` or `OVAL` top, a ring just as deep |
| `ISLAND` | 1000mm | on both long sides: the work aisles; 1100mm on the side with `STOOLS`, to sit and walk past behind the stools (NKBA asks 44in) |
| `TOILET` | 600mm | in front, at least 800mm wide and centred; `TYPE=SQUAT` 500mm in front, and the 800mm runs back beside the pan to the wall |
| `BIDET` | 600mm | in front and beside it, 800mm wide and centred, from the wall to 600mm in front, to sit astride it |
| `SHOWER`, `BATHTUB` | 700mm | in front, to step out and dry off; 700mm of its width free, anywhere along it, is enough; a shaped shower keeps the smaller space below instead, and a corner bath a 700×700mm square in front of the middle of its front, turned to face it, or 700mm free straight out from its front or its open end |
| `WARDROBE` | 900mm | in front, for the open doors |
| `WALL_CABINET`, `HOOD` | none | they hang on the wall over the worktop and the hob, whose work aisle serves them; they may hang in any clearance but a door's landing |
| `MIRROR` | none | it hangs flat on the wall and takes no floor, so it hangs over a `SINK` (basin), a `CABINET` or a `DESK`, and in any clearance |
| `HOOKS` | 700mm | in front: coats hang about 300mm out from the wall, and you stand in front of them to take one; a `SHOE_BENCH` or `BENCH` on the same wall may stand under the hooks and in this clearance |
| `SHOE_BENCH` | 600mm | in front, for legs and to bend down to your shoes |
| `WASHER` | 900mm | in front, to load it |
| `LOUNGER` | 600mm | beside it on both sides, to get on and off |
| `CAR` | 700mm | beside both long sides where the doors open (from 27% of its length behind the nose to 73%, behind the front wheel arch to ahead of the rear one), and across its nose, between it and its wall; none behind its tail, where it drives in |
| `BENCH` | 600mm | in front, for legs and to stand up; in front of a sauna bench's lowest tier, to sit there with your feet down and to step up; in a sauna 600mm of the bench's length free is enough (our judgement: one person's width), and the heater may stand before the rest |
| `HEATER` | 500mm | in front: the heater's safety distance, free of benches and anything else that burns; write the figure from the heater's manual with `CLEARANCE` |
| `POOL` | 1200mm | a deck on the front and at both ends, with the front corners; none behind it, so it may stand against a wall or at the edge of a terrace |
| `TREE`, `BUSH`, `FLOWERS` | none | a tree's crown is overhead and only its 400mm trunk stands on the ground, so furniture may stand under it, but not a `BARBECUE` |
| `BARBECUE` | 600mm | on every side, with the corners: anything that burns keeps away, a house wall, a bush or a tree's crown included, and the cook stands in front |
| `DOOR`, `OPENING` | 800mm | on each side that has a space, as wide as the opening, or for a hinged door as the way through between its jambs (`WIDTH` − 100mm); on the side a door swings into, at least as deep as the leaf is wide (`WIDTH` − 100mm, half that for `LEAVES=2`), so it covers the swing; a `SLIDING` or `POCKET` door does not swing; a car may stand in a garage door's landing |
| `WINDOW` | 600mm | in front, kept free of tall furniture (`WARDROBE`, `FRIDGE`) and `HOOKS` only; of all furniture for a tall window (`TALL=TRUE` or `CEILING`). With a door set into it, only in front of the glass beside the door |

### Double beds

A bed counts as a double from 1300mm. The narrowest standard double is 1350mm wide (4 ft 6 in in the UK, 54 in in the US). A 1200mm small double suits one sleeper, or [two now and then](https://bedadvice.co.uk/bed-talk/bed-sizes-uk-bed-and-mattress-size-guide/), so one side may stand against a wall. If two people share yours, leave 600mm on both sides yourself: `plandl check` will not ask for it.

### Coffee tables

`TABLE ... TYPE=COFFEE` is a low table for a sofa, without chairs.

| Setting | Value | Why |
|---|---:|---|
| Height | 420mm | Guides ask 16–18 in, 406–457mm ([Bob Vila](https://bobvila.com/articles/coffee-table-height), [World Market](https://www.worldmarket.com/inspiration/buying-guides/furniture/standard-coffee-table-dimensions-size-guide.html), [Castlery](https://www.castlery.com/us/blog/coffee-table-dimensions)), and a top [level with the sofa's seat or 1–2 in below it](https://www.homesandgardens.com/uk/decor/how-to-choose-a-coffee-table). The seat of a `SOFA` is 430mm up in the 3D view. IKEA's tables are 350 to 490mm high |
| `DEPTH`, unless written | 600mm | 18–30 in, 457–762mm (World Market, Castlery). `SHAPE=ROUND` is as deep as it is wide |
| `WIDTH` | 900–1400mm | About two-thirds of the sofa's length (Bob Vila, Castlery); World Market gives 30–60 in, 762–1524mm. IKEA's [LACK](https://www.ikea.com/gb/en/p/lack-coffee-table-black-brown-40104294/) is 900×550mm, its [UGGLERUM](https://www.ikea.com/gb/en/p/ugglerum-coffee-table-walnut-veneer-60627980/) 1300×650mm |
| `SHAPE=ROUND` | 700–1000mm across | IKEA's [BORGEBY](https://www.ikea.com/gb/en/p/borgeby-coffee-table-birch-veneer-70389356/) is 700mm, its [VITTSJÖ](https://www.ikea.com/gb/en/p/vittsjoe-coffee-table-light-beige-glass-30604348/) 750mm; World Market suggests 40–50 in, 1016–1270mm, for a sectional sofa |
| `SHAPE=OVAL` | 1100–1800mm long | IKEA's [ÖRTRÄSK](https://www.ikea.com/gb/en/p/oertraesk-coffee-table-brown-ash-veneer-10635845/) is 1100×680mm, its [STOCKHOLM](https://www.ikea.com/gb/en/p/stockholm-coffee-table-walnut-veneer-70239710/) 1800×590mm |

A `TABLE` with `CHAIRS=[]` and no `TYPE` follows the same checks as a coffee table, but keeps a table's ordinary height, 750mm.

A coffee table keeps at least 300mm from its sofa or armchair. Homes & Gardens suggests [about 14–18 in](https://www.homesandgardens.com/solved/how-far-should-your-coffee-table-be-from-your-couch) (356–457mm): nearer is cramped, farther is hard to reach. That is a rule of thumb, not a standard, so the check warns only below 300mm.

### Vanity desks

`DESK ... TYPE=VANITY` is a small desk with an oval mirror on it, for make-up, also called a make-up desk or a dressing table.

| Setting | Value | Why |
|---|---:|---|
| `DEPTH`, unless written | 450mm | A typical top is [400–500mm deep](https://www.hollywoodmirrors.co.uk/pages/dressing-table) (Hollywood Mirrors). IKEA's [HEMNES](https://www.ikea.com/gb/en/p/hemnes-dressing-table-with-mirror-white-30374413/) is 500mm, its [SYVDE](https://www.ikea.com/be/en/p/syvde-dressing-table-white-80430746/) 482mm, its [GRÅFJÄLLET](https://www.ikea.com/be/en/p/grafjaellet-dressing-table-anthracite-30570225/) 420mm |
| `WIDTH` | 800–1200mm | Hollywood Mirrors calls 700–800mm small and 1000–1200mm medium. HEMNES, SYVDE and GRÅFJÄLLET are 1000mm, IKEA's [MALM](https://www.ikea.com/be/en/p/malm-dressing-table-white-70620346/) 1200mm |
| Height of the top | 750mm | As any `DESK`. HEMNES is 744mm, GRÅFJÄLLET 760mm, SYVDE and MALM 780mm |
| Mirror's width | 400mm, at most 60% of `WIDTH` | HEMNES's, also oval, is 494mm, GRÅFJÄLLET's 360mm. The 400mm, between the two, and the 60% are our judgement |
| Mirror's bottom | 900mm up | [150–250mm above the top](https://selishome.com/en/blog/dressing-table-dimensions-height-depth-mirror-stool-cm), so what stands on the desk does not cover it (Selis Home) |
| Mirror's top | 1450mm up | Our judgement, between GRÅFJÄLLET's 1350mm and HEMNES's 1583mm. Its middle is then 1175mm up, at the eyes of someone sitting: [1150–1250mm](https://www.aadityainterior.com/blog/dressing-table-height-and-mirror-size) (Aaditya Interior, Selis Home) |

`plandl check` calls a `MIRROR` on the wall hidden when the desk stands within 300mm of that wall, and the desk's mirror in front of a window within 300mm of the window's wall. Both distances are our judgement.

### Shaped showers

A shaped `SHOWER` keeps an activity space in front of its entry instead of a strip along its whole front. BS 6465-2 gives a shower a 900×700mm activity space and lets it be moved off the centre line and turned to suit the entry; 700mm is the usual clear depth in front of a shower door, 600mm the least. A corner shower is entered through one door across the corner, about 700mm wide with its frame, so it keeps a 700×700mm square in front of that door, turned to face it. A walk-in is entered through the gap beside its screen, so it keeps 700mm in front of that opening, as wide as it. `CLEARANCE` sets the depth.

| Shape | Activity space | Where | Typical trays |
|---|---:|---|---|
| `QUADRANT` | 700×700mm | in front of the curved door, turned to face it | 800×800, 900×900, 1000×1000; offset 1000×800, 1200×800, 1200×900 |
| `PENTAGON` | 700×700mm | in front of the diagonal door, turned to face it | 800×800, 900×900, 1000×1000; offset 1200×900 |
| `CORNER` | 700×700mm | in front of the outer corner, where the two sliding doors meet, turned to face it | 760×760, 800×800, 900×900, 1000×1000 |
| `WALK_IN` | opening × 700mm | in front of the open entry beside the screen, exactly as wide as it: a third of the tray's `WIDTH`, never under 500mm | 1200×800, 1400×900, 1600×900, 1700×800 |

### Corner baths

| Setting | Value | Why |
|---|---:|---|
| Symmetric corner bath | `DEPTH` = `WIDTH` | 1200–1500mm along each wall, often 1300mm (Carron) or 1400mm (BetteArco, Villeroy & Boch) |
| Offset corner bath | `DEPTH` written | about 1500×1000mm, left- or right-handed |
| Where the front leaves the walls | 30% of the shorter side for `QUADRANT`, 45% for `PENTAGON` | PlanDL's own proportions: makers' fronts vary |
| Activity space | 700×700mm | PlanDL's own rule: the bath's 700mm, as wide as a corner shower's |

### Round and oval tables

`TABLE ... SHAPE=ROUND` is a circle `WIDTH` across; its `DEPTH` is its `WIDTH`. `SHAPE=OVAL` is a stadium `WIDTH` long and `DEPTH` deep (1000mm unless written): two semicircles `DEPTH` across joined by straight sides along the wall, so `WIDTH` must be longer than `DEPTH`. Chairs are spaced round the edge, one per 650mm of it, the same spacing as along a rectangular table; an oval always seats an even number. The clearance is a ring round the top: 1100mm beside the sides with chairs, 700mm beside the others, or none where a wall is nearer than that.

| Shape | Size | Seats |
|---|---|---:|
| `ROUND` | 900mm | 4 |
| `ROUND` | 1000mm | 4 |
| `ROUND` | 1200mm | 5 |
| `ROUND` | 1350mm | 6 |
| `ROUND` | 1500mm | 7 |
| `OVAL` | 1600×900mm | 6 |
| `OVAL` | 1800×1000mm | 6 |
| `OVAL` | 2000×1100mm | 8 |
| `OVAL` | 2400×1100mm | 8 |

### Cooktops and worktops

A [`SINK` or `COOKTOP` inside a `CABINET` or an `ISLAND`](../language/#sinks-and-cooktops-in-a-worktop) is set into its worktop.

| Setting | Value | Why |
|---|---:|---|
| Cooktop glass | `WIDTH` − 10mm by 520mm | a 60cm cooktop is 590×520mm (Franke) |
| Worktop beside a cooktop | 300mm on one side, 380mm on the other | NKBA asks 12in and 15in (`COOKTOP_NO_LANDING`) |
| Worktop behind a cooktop on an island | 230mm | NKBA asks 9in (`COOKTOP_NO_LANDING`) |
| Under a window that opens | never | the NKBA guidelines rule it out (`COOKTOP_UNDER_WINDOW`) |

### Kitchen wall units and hoods

A `WALL_CABINET` is a run of kitchen wall units and a `HOOD` a chimney cooker hood. They hang on the wall, so neither takes floor or keeps a clearance: they hang over the base units and the hob below them, whose work aisle serves them. They overlap only tall furniture under them and each other, and `plandl check` keeps them out of a door's landing and off a window on their wall.

| Setting | Value | Why |
|---|---:|---|
| Wall unit depth | 350mm | wall units are 300–350mm deep; US wall cabinets are 12in (305mm), European ones 320–370mm with their doors (IKEA METOD 370mm) |
| Wall unit underside | 1450mm | 550mm over the 900mm worktop: European kitchen makers hang them 500–600mm over it, the NKBA asks at least 15in (380mm) |
| Wall unit height | 720mm | to 2170mm: UK standard wall units are 720mm tall, IKEA METOD 800mm |
| Hood width | 600–900mm | at least as wide as the hob (`HOOD_NOT_OVER_OVEN`); 600, 700 and 900mm are standard |
| Hood depth | 500mm | a chimney hood's canopy is 450–500mm deep |
| Hood underside | 1550mm | 650mm over the hob: hood makers ask 650–750mm over a gas hob and 550–650mm over an electric or induction one; the NKBA 24–30in (610–760mm) |

### Mirrors

A [`MIRROR`](../language/#mirrors) hangs flat on the wall, so it takes no floor and keeps no clearance. It overlaps only tall furniture and other pieces on the wall, except a full-length one, which comes down almost to the floor, and `plandl check` keeps every mirror off a window and a doorway on its wall.

| Setting | Value | Why |
|---|---:|---|
| Depth | 25mm | 4–6mm glass on a backing, 20–30mm deep in its frame |
| Glass, over a basin | 1150–1950mm | its bottom 1.1–1.2m up, over a 900mm basin, and its middle at about eye height (1.5–1.6m), so it shows the face of a tall adult and of a child |
| Glass, full length (`TALL=TRUE`) | 300–2000mm | a full-length mirror is 1.5–1.8m tall, hung 250–350mm off the floor, so it shows a standing person head to foot |
| Width | 400–1200mm | about the basin's width over a basin; 400–600mm at full length |

### Squat toilets

A [`TOILET TYPE=SQUAT`](../language/#toilets) is a squat pan, the Asian or Turkish toilet: set flush in the floor or on a low tiled step, its hooded end toward the wall, with a ridged footrest on each side and a flush cistern or valve high on the wall behind it. It is the `TOILET` a `WC` needs, like a seated one.

| Setting | Value | Why |
|---|---:|---|
| Width | 400–450mm | India's IS 2556-3 makes Orissa pans 580 × 440mm and 630 × 450mm; Cera's pans run from 510 × 400mm to 580 × 440mm; Roca's and SWISH's oriental pans are 600 × 450mm |
| Depth | 700mm | the pan, 530–630mm long, drawn 600mm on a 700mm `DEPTH`, with the drain and the flush pipe behind it: the same 700mm from the wall as a seated toilet |
| Clearance | 500mm, 800mm wide | squatting takes knees and elbows out beside the pan and heels past its open end, so the floor is clear 800mm wide, centred on the pan, from the wall to 500mm in front of it: 1.2m deep in all |
| Cistern | 1500–1850mm up | a high-level cistern on the wall over the pan, 160mm deep, its pipe down the wall and into the hood |

A 450mm pan therefore stands at least 175mm from a side wall; `plandl check` gives the `OFFSET` that centres it when a wall cuts its room off (`CLEARANCE_INTO_WALL`).

### Bidets

A [`BIDET`](../language/#bidets) stands on its own foot, or hangs on the wall clear of the floor with `TYPE=WALL_HUNG`. Makers' sheets agree closely:

| Floor-standing bidet | Width × depth | Rim above the floor | Foot, width × depth |
|---|---:|---:|---:|
| Ideal Standard Tesi T350101 | 360 × 550mm | 400mm | 230 × 425mm |
| Duravit D-Code 272310 | 370 × 570mm | | |
| Laufen PRO 832951 | 360 × 580mm | 400mm | |
| Roca Laura 355394 | 355 × 530mm, 40mm off its wall | 385mm | 210 × 310mm |
| Duravit DuraStyle 228310 | 370 × 630mm | 400mm | 235 × 455mm |
| **PlanDL** | **360 × 570mm** | **400mm** | **230 × 430mm** |

Some stand well away from the wall: Kohler's Memoirs K-4886 is 387 × 649mm and its back is 152mm off it, so write `DEPTH=800mm` for that one.

| Wall-hung bidet | Width × depth, from the finished wall it hangs on | Rim above the floor | Underside above the floor |
|---|---:|---:|---:|
| Duravit 2230150000 | 360 × 540mm | 400mm | 80mm |
| Ideal Standard Tesi T350401 | 360 × 530mm | 400mm | 100mm |
| Laufen PRO X H830860 | 360 × 540mm | 430mm | 145mm |
| Roca Meridian A357745000 | 360 × 540mm | 420mm | |
| Roca The Gap 357475 | 350 × 540mm | 400mm | |
| **PlanDL** | **360 × 540mm** | **400mm** | **100mm** |

A wall-hung toilet stands out from its wall on a box, which holds its cistern, its flush button and the steel frame that carries it. A bidet needs no box, but `BOXED=TRUE` hangs it on one to line it up with the toilet:

| Frame | Width | Height | Depth |
|---|---:|---:|---:|
| Geberit Duofix for a bidet, 111.524 and 111.545 | 500mm | 820 and 1120mm | 100mm |
| Grohe Rapid SL for a bidet, 38553 | 500mm | 1130mm | 131mm |
| Geberit Duofix for a toilet, with its cistern, 111.383 | 500mm | 1120mm | 120mm, the waste bend up to 135mm |
| **PlanDL's `BOXED=TRUE`, with about 20mm of boards and tiles on the frame** | **540mm** | **840mm** | **150mm** |

The box is as high as a low frame's, so it fits under a window. `DEPTH` counts the box and the bidet: 150 + 540 = 690mm. Compact bidets reach 480mm out, so a boxed one under 630mm is `BIDET_TOO_SHALLOW`. A wall-hung toilet's pan reaches 540mm (Duravit DuraStyle 255109), so with its box it takes about 690mm too, which a `TOILET`'s 700mm covers.

Both kinds are used alike, and the codes ask the same for either, so they keep the same floor clear:

| Setting | Value | Why |
|---|---:|---|
| Clear beside it | 800mm, centred on it | its user sits astride it, so the room is measured from its centreline: 400mm each side. US code asks at least 15in (381mm) from there to any fixture or wall (IRC R307.1, P2705.1), the NKBA recommends 18in (457mm) |
| Clear in front | 600mm | US code asks 21in (533mm), the NKBA recommends 30in (762mm); the same as a toilet's |
| Beside a toilet | the two spaces may overlap | clear spaces at bathroom fixtures may (ICC A117.1, 305.3), but neither fixture stands in the other's |

A 360mm bidet therefore stands at least 220mm from a side wall, and from the toilet, basin or bath beside it.

### Sliding and pocket doors

| Setting | Value | Why |
|---|---:|---|
| Leaf | as wide as `WIDTH`, half for a pair | it laps the 50mm frame on each side when shut; makers of wall-hung sliding doors ask 2 in (50mm) a side |
| Free wall beside the opening | as long as the leaf | the track is twice the door's width (`SLIDING_DOOR_NO_WALL`) |
| Room off the wall's face, `SLIDING` | 60mm | 20mm past the casing, and a 40mm leaf (`SLIDING_DOOR_BLOCKED`) |
| Wall, `POCKET` | at least 100mm | Eclisse's pocket kits finish a wall 100–125mm thick, 150mm for leaves over about 1.0–1.3m wide (`POCKET_WALL_TOO_THIN`) |
| Bearing and outer walls, `POCKET` | never | the lintel would span the opening and the pocket, twice the door: possible in a bearing wall with an engineer's header, so a plan should not assume it (`POCKET_IN_BEARING_WALL`) |
| Pipes and screws in a `POCKET`'s wall | none | only a thin skin of board is left on each side of the leaf: pipes can't pass, and screws long enough for a wall cabinet would reach the leaf (`POCKET_WALL_FIXTURE`). A towel bar or a mirror is light enough |

### Carports and cars

A `CAR` is a typical family car seen from above: 1.8 m across without its mirrors and 4.7 m long, the size of a VW Golf (4.28 × 1.79 m), a Toyota RAV4 (4.60 × 1.86 m), or a Skoda Octavia (4.69 × 1.83 m). Write `WIDTH` and, for a smaller or larger car, `DEPTH`. It keeps 700 mm beside each long side where its doors open, which is the middle of the side, from just behind the front wheel arch to just ahead of the rear one: 27% of its length behind the nose to 73%, so 1.27 m to 3.43 m on a 4.7 m car, a front door about 1.1 m long and a rear one about 1.0 m. Car door guidance asks 600–900 mm beside them; a 1.1 m front door stands 700 mm out at about 40°, its first or second stop. It also keeps 700 mm across its nose so you can walk round it. A carport's corner posts may stand by its bonnet and its tail, but not beside its doors. In the [3D view](../3d-view/) the car's doors stand over that stretch and open to it: click any of their handles and all four swing open, each one's back edge out to the clearance's depth, so the open doors show the floor the clearance keeps.

A `TERRACE ... TYPE=CARPORT` for one car should be at least 3.0 × 5.5 m inside, measured on its [ground](../language/#a-terraces-ground): 350 mm past its grid lines on its open edges with the default walls, and up to the house wall's outer face. US carport guidance gives 10 × 18 ft (3.05 × 5.5 m) as the least for one car and 3 × 6 m as usual. A garage, closed at both sides, needs more: the UK's *Manual for Streets* (DfT, 2007) asks 3.0 × 6.0 m inside, and a `ROOM ... TYPE=GARAGE` asks 3.2 × 6.0 m (see [below](#saunas-pools-and-garages)). Its roof stands on posts along its open edges, where no wall of the building carries it:

| Setting | Value | Why |
|---|---:|---|
| Least inside size | 3.0 × 5.5m | one 1.8m car with room to open its doors, and 4.7m long with room to walk round its nose (`CARPORT_TOO_SMALL`) |
| Way in | 2400mm | clear between posts on an edge to the outside: a 2.4m parking bay; single garage doors are 2.25–2.4m (`CARPORT_NO_ENTRY`) |
| Post | 120mm square | inside the carport, flush with the edges of its ground: a timber post, a steel one is about 100mm |
| Post spacing | 6000mm at most | a post at each end of an open edge, and more between on longer edges: a single carport up to 6m long stands on four corner posts; an edge with a `COLUMN` on it rests on its columns instead |

### Covered terraces

A [`ROOF OVER=`](../language/#covered-terraces) line covers a terrace with a roof on posts. What it leaves out takes these values; the heights are fixed, for the [3D view](../3d-view/) only. A terrace under the house's own roof ([`ROOF COVERS`](../language/#under-the-houses-roof)) has that roof's [type, pitch and overhang](#roofs) and the same posts, as tall as the storey.

| Setting | Default | Why |
|---|---:|---|
| `TYPE` | `SHED` | a lean-to, the usual veranda or patio cover: one slope fixed to the house wall and falling away from it, so rain runs off the open edge, not against the house |
| `PITCH`, `TYPE=SHED` | 10° | metal and polycarbonate veranda sheets ask at least 5°, interlocking tiles about 15°: 10° drains well under a sheet and keeps a lean-to low enough to fit under a single storey's eaves |
| `PITCH`, `HIP` or `GABLE` | 35° | as the house's roof |
| `OVERHANG` | 300mm | the eaves stand clear of the posts and columns, as the house's do of its walls; less than the house's 400mm, because low eaves come lower the further out they reach. 0 for `TYPE=FLAT`, as a carport's, and for a terrace that meets another covered terrace or a carport; write 0 to 1m to set it |
| `DOWN` | away from the house | opposite the side where most of the terrace meets the house wall; `BOTTOM` for a free-standing terrace |
| Post | 120mm square | as a carport's: a timber post, inside the ground and flush with its edges |
| Post spacing | 4500mm at most | a post at each end of an open edge and more between: a timber veranda beam spans about 3–4.5m, less than a carport's; an edge with a `COLUMN` on it rests on its columns instead |
| Eaves | 2400mm | over the posts, at the edge of the ground: the height of a carport's roof and of a usual patio cover (8 ft), well over the 2.1m door heads |
| Under the house's eaves | 50mm | a lean-to's top stays below the underside of the house's eaves, so the house roof laps over it |
| Under the sills above | 150mm | where the storey above stands over the wall the lean-to meets, it stays below that storey's window sills (900mm up) |
| Lowest eaves | 2100mm | to fit, a lean-to's eaves come down to the height of a door, and then its slope flattens, to 5° and below |
| Covering | sheet below 15°, tiles from 15° | the pitch tiles need |
| Thickness | 150mm | as a carport's roof, square to the slope |

### Saunas, pools, and garages

A sauna seats one person per 600 mm of `BENCH`. Its benches step down from the wall in two tiers, often three. The upper bench is 500–600 mm deep (Harvia makes them 500 or 600 mm, and 600–900 mm is room to lie on), its top about 1–1.1 m up, with the ceiling at most 1.2 m above it (Harvia). The lower bench is 400–500 mm deep ([Harvia](https://harvia.com/en/products/SASS004/bench-model-solar) from 400 mm), or about 350 mm (14 in) where space is tight ([Haven of Heat](https://havenofheat.com/blogs/sauna-guides/sauna-ceiling-bench-height-finnish-expert-tips), [Sauna Builder Toolkit](https://sauna-builder-toolkit.vercel.app/blog/sauna-bench-height)), about 410–460 mm lower: bathers on the upper bench put their feet on it, and climb up from it. PlanDL draws the upper bench 1000 mm up and the lower one 550 mm, and with `TIERS=3` the tiers at 1150, 700 and a 250 mm footstep; a sauna `BENCH` is 1050 mm deep, the lower bench taking 450 mm and the upper the rest. A shallower bench keeps 500 mm for the upper bench, and the tiers in front give way down to 350 mm each, so two tiers take at least 850 mm and three 1200 mm (`BENCH_TOO_SHALLOW`). The `HEATER` keeps its safety distance free in front, where no bench may stand. Heater manuals give it model by model, from 50 mm (Saunum Spa Session) to 870 mm (Helo Himalaya); PlanDL keeps 500 mm, so write your heater's figure with `CLEARANCE`. The smallest home saunas, for two, are about 1.2 × 1.5 m. The door opens outward, and bathers shower next door.

A `POOL` keeps a deck clear round the water, so nobody walks or lies at its very edge. US public-pool codes ask a continuous deck at least 4 ft (1.2 m) wide (for example Idaho 16.02.14, Massachusetts 105 CMR 435.13, Oklahoma 310:315-7-6), and a home pool keeps as much where people walk.

One car in a `GARAGE` needs the car and room to open its doors on both sides. The UK's *Manual for Streets* (DfT, 2007) asks at least 3.0 × 6.0 m inside; PlanDL asks 3.2 m wide, so a 1.8 m `CAR` keeps its 700 mm on each side. Garage doors come 2.4 m wide for one car and 4.8 m for two, 2.1 m high, the usual sizes in Australia and New Zealand; US doors are 8–9 ft (2.44–2.74 m) and 16 ft (4.88 m).

| Setting | Value | Why |
|---|---:|---|
| Sauna | 1.8 m², 1.2 m wide | two on a 1.2 m bench beside the heater (`ROOM_TOO_SMALL`) |
| Heater safety distance | 500mm | in front of the heater, free of benches; manuals ask 50–870mm (`CLEARANCE_BLOCKED`) |
| Pool deck | 1200mm | on the front, at both ends and round the front corners (`CLEARANCE_BLOCKED`, `CLEARANCE_INTO_WALL`) |
| Pool steps | 3 × 300mm | `STEPS=START` or `END`: three treads across that end, drawn on the water |
| Garage | 3.2 × 6.0m | one 1.8m car with 700mm beside each side and room to walk round it (`ROOM_TOO_SMALL`) |
| Garage door | 2400mm | the least for one car; 4800mm for two (`GARAGE_DOOR_TOO_NARROW`) |
| Garage door height | 2100mm | drawn: a sectional door lies open under the ceiling 2.1 m back from the wall, a tilt door two thirds of that with a third outside, and a roller door rolls into a 300 mm drum |

### Gardens

| Rule | Size | Check |
|---|---|---|
| `WALKWAY` width | at least 900 mm | `WALKWAY_TOO_NARROW` |
| `GATE` for a car, in line with a garage door or carport | at least 3000 mm | `PLOT_NO_DRIVEWAY` |
| Fence posts | every 2400 mm | drawn only |
| Tree trunk | 400 mm square | `FURNITURE_OVERLAP`, `WALKWAY_BLOCKED` |
| Barbecue clearance | 600 mm on every side | `CLEARANCE_BLOCKED`, `CLEARANCE_INTO_WALL` |

A `WALKWAY` is at least 900 mm wide: the UK's Approved Document M asks 900 mm clear on an approach route to a dwelling, and the US ADA 36 in (915 mm) for an accessible route. A gate a car drives through is at least 3 m wide; gate makers ask 10–12 ft (3.0–3.7 m) clear for one car. A gate is drawn with one leaf up to 1.5 m and two above.

A `BARBECUE` keeps anything that burns 600 mm away on every side: Weber's grill manuals ask that no combustible material be within 24 in (610 mm) of the grill. A house wall counts: on a terrace against the house, `PADDING` counts from the wall's outer face, so a barbecue backed onto the house needs `PADDING=600mm`. The US fire codes (IFC 308.1.4, NFPA 1) keep charcoal and other open-flame cooking 10 ft (3 m) from combustible construction, except at one- and two-family houses; write `CLEARANCE=3m` at a block of flats.

A `TREE` is drawn as its crown, `WIDTH` across. Only its trunk, 400 mm square at the middle, stands on the ground and is checked against other furniture. Roots reach about as far as a tree is tall: on shrinkable clay soils, NHBC Standards 4.2 sets the foundations of a house by each tree's mature height and its distance, deeper within about 1.25 times the height of a thirsty tree (oak, poplar, willow). PlanDL does not check this, so keep big trees well away from the house.

| Setting | Value | Why |
|---|---:|---|
| Barbecue clearance | 600mm | on every side, from anything that burns (`CLEARANCE_BLOCKED`, `CLEARANCE_INTO_WALL`) |
| Tree trunk | 400mm square | at the middle of the crown; furniture may not stand on it (`FURNITURE_OVERLAP`) |

### Basements

| Setting | Value | Why |
|---|---:|---|
| Window well, out from the wall | 1000mm | from the wall's outer face to the well's retaining wall |
| Window well, past the window | 200mm | on each side |
| Window well, deepest | 2000mm | from the ground to its floor (`WINDOW_WELL_TOO_DEEP`) |
| Basement window sill | 1100mm | the well's floor; a `TALL=TRUE` window's well goes to the floor |
| Retaining wall | 100mm | round three sides of a well, 100mm above the ground |

A window well's floor is at the window's sill, so the whole glass sees the sky. The IRC (R310.2) asks an escape window in a basement bedroom to have its sill at most 44 in (1118 mm) up, and a well at least 36 in (914 mm) out from the wall and 9 sq ft (0.84 m²) in area, with a ladder when it is over 44 in deep; makers' light wells (Lichtschächte, DIN 4095) reach 400–1000 mm out and about 1.5–2 m down. Only the storey just below the ground storey can have windows.

`WINDOW ... CURTAINS=TRUE` adds curtains 150mm deep that run 200mm past each side of the window.

Use `plandl defaults --json` for the machine-readable wall defaults. A generated copy is also available at [defaults.json](../../defaults.json).
