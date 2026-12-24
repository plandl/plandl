---
title: Defaults
seoTitle: "Wall thickness, furniture and height defaults"
description: "PlanDL defaults: wall thicknesses a plan may override, and the roof, height, furniture depth and clearance defaults of the checks and 3D view."
weight: 7
---

A plan's `"default"` overrides wall thicknesses for the whole building, on every storey. Values are lengths and must be greater than zero. Any omitted setting keeps its built-in value.

| Setting | Default | Purpose |
|---|---:|---|
| `inner_thickness` | 100mm | Non-bearing inner walls and the inside portion of non-bearing outer walls |
| `bearing_thickness` | 250mm | Bearing inner walls and the inside portion of bearing outer walls |
| `outer_thickness` | 400mm | Total outer wall thickness |

An outer wall's outer part, `outer_thickness` less half `inner_thickness` (half `bearing_thickness` on a [`bearing`](../language/#wall-defaults-and-bearing-lines) line), stands outside its grid line: 350 mm with these defaults, 275 mm on a bearing line. A terrace's edge to the open lies as far past its grid line, flush with the outer faces (see [A terrace's ground](../language/#a-terraces-ground)).

```json
"default":{"inner_thickness":120,"bearing_thickness":300,"outer_thickness":450}
```

A plan has one `"default"`, beside its `"grid"`. Walls never get thinner from inner to bearing to outer: `inner_thickness` ≤ `bearing_thickness` ≤ `outer_thickness`, counting the built-in values of any setting left out. So a plan with outer walls thinner than 250mm also sets `bearing_thickness`, even if it has no bearing lines.

### Columns

| Setting | Default | Why |
|---|---:|---|
| `column` `width` | 250mm | the least EN 1992-1-2's table gives a reinforced concrete column for 60 minutes of fire at a usual load, and as thick as the default bearing wall, so it stands flush in an inner one |
| `column` `depth` | `width` | square; `"shape":"round"` has no `depth` |

In an outer wall and on the open side of a terrace, a column's outer face [lines up with the outer wall's](../language/#columns), whatever its size. Several storeys usually take 300–400mm columns, and steel ones are 100–200mm. A structural engineer sizes the real one.

### Partitions

| Setting | Default | Why |
|---|---:|---|
| Solid | `inner_thickness`, 100mm | built as the inner walls are |
| `"type":"glass"` | 10mm | shower screens are 8–10mm toughened glass, 2000mm high |
| `"type":"slats"` | 40mm | screens are usually 40×40mm battens, drawn 40mm apart |
| `height` | to the ceiling | a low one, up to 1200mm, may stand in front of a window that is not `tall` |
| Way past one | 600mm | one person walks through (Neufert) |

The thickness is the one of `width` and `depth` that a [partition](../language/#partitions) leaves out.

## Heights

A plan states one height: each `storey`'s floor-to-floor `height`. The [3D view](../3d-view/) and the [sunlight](../sunlight/) use the fixed heights below for everything else. They are not part of the language: nothing in a plan sets them, and `plandl check` uses none of them but the stair's. All are measured up from the storey's finished floor.

| Height | Value | What it is |
|---|---:|---|
| Storey | 3000mm | Floor-to-floor height of a `storey` without `height`, and of a plan without `storey` |
| Under a stair | 300mm | From the line through a stair's nosings, or a landing's top, down to its underside. `plandl check` uses this one, for a room [under a stair](../language/#under-a-stair) |
| Floor slab | 250mm | The floor structure at the bottom of each storey, inside its `height`: a 3m storey has a 2.75m ceiling |
| Terrace floor over a stair | 400mm | The floor of a terrace that reaches [over a stair's first steps](../language/#over-the-first-steps): the slab and about 150mm of insulation. `plandl check` uses it for the headroom there; the 3D view draws 250mm |
| Door head | 2100mm | Top of a `door` |
| Opening head | 2100mm | Top of a doorless `opening` between rooms; one onto a `stair` or a `void` [reaches the ceiling](../language/#openings-onto-stairs-and-voids) |
| Window sill | 900mm | Bottom of a `window`'s glass; a `"tall":true` window's glass reaches the floor |
| Basement window sill | 1100mm | Bottom of a `window`'s glass in a [basement](../language/#basements-and-window-wells), where its well's floor is |
| Window head | 2100mm | Top of a `window`'s glass, level with the door heads; a `"tall":"ceiling"` window's glass reaches the ceiling |
| Balcony guard | 1000mm | On the open edges of a `terrace` above the first storey, and across a tall window or a door above it with no floor outside; also the railing across an `opening` [onto a `void` or a stairwell](../language/#openings-onto-stairs-and-voids) |
| Stair railing | 900mm | Along a stair's steps, above the line through their nosings, where an `opening` [takes the wall beside them away](../language/#under-a-stair), and beside a `void` on [the floor the stair leaves free](../language/#the-floor-a-stair-leaves-free) |
| Slatted screen | 1800mm | A `railing` with `"type":"slats"`; the other types stand as high as a balcony guard ([steps and railings](#outside-steps-and-railings)) |
| Wall on a terrace | 2000mm | A [`partition` on a terrace](../language/#walls-on-a-terrace) open to the sky, without `height`; under a roof or a storey it reaches up to that |
| Carport | 2400mm | Underside of a carport's roof, which is 150mm thick |
| Covered terrace | 2400mm | Eaves of the roof over a terrace (a `roof` with `over`), 150mm thick; a lean-to's come down to 2100mm to stay under the house's eaves ([below](#covered-terraces)) |
| Fence | 1200mm | Top of a `plot`'s fence, board or open (a `fence` with `"type":"open"`), on posts 100mm taller |

In a storey too low for them, the heads come down to the ceiling, and a window keeps at least 300mm of glass.

Furniture is shown up to its type's standard height, the top of a worktop, a seat back or a mattress; only a bed's headboard and a TV on its stand rise above it:

| Height | Kinds |
|---:|---|
| 0 | `pool`: the water lies 150mm below the deck round it |
| 350mm | `lounger` |
| 20mm | `toilet` with `"type":"squat"`: the pan's rim, set in the floor; its flush cistern hangs on the wall from 1500mm to 1850mm up |
| 400mm | `toilet` (the seat), `bidet` (the rim; a `"type":"wall_hung"` one has its underside 100mm off the floor) |
| 420mm | `table` with `"type":"coffee"`, a [coffee table](#coffee-tables) |
| 450mm | `bench` (the seat; one in a sauna is higher, below), `shoe_bench` (the seat), and the bench at the foot of a bed |
| 500mm | `tv_stand` |
| 550mm | `bed`, `bathtub`, and a bed's nightstands |
| 700mm | `heater` |
| 750mm | `desk`, `table`; on a `desk` with `"type":"vanity"`, a [vanity desk](#vanity-desks), the mirror stands from 900mm to 1450mm up |
| 850mm | `cot` (the top of its sides), `sofa`, `armchair`, `washer`, `dishwasher` |
| 900mm | `cabinet`, `sink`, `oven`, `cooktop`, `island`; a single `bench` in a sauna (`"tiers":1`) |
| 1000mm | `bench` in a sauna: the upper bench of two tiers, the lower one 550mm; with `"tiers":3` 1150, 700 and 250mm |
| 1000mm | `bush`, round |
| 1000mm | `planter`: a box 450mm high, and its plants |
| 1100mm | `barbecue`, its lid shut |
| 1080mm | `plant` 600mm across, `leafy`; by its `type` and `width` (see [below](#indoor-plants-and-flowers)) |
| 1700mm | `hooks`: a board on the wall with the hooks 1600mm up and coats hanging to 900mm; the floor under them is free |
| 1700mm | `hood`: a chimney cooker hood, its canopy from 1550mm up (650mm over the hob), its chimney on up to the ceiling |
| 1850mm | `car`: a large SUV |
| 1850mm | `fridge` |
| 1950mm | `mirror`: its glass from 1150mm up, over a basin; a full-length one (`"tall":true`) from 300mm to 2000mm |
| 2000mm | `shower` (a 100mm tray under a glass enclosure) |
| 2100mm | `wardrobe` |
| 2170mm | `wall_cabinet`: kitchen wall units 720mm tall, hung from 1450mm up (550mm over the worktop); the worktop under them is free |
| 4000mm | `tree` with `"type":"fruit"`: a low crown from 1600mm up |
| 6000mm | `tree`: a round crown from 2200mm up, on its 400mm trunk |
| 7000mm | `tree` with `"type":"palm"`: fronds from 5200mm up |
| 8000mm | `tree` with `"type":"birch"`: a light crown from 2800mm up |
| 9000mm | `tree` with `"type":"conifer"`: a cone from 1000mm up |

## Roofs

A storey's [`roof`](../language/#roofs) sets its roof type, pitch and overhang. What it leaves out, and a storey without one, takes these values; the last three are fixed, for the [3D view](../3d-view/) only.

| Setting | Default | What it is |
| --- | --- | --- |
| `type` | `hip` | Slopes up from every eave |
| `pitch` | 35° | The slope of a `hip` or `gable` roof; 5° to 60° |
| `pitch`, `"type":"shed"` | 10° | The slope of a shed roof |
| `overhang` | 400mm | How far the eaves stand out past the outer walls; 0 to 1m. A `flat` roof has none |
| `down` | `bottom` | The side a `shed` roof falls towards |
| `gables` | none | With `"type":"gable"`, the short ends of each wing are gables |
| `covers` | none | The terraces the roof [carries on over](../language/#under-the-houses-roof); without it a roof covers rooms, stairs and voids only |
| Roof thickness | 250mm | Rafters, battens and tiles, square to the slope; the fascia along the eaves is as deep |
| Parapet | 300mm | Height of a `flat` roof's parapet above the top of the storey below it |
| Parapet width | 200mm | Thickness of that parapet, over the outer walls |

## Furniture depths

Each kind of furniture has a standard depth, used when `depth` is omitted. `plandl infer` writes the depth it used in the piece's `"inferred"`.

| Kind | Standard depth | Typical width along the wall |
|---|---:|---|
| `bed` | 2000mm | 900mm single, 1400–1800mm double, plus 450mm for each nightstand (`"nightstands":"start"`, `end` or `both`; a nightstand is 400mm deep); `"foot_bench":true` adds 400mm at its foot (see [below](#benches-at-the-foot-of-a-bed)) |
| `cot` | 700mm | 1250mm, a long side on its wall; end-on 700mm with `"depth":1250`; a cot bed 1450 × 760mm (see [below](#cots)) |
| `desk` | 600mm | 1200–1600mm; `width` × `depth` is the desktop, and a chair is drawn in front of it, so keep about 600mm clear there |
| `desk` with `"type":"vanity"` | 450mm | 800–1200mm, with an oval mirror 400mm wide on it (see [below](#vanity-desks)) |
| `cabinet` | 600mm | any; kitchen base units 600mm each |
| `wall_cabinet` | 350mm | any; wall units 300–1000mm each, usually 600mm, in a run over the base units; 300–350mm deep (US wall cabinets 12in, 305mm; IKEA METOD 370mm with doors) |
| `sink` | 600mm | 600–1000mm |
| `fridge` | 600mm | 600–700mm |
| `oven` | 600mm | 600mm |
| `cooktop` | 600mm | 600mm, 750–900mm with five zones, 300mm with two; set into a `cabinet` or an `island`, or a unit of its own |
| `hood` | 500mm | 600–900mm (600, 700 and 900mm hoods are standard); at least as wide as the `oven` (hob) or `cooktop` under it; a chimney hood is 450–500mm deep |
| `mirror` | 25mm | 400–1200mm; over a basin about as wide as the basin, 500–900mm, and 800mm tall; `"tall":true` a full-length mirror 400–600mm wide and 1700mm tall; 20–30mm deep with its frame |
| `sofa` | 900mm | 1800–2600mm; a `corner` or `chaise` sofa 2400–3000mm, its deeper end reaching `return` from the wall (1700mm for a corner, 1600mm for a chaise) |
| `armchair` | 850mm | 800–950mm |
| `tv_stand` | 450mm | 1200–2000mm; a low cabinet with the screen standing at its back, about 200mm wider than the screen |
| `table` | 900mm | 1200–1800mm; `width` × `depth` is the tabletop, and chairs are drawn around it: one per 650mm on the front and back, and one at each end of a table 700mm or more deep; `"chairs":["front","start","end"]` lists the sides yourself; `"shape":"round"` 900–1500mm across, `"shape":"oval"` 1600–2400mm long (see [below](#round-and-oval-tables)) |
| `table` with `"type":"coffee"` | 600mm | 900–1400mm; `"shape":"round"` 700–1000mm across, `"shape":"oval"` 1100–1800mm long (see [below](#coffee-tables)) |
| `island` | 900mm | 1200–2000mm; with `stools`, 600mm of `width` a stool, and the worktop overhangs the base 300mm on that side |
| `toilet` | 700mm | 400–600mm; `"type":"squat"` a squat pan 400–450mm wide and 530–630mm long, set about 100mm off its wall (see [below](#squat-toilets)) |
| `bidet` | 570mm; 540mm with `"type":"wall_hung"`, 690mm with `"boxed":true` too | 350–370mm (see [below](#bidets)) |
| `shower` | 900mm | 800–1000mm; a `quadrant`, `pentagon` or `corner` tray 800×800 to 1000×1000 (write `depth` for an offset one, such as 1200×800), a `walk_in` tray 1200–1700mm |
| `bathtub` | 800mm; a corner bath as `width` | 1500–1800mm; a `quadrant` or `pentagon` corner bath 1200–1500mm, or offset about 1500×1000mm with `depth` written |
| `wardrobe` | 700mm | 1000–2400mm; never less than 600mm deep, or 450mm in a `storage` room, where the rail is open |
| `hooks` | 100mm | 600–1200mm, a hook about every 150mm; a row of coat hooks on a board, the hooks 1.6m up (guides ask 60–66in, 1.5–1.7m), so `depth` is only the board and hooks; a `shoe_bench` or `bench` may stand under them |
| `shoe_bench` | 350mm | 600–1200mm, 600mm a person; a seat 450–500mm high over open shoe shelves, 300–400mm deep (IKEA TJUSIG is 1080 × 340mm, 500mm high, for 8 pairs) |
| `washer` | 600mm | 600mm |
| `dishwasher` | 600mm | 450–600mm |
| `lounger` | 1900mm | 650–750mm; a sun lounger for a terrace or the garden |
| `car` | 5000mm | 2000mm across a large SUV, 1800mm a family car, 1700mm a small one, mirrors not counted; it parks nose to its wall, so `depth` is its length: 5000mm a large SUV, 4700mm family, 4200mm small (see [below](#carports-and-cars)) |
| `bench` | 600mm | 600mm a person; in a `sauna` two tiers by default (`tiers`), 1050mm deep: an upper bench 600mm deep (500–600mm, 600–900mm to lie on) and a lower one 450mm in front of it; 1450mm with `"tiers":3`, a 400mm footstep in front |
| `heater` | 450mm | 400–500mm; a sauna heater (stove), only in a `sauna` |
| `pool` | 4000mm | the water: 6000–10000mm long, 3000–5000mm `depth`; a plunge pool 2000–3000mm (see [below](#saunas-pools-and-garages)) |
| `tree` | = `width` | the crown across, by `type`: `deciduous` 3000–5000mm a small garden tree (rowan, crab apple), 6000–10000mm a large one (oak, maple); `conifer` 2500–4000mm; `birch` 3000–4000mm; `fruit` 2500–4000mm; `palm` 3000–5000mm; round, so no `depth` |
| `bush` | = `width` | 500–1500mm across, any `type`; a hedge is a row of them; round, so no `depth` |
| `flowers` | 1000mm | any; a flower bed or border, 600–1500mm deep, on the [plot](#gardens) or a [garden terrace](../language/#a-terrace-that-is-a-garden) |
| `plant` | = `width` | across its leaves, by `type`: `leafy` 500–900mm, `palm` 800–1200mm, `upright` 300–500mm, `flowering` 300–500mm; round, so no `depth` (see [below](#indoor-plants-and-flowers)) |
| `planter` | 300mm | 750–1200mm; a longer one is a row of boxes |
| `barbecue` | 600mm | 600mm a kettle grill, 1200–1500mm a gas grill with its side shelves (see [below](#gardens)) |

## Clearances

Each kind keeps a [clearance](../language/#clearances): floor no other furniture may take. Where two sides that meet at a corner both have one, the corner is clear too. `clearance` on the object overrides the depth. The values follow common ergonomic guidance (Neufert's *Architects' Data*, the NKBA kitchen and bath planning guidelines, and BS 6465 activity spaces), rounded to plan in.

| Kind | Clearance | Where |
|---|---:|---|
| `bed` | 600mm | at the foot and on both sides of a double bed (`width` 1300mm or more), with both foot corners; 1200mm of each side free is enough, and a wall may stand 450mm from it, the least to edge past; a single bed only on its freer side, where 800mm of the length free is enough, and nothing at its foot; with a `foot_bench`, from the front of the bench. A seat may stand at a bed's foot |
| `cot` | 600mm | along one long side, to lift the child out, where 800mm of it free is enough: the front, or for one end-on to its wall the freer side; none for a cot right against a bed's side |
| `desk` | 900mm | in front, to pull out the chair and stand up; 700mm of its width free is enough |
| `cabinet`, `oven`, `cooktop`, `fridge`, `dishwasher` | 1000mm | in front: the kitchen work aisle and open doors; 700mm for a `cabinet` outside a `kitchen`, `living` or `dining` room, to open it. A dining table may stand nearer, with its top 1000mm and its chairs 750mm away |
| `sink` | 1000mm | in front; 700mm for a basin in a `bathroom`, `wc`, or `utility` room |
| `sofa`, `armchair` | 600mm | in front; a coffee table (`table` with `"type":"coffee"`) may stand there, at least 300mm away, and a side table no more than 600mm each way right beside it |
| `tv_stand` | 1200mm | in front: the viewing zone, so nothing stands between the screen and the seats and no seat is closer than about 1.6m to the screen; a sofa facing it usually sits 2–3m away. A coffee table (`table` with `"type":"coffee"`) may stand there, and a bed 600mm away |
| `table` | 1100mm | on every side of the top that has chairs (`chairs`), to pull a chair out and walk behind it (`check` warns under 900mm, the least to edge past, or 750mm to a wall, where nobody passes: NKBA asks 36in, and 44in to walk past); 700mm on a side without chairs, or none where a wall is nearer than that or the side is pushed against another piece (within 50mm); not at the corners; round a `round` or `oval` top, a ring just as deep |
| `island` | 1000mm | on both long sides: the work aisles; 1100mm on the side with `stools`, to sit and walk past behind the stools (NKBA asks 44in) |
| `toilet` | 600mm | in front, at least 760mm wide and centred (US code asks 15in, 381mm, from the centreline to each side: IRC P2705.1); `"type":"squat"` 500mm in front and 800mm wide, which runs back beside the pan to the wall |
| `bidet` | 600mm | in front and beside it, 800mm wide and centred, from the wall to 600mm in front, to sit astride it |
| `shower`, `bathtub` | 700mm | in front, to step out and dry off; 700mm of its width free, anywhere along it, is enough, or 700mm of an open end; a shaped shower keeps the smaller space below instead, and a corner bath a 700×700mm square in front of the middle of its front, turned to face it, or 700mm free straight out from its front or its open end |
| `wardrobe` | 700mm | in front, to stand at it and dress (the UK's Housing Quality Indicators ask 700mm in front of storage and 700 × 1100mm to dress); plan 900mm in front of hinged doors |
| `wall_cabinet`, `hood` | none | they hang on the wall over the worktop and the hob, whose work aisle serves them; they may hang in any clearance but a door's landing |
| `mirror` | none | it hangs flat on the wall and takes no floor, so it hangs over a `sink` (basin), a `cabinet` or a `desk`, and in any clearance |
| `hooks` | 700mm | in front: coats hang about 300mm out from the wall, and you stand in front of them to take one; a `shoe_bench` or `bench` on the same wall may stand under the hooks and in this clearance |
| `shoe_bench` | 600mm | in front, for legs and to bend down to your shoes |
| `washer` | 900mm | in front, to load it |
| `lounger` | 600mm | beside it, to get on and off; 1000mm of one side is enough |
| `car` | 700mm | beside both long sides where the doors open (from 27% of its length behind the nose to 73%, behind the front wheel arch to ahead of the rear one), and across its nose, between it and its wall; none behind its tail, where it drives in |
| `bench` | 600mm | in front, for legs and to stand up; in front of a sauna bench's lowest tier, to sit there with your feet down and to step up; in a sauna 600mm of the bench's length free is enough (our judgement: one person's width), and the heater may stand before the rest |
| `heater` | 500mm | in front: the heater's safety distance, free of benches and anything else that burns; write the figure from the heater's manual with `clearance` |
| `pool` | 1200mm | the deck all round the water, a plot's `pool` `deck` |
| `tree`, `bush`, `flowers` | none | a tree's crown is overhead and only its 400mm trunk stands on the ground, so furniture may stand under it, but not a `barbecue` |
| `plant`, `planter` | none | a pot is reached from anywhere and can be moved, so one may stand before any window; it still stands on the floor, and no other piece's clearance may hold it |
| `barbecue` | 600mm | on every side, with the corners: anything that burns keeps away, a house wall, a bush or a tree's crown included, and the cook stands in front |
| `door`, `opening` | 800mm | on each side that has a space, as wide as the opening, or for a hinged door as the way through between its jambs (`width` − 100mm); on the side a door swings into, at least as deep as the leaf is wide (`width` − 100mm, half that for `"leaves":2`), so it covers the swing; furniture may stand in it beside a way 600mm wide straight through, but not in the swing; a `sliding` or `pocket` door does not swing; a car may stand in a garage door's landing |
| `window` | 600mm | in front, kept free of tall furniture (`wardrobe`, `fridge`) and `hooks` only, before a tall window (`"tall":true` or `ceiling`) too. With a door set into it, only in front of the glass beside the door |

### Double beds

A bed counts as a double from 1300mm. The narrowest standard double is 1350mm wide (4 ft 6 in in the UK, 54 in in the US). A 1200mm small double suits one sleeper, or [two now and then](https://bedadvice.co.uk/bed-talk/bed-sizes-uk-bed-and-mattress-size-guide/), so one side may stand against a wall. If two people share yours, leave 600mm on both sides yourself: `plandl check` will not ask for it.

### Benches at the foot of a bed

`"foot_bench":true` on a `bed` puts a bench across its foot, part of the bed and centred on it.

| Setting | Value | Why |
|---|---:|---|
| Length | the bed's `width` less 200mm | Within the bed's sides. Homemakers says [80–90% of the bed's width](https://www.homemakers.com/blog/ideas-and-advice/5-steps-to-choosing-the-perfect-bedroom-bench.html), Chita Living pairs [a 48in bench with a 64in frame and a 60in one with an 80in frame](https://chitaliving.com/blogs/furniture-guide/end-of-bed-bench), 75%. 200mm less is 86% of a 1400mm bed and 89% of an 1800mm one |
| Depth | 400mm | Chita Living's example is 18in (457mm); shops sell many at 400mm |
| Height | 450mm | Homemakers asks for a seat a few inches below the top of the mattress, here 550mm |
| Clear floor past it | 600mm | What PlanDL asks at a double bed's foot, and past a bench on any bed. Chita Living and [Houzz](https://www.houzz.com/magazine/key-measurements-to-help-you-design-your-dream-bedroom-stsetivw-vs~25889748) ask 30–36in (762–914mm) for a way people walk through, so leave more where the room allows: `"clearance":900` on the bed makes `check` ask for it |

### Cots

| Setting | Value | Why |
|---|---:|---|
| Size | 1250 × 700mm | IKEA's [SNIGLAR](https://www.ikea.com/gb/en/p/sniglar-cot-beech-30248537/) is 1240 × 660mm for a 1200 × 600mm mattress, its [SUNDVIK](https://www.ikea.com/gb/en/p/sundvik-cot-white-60497587/) cot bed 1450 × 760mm for a 1400 × 700mm one |
| Height | 850mm | SNIGLAR's sides are 800mm high, SUNDVIK's 850mm |
| Least length | 900mm | The European standard for cots, EN 716, covers those 900–1400mm long inside |
| Clear floor | 600mm on one long side | Our judgement, a bed's own figure: we found no published one |
| Against a bed | within 50mm | [No gap between the cot and the bed](https://www.basisonline.org.uk/side-car-cribs-bedside-cots-and-co-sleepers/) (BASIS); 50mm is the check's tolerance, not a safe gap |
| From a window | 300mm, advice | RoSPA keeps a cot [away from radiators and sunny windows](https://rospa.com/keeping-kids-safe-hub/bedtime) and looped blind cords out of a child's bedroom. It gives no distance: 300mm is our judgement |

A cot in the parents' room is usual: Northern Ireland's [housing association guide](https://www.communities-ni.gov.uk/sites/default/files/publications/communities/hagds-tba-standards-bedroom-furniture-and-space-requirements.pdf) asks for occasional space for one, 600 × 1200mm, in the main bedroom of a family home. PlanDL has no radiators, so `check` cannot tell when a cot stands beside one.

### Indoor plants and flowers

| Setting | Value | Why |
|---|---:|---|
| `leafy` | 1.8 × `width` high, at most 1900mm | Gardens Illustrated gives a fiddle leaf fig [1.8 × 1.2m](https://www.gardensillustrated.com/plants/house-plants/large-indoor-plants-best), 1.5 times; most in a room are narrower |
| `palm` | 2 × `width`, at most 2200mm | the same list: an areca palm 1.8m × 750mm, 2.4 times, and a kentia 3 × 2m, 1.5 times |
| `upright` | 2.5 × `width`, at most 1500mm | the same list: a cylindrical snake plant 1.2m × 500mm, 2.4 times, and an African milk tree 1.8m × 500mm |
| `flowering` | 1.4 × `width`, at most 900mm | a peace lily is up to [500mm high and wide](https://www.rhs.org.uk/plants/17623/spathiphyllum-wallisii/details) (RHS), here with its pot |
| `planter` | 300mm deep, its box 450mm high | [Lechuza's Cararo](https://www.bloomling.ch/en-CH/lechuza/cararo-premium-planter), sold as a room divider, is 750 × 300mm and 430mm high |
| Flowers on a table | 300mm across and high | World Market keeps flowers on a dining table [under 12in](https://www.worldmarket.com/inspiration/ideas-and-tips/entertaining/table-centerpiece-ideas-every-style-occasion.html) (305mm), so people see each other over them; the width is our judgement. On a narrow table the vase is at most 45% of its narrower side across |

The heights include the pot, and are drawn in the 3D view alone: nothing in a plan sets them. Under a low ceiling a plant stops 100mm short of it.

### Coffee tables

`table` with `"type":"coffee"` is a low table for a sofa, without chairs.

| Setting | Value | Why |
|---|---:|---|
| Height | 420mm | Guides ask 16–18 in, 406–457mm ([Bob Vila](https://bobvila.com/articles/coffee-table-height), [World Market](https://www.worldmarket.com/inspiration/buying-guides/furniture/standard-coffee-table-dimensions-size-guide.html), [Castlery](https://www.castlery.com/us/blog/coffee-table-dimensions)), and a top [level with the sofa's seat or 1–2 in below it](https://www.homesandgardens.com/uk/decor/how-to-choose-a-coffee-table). The seat of a `sofa` is 430mm up in the 3D view. IKEA's tables are 350 to 490mm high |
| `depth`, unless written | 600mm | 18–30 in, 457–762mm (World Market, Castlery). `"shape":"round"` is as deep as it is wide |
| `width` | 900–1400mm | About two-thirds of the sofa's length (Bob Vila, Castlery); World Market gives 30–60 in, 762–1524mm. IKEA's [LACK](https://www.ikea.com/gb/en/p/lack-coffee-table-black-brown-40104294/) is 900×550mm, its [UGGLERUM](https://www.ikea.com/gb/en/p/ugglerum-coffee-table-walnut-veneer-60627980/) 1300×650mm |
| `"shape":"round"` | 700–1000mm across | IKEA's [BORGEBY](https://www.ikea.com/gb/en/p/borgeby-coffee-table-birch-veneer-70389356/) is 700mm, its [VITTSJÖ](https://www.ikea.com/gb/en/p/vittsjoe-coffee-table-light-beige-glass-30604348/) 750mm; World Market suggests 40–50 in, 1016–1270mm, for a sectional sofa |
| `"shape":"oval"` | 1100–1800mm long | IKEA's [ÖRTRÄSK](https://www.ikea.com/gb/en/p/oertraesk-coffee-table-brown-ash-veneer-10635845/) is 1100×680mm, its [STOCKHOLM](https://www.ikea.com/gb/en/p/stockholm-coffee-table-walnut-veneer-70239710/) 1800×590mm |

A `table` with `"chairs":[]` and no `type` follows the same checks as a coffee table, but keeps a table's ordinary height, 750mm.

A coffee table keeps at least 300mm from its sofa or armchair. Homes & Gardens suggests [about 14–18 in](https://www.homesandgardens.com/solved/how-far-should-your-coffee-table-be-from-your-couch) (356–457mm): nearer is cramped, farther is hard to reach. That is a rule of thumb, not a standard, so the check warns only below 300mm.

### Vanity desks

`desk` with `"type":"vanity"` is a small desk with an oval mirror on it, for make-up, also called a make-up desk or a dressing table.

| Setting | Value | Why |
|---|---:|---|
| `depth`, unless written | 450mm | A typical top is [400–500mm deep](https://www.hollywoodmirrors.co.uk/pages/dressing-table) (Hollywood Mirrors). IKEA's [HEMNES](https://www.ikea.com/gb/en/p/hemnes-dressing-table-with-mirror-white-30374413/) is 500mm, its [SYVDE](https://www.ikea.com/be/en/p/syvde-dressing-table-white-80430746/) 482mm, its [GRÅFJÄLLET](https://www.ikea.com/be/en/p/grafjaellet-dressing-table-anthracite-30570225/) 420mm |
| `width` | 800–1200mm | Hollywood Mirrors calls 700–800mm small and 1000–1200mm medium. HEMNES, SYVDE and GRÅFJÄLLET are 1000mm, IKEA's [MALM](https://www.ikea.com/be/en/p/malm-dressing-table-white-70620346/) 1200mm |
| Height of the top | 750mm | As any `desk`. HEMNES is 744mm, GRÅFJÄLLET 760mm, SYVDE and MALM 780mm |
| Mirror's width | 400mm, at most 60% of `width` | HEMNES's, also oval, is 494mm, GRÅFJÄLLET's 360mm. The 400mm, between the two, and the 60% are our judgement |
| Mirror's bottom | 900mm up | [150–250mm above the top](https://selishome.com/en/blog/dressing-table-dimensions-height-depth-mirror-stool-cm), so what stands on the desk does not cover it (Selis Home) |
| Mirror's top | 1450mm up | Our judgement, between GRÅFJÄLLET's 1350mm and HEMNES's 1583mm. Its middle is then 1175mm up, at the eyes of someone sitting: [1150–1250mm](https://www.aadityainterior.com/blog/dressing-table-height-and-mirror-size) (Aaditya Interior, Selis Home) |

`plandl check` calls a `mirror` on the wall hidden when the desk stands within 300mm of that wall, and the desk's mirror in front of a window within 300mm of the window's wall. Both distances are our judgement.

### Shaped showers

A shaped `shower` keeps an activity space in front of its entry instead of a strip along its whole front. BS 6465-2 gives a shower a 900×700mm activity space and lets it be moved off the centre line and turned to suit the entry; 700mm is the usual clear depth in front of a shower door, 600mm the least. A corner shower is entered through one door across the corner, about 700mm wide with its frame, so it keeps a 700×700mm square in front of that door, turned to face it. A walk-in is entered through the gap beside its screen, so it keeps 700mm in front of that opening, as wide as it. `clearance` sets the depth.

| Shape | Activity space | Where | Typical trays |
|---|---:|---|---|
| `quadrant` | 700×700mm | in front of the curved door, turned to face it | 800×800, 900×900, 1000×1000; offset 1000×800, 1200×800, 1200×900 |
| `pentagon` | 700×700mm | in front of the diagonal door, turned to face it | 800×800, 900×900, 1000×1000; offset 1200×900 |
| `corner` | 700×700mm | in front of the outer corner, where the two sliding doors meet, turned to face it | 760×760, 800×800, 900×900, 1000×1000 |
| `walk_in` | opening × 700mm | in front of the open entry beside the screen, exactly as wide as it: a third of the tray's `width`, never under 500mm | 1200×800, 1400×900, 1600×900, 1700×800 |

### Corner baths

| Setting | Value | Why |
|---|---:|---|
| Symmetric corner bath | `depth` = `width` | 1200–1500mm along each wall, often 1300mm (Carron) or 1400mm (BetteArco, Villeroy & Boch) |
| Offset corner bath | `depth` written | about 1500×1000mm, left- or right-handed |
| Where the front leaves the walls | 30% of the shorter side for `quadrant`, 45% for `pentagon` | PlanDL's own proportions: makers' fronts vary |
| Activity space | 700×700mm | PlanDL's own rule: the bath's 700mm, as wide as a corner shower's |

### Round and oval tables

`table` with `"shape":"round"` is a circle `width` across; its `depth` is its `width`. `"shape":"oval"` is a stadium `width` long and `depth` deep (1000mm unless written): two semicircles `depth` across joined by straight sides along the wall, so `width` must be longer than `depth`. Chairs are spaced round the edge, one per 650mm of it, the same spacing as along a rectangular table; an oval always seats an even number. The clearance is a ring round the top: 1100mm beside the sides with chairs, 700mm beside the others, or none where a wall is nearer than that.

| Shape | Size | Seats |
|---|---|---:|
| `round` | 900mm | 4 |
| `round` | 1000mm | 4 |
| `round` | 1200mm | 5 |
| `round` | 1350mm | 6 |
| `round` | 1500mm | 7 |
| `oval` | 1600×900mm | 6 |
| `oval` | 1800×1000mm | 6 |
| `oval` | 2000×1100mm | 8 |
| `oval` | 2400×1100mm | 8 |

### Cooktops and worktops

A [`sink` or `cooktop` inside a `cabinet` or an `island`](../language/#sinks-and-cooktops-in-a-worktop) is set into its worktop.

| Setting | Value | Why |
|---|---:|---|
| Cooktop glass | `width` − 10mm by 520mm | a 60cm cooktop is 590×520mm (Franke) |
| Worktop beside a cooktop | 300mm on one side, 380mm on the other | NKBA asks 12in and 15in (`COOKTOP_NO_LANDING`) |
| Worktop behind a cooktop on an island | 230mm | NKBA asks 9in (`COOKTOP_NO_LANDING`) |
| Under a window that opens | never | the NKBA guidelines rule it out (`COOKTOP_UNDER_WINDOW`) |

### Kitchen wall units and hoods

A `wall_cabinet` is a run of kitchen wall units and a `hood` a chimney cooker hood. They hang on the wall, so neither takes floor or keeps a clearance: they hang over the base units and the hob below them, whose work aisle serves them. They overlap only tall furniture under them and each other, and `plandl check` keeps them out of a door's landing and off a window on their wall.

| Setting | Value | Why |
|---|---:|---|
| Wall unit depth | 350mm | wall units are 300–350mm deep; US wall cabinets are 12in (305mm), European ones 320–370mm with their doors (IKEA METOD 370mm) |
| Wall unit underside | 1450mm | 550mm over the 900mm worktop: European kitchen makers hang them 500–600mm over it, the NKBA asks at least 15in (380mm) |
| Wall unit height | 720mm | to 2170mm: UK standard wall units are 720mm tall, IKEA METOD 800mm |
| Hood width | 600–900mm | at least as wide as the hob (`HOOD_NOT_OVER_OVEN`); 600, 700 and 900mm are standard |
| Hood depth | 500mm | a chimney hood's canopy is 450–500mm deep |
| Hood underside | 1550mm | 650mm over the hob: hood makers ask 650–750mm over a gas hob and 550–650mm over an electric or induction one; the NKBA 24–30in (610–760mm) |

### Mirrors

A [`mirror`](../language/#mirrors) hangs flat on the wall, so it takes no floor and keeps no clearance. It overlaps only tall furniture and other pieces on the wall, except a full-length one, which comes down almost to the floor, and `plandl check` keeps every mirror off a window and a doorway on its wall.

| Setting | Value | Why |
|---|---:|---|
| Depth | 25mm | 4–6mm glass on a backing, 20–30mm deep in its frame |
| Glass, over a basin | 1150–1950mm | its bottom 1.1–1.2m up, over a 900mm basin, and its middle at about eye height (1.5–1.6m), so it shows the face of a tall adult and of a child |
| Glass, full length (`"tall":true`) | 300–2000mm | a full-length mirror is 1.5–1.8m tall, hung 250–350mm off the floor, so it shows a standing person head to foot |
| Width | 400–1200mm | about the basin's width over a basin; 400–600mm at full length |

### Squat toilets

A [`toilet` with `"type":"squat"`](../language/#toilets) is a squat pan, the Asian or Turkish toilet: set flush in the floor or on a low tiled step, its hooded end toward the wall, with a ridged footrest on each side and a flush cistern or valve high on the wall behind it. It is the `toilet` a `wc` needs, like a seated one.

| Setting | Value | Why |
|---|---:|---|
| Width | 400–450mm | India's IS 2556-3 makes Orissa pans 580 × 440mm and 630 × 450mm; Cera's pans run from 510 × 400mm to 580 × 440mm; Roca's and SWISH's oriental pans are 600 × 450mm |
| Depth | 700mm | the pan, 530–630mm long, drawn 600mm on a 700mm `depth`, with the drain and the flush pipe behind it: the same 700mm from the wall as a seated toilet |
| Clearance | 500mm, 800mm wide | squatting takes knees and elbows out beside the pan and heels past its open end, so the floor is clear 800mm wide, centred on the pan, from the wall to 500mm in front of it: 1.2m deep in all |
| Cistern | 1500–1850mm up | a high-level cistern on the wall over the pan, 160mm deep, its pipe down the wall and into the hood |

A 450mm pan therefore stands at least 175mm from a side wall; `plandl check` gives the `offset` that centres it when a wall cuts its room off (`CLEARANCE_INTO_WALL`).

### Bidets

A [`bidet`](../language/#bidets) stands on its own foot, or hangs on the wall clear of the floor with `"type":"wall_hung"`. Makers' sheets agree closely:

| Floor-standing bidet | Width × depth | Rim above the floor | Foot, width × depth |
|---|---:|---:|---:|
| Ideal Standard Tesi T350101 | 360 × 550mm | 400mm | 230 × 425mm |
| Duravit D-Code 272310 | 370 × 570mm | | |
| Laufen PRO 832951 | 360 × 580mm | 400mm | |
| Roca Laura 355394 | 355 × 530mm, 40mm off its wall | 385mm | 210 × 310mm |
| Duravit DuraStyle 228310 | 370 × 630mm | 400mm | 235 × 455mm |
| **PlanDL** | **360 × 570mm** | **400mm** | **230 × 430mm** |

Some stand well away from the wall: Kohler's Memoirs K-4886 is 387 × 649mm and its back is 152mm off it, so write `"depth":800` for that one.

| Wall-hung bidet | Width × depth, from the finished wall it hangs on | Rim above the floor | Underside above the floor |
|---|---:|---:|---:|
| Duravit 2230150000 | 360 × 540mm | 400mm | 80mm |
| Ideal Standard Tesi T350401 | 360 × 530mm | 400mm | 100mm |
| Laufen PRO X H830860 | 360 × 540mm | 430mm | 145mm |
| Roca Meridian A357745000 | 360 × 540mm | 420mm | |
| Roca The Gap 357475 | 350 × 540mm | 400mm | |
| **PlanDL** | **360 × 540mm** | **400mm** | **100mm** |

A wall-hung toilet stands out from its wall on a box, which holds its cistern, its flush button and the steel frame that carries it. A bidet needs no box, but `"boxed":true` hangs it on one to line it up with the toilet:

| Frame | Width | Height | Depth |
|---|---:|---:|---:|
| Geberit Duofix for a bidet, 111.524 and 111.545 | 500mm | 820 and 1120mm | 100mm |
| Grohe Rapid SL for a bidet, 38553 | 500mm | 1130mm | 131mm |
| Geberit Duofix for a toilet, with its cistern, 111.383 | 500mm | 1120mm | 120mm, the waste bend up to 135mm |
| **PlanDL's `"boxed":true`, with about 20mm of boards and tiles on the frame** | **540mm** | **840mm** | **150mm** |

The box is as high as a low frame's, so it fits under a window. `depth` counts the box and the bidet: 150 + 540 = 690mm. Compact bidets reach 480mm out, so a boxed one under 630mm is `BIDET_TOO_SHALLOW`. A wall-hung toilet's pan reaches 540mm (Duravit DuraStyle 255109), so with its box it takes about 690mm too, which a `toilet`'s 700mm covers.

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
| Leaf | as wide as `width`, half for a pair | it laps the 50mm frame on each side when shut; makers of wall-hung sliding doors ask 2 in (50mm) a side |
| Free wall beside the opening | as long as the leaf | the track is twice the door's width (`SLIDING_DOOR_NO_WALL`) |
| Room off the wall's face, `sliding` | 60mm | 20mm past the casing, and a 40mm leaf (`SLIDING_DOOR_BLOCKED`) |
| Wall, `pocket` | at least 100mm | Eclisse's pocket kits finish a wall 100–125mm thick, 150mm for leaves over about 1.0–1.3m wide (`POCKET_WALL_TOO_THIN`) |
| Bearing and outer walls, `pocket` | never | the lintel would span the opening and the pocket, twice the door: possible in a bearing wall with an engineer's header, so a plan should not assume it (`POCKET_IN_BEARING_WALL`) |
| Pipes and screws in a `pocket`'s wall | none | only a thin skin of board is left on each side of the leaf: pipes can't pass, and screws long enough for a wall cabinet would reach the leaf (`POCKET_WALL_FIXTURE`). A towel bar or a mirror is light enough |

### Carports and cars

A `car` is a large SUV seen from above: 2 m across without its mirrors and 5 m long. A family car is smaller: a VW Golf is 4.28 × 1.79 m, a Toyota RAV4 4.60 × 1.86 m, and a Skoda Octavia 4.69 × 1.83 m. Write `width`, 2000 mm for the SUV, and, for a shorter or longer car, `depth`. It keeps 700 mm beside each long side where its doors open, which is the middle of the side, from just behind the front wheel arch to just ahead of the rear one: 27% of its length behind the nose to 73%, so 1.35 m to 3.65 m on a 5 m car, a front door about 1.25 m long and a rear one about 1.05 m. Car door guidance asks 600–900 mm beside them; a 1.1 m front door stands 700 mm out at about 40°, its first or second stop. It also keeps 700 mm across its nose so you can walk round it. A carport's posts may stand by its bonnet and its tail, but not beside its doors. In the [3D view](../3d-view/) the car's doors stand over that stretch and open to it: click any of their handles and all four swing open, each one's back edge out to the clearance's depth, so the open doors show the floor the clearance keeps.

A plot's [`carport`](../language/#carports) for one car should be at least 3.0 × 5.5 m, its `size`. US carport guidance gives 10 × 18 ft (3.05 × 5.5 m) as the least for one car and 3 × 6 m as usual. A garage, closed at both sides, needs more: the UK's *Manual for Streets* (DfT, 2007) asks 3.0 × 6.0 m inside, and a `room` with `"type":"garage"` asks 3.2 × 6.0 m (see [below](#saunas-pools-and-garages)). Its roof stands on posts round its edges:

| Setting | Value | Why |
|---|---:|---|
| Least inside size | 3.0 × 5.5m | one 1.8m car with room to open its doors, and 4.7m long with room to walk round its nose (`CARPORT_TOO_SMALL`); a carport 3.4 × 5.8m or more parks the 2 × 5m car, and a smaller one a smaller car |
| Way in | 2400mm | clear between posts on an edge to the outside: a 2.4m parking bay; single garage doors are 2.25–2.4m (`CARPORT_NO_ENTRY`) |
| Post | 120mm square | inside the carport, flush with its edges: a timber post, a steel one is about 100mm |
| Post spacing | 6000mm at most | a post at each end of an edge, and more between on longer edges: a single carport up to 6m long stands on four corner posts |

### Covered terraces

A [`roof` with `over`](../language/#covered-terraces) covers a terrace with a roof on posts. What it leaves out takes these values; the heights are fixed, for the [3D view](../3d-view/) only. A terrace under the house's own roof ([`covers`](../language/#under-the-houses-roof)) has that roof's [type, pitch and overhang](#roofs) and the same posts, as tall as the storey.

| Setting | Default | Why |
|---|---:|---|
| `type` | `shed` | a lean-to, the usual veranda or patio cover: one slope fixed to the house wall and falling away from it, so rain runs off the open edge, not against the house |
| `pitch`, `"type":"shed"` | 10° | metal and polycarbonate veranda sheets ask at least 5°, interlocking tiles about 15°: 10° drains well under a sheet and keeps a lean-to low enough to fit under a single storey's eaves |
| `pitch`, `hip` or `gable` | 35° | as the house's roof |
| `overhang` | 300mm | the eaves stand clear of the posts and columns, as the house's do of its walls; less than the house's 400mm, because low eaves come lower the further out they reach. 0 for `"type":"flat"`, as a carport's, and for a terrace that meets another covered terrace or a carport; write 0 to 1m to set it |
| `down` | away from the house | opposite the side where most of the terrace meets the house wall; `bottom` for a free-standing terrace |
| Post | 120mm square | as a carport's: a timber post, inside the ground and flush with its edges |
| Post spacing | 4500mm at most | a post at each end of an open edge and more between: a timber veranda beam spans about 3–4.5m, less than a carport's; an edge with a `column` on it rests on its columns instead |
| Eaves | 2400mm | over the posts, at the edge of the ground: the height of a carport's roof and of a usual patio cover (8 ft), well over the 2.1m door heads |
| Under the house's eaves | 50mm | a lean-to's top stays below the underside of the house's eaves, so the house roof laps over it |
| Under the sills above | 150mm | where the storey above stands over the wall the lean-to meets, it stays below that storey's window sills (900mm up) |
| Lowest eaves | 2100mm | to fit, a lean-to's eaves come down to the height of a door, and then its slope flattens, to 5° and below |
| Covering | sheet below 15°, tiles from 15° | the pitch tiles need |
| Thickness | 150mm | as a carport's roof, square to the slope |

### Outside steps and railings

What a terrace's [`steps`, `railing`](../language/#outside-steps-and-railings) and [`partition`](../language/#walls-on-a-terrace) and a door's `steps` leave out takes these values. The heights of railings are fixed, for the [3D view](../3d-view/) only.

| Setting | Default | Why |
|---|---:|---|
| `treads` | 2 | the floor of a house on its own is 250mm above the ground, so two treads make three rises of 83mm |
| Tread | 300mm deep | the depth of a pool's steps, and enough for a whole foot |
| `offset` and `width` | the whole side | for `railing` without `wall`, every open side the steps and the other railings leave |
| A door's steps | 200mm wider on each side | room to stand beside the leaf's handle |
| Landing | as deep as the leaf | only under a door that opens `"outward"`, so nobody stands on a step while it swings |
| `type` | `open` | a railing one sees through |
| Height | 1000mm, `slats` 1800mm | a balcony guard's height; a screen hides people standing |
| Thickness | `open` and `glass` 40mm, `slats` 50mm, `solid` 100mm | inside the edge of the ground |
| A wall on the terrace | 200mm thick, or `inner_thickness` where that is more | a brick or a block: a wall [one brick thick](https://www.gov.uk/guidance/your-garden-walls-better-to-be-safe) stands higher by itself than one half a brick thick |
| Its height | up to the roof or storey over it; 2000mm under the open sky | a wall or fence up to [2 m](https://www.planningportal.co.uk/permission/common-projects/fences-gates-and-garden-walls/planning-permission) needs no planning permission in England, away from a road |
| Ground on a plot | 250mm below the floor | only for a building with outside steps; the others stand level with the lawn |

### Saunas, pools, and garages

A sauna seats one person per 600 mm of `bench`. Its benches step down from the wall in two tiers, often three. The upper bench is 500–600 mm deep (Harvia makes them 500 or 600 mm, and 600–900 mm is room to lie on), its top about 1–1.1 m up, with the ceiling at most 1.2 m above it (Harvia). The lower bench is 400–500 mm deep ([Harvia](https://harvia.com/en/products/SASS004/bench-model-solar) from 400 mm), or about 350 mm (14 in) where space is tight ([Haven of Heat](https://havenofheat.com/blogs/sauna-guides/sauna-ceiling-bench-height-finnish-expert-tips), [Sauna Builder Toolkit](https://sauna-builder-toolkit.vercel.app/blog/sauna-bench-height)), about 410–460 mm lower: bathers on the upper bench put their feet on it, and climb up from it. PlanDL draws the upper bench 1000 mm up and the lower one 550 mm, and with `"tiers":3` the tiers at 1150, 700 and a 250 mm footstep; a sauna `bench` is 1050 mm deep, the lower bench taking 450 mm and the upper the rest. A shallower bench keeps 500 mm for the upper bench, and the tiers in front give way down to 350 mm each, so two tiers take at least 850 mm and three 1200 mm (`BENCH_TOO_SHALLOW`). The `heater` keeps its safety distance free in front, where no bench may stand. Heater manuals give it model by model, from 50 mm (Saunum Spa Session) to 870 mm (Helo Himalaya); PlanDL keeps 500 mm, so write your heater's figure with `clearance`. The smallest home saunas, for two, are about 1.2 × 1.5 m. The door opens outward, and bathers shower next door.

A plot's `pool` has a deck round the water, so nobody walks or lies at its very edge or steps out onto grass. US public-pool codes ask a continuous deck at least 4 ft (1.2 m) wide (for example Idaho 16.02.14, Massachusetts 105 CMR 435.13, Oklahoma 310:315-7-6), and a home pool keeps as much where people walk.

One car in a `garage` needs the car and room to open its doors on both sides. The UK's *Manual for Streets* (DfT, 2007) asks at least 3.0 × 6.0 m inside; PlanDL asks 3.2 m wide, so a 1.8 m family `car` keeps its 700 mm on each side; a 2 m wide SUV needs 3.4 m. Garage doors come 2.4 m wide for one car and 4.8 m for two, 2.1 m high, the usual sizes in Australia and New Zealand; US doors are 8–9 ft (2.44–2.74 m) and 16 ft (4.88 m).

| Setting | Value | Why |
|---|---:|---|
| Sauna | 1.8 m², 1.2 m wide | two on a 1.2 m bench beside the heater (`ROOM_TOO_SMALL`) |
| Heater safety distance | 500mm | in front of the heater, free of benches; manuals ask 50–870mm (`CLEARANCE_BLOCKED`) |
| Pool deck | 1200mm | all round the water: the pool takes up the water with its deck (`deck`) |
| Pool steps | 3 × 300mm | `"steps":"start"` or `end`: three treads across that end, drawn on the water |
| Garage | 3.2 × 6.0m | one 1.8m car with 700mm beside each side and room to walk round it (`ROOM_TOO_SMALL`) |
| Garage door | 2400mm | the least for one car; 4800mm for two (`GARAGE_DOOR_TOO_NARROW`) |
| Garage door height | 2100mm | drawn: a sectional door lies open under the ceiling 2.1 m back from the wall, a tilt door two thirds of that with a third outside, and a roller door rolls into a 300 mm drum |

### Gardens

| Rule | Size | Check |
|---|---|---|
| `path` width | at least 900 mm, 1200 mm unless written | `PATH_TOO_NARROW` |
| The drive to a carport or a basement garage, and its `gate` | at least 3000 mm | `PLOT_NO_DRIVEWAY` |
| Fence posts | every 2400 mm | drawn only |
| Tree trunk | 400 mm square | `FURNITURE_OVERLAP`, `PATH_BLOCKED`, `BUILDING_ON_TREE` |
| Barbecue from a building | at least 3000 mm | `BARBECUE_NEAR_HOUSE` |
| Barbecue clearance | 600 mm on every side | `CLEARANCE_BLOCKED`, `CLEARANCE_INTO_WALL` |

A `path` is at least 900 mm wide: the UK's Approved Document M asks 900 mm clear on an approach route to a dwelling, and the US ADA 36 in (915 mm) for an accessible route. A gate a car drives through is at least 3 m wide; gate makers ask 10–12 ft (3.0–3.7 m) clear for one car. A gate is drawn with one leaf up to 1.5 m and two above.

A `barbecue` keeps anything that burns 600 mm away on every side: Weber's grill manuals ask that no combustible material be within 24 in (610 mm) of the grill. A house wall counts: on a terrace against the house, `padding` counts from the wall's outer face, so a barbecue backed onto the house needs `"padding":600`. The US fire codes (IFC 308.1.4, NFPA 1) keep charcoal and other open-flame cooking 10 ft (3 m) from combustible construction, except at one- and two-family houses, where fire services advise it too; on a plot a barbecue keeps 3 m from every building.

A `tree` is drawn as its crown, `width` across. Only its trunk, 400 mm square at the middle, stands on the ground and is checked against other furniture. Roots reach about as far as a tree is tall: on shrinkable clay soils, NHBC Standards 4.2 sets the foundations of a house by each tree's mature height and its distance, deeper within about 1.25 times the height of a thirsty tree (oak, poplar, willow). PlanDL does not check this, so keep big trees well away from the house.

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
| Basement window sill | 1100mm | the well's floor; a `"tall":true` window's well goes to the floor |
| Retaining wall | 100mm | round three sides of a well, 100mm above the ground |
| Garage ramp, slope | 20% | 10% over 2 m at its foot and its top |
| Garage ramp, level at the door | 1000mm | with a drain across it |
| Garage ramp, length | 5 × height + 3m | 16.5 m for a 2.7 m basement |
| Garage ramp, width | 3000mm | between its walls; the door's `width` and 300 mm on each side when that is more |
| Garage ramp, retaining walls | 200mm | on both sides, open to the sky |
| Basement with a garage door | 2350mm | the least height: a 2100 mm door under a 250 mm floor (`BASEMENT_RAMP`) |

A window well's floor is at the window's sill, so the whole glass sees the sky. The IRC (R310.2) asks an escape window in a basement bedroom to have its sill at most 44 in (1118 mm) up, and a well at least 36 in (914 mm) out from the wall and 9 sq ft (0.84 m²) in area, with a ladder when it is over 44 in deep; makers' light wells (Lichtschächte, DIN 4095) reach 400–1000 mm out and about 1.5–2 m down. Only the storey just below the ground storey can have windows.

A garage's ramp climbs at 20%, the most West Vancouver's [Driveway Grades](https://westvancouver.ca/sites/default/files/media/documents/Driveway%20Grades.pdf) guide allows a house, which also asks for a drain at a garage door below the road. Rules differ: Australia's AS/NZS 2890.1, as the [City of Ryde](https://www.ryde.nsw.gov.au/files/assets/public/development/dcp/dcp-2014-8.3-driveways.pdf) applies it, allows a ramp under 20 m long 25%, and Germany's rule for medium and large garages, [GarBBAnO § 3](https://www.gesetze-im-internet.de/garbbano/__3.html), 15%, with a flatter stretch of 3 m before the road. A change of slope over about 12% grounds a car; Ryde asks at least 2 m to ease it, a carriageway 3 m wide, and 300 mm to a wall on each side. PlanDL does not check the stretch before the road or the headroom under the door, so ask what holds where you build.

`window` with `"curtains":true` adds curtains 150mm deep that run 200mm past each side of the window.

Use `plandl defaults --json` for the machine-readable wall defaults. A generated copy is also available at [defaults.json](../../defaults.json).
