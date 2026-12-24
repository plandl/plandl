---
title: Language
seoTitle: "Language reference: grid, rooms, doors, windows"
description: "PlanDL language reference: the JSON plan file and every kind of object, from grid, room and storey to stair, door, window and furniture, with examples."
weight: 4
---

{{< callout type="info" >}}
This page describes **PlanDL 1.0 (work in progress)**: a rule may still change before [1.0 is released](../../blog/plandl-1-0/), and `plandl check` then says what to write instead. The same in plain text: [spec.txt](../../spec.txt) and [addons.txt](../../addons.txt).
{{< /callout >}}

## Add-ons

Most of this page is the main language: everything an ordinary home is written with, and all that [spec.txt](../../spec.txt) holds. The rest are add-ons, described in [addons.txt](../../addons.txt):

- [roofs](#roofs) and [covered terraces](#covered-terraces): `roof`, a `roof` with `over`;
- [garages and garage doors](#garages-and-garage-doors), and cars: a `room` with `"type":"garage"`, a `door` with `"type":"sectional"`, `"roller"` or `"tilt"`, `car`;
- [fireplaces, chimneys, and vent channels](#fireplaces-chimneys-and-vent-channels): `fireplace`, `chimney`, `vent`;
- [plot specs](#plot-specs), the land round the buildings: [the plot and its fence](#the-plot-and-its-fence), [gates and paths](#gates-and-paths), [plants and barbecues](#trees-bushes-flowers-and-barbecues): `plot`, `fence`, `gate`, `path`, `tree`, `bush`, `flowers`, `barbecue`; and the [buildings](#buildings-on-a-plot) on it, each built to a plan, [carports](#carports) and [swimming pools](#swimming-pools): `building`, `carport`, `pool`;
- [garden terraces](#a-terrace-that-is-a-garden), such as a planted courtyard: a `terrace` with `"type":"garden"`, and `tree`, `bush` and `flowers` on it;
- [indoor plants and flowers](#indoor-plants-and-flowers): `plant`, `planter`, a `table` with `"flowers":true`;
- [basements and window wells](#basements-and-window-wells): a `storey` with `"basement":true`;
- [options](#options), alternatives within one plan or plot: keys that end in `:group:option`, and `group`.

Nothing in a plan turns an add-on on: the compiler reads and checks its objects like any other. The split is for agents, whose prompt is shorter without what most homes do not use.

## Version

A plan is a JSON file, named `house.plandl.json` or the like, and names the version of the language it is written in:

```json
{
  "version":"1.0",
  "plan:House":{
    "grid":{"lines_x":[4000],"lines_y":[3000]},
    "room:Studio":{"x":[0,1],"y":[0,1]},
    "door:outside-Studio":{"between":["outside","Studio"],"side":"bottom","width":900}
  }
}
```

`"version"` is a string, written `MAJOR.MINOR`.

| Plan | What `plandl check` reports |
|---|---|
| `"version":"1.0"` | Nothing: the plan is read as PlanDL 1.0. |
| No `"version"` | Warning `MISSING_VERSION`. The plan is read as 1.0, so it still compiles, but `check --strict` fails until you add it. |
| `"version":"2.0"`, `"version":"0.4"` | Error `UNSUPPORTED_VERSION`: this compiler reads PlanDL 1.0 only; write `"version":"1.0"`. |
| `"version":"abc"`, `"version":"1"` | Error `INVALID_VERSION`: write the version as `MAJOR.MINOR`, such as `"1.0"`. |
| `"version":1.0` | Error `SCHEMA`: the version is a string. |

`plandl version` prints the CLI version and the language version it reads, and normalized JSON from `plandl describe` starts with `"version": "1.0"`. `plandl infer` and `plandl orient` keep `"version"` as written.

## Lexical rules

A file is one JSON object in UTF-8. Beside `"version"` and an optional `"note"`, it holds one plan, `"plan:House":{...}`, or a [plot](#plot-specs), `"plot:Garden":{...}`, with the plans its buildings are built to. A file that is not JSON at all, such as a plan written as lines before 1.0, is `NOT_JSON`; a JSON syntax error is `JSON_SYNTAX`, JSON that is not an object `NOT_A_PLAN`, and a file with no plan `NO_PLAN`. Two plans need a plot to build them on (`SEVERAL_PLANS`), and a file has one plot (`SEVERAL_PLOTS`).

Every object of the plan is a key and a value:

- The key is `kind:name`: `"room:Living"`, `"window:1"`, `"door:Hall-Bath"`. The kind says what the object is, always lowercase. The name of a room, terrace, stair, void, storey, named grid line, group, gate, path, building, carport, pool, plot or plan is how the rest of the plan refers to it (see [Names and labels](#names-and-labels)). Anything else, a window, a door, a piece of furniture, takes any name unique beside it, usually a number: `"window:1"`, `"window:2"`. A door between two spaces is usually named after them, `"door:Hall-Bath"`.
- What a plan has once has a key without a name: `"grid"` and `"default"`.
- The only object of a kind in its object may be keyed by its kind alone, a bare key: `"bed"` for a room's one bed, `"window"`, `"sofa"`, `"column"`, `"roof"`, a plot's `"tree"` or `"path"`. Two or more take names, `"window:1"` and `"window:2"`; a bare key beside a named one of its kind is just another object, so a patch that adds a second bed removes `"bed"` with `null` and writes `"bed:1"` and `"bed:2"`. Rooms, terraces, stairs, voids, storeys, named grid lines, carports, pools and a plot's buildings are keyed by their names, and a `mirror`, an `opening`, a `fence` and a `group`, whose words are parameters too, always take a name: a bare `"mirror"` is `SCHEMA`. A bare key takes no options; with them the object is named, `"bed:1:Bedroom:Kid"`.
- An object that is in the plan only when an [option](#options) is picked adds `:group:option` to its key, once for each option it needs: `"bed:1:Bedroom:Kid"`.
- Objects nest by where they are. A plan holds its grid, its spaces, the doors and openings between spaces, and its storeys. A space holds what stands on its walls: its windows, its furniture, a door in one of its walls. A [plot](#plot-specs) holds its fence, gates, paths, plants and buildings.
- A key written twice in one object is `DUPLICATE_KEY`, which names both. A key a kind does not take is `SCHEMA`, which lists what it does take.

Parameters are lowercase keys with a value: `"type":"bedroom"`, `"width":900`, `"glass":true`.

- Words are lowercase strings: `"top"`, `"sectional"`, `"inward"`, `"outside"`.
- A length is a number of millimetres, with no unit: `"width":900`, `"offset":0`, `"height":2700`. A length written as a string, such as `"900mm"` or `"0.9m"`, is `LENGTH_AS_STRING`, which gives the number to write. Areas, which only [`plandl infer`](#inference) writes, are numbers of square metres: `"area":12.25`.
- Grid indices, counts and degrees are numbers too: `"x":[0,2]`, `"leaves":2`, `"pitch":35`. A [named grid line](#named-grid-lines) is written by its name where an index would go.
- Yes or no is `true` or `false`: `"curtains":true`.
- A list is an array: `"between":["Hall","Bath"]`, `"chairs":["front","end"]`.
- A point on a plot is a pair: `"at":[5000,6000]`.
- A wall of the space an object is in is its side, `"wall":"top"`; a wall named from anywhere else is the space's name, a dot and its side: `"Living.top"`.

Every object may carry a `"note"`, any text, which the compiler ignores: a remark for whoever reads or edits the plan. `"inferred"` holds what [`plandl infer`](#inference) computed. `plandl schema` prints the whole JSON Schema, which editors can use to complete and check a plan as it is typed.

Plans are always written in metric. To read one in U.S. customary units, draw it with `plandl compile --units us` or `plandl png --units us`, or pick **ft** under **Units** in the **⋯** menu under any plan on this site: areas then show in square feet and lengths in feet and inches, and the plan itself does not change (see [Tooling](../tooling/)).

## Grid

A plan starts with its `"grid"`; a [plot](#plot-specs) has none. There is always a grid line at 0. `lines_x` and `lines_y` list the lines after it, each its distance from line 0 in millimetres. This grid has lines at 0, 3, 6, 9 and 12 m across, and at 0 and 4 m up:

```json
"grid":{"lines_x":[3000,6000,9000,12000],"lines_y":[4000]}
```

Lines must be above 0 and strictly increase, so 0 itself is never listed; a list out of order is `GRID_LINE_ORDER`. To place a line by its distance from another, such as a room 1.8 m wide after a given line, add a [named line](#named-grid-lines) measured from that one. Wall thickness does not change grid coordinates.

`"grid"` holds the lines a plan is first written with. To add a line to a plan already written, do not put it into `lines_x` or `lines_y`: every index after it would change. Add a [named line](#named-grid-lines) instead.

### Named grid lines

A grid line added to a plan that is already written would renumber every index after it: each room, terrace, column and bearing line past it would have to change. A `gridline` adds a line with a name instead, and renumbers nothing:

```json
{
  "version":"1.0",
  "plan:House":{
    "grid":{"lines_x":[4000,7000],"lines_y":[3000,6000]},
    "gridline:Core":{"x":-1200,"from":2},
    "room:Pantry":{"type":"storage","x":[1,"Core"],"y":[0,1]},
    "room:Closet":{"type":"storage","x":["Core",2],"y":[0,1]},
    "room:Living":{
      "type":"living",
      "x":[0,2],
      "y":[1,2],
      "window":{"wall":"left","offset":1000,"width":1500}
    },
    "door:outside-Living":{"between":["outside","Living"],"side":"top","width":1000},
    "door:Living-Pantry":{"between":["Living","Pantry"],"width":800},
    "door:Living-Closet":{"between":["Living","Closet"],"width":800}
  }
}
```

`x` gives a line across X, upright on the drawing, and `y` a level one; a `gridline` has one or the other. The length is measured from `from`: a positive one towards higher X or Y, a negative one towards lower. `from` is one of the grid's lines on the same axis, by its index, or another `gridline`'s name. Without `from` the length is measured from line 0, so `"x":10000` is a line at 10 m and `"x":-1500` one 1.5 m before line 0. A named line may lie anywhere: between the grid's lines, past the last one, or before line 0.

A named line takes no index. The grid's lines keep theirs, and `x` and `y` on a space, a `bearing` or a `column` write its name where they would write an index: `"x":[1,"Core"]`, `"bearing":{"x":["Core"]}`, `"column":{"x":"Core","y":1}`. Its name is a bare word, unique among the `gridline` keys. A `gridline` belongs to the plan, beside its `"grid"`, and is on every storey. Named lines are a plan's: a plot has none, and a plan a [building](#buildings-on-a-plot) on a plot is built to keeps its own, turned and mirrored with it.

These are errors:

| Problem | Error |
|---|---|
| A `gridline` where another grid line is | `GRID_LINE_ON_LINE`, which says which line is there |
| `from`, `x` or `y` naming no grid line | `UNKNOWN_GRID_LINE` |
| `from` naming a line on the other axis, or an `x` range naming a `y` line | `GRID_LINE_AXIS` |
| `gridline`s each measured `from` another of them, round in a loop | `GRID_LINE_LOOP` |

`plandl check` warns about a named line that bounds nothing, as it does about any other grid line. `plandl compile --grid --grid-labels numbers` draws its name where it draws an index, and `plandl orient` turns it with the plan, keeping its name and writing it from line 0.

## Rooms and terraces

```json
"room:Bedroom":{"type":"bedroom","x":[1,3],"y":[1,2]},
"terrace:Patio":{"x":[0,1],"y":[0,1]}
```

`x` and `y` contain start and end grid lines: indices, or the name of a [named grid line](#named-grid-lines). The selected rectangle must be nonempty, and every wall lies on a grid line. Names are unique across rooms and terraces. X runs to the right and Y runs up the drawing, so a room's `top` side is at its high Y and its `right` side at its high X.

### A terrace's ground

An outer wall stands on its grid line with its inner part inside, half `inner_thickness` (half `bearing_thickness` on a [bearing](#wall-defaults-and-bearing-lines) line), and the rest outside: 350 mm with the default walls, 275 mm on a bearing line. A terrace reaches past its grid lines by the same rule, so its edges line up with the building's outer faces. Each stretch of its edge goes by what lies beyond it:

- Open ground, or the outside: the edge lies the outer wall's outer part past its grid line, as an outer wall's outer face would. Where two such edges meet at a corner, the ground fills the corner too.
- A wall of the building: the edge is the wall's outer face. The terrace butts the wall and never runs under it.
- Another terrace, or the rectangle of a [half room](#diagonal-walls): the edge stays on the grid line they share. Where two terraces would both reach into one corner, the one written first keeps it.

A terrace on its own, `"terrace:Patio":{"x":[0,1],"y":[0,1]}` on a 6 × 4 m grid, is 6.7 × 4.7 m, the grid's outer dimensions. One beside a house runs from the house wall's outer face to 350 mm past its open grid lines. A balcony upstairs reaches past its grid lines like any terrace.

Its ground is what is drawn, in 2D and in 3D, and what the [inferred](#inference) `inner_dimensions` and `area` measure. Furniture on a terrace stands from the edge of its ground, as furniture in a room stands from its walls' inner faces: `padding` from the edge, `offset` from the corner where the edge starts. Against the house that edge is the wall's outer face, so a piece with no `padding` stands against the wall. Where the ground steps round a corner of the house, its side is the stretches facing that way, laid end to end, as a room's wall is round a step.

### A terrace that is a garden

```json
"terrace:Court":{
  "type":"garden",
  "x":[1,2],
  "y":[1,2],
  "tree":{"wall":"left","offset":1000,"padding":800,"width":3000,"type":"birch"},
  "bush":{"wall":"right","offset":300,"padding":200,"width":900,"type":"flowering"},
  "flowers":{"wall":"top","offset":600,"width":2000,"depth":600}
}
```

A `terrace` is paved unless it has `"type":"garden"`, which makes its ground grass: a planted courtyard, or a bed of green against the house. It is a terrace in everything else. `tree`, `bush` and `flowers` grow on it, and stand on it as [furniture](#furniture) does, along one of its sides: `wall`, `offset` along it, and `padding` out from it, never `at`. Their `type`s and widths are those of [a plot's plants](#trees-bushes-flowers-and-barbecues). A `tree` or `bush` is round, so it has a `width` and no `depth`, and its whole crown fits inside the garden: a tree 3 m wide in the middle of a garden 5 m wide has `"offset":1000`.

Plants grow in the ground and in the open. In a `room`, on a paved terrace or a balcony, under a [roof over a terrace](#covered-terraces) or under a room of the storey above, a plant is `MISPLACED_FIXTURE`, which says what to write instead.

Two terraces side by side lie open to each other, so a courtyard can be part grass and part patio: one `terrace` with `"type":"garden"` and one without. A terrace [merged](#compound-rooms) into a garden is garden too, unless it has a `type` of its own. A paved terrace merges no garden (`INVALID_MERGE_TYPE`): put `"type":"garden"` on the one that merges the others, or leave the two apart.

A courtyard the house closes in on every side is outdoors, planted or paved. A window onto it lets in daylight, and a door onto it leads into the open air. But nobody gets into the house through it, so a plan whose only outside doors open onto such a courtyard has `NO_ENTRANCE`, and on a [plot](#plot-specs) the path never leads to one. A courtyard with a gap to the outside, through another terrace or an empty stretch of the grid, is open, and its doors are entrances as any terrace's are. The [courtyard house](../../examples/courtyard-house/) has a garden and a patio in one courtyard.

### Room types

`type` is optional on a `room`: `living`, `kitchen`, `dining`, `bedroom`, `bathroom`, `wc`, `circulation`, `storage`, `utility`, `office`, `sauna`, or `garage`. A type tells `plandl check` what the room is for, so it can report problems such as a bedroom without a window or bed, a kitchen without a cooker, a bedroom entered through the kitchen, or a hall that takes too much of the floor. Untyped rooms get only the geometric checks. The rules for each type are listed in [Checks](../checks/).

### Covered terraces

```json
"terrace:Veranda":{"x":[1,3],"y":[2,3]},
"terrace:Pavilion":{"x":[2,3],"y":[0,1]},
"roof:Veranda":{"note":"A lean-to against the house, falling away from it at 10°.","over":"Veranda"},
"roof:Pavilion":{"note":"A free-standing hipped roof on four posts.","over":"Pavilion","type":"hip","pitch":30}
```

A terrace is covered by a roof of its own, a `roof` with `over`, or by the house's roof, a `roof` with `covers` ([below](#under-the-houses-roof)).

A `roof` with `over` puts a roof on posts over a terrace: a veranda, a covered patio, a porch, a pavilion. `over` names the `terrace`, and the roof takes the [`roof`](#roofs)'s other parameters, which here describe that roof alone and leave the storey's roof as it is: `type` (`"shed"`, `"flat"`, `"hip"` or `"gable"`), `pitch`, `overhang` and `down` (`"top"`, `"bottom"`, `"left"` or `"right"`).

- `"type":"shed"`, the default, is a lean-to: one slope falling towards `down`. Without `down` it falls away from the house, to the side opposite the one where most of the terrace meets the house wall, and a free-standing terrace falls towards `bottom`. A `down` towards a side that is all house wall is `ROOF_DOWN_TO_WALL`, which names the open sides.
- `"type":"flat"` is a flat roof, as a carport's: no parapet, and no `pitch`, `overhang`, or `down`.
- `"type":"hip"` slopes up from every edge, and `"type":"gable"` has gables at its short ends. Both take no `down` or `gables`.
- `pitch` is 10° for `shed` and 35° for `hip` and `gable`, from 5 to 60.
- `overhang` is how far the roof reaches past the terrace's ground, from 0 to 1 m: 300 mm unless you write it, or 0 when the terrace meets another covered terrace, so the two roofs do not run into each other. Where the terrace meets the house, the roof stops at the wall.

The roof covers the terrace's [ground](#a-terraces-ground), 350 mm past its open grid lines, and every terrace [merged](#compound-rooms) with it, so one `roof` with `over`, naming any of them, covers the compound; a second is `DUPLICATE_ROOF`. It stands on 120 mm posts along the open edges, one at each corner and more where an edge is longer than 4.5 m. Where the terrace meets a wall of the house, the wall carries the roof and no post stands there. Your own [columns](#columns) replace the posts: an open edge with a `column` on its grid line rests on its columns, however far apart they are, and gets a post only at an end with neither a column nor a wall. The drawing shades the covered ground and dashes the roof's edge overhead, as for a plot's carport: out past the ground by the `overhang`, or along the ground's open edges without one. The terrace stays outdoor ground: it is not part of the net floor area, and a door from it on the first storey is an entrance.

In the [3D view](../3d-view/) the roof is 2.4 m above the terrace at the edge of its ground, over the posts, and an overhang carries its slope on down past them. A lean-to against the house stays under it: its top keeps 50 mm below the underside of the house's eaves, or 150 mm below the sills of the storey above where that storey's wall stands over it. To fit, its eaves come down to 2.1 m, and then its slope flattens. Below 15° the roof is a metal sheet, from 15° tiles.

A post is as solid as a wall: furniture on one is `FURNITURE_OVERLAP`, and a post in a door's landing or a piece of furniture's clearance is `CLEARANCE_BLOCKED`, which gives the `offset` that moves the door or the furniture beside it. A `barbecue` under the roof is `MISPLACED_FIXTURE`. `over` must name a terrace on the roof's own storey (`UNKNOWN_ROOF_TERRACE`, `WRONG_STOREY`), and `check` warns when the storey above already stands over the whole terrace (`ROOF_NOTHING_TO_COVER`). `plandl orient` turns `down` with the plan. The [veranda example](../../examples/veranda/) has a lean-to and a pavilion, and the [Defaults](../defaults/#covered-terraces) page gives the sizes and their sources.

#### Under the house's roof

```json
"terrace:Terrace":{"x":[1,3],"y":[0,1]},
"roof":{"note":"The house's hip roof, over the terrace as well.","covers":["Terrace"]}
```

`covers` on the storey's own [`roof`](#roofs) lists the terraces that roof carries on over. `type`, `pitch`, `overhang`, `down`, and `gables` then describe one roof over the outline of the rooms and those terraces together, at the height of the house's roof. Use it for a terrace in a notch between two wings, at a cut-away corner, or along a whole side under the main roof; use a `roof` with `over` for a veranda or porch built on lower down, or a pavilion that stands free. One plan may have both, over different terraces. `gables` may name a terrace's open side, such as `Terrace.bottom`, for a gable over it.

The terrace stays outdoor ground, as under a `roof` with `over`: it is not part of the net floor area, and its doors and windows still lead outside. The roof stands on the house's walls and, along the terrace's open edges, on your [columns](#columns) or on posts by the same rule as `over`; they reach up to the ceiling under the roof. The drawing shades the covered ground and dashes its open edges, and a `barbecue` there is `MISPLACED_FIXTURE`. Naming one terrace of a [merged](#compound-rooms) compound covers all of it.

Each terrace in `covers` must be on the roof's own storey (`UNKNOWN_ROOF_TERRACE`, `WRONG_STOREY`), have no `roof` with `over` of its own (`DUPLICATE_ROOF`), and lie beside a room this roof covers, or beside another terrace in `covers` that does (`ROOF_TERRACE_APART`). A room under the storey above has that storey's roof, not this one, so a terrace beside only such rooms takes a `roof` with `over`. Where the storey above stands over part of the terrace, the roof covers the rest; where it stands over all of it, `check` warns (`ROOF_NOTHING_TO_COVER`). The [terrace under the house's roof](../../examples/terrace-under-roof/) is an example.

### Outside steps and railings

```json
"terrace:Porch":{"x":[1,2],"y":[0,1],"steps":{"wall":"bottom"},"railing":{}},
"terrace:Deck":{
  "x":[0,2],
  "y":[4,5],
  "steps":{"wall":"top","offset":2200,"width":2400,"treads":3},
  "railing:1":{"wall":"left","type":"slats"},
  "railing:2":{"wall":"top","type":"solid"},
  "railing:3":{"wall":"right","type":"glass"}
}
```

`steps` and `railing` are parts of a `terrace` that stand along its edge. Each is on one side, `"wall":"bottom"`, `"top"`, `"left"` or `"right"`, and takes all of it, or the part `width` long that starts at `offset` from the side's left or bottom end. Write both or neither. A terrace without them is drawn as before. More than one of a kind takes a name in its key, as furniture does: `railing:1`, `railing:2`.

**Steps** go down to the ground outside the edge, each tread 300 mm deep, 2 of them unless `treads` says (1 to 20). They count in no area, and not in the house's size. Steps with the same number of treads on two sides that meet go on round the corner. Only a terrace on the ground storey has ground to go down to (`STEPS_NO_GROUND`), and only on a side open to the outside (`STEPS_NOT_OUTSIDE`).

**A railing** stands just inside the edge, so the terrace's area stays as it is:

| `type` | what it is | height | thickness |
| --- | --- | --- | --- |
| `open` (the default) | a railing one sees through | 1 m | 40 mm |
| `solid` | a parapet | 1 m | 100 mm |
| `glass` | glass panes under a handrail | 1 m | 40 mm |
| `slats` | a slatted screen, for privacy | 1.8 m | 50 mm |

- Without `wall` it takes every stretch open to the outside that no other railing of the terrace has. `"railing":{}` is the whole edge.
- A side against the house, another terrace or a carport has a railing only when `wall` names it.
- It leaves out the steps, any door or opening in the edge, and the posts and [columns](#columns) that stand there. The deck above has steps in the middle of its parapet, and the parapet is simply `"wall":"top"`.
- Furniture is measured from the edge, as without a railing. A piece that stands in a `solid` one is `FURNITURE_IN_RAILING`, which gives the `padding` that clears it.

Two railings on one stretch are `DUPLICATE_RAILING`, two flights of steps `DUPLICATE_STEPS`, and an `offset` and `width` past the end of the side `STEPS_OUTSIDE_EDGE` or `RAILING_OUTSIDE_EDGE`.

**A door with no terrace** before it takes its steps itself, as the number of treads, or `true` for 2:

```json
"door:outside-Kitchen":{"between":["outside","Kitchen"],"side":"right","width":900,"steps":2}
```

They are 200 mm wider than the door on each side, where nothing of the house is in the way. A door that opens `"outward"` first gets a landing as deep as its leaf, level with the floor. A door to a terrace takes no `steps`: write them on the terrace.

#### Walls on a terrace

```json
"terrace:Porch":{
  "x":[0,2],
  "y":[0,1],
  "partition:Side":{"wall":"left","offset":0,"width":2500},
  "partition:Door":{"wall":"top","offset":4200,"depth":1500},
  "partition:Wind":{"wall":"right","offset":0,"width":2500,"type":"slats"}
}
```

A wall that stands outside is a `partition` in its `terrace`: the closed side of a porch, a wall out from the house beside the front door, a wind screen. It is placed as a [partition in a room](#partitions) is, measured from the edge of the terrace's ground:

- `width` is its length along an open edge, or along the edge between two terraces;
- `depth` is its length out from the house, or in from an edge;
- `padding` holds it off, so it stands free. Along the house's own wall `width` needs one, or it would lie flat against it.

A solid one is 200 mm thick, or as thick as `inner_thickness` where that is more. Glass is 10 mm and slats 40 mm, as in a room. Without `height` it reaches the roof or the storey above it, and stands 2 m high where the terrace is open to the sky. For what stands 1 m high along an edge, write a `railing`.

**It carries the terrace's roof** where it stands along an open edge or ends at one, if it is solid and has no `height`: the [posts](#covered-terraces) it stands in for are left out, and the others are spaced from its ends. Glass, slats and a wall with a `height` carry nothing, and stand between the posts. None of them carries a storey or a balcony; a [`column`](#columns) does, and may stand in the wall.

`plandl check` also looks at what the edge does to the rest of the plan:

- **In the way.** Steps that run into the house, another terrace, a window well, a garage's ramp or other steps are `STEPS_BLOCKED`. So are steps with an `offset` and `width` that go down where a wall stands along the edge; steps along a whole side leave the wall out. A railing leaves out a wall at least 1 m high.
- **Beside windows and doors.** A wall on a terrace may not stand in a door's landing or swing, nor within 600 mm in front of a window, unless it is at most 1200 mm high and the window is not `tall` (`CLEARANCE_BLOCKED`).
- **The way in.** Nobody walks through a railing or a wall. A terrace on the ground with one or the other along every open side, and no steps or gap, is closed like a courtyard, and a door onto it is no entrance (`NO_ENTRANCE`).
- **Under a roof.** A post of a [covered terrace](#covered-terraces) that would stand in the way of the steps moves to their end, and the railing runs from post to post.
- **Upstairs.** A balcony takes a railing too, which then shows in the drawing. Where none is written, the 3D view puts its usual guard.
- **On a plot.** The [path](#gates-and-paths) to a building ends at the foot of the steps of its front door, or of the terrace before it. The steps stay inside the fence, and clear of the other buildings, the trees and the garden furniture.

In the [3D view](../3d-view/) a house on its own stands 250 mm above the ground, so 2 treads make three rises of 83 mm. On a plot, where the lawn is level with a house's floor, a building with outside steps stands 250 mm above it. The [steps and railings example](../../examples/steps-and-railings/) has a porch, a deck, a side door and a balcony.

### Saunas

```json
"room:Sauna":{
  "type":"sauna",
  "x":[2,3],
  "y":[1,2],
  "bench":{"wall":"right","offset":0,"width":2000},
  "heater":{"wall":"right","offset":2150,"padding":100,"width":450}
},
"door:Sauna-Washroom":{"between":["Sauna","Washroom"],"width":700}
```

A sauna is a `room` with `"type":"sauna"`. It needs a `bench` and a `heater`, the sauna heater or stove, and no window. Its door opens outward, out of the sauna, so a bather who faints against it cannot block it: list the sauna first in `between`, and the door swings into the other space. Bathers shower before and after, so a space next to the sauna, through one of its doors or openings, should have a `shower`. The heater keeps its safety distance free in front of it, 500 mm unless you write the figure from its manual with `clearance`, and no tier of a bench may stand there. `plandl check` warns when a door swings into a sauna (`SAUNA_DOOR_OPENS_IN`), when no shower is next door (`SAUNA_NO_SHOWER`), when the bench or heater is missing, and when the sauna is smaller than 1.8 m² or 1.2 m wide. A `heater` anywhere but a sauna is `MISPLACED_FIXTURE`. A door from a hall that swings into the hall, as a sauna door must, is not `DOOR_INTO_CORRIDOR`.

A sauna's benches step down from the wall in tiers, so a `bench` in a sauna has two unless `tiers` says otherwise: an upper bench against the wall, 1 m up where the heat is, and a lower bench in front of it, 550 mm up, where bathers on the upper bench put their feet and from which they climb up. `"tiers":3` adds a footstep in front, for a taller sauna (the tiers 1150, 700 and 250 mm up), and `"tiers":1` is a single bench 900 mm up. Anywhere else a `bench` is an ordinary one to sit on, its seat 450 mm up on open legs. `depth` covers every tier: the lower bench takes 450 mm, a footstep 400 mm, and the upper bench the rest. In a shallower bench the upper one keeps 500 mm and the tiers in front give way, down to 350 mm each. Without `depth` a sauna bench is 1050 mm deep, 1450 mm with three tiers. The ceiling is best 1.1–1.2 m above the upper bench.

```json
"room:Sauna":{
  "bench":{"wall":"top","offset":0,"width":2300,"tiers":3,"depth":1500}
}
```

`check` warns when a bench is too shallow for its tiers (`BENCH_TOO_SHALLOW`), under 850 mm for two and 1200 mm for three, and when the sauna is too shallow for the tiers and the 600 mm in front of the lowest one, where bathers sit with their feet down and step up: `CLEARANCE_INTO_WALL` then gives the `depth`, or the number of `tiers`, that fits.

### Garages and garage doors

```json
"room:Garage":{
  "type":"garage",
  "x":[0,1],
  "y":[0,2],
  "car":{"wall":"top","offset":750,"padding":700,"width":2000}
},
"door:outside-Garage":{"between":["outside","Garage"],"side":"bottom","width":2500,"at":"center","type":"sectional"},
"door:Hall-Garage":{"between":["Hall","Garage"],"width":900}
```

A garage is a `room` with `"type":"garage"`: walls all round, and a `car` parked in it as in a carport. One car needs at least 3.2 × 6.0 m inside, a 1.8 m family car with 700 mm beside each side to open its doors, so `check` reports a smaller garage as `ROOM_TOO_SMALL`. A 2 m wide SUV needs 3.4 m. A garage counts in the net floor area like any room.

A garage door is a `door` with `"type":"sectional"`, `"roller"`, or `"tilt"`. It opens overhead, so it has no leaf to swing: it takes no `hinge` or `opening`, and nothing is checked for a door swing. A sectional door's panels run up and back under the ceiling, a roller door rolls up into a drum over the opening, and a tilt (up-and-over) door tilts up and lies under the ceiling, its lower edge swinging out past the wall as it opens. Drawings show the shut door across the opening on the inside face and, dashed, where it lies when open. The door keeps an 800 mm landing like any door, but a car may stand in it, since the car drives through. `"type":"hinged"`, the default, is an ordinary swinging door; `"sliding"` and `"pocket"` are [sliding doors](#sliding-and-pocket-doors).

`check` warns when a garage has no garage door to the outside (`GARAGE_NO_DOOR`), when a garage door is narrower than 2400 mm, the least for one car (`GARAGE_DOOR_TOO_NARROW`; 4800 mm takes two), and when a garage door does not join a garage to the outside or a terrace (`GARAGE_DOOR_MISPLACED`). The [sauna, pool and garage example](../../examples/sauna-pool-garage/) shows all three, and the [Defaults](../defaults/#saunas-pools-and-garages) page gives the sizes and their sources.

### Compound rooms

```json
{
  "version":"1.0",
  "plan:House":{
    "grid":{"lines_x":[2000,4000],"lines_y":[3000,3600]},
    "room:Wardrobe":{"x":[0,1],"y":[1,2]},
    "room:Bedroom":{"x":[0,2],"y":[0,1],"merge":["Wardrobe"]},
    "door:outside-Bedroom":{"between":["outside","Bedroom"],"side":"bottom","width":900}
  }
}
```

A compound room combines rectangles into a more complex space. Each member is its own non-overlapping rectangle, and the parent lists its members in `merge`; never draw the parent as a bounding box around them, which is `ROOM_OVERLAP`. Walls between members of the compound are omitted. A member keeps its own name for its walls and can have its own `type`, such as an open kitchen merged into a living room. Members with the same `type` are one room to `plandl check`: a bay of a bathroom shares its basin and its area, and a strip open along its whole long side only widens the part beside it. Rooms can merge only rooms, and terraces only terraces. A space cannot have more than one merge parent, and merge cycles are invalid.

### Diagonal walls

```json
{
  "version":"1.0",
  "plan:House":{
    "grid":{"lines_x":[4000,7000],"lines_y":[3000,6000]},
    "room:Bedroom":{"x":[0,1],"y":[0,1],"merge":["BedNook"]},
    "room:BedNook":{"x":[1,2],"y":[0,1],"half":"bottom_left"},
    "room:LivingNook":{"x":[1,2],"y":[0,1],"half":"top_right"},
    "room:Living":{"x":[0,2],"y":[1,2],"merge":["LivingNook"]},
    "door:outside-Living":{"between":["outside","Living"],"side":"top","width":900},
    "door:Living-Bedroom":{"between":["Living","Bedroom"],"width":800}
  }
}
```

`half` on a `room` keeps one triangle of its `x`/`y` rectangle: the one with its right angle at the corner it names, `bottom_left`, `bottom_right`, `top_left`, or `top_right`. A diagonal wall runs between the rectangle's two other corners. The triangle's two other sides, its legs, are sides of the rectangle and lie on grid lines like any wall. The rectangle may span several cells; no wall is drawn on the grid lines inside it.

The other half of the rectangle is either outside, so the diagonal is an outer wall with a window in it, or a `room` with the opposite `half` and the same `x` and `y`, so the diagonal is an inner wall between the two. No other space may share the rectangle (`ROOM_OVERLAP` says which `half` may). Merge each half into the room it belongs to, and the inner diagonal runs at an angle between two rooms: above, the bedroom gains the lower-left triangle and the living room the upper-right one. Merging both halves into one space removes the diagonal.

The diagonal is the side `diagonal`, for example `"wall":"diagonal"` inside `BedNook`, or `BedNook.diagonal` from elsewhere, and `"side":"diagonal"` picks it for a door `between` two spaces. `offset` on it runs along its inner face from the end with the lower X. Its usable length is the hypotenuse of the triangle's inner legs, which `plandl check` lists as the room's inner size: a 4 m by 3 m triangle has legs of 3.8 m and 2.85 m inside its walls, and a diagonal of 4.75 m. A diagonal is never bearing, even on a bearing line's end, and has the inner or outer thickness. Doors and openings go in either kind of diagonal, windows only in an outer one: `"door:outside-Bay":{"between":["outside","Bay"],"side":"diagonal"}` is a front door across a corner of the house, where `Bay` has the outside behind its diagonal. `between` finds an inner diagonal like any other shared wall, as `"door:Living-Bedroom":{"between":["Living","Bedroom"]}` does in the plan above.

Furniture stands only against straight walls: furniture on a diagonal is `FURNITURE_ON_DIAGONAL`. On a leg, the floor in front narrows toward the diagonal, so a piece's depth must fit before the diagonal along its whole width; `FURNITURE_OUTSIDE_ROOM` gives the depth that fits. `half` is for rooms only, not for terraces, stairs, or voids. See the [diagonal walls example](../../examples/diagonal-walls/).

## Names and labels

A space's or a storey's name, the part of its key after the kind, is how the rest of the plan refers to it: in `between`, `merge`, a wall such as `MainBedroom.top`, and `plandl compile --storey`. Write it as a bare word such as `MainBedroom`, `Bed-2`, or `En-suite`: letters, digits, `_` and `-`, starting with a letter or `_`. Names are case-sensitive.

`label` is the text drawn on the plan instead of the name. A `room`, `terrace`, `stair`, `void`, and `storey` take it, and every reference keeps using the name:

```json
"room:MainBedroom":{
  "label":"Main bedroom",
  "type":"bedroom",
  "x":[0,2],
  "y":[0,1],
  "window":{"wall":"bottom","offset":500,"width":1500}
},
"room:En-suite":{"type":"bathroom","x":[2,3],"y":[0,1]},
"door:MainBedroom-En-suite":{"between":["MainBedroom","En-suite"],"width":700}
```

`plandl check` shows a label beside its name, in the room table and in warnings: `Main bedroom (MainBedroom, BEDROOM)`. `plandl describe` and `plandl check --json` carry it as `label`. A `merge` member's label is not drawn, only the compound's, just as a member's name is not; the member still shows its label in `plandl check`.

A name that is not a bare word, such as `"room:Main bedroom"`, still works, but every reference has to spell it out too, `"between":["Hall","Main bedroom"]`, and `plandl check` gives it a `QUOTED_NAME` warning that suggests a bare name and a `label`.

## Storeys, stairs, and voids

A plan without `storey` objects is a single storey, exactly as above. A house with several floors puts each floor in a `storey`, lowest first. Every space, door, opening, column, roof, chimney and vent of a floor goes in its storey, and the windows and furniture in its spaces. A plan's grid and two of its storeys:

```json
"grid":{"lines_x":[4000,5600,9300],"lines_y":[3600,5200,9300]},
"storey:Ground":{
  "height":3200,
  "room:Living":{"type":"living","x":[0,3],"y":[2,3]},
  "stair:Stair":{"x":[2,3],"y":[1,2],"up":"left"},
  "opening:Living-Stair":{"between":["Living","Stair"],"width":1000,"at":"end"}
},
"storey:Upper":{
  "height":2800,
  "room:Landing":{"type":"circulation","x":[1,2],"y":[1,2]},
  "opening:Landing-Stair":{"between":["Landing","Stair"],"width":1000}
}
```

The [two-storey example](../../examples/two-storey/) is a whole house. All storeys share the one `"grid"`, so a wall upstairs always lies on a grid line downstairs, and `x` and `y` mean the same place on every floor. The grid, the `gridline`s, the `"default"` and the `bearing`s apply to the whole building and stay outside the storeys, in the plan itself. `height` is the floor-to-floor height and defaults to 3 m. Names are unique across the whole building, so `Landing.top` and `"between":["Landing","Stair"]` never need a storey prefix; an object that names a room on another storey is an error that says which storey to move it to (`WRONG_STOREY`).

### Stairs

```json
"stair:Straight":{"x":[2,3],"y":[1,2],"up":"left"},
"stair:HalfTurn":{"x":[2,3],"y":[1,2],"up":"right","shape":"u","turn":"right"},
"stair:QuarterTurn":{"x":[2,3],"y":[1,2],"up":"bottom","shape":"l","turn":"left","width":900,"winders":true},
"stair:TwoTurns":{"x":[2,3],"y":[1,2],"up":"bottom","shape":"c","turn":"left"}
```

These are four stairs that could stand in one place, one at a time. A `stair` is written once, in the storey it starts from, and rises to the next storey. It takes the same grid cells on both storeys: on the lower one it is the flight, on the upper one the stairwell. No other space uses those cells, except a room [under the stair](#under-a-stair), a room or terrace [over its first steps](#over-the-first-steps), [the next stair up](#one-stair-over-another), and a room or void on [the floor it leaves free](#the-floor-a-stair-leaves-free). The stair keeps its name on both storeys: connect it with an `opening` (or `door`) in each storey, at its foot on the lower one and at its head on the upper one. Put each opening in the wall across the end of the flight, so you step on and off facing along it. An opening in the wall along a flight's side counts only with its middle within one tread of the first or last step: further along, it opens onto steps already above the floor, or onto a drop to the storey below, and `plandl check` warns `STAIR_WRONG_END`.

A flight runs right up to the wall at its end. Where that wall is solid, you step on or off sideways, on a single tread, even if the floor inside an L or C lies beside it. `check` warns `STAIR_ENDS_AT_WALL` unless the opening leaves at least 400 mm of the flight's width free there.

`up` is the direction you walk up the first flight, and `shape` says how the stair turns:

- `"shape":"straight"`, the default, is one flight filling the rectangle. The first stair above has its foot at the right end and its head at the left end.
- `"shape":"u"` is a half-turn stair: two flights side by side, each half the stair's width, with the turn across the `up` end, as deep as a flight is wide. You climb the first flight toward `up`, turn, and climb the second flight back, so the foot and the head are both at the end opposite `up`, on different halves. On the second stair above you start at the left end of the top half, climb toward the right, turn right, and arrive at the left end of the bottom half. `turn` without `shape` means `"shape":"u"`.
- `"shape":"l"` is a quarter-turn stair. The first flight runs toward `up` along one side, turns in the far corner, and the second flight runs along the `up` end to the other corner, where the head is. Each flight is `width` wide (900 mm by default). The rest of the rectangle, inside the L, is floor on both storeys. On the third stair you start at the top end of the left side, climb toward the bottom, turn left in the bottom-left corner, and arrive at the right end of the bottom side.
- `"shape":"c"` is an L that turns once more. The first flight runs toward `up` along one side, the second along the `up` end, and the third comes back along the other side, so the head is at the end opposite `up` and you step off facing that way. Each flight is `width` wide (900 mm by default), and the rest of the rectangle, inside the C, is floor on both storeys. On the fourth stair you start at the top end of the left side, climb toward the bottom, turn left in the bottom-left corner, climb toward the right, turn left in the bottom-right corner, and arrive at the top end of the right side.

`turn` is the way you turn between the flights, `"left"` or `"right"`, so each flight lies on that side of the one before. Each turn of an L, U, or C is a flat landing, or with `"winders":true` a fan of winder steps, three for each quarter turn. The [stair shapes example](../../examples/stair-shapes/) shows L stairs with a landing and with winders, C stairs with landings and with winders, and a U with winders.

#### Flights of different lengths

The first and last flights of a U or C lie side by side and are equally long, unless one of them says how long it is:

```json
"stair:Stair":{"x":[0,1],"y":[1,2],"up":"top","shape":"u","turn":"left","first":1100}
```

- `"first":<length>` makes the first flight the shorter one, so its foot is further in. `"last":<length>` does the same to the last flight and its head. Write one of them, never both: the other flight fills the rectangle.
- The length is the flight's own, without the landing or winders it turns on. Treads are equally deep in both flights, so it is rounded to whole treads; `plandl infer` writes what came out as `"flights":[1040,2600]`, first flight first.
- What is left in front of the short flight is floor on both storeys. It belongs to the stair, as the floor inside an L or C does, unless a room [takes it](#the-floor-a-stair-leaves-free), and in a C the two are one floor. A room's door may open onto it, on either storey.
- When that floor is at least as deep as the flight is wide, it is a landing: an opening anywhere along it reaches that end of the stair.

A straight stair has one flight, and an L's two are as long as the sides of its rectangle, so neither takes these keys. The [uneven stair example](../../examples/uneven-stair/) is a small house built round such a stair.

The stair counts as circulation, and its floor area counts on the lower storey only. `plandl check` works out the steps from the lower storey's height and the length of the straight flights: risers of 150–200 mm, treads (goings) of at least 220 mm, and as many risers as bring twice the riser plus the going closest to a 630 mm stride. Winders take three of the risers at each quarter turn.

Drawings show every tread, the edges where flights meet the floor or each other, and the walking line: it starts with a dot in the doorway you step on from, and runs to an arrow. On the lower storey it is marked UP; on the upper storey it starts in the doorway at the head and is marked DN.

### Under a stair

The floor under a stair's landing and its later flights is good for a WC, a wardrobe or a store. On the storey the stair starts from, a room takes that floor by taking its cells: write them in the room's `x` and `y`, and nothing else.

```json
"grid":{"lines_x":[1200,2400,6000],"lines_y":[2000,5600]},
"stair:Stair":{"x":[0,2],"y":[1,2],"up":"top","shape":"u","turn":"right"},
"room:WC":{"type":"wc","x":[1,2],"y":[1,2]}
```

The stair is a U between `x` lines 0 and 2, and the WC takes its right half, under the flight that comes back. The grid needs a line there, down the middle of the stair; a [named grid line](#named-grid-lines) adds one to a finished plan without renumbering the others. The wall between the WC and the first flight stands on that line. The room keeps to the lower storey: upstairs the rectangle is the stairwell.

- **Where a room may stand.** The underside of a flight runs 300 mm below the line through its nosings, and the underside of a landing 300 mm below its top; `plandl check` works both out from the stair's steps. A room may take the cells where the underside is at least 900 mm above the floor: the later flights of a U, L or C, usually the landing, and the high part of a straight flight. A room there may run on over [the floor the stair leaves free](#the-floor-a-stair-leaves-free), which has nothing over it. The first steps stay the stair's. Anywhere lower is an error (`ROOM_OVERLAP`) that says how low the stair is there, which part is high enough, and the `x` and `y` to write, or the grid line to add.
- **A part of the next room.** A bedroom or hall that runs on under the flight takes the cells in its own `x` and `y`, or with a small room it [merges](#compound-rooms). There is no wall between them, and the drawing shows the edge of the flight overhead.
- **Open to the steps.** An `opening` between the room and the stair takes the wall beside the steps away: `"opening:Under-Stair":{"between":["Under","Stair"],"width":2000}`. It is open up to the flight above, and a railing follows the steps along it, 900 mm over their nosings. Nobody goes through: it gives no way into the room, and it is not the stair's foot. A door there is an error (`ROOMS_NOT_ADJACENT`).
- **Headroom.** The ceiling slopes with the flight and is highest at its head, so put the door at the high end and the toilet's back at the low end. `LOW_HEADROOM` keeps 2 m over a door, over a hall and over the floor where someone stands at a piece of furniture or in a shower, and 1.5 m over a toilet, a sink, a bed or a seat. A wardrobe is built to the slope, so it may stand where the stair is lower. A `"type":"storage"` room may be low all over, with a door made to fit.
- **Areas.** The room counts all its floor and the stair counts the rest. Floor less than 1.5 m high does not count toward the room's [least size](../checks/#room-type-rules).

Under [a stair that stands over another](#one-stair-over-another) there is no such room: the cells of the stair that arrives from below are its stairwell, open to the flight under it.

The drawing shows the flight over the room in dashed lines, and the [3D view](../3d-view/) its sloping underside. The [rooms under stairs example](../../examples/under-stairs/) has a WC, a corner for a washing machine and a wardrobe there.

### Over the first steps

Upstairs, a room may reach out over a stair's first steps, as far as 2 m stays free between them and the underside of its floor, 250 mm down. A landing or a bedroom over the hall gains 0.5 to 1.3 m that way in storeys of 2.8 to 3 m. The room takes the cells in its own `x` and `y`, and nothing else says so:

```json
"gridline:OverFoot":{"y":2350},
"storey:Upper":{
  "room:Landing":{"type":"circulation","x":[0,1],"y":[0,"OverFoot"]}
}
```

- **How far.** Usually over two to four steps; `plandl check` works it out from the storey's height and the stair's steps. In a U or C stair they are the first flight's, beside the head, never over it. A room too far in is an error (`ROOM_OVERLAP`) that says how much height is left there, and the cells to take or the grid line to add.
- **A terrace** may do the same, such as a roof terrace over the front of a stair. Its floor is taken as 400 mm thick, a room's 250 mm and about 150 mm of insulation, which a flat roof over a heated room needs, so it reaches over two or three steps. The house's outer wall stands at its edge, over the stair. The [3D view](../3d-view/) draws its floor 250 mm thick, as every floor.
- **The edge.** A wall stands between the room and the stairwell. An `opening` there takes it away, with a [railing](#openings-onto-stairs-and-voids) across the drop; nobody goes through it, and a door there is an error (`ROOMS_NOT_ADJACENT`).
- **Areas.** The room counts its floor. The stairwell has none, and downstairs the stair keeps its whole rectangle.

### One stair over another

In a house of three storeys or more, a basement counted, the stair that goes on up may take the cells of the one that arrives:

```json
"storey:Ground":{
  "stair:Lower":{"x":[0,1],"y":[1,2],"up":"top"}
},
"storey:First":{
  "stair:Upper":{"x":[0,1],"y":[1,2],"up":"top"},
  "opening:Head-Lower":{"between":["Head","Lower"],"width":850},
  "opening:Landing-Upper":{"between":["Landing","Upper"],"side":"bottom","width":850}
}
```

- **What fits.** The same `x`, `y`, `shape`, `up` and `turn` always run at one height over each other, and that is how stairwells are usually built. Any other pair may share cells, all or some of them, where 2 m or more is left between the lower stair's steps and the upper one's underside, everywhere people walk. Where less is left it is an error (`ROOM_OVERLAP`) that says how much, where, and what to change.
- **The way up.** On the storey between, people come off the lower stair at its head and step onto the upper one at its foot. Each end needs its `opening`, and one opening may serve both when it is in front of both, as at the end of a U stair.
- **The floor beside them.** No room goes under the upper stair where the lower one's well is. Inside an L or C, a room or a void may take the floor that both stairs leave free.
- **The drawing** of the storey between shows the upper stair, `UP`, as far as a break line where the plan is cut, and past it the lower one, `DN`.

The [townhouse example](../../examples/townhouse/) has two straight stairs one over the other, and a roof terrace over the first steps of the upper one.

### The floor a stair leaves free

The floor inside an L or C, and in front of a [short flight](#flights-of-different-lengths), is the stair's on both storeys until something else takes its cells. A room may, on either storey, and upstairs a `void`:

```json
"grid":{"lines_x":[950,2800,6000],"lines_y":[1600,3700,4700]},
"stair:Stair":{"x":[0,2],"y":[1,3],"up":"top","shape":"l","turn":"right","width":900},
"room:Closet":{"type":"storage","x":[1,2],"y":[1,2]}
```

The stair is an L along the left and the top of its rectangle, and the closet stands inside it. On the lower storey a hall can take the same floor, with a room it [merges](#compound-rooms), and counts it as its own.

- **A room** has walls to the flights beside it. An `opening` takes one away: downstairs with a railing along the [steps](#under-a-stair), upstairs with one across the drop.
- **A void** and the stairwell are one hole, with no wall between them. A railing follows the steps along it.
- **In front of a foot or a head**, a room that takes the floor is the way onto the stair, and needs an `opening` to it there.
- **How far.** A grid line may miss the edge of a flight by half a wall. Further over the steps is an error (`ROOM_OVERLAP`) that says which part is free. A short flight is rounded to whole treads, so it may end a little past the length you wrote: the message gives the line that fits.

### Overhangs, balconies, and double height

Every room on an upper storey should stand over a room or stair of the storey below. A room that is meant to project beyond the storey below is marked `"overhang":true`:

```json
"room:Studio":{"type":"office","x":[0,2],"y":[3,4],"overhang":true}
```

A `terrace` on an upper storey is a balcony or roof terrace: it needs no room below it, and it is not an entrance. A balcony held by the house alone, cantilevered from its floor, reaches at most 1.5 m out from the house. Further out it stands on something: rooms of the storey below, or `column`s on that storey under its outer corners. Otherwise `check` warns (`BALCONY_UNSUPPORTED`) and writes the columns to add. A `void` is an opening in a floor over a room of the storey below, such as the upper half of a double-height living room. It has no floor area, no doors, and is drawn crossed:

```json
"void:LivingVoid":{"x":[0,1],"y":[2,3]}
```

### Openings onto stairs and voids

An `opening` between two rooms is 2100 mm high, with wall over it. One onto a `stair` or a `void` goes up to the ceiling, on either storey: it is written the same way, and nothing sets its height.

```json
"opening:Landing-LivingVoid":{"between":["Landing","LivingVoid"],"width":2400}
```

On the upper storey a 1 m railing stands across such an opening wherever there is a drop behind it:

- **Onto a void**, across its whole width.
- **Onto a stairwell**, everywhere but at the stair's head, where you step off it. In the end of a U stair, the half over the first flight has a railing and the other half is open. The floor inside an L or C stair, and in front of a short flight, stays open too.

Where the openings of every wall that meets at a corner run right up to it, no post is left there, and their railings meet at the corner: a gallery round two sides of a void is open from wall to wall. Write each opening as wide as the clear length of its wall (a 3 m side between two 100 mm walls is 2900 mm). A post stays where a `column` stands, on a `bearing` line, and where one of the walls stops short of the corner. Openings between two rooms, 2.1 m high, keep theirs too.

The drawing shows the railing as two thin lines in the opening, and the [3D view](../3d-view/) as glass. Nobody walks through it: a void leads nowhere, so a room that opens only onto one still needs a door (`UNREACHABLE_ROOM`), and an opening with a railing across all of it keeps no floor free in front of it, unless you write its `"clearance"`.

### Basements and window wells

A basement is a storey below the ground. Mark it `"basement":true` and write it first; with two, the deeper first. The first `storey` without it is the ground storey, whose floor is at elevation 0, and the basements go down from there: `plandl infer` writes `"inferred":{"elevation":-2700,...}` on a 2.7 m basement. A basement is reached by a `stair` written in it, which rises to the storey above like any other stair:

```json
"storey:Basement":{
  "height":2700,
  "basement":true,
  "room:Hobby":{
    "type":"office",
    "x":[0,1],
    "y":[0,1],
    "window":{"wall":"left","offset":1000,"width":1200}
  },
  "stair:Stair":{"x":[1,2],"y":[0,1],"up":"top"},
  "opening:Hobby-Stair":{"between":["Hobby","Stair"],"width":1000,"at":"start"}
},
"storey:Ground":{
  "height":3000,
  "room:Hall":{"type":"circulation","x":[0,1],"y":[0,1]},
  "opening:Hall-Stair":{"between":["Hall","Stair"],"width":1000,"at":"end"}
}
```

A basement has no terrace and no door or opening to `outside` (`BASEMENT_OUTDOORS`) but the garage door of [a garage](#a-garage-in-the-basement). It may be smaller than the storey above, or reach past it, out under the open ground: the [shelter example](../../examples/shelter/) has three wide basements under a small stair cabin. The ground storey is what an ordinary plan's first storey is: it stands on the ground, needs nothing under its rooms, and holds the entrances.

Only the storey just below the ground storey has windows; a window on a storey deeper down is an error (`BASEMENT_WINDOW_TOO_DEEP`), since no well reaches that far. A `window` in an outer wall of that storey looks out into a window well: a pit dug out of the ground in front of it, open to the sky, with retaining walls round it. A well is 1 m deep out from the wall's outer face and 200 mm wider than the window on each side, and its floor is at the window's sill, which is 1100 mm up in a basement, low enough for the window to be a way out in a fire. A window with `"tall":true` has a well that goes down to the floor. So a 2.7 m basement, whose ceiling is at the ground, has wells 2.7 − 0.25 − 1.1 = 1.35 m deep. Nothing is written for a well: it comes with the window.

`plandl check` keeps the wells in the open: a well under a room or stair of the storey above is an error (`BASEMENT_WINDOW_UNDER_HOUSE`); one deeper than 2 m (`WINDOW_WELL_TOO_DEEP`), or one that runs into a terrace of the ground storey or another well (`WINDOW_WELL_BLOCKED`) is a warning. A living room, kitchen, dining room, bedroom or office in a basement needs a window like any other (`NO_WINDOW`). On a storey deeper down, where it cannot have one, it needs a [vent](#fireplaces-chimneys-and-vent-channels) in one of its walls instead: its own, or one that rises past it from a storey below. A vent in the wall between two rooms serves both. A basement no stair reaches is `STOREY_NOT_REACHED`.

The basement's drawing shows each well as an outline outside its wall. In 3D the ground covers the basement and is dug away over each well. Where the basement reaches past the house, the ground over it is level with the ground storey's floor and falls away in a bank at its edge. Cut the house away at the ground storey to look down into the basement, or walk down its stair. The sun lights it only through its windows. The [basement example](../../examples/basement/) is a bungalow over a basement with a guest room, a hobby room, a store and a utility room. Its sizes are listed under [Defaults](../defaults/#basements).

### A garage in the basement

A [garage](#garages-and-garage-doors) may be in the basement just below the ground storey. Write it like any other, with a garage door to `outside`:

```json
"room:Garage":{"type":"garage","x":[0,1],"y":[0,1]},
"door:outside-Garage":{"between":["outside","Garage"],"side":"bottom","width":2500,"at":"center","type":"sectional"}
```

The door comes with the driveway down to it, as a window comes with its well: nothing is written for the ramp. It runs straight out from the door, open to the sky, between retaining walls 200 mm thick. It climbs at 20%, eased to 10% over 2 m at its foot and at its top, so a car does not scrape, and the last metre before the door is level, with a drain across it. So a ramp is five times the storey's height and 3 m long, 16.5 m for a basement of 2.7 m, and 3 m wide between its walls, or 600 mm wider than the door when that is more. The basement is at least 2.35 m high, to fit a 2.1 m door under the floor above, and its ramp is then 14.75 m long.

A ramp is a deep cutting, so nothing may stand over it or in it. `check` rejects one that runs under a room, stair or terrace of the ground storey, into a window well, into another ramp, or across the step of a door above it (`BASEMENT_RAMP`). Put the garage door on another side of the garage, or further along its wall.

On a [plot](#plot-specs) the ramp belongs to its building. It stays on the plot (`BUILDING_OUTSIDE_PLOT`) and clear of the other buildings (`BUILDING_OVERLAP`), the trees (`BUILDING_ON_TREE`) and the garden furniture (`ON_BUILDING`), and paths go round it. A `path` 3 m wide or more to the building is its drive, and ends at the top of the ramp; a narrower one leads to the front door. `check` warns when no drive leads to the ramp (`PLOT_NO_DRIVEWAY`), when the drive's gate is not on a road (`DRIVE_NOT_FROM_ROAD`), and when only the drive reaches the building (`BUILDING_NO_PATH`):

```json
"path:1":{"from":"Drive","to":"House","width":3000},
"path:2":{"from":"Walk","to":"House"}
```

The basement's drawing shows the ramp with an arrow up, and the ground storey's and the plot's with an arrow down. In 3D the ground is dug away along it, a railing guards it where it is deep, and you can walk down it. A ramp is always straight. The [example](../../examples/basement-garage/) is a house on a plot with its garage in the basement.

## Roofs

Every part of a storey with nothing above it has a roof: its rooms, stairs, and voids, less whatever the storey above stands on. Where open air is outside, the roof's edge is an eave, standing out past the outer wall. Where a room or terrace of the storey above is outside, the roof stops there and leans against that storey's wall, made flatter if need be so it stays below the sills of the windows above. The roof is drawn in the [3D view](../3d-view/); the plan drawing does not show it.

A `roof` says what that roof is. Write it in its `storey`, or in the plan itself when it has no storeys, at most once per storey. A `roof` with `over` is not the storey's roof but one on posts over a terrace: see [Covered terraces](#covered-terraces). A storey without one has a hip roof at 35° with its eaves 400 mm out. A roof takes:

- `type`: `"hip"`, the default, slopes up from every eave, so it fits any outline: an L, a courtyard, a diagonal wall.
- `"type":"gable"` ends some eaves in an upright gable wall instead of a slope: the walls `gables` names, or without `gables` the short ends of each wing, never two side by side.
- `"type":"shed"` is a single slope falling towards `down` (`"top"`, `"bottom"`, `"left"` or `"right"`, by default `"bottom"`); its other sides are gables.
- `"type":"flat"` is flat behind a 300 mm parapet, with no eaves. It takes no `pitch`, `overhang`, `down`, or `gables`.
- `pitch` is the slope in degrees, a plain number from 5 to 60: 35 by default, 10 for `shed`.
- `overhang` is how far the eaves stand out past the outer walls, from 0 to 1 m: `400` by default.
- `gables` lists the walls whose eaves end in a gable, by their names: `["Bed1.left","Bed2.right"]`. A wall stands for the whole straight edge of the roof it lies along, so one room's wall can make a gable of a side several rooms share. With `"type":"hip"` it gives a hip roof with gable ends. Each wall must lie along an eave, an outer wall with open air above it, and no two may meet at a corner.
- `covers` carries the roof on over terraces beside the house, so one roof covers the rooms and the terraces: see [Covered terraces](#under-the-houses-roof).

Each kind of roof, any one of them on a storey:

```json
"roof":{"note":"Hipped at 35°, eaves 400mm out: the same as no roof at all."}
```

```json
"roof":{"note":"A lower hip roof with deeper eaves.","pitch":25,"overhang":600}
```

```json
"roof":{"note":"Gables at the short ends of each wing.","type":"gable"}
```

```json
"roof":{"note":"One slope, falling towards the top of the plan.","type":"shed","pitch":12,"down":"top"}
```

```json
"roof":{"note":"Flat, behind a parapet.","type":"flat"}
```

Gables named wall by wall, on a two-room upper storey:

```json
"storey:Upper":{
  "height":2800,
  "room:Bed1":{"type":"bedroom","x":[0,1],"y":[0,1]},
  "room:Bed2":{"type":"bedroom","x":[1,2],"y":[0,1]},
  "roof":{"type":"gable","pitch":40,"gables":["Bed1.left","Bed2.right"]}
}
```

The [two-storey example](../../examples/two-storey/) has this roof. Its defaults are listed under [Defaults](../defaults/#roofs).

`plandl check` rejects a second `roof` on a storey (`DUPLICATE_ROOF`), a pitch or overhang out of range (`ROOF_PITCH_RANGE`, `ROOF_OVERHANG_RANGE`), a wall in `gables` that is not along an eave (`ROOF_GABLE_NOT_EAVE`, which lists the walls that are), and two gables meeting at a corner (`ROOF_GABLES_ADJACENT`). It warns when a `roof` is on a storey that the storey above covers completely (`ROOF_NOTHING_TO_COVER`). `plandl orient` turns `down` and the sides in `gables` with the plan.

## Wall defaults and bearing lines

```json
"default":{"inner_thickness":100,"bearing_thickness":250,"outer_thickness":400},
"bearing:1":{"x":[2,4]},
"bearing:2":{"y":[1]}
```

`"default"` can override any of the three thicknesses, once for the plan. Inner walls may be no thicker than bearing walls, and bearing walls no thicker than outer walls. A `bearing` marks complete vertical (`x`) or horizontal (`y`) grid lines; every wall on a marked line uses bearing thickness where applicable. With storeys, both stay in the plan, outside the storeys, and apply to every storey, and `plandl check` warns when a bearing wall upstairs has no wall under it, and no column under its ends.

### Columns

```json
{
  "version":"1.0",
  "plan:House":{
    "grid":{"lines_x":[4000,8000],"lines_y":[3000,6000]},
    "bearing":{"x":[1]},
    "room:Living":{
      "type":"living",
      "x":[0,2],
      "y":[0,2],
      "window":{"wall":"bottom","offset":1000,"width":2000}
    },
    "door:outside-Living":{"between":["outside","Living"],"side":"top","width":1000},
    "column:1":{"x":1,"y":1},
    "column:2":{"x":1,"y":0,"width":300,"depth":400},
    "column:3":{"x":1,"y":2,"shape":"round","width":400}
  }
}
```

A `column` stands where grid line `x` crosses grid line `y`, from its storey's floor to the ceiling. Both are indices (or names), one column a line. It carries a bearing line, so at least one of the two must be in a `bearing`: otherwise it is the error `COLUMN_NOT_ON_BEARING_LINE`, which names both lines. So an open room can span a bearing line that has no wall on it, with columns under the beam. A grid line with a column on it counts as used.

It is `width` along X by `depth` along Y, 250 mm square unless you write them, and `depth` is `width` when left out. `"shape":"round"` makes it round, `width` across, with no `depth`.

A column stands on its grid lines as the walls do, on each axis by itself:

- On an outer edge, its outer face lines up with the outer face of an outer wall there. An outer edge is an outer wall of the house, also one towards a terrace, or the open side of a terrace. At an outside corner this goes for both axes.
- On any other line it is centred, as an inner wall is: in the middle of a room or a terrace, in an inner wall, and between two terraces.

Where a line is an outer edge on one side of the crossing and an inner wall, or nothing, on the other, the outer edge decides. The column's size does not change the rule. In a wall it is drawn as part of the wall, and one deeper than the outer wall stands out of it into the room as a pier, so the facade stays flat.

A column does not change a room's size or area: `area` and `inner_dimensions` are measured between the walls. It does stand in the way. `plandl check` treats it as a wall for furniture (`FURNITURE_OVERLAP`), clearances and door landings (`CLEARANCE_BLOCKED`) and sliding leaves (`SLIDING_DOOR_BLOCKED`), and warns when it stands in a door, an opening or a window (`COLUMN_IN_OPENING`), in a stair (`COLUMN_IN_STAIR`) or outside every space (`COLUMN_OUTSIDE`). A 250 mm column stands 75 mm out of each side of a 100 mm wall, so a cabinet in the corner beside it starts at `"offset":75`. In an outer wall it is out of the way unless it is deeper than the wall.

A column may stand on a terrace, where it reaches up to the roof over it, if there is one. On the terrace's open edge it carries that roof [in place of posts](#covered-terraces). With storeys, write it in the `storey` it stands on. One upstairs needs a column, a bearing wall or an outer wall under it on the storey below (`COLUMN_NOT_STACKED`). Through a double-height room, write it on both storeys; the upper one stands in the `void`.

### Partitions

```json
"room:Bedroom":{
  "partition":{"wall":"top","offset":900,"padding":1700,"width":2400}
},
"room:Bath":{
  "partition":{"wall":"top","offset":1000,"depth":1000,"type":"glass"}
},
"room:Living":{
  "partition:Low":{"wall":"right","offset":2700,"depth":2700,"height":1100},
  "partition:Screen":{"wall":"bottom","offset":1800,"depth":1400,"type":"slats"}
}
```

A `partition` is a wall that stands inside a room without dividing it: at the end of a wardrobe, between a shower and a toilet, behind a bed. It takes no grid line, and the room stays one room with the area it had. A wall that closes off a room goes on a grid line, as the edge of two rooms.

It is written in its `room`, on one of the room's straight walls, and `offset` and `padding` place it as they place [furniture](#furniture). Write the length it runs:

- `depth` when it stands out from its wall, or
- `width` when it runs along its wall, with `padding` to hold it off.

The other one is its thickness. Leave it out for the default: the plan's `inner_thickness` for a solid partition, 10 mm for `"type":"glass"` and 40 mm for `"type":"slats"`, a row of upright battens. `plandl infer` writes the thickness it used. A partition reaches the ceiling unless `height` says how high it is. It has no doors in it and carries nothing, so it never replaces a bearing wall or a column.

`plandl check` treats a partition as a wall, whatever it is made of:

- Furniture may touch it, not overlap it (`FURNITURE_OVERLAP`). To put a piece's back to it, write the piece from the same wall with `padding` to the partition's far face.
- It may not stand in the floor that a piece, a door or an opening needs, or where a door swings (`CLEARANCE_BLOCKED`), nor where a sliding leaf runs (`SLIDING_DOOR_BLOCKED`) or curtains hang (`CURTAINS_BLOCKED`). What stands behind it is not in the clearance before it.
- It may not stand in front of a window, unless it is at most 1200 mm high and the window is not `tall`.
- It leaves a way at least 600 mm wide between the parts of its room (`PARTITION_DIVIDES_ROOM`).
- A wardrobe near one runs right to it (`WARDROBE_WALL_GAP`), and a cooktop's worktop ends at it.
- A solid or glass one at least 2000 mm high makes a corner for a [corner shower or bath](#corner-baths). A shower draws no glass of its own along such a partition.

A room's daylight does not count partitions. A partition on a terrace is a [wall outside](#walls-on-a-terrace), with a thickness and height of its own. The [partitions example](../../examples/partitions/) has one of each kind.

### Fireplaces, chimneys, and vent channels

```json
"room:Living":{
  "chimney":{"wall":"top","offset":1600,"width":1200},
  "fireplace":{"wall":"top","offset":1600,"width":1200,"padding":300}
},
"room:Den":{
  "fireplace":{"wall":"bottom","offset":3200,"width":1100,"corner":"end"}
},
"room:Studio":{
  "fireplace":{"wall":"top","offset":950,"padding":450,"width":600,"depth":450,"type":"freestanding"}
},
"room:Bath":{
  "vent":{"wall":"bottom","offset":300,"width":300}
}
```

An add-on. A `chimney` and a `vent` are shafts in a wall: a chimney for a fireplace's smoke, a vent channel to draw stale air out of a kitchen, a bathroom or a WC. Each stands on its `wall`, `width` along it from `offset` as furniture does, through the whole wall and `depth` out from its inner face into the room, a chimney breast. Without `depth` it stands out as far as it needs to be 400 mm deep with its wall (a chimney, round a 200 mm flue) or 250 mm (a vent, round a 150 mm flue): 300 mm out of a 100 mm inner wall, not at all out of a 400 mm outer wall. `width` is at least that size too, or it is `INVALID_PARAMETER`. Like furniture, it goes in the room whose wall it stands in, or in the plan or storey with a named wall, `"wall":"Living.top"`.

Written in a `storey`, a shaft rises from its floor through every storey above that stands over it, and out of the roof over the last, or out of the ground when that is a basement with only the ground over it; write it once, on the lowest storey it starts from. It is drawn on each of those storeys as a hatched block in the wall, with its flue, and nothing there may use its place. `plandl check` treats it as it does a column: furniture on it is `FURNITURE_OVERLAP`, a door, opening or window in it, or a leaf swinging into it, `SHAFT_IN_OPENING`, a stair through it `SHAFT_IN_STAIR`, and in a clearance it is `CLEARANCE_BLOCKED`, each with the `offset` that clears it.

A `fireplace` is furniture: against its wall, its fire in the middle of its front, 500 mm deep. `"corner":"start"` or `"end"` stands it in the corner at that end of its wall, its front cut across the corner, as deep as it is wide unless `depth` says. `"type":"freestanding"` is a metal stove on legs, 300 mm off its wall unless `padding` says, its flue pipe rising from its top and running back into the wall. Each keeps 900 mm clear in front (`clearance` changes it): the hearth, fireproof floor 500 mm deep and 150 mm past each side, drawn in front of it, and room beyond so nothing that burns stands near the fire.

A fireplace's flue joins the `chimney` behind it, on its storey or rising from one below: behind the middle of a fireplace or a stove, behind the corner of a corner fireplace. One indoors without one is `FIREPLACE_NO_CHIMNEY`, which writes the `chimney` to add. A fireplace may stand in front of its chimney's breast, or into it, and the fireplaces of several storeys may share one chimney.

Above the roof a chimney's stack rises 900 mm above where it leaves the roof, and 600 mm above any roof within 3 m of it, whichever is higher (NFPA 211's 3-2-10 rule); a vent's rises 500 mm. A chimney low on a slope, or beside the wall of a higher storey, needs a tall stack: one more than 4.5 times its least width, its wall counted, is `CHIMNEY_STACK_TALL` (Approved Document A), which says how high it must go and how wide it would have to be. Put chimneys near the ridge, in a wall down the middle of the house. In the **3D** view each chimney and vent rises through its storeys and out of the roof as a brick stack with a cap, a chimney's with a clay pot, and a click on a fireplace lights its fire, or puts it out.

The [fireplaces example](../../examples/fireplaces/) has all three kinds, and the [three-storey house](../../examples/three-storey-house/) a chimney and vent channels through all its floors.

## Inference

```json
{
  "version":"1.0",
  "plan:House":{
    "grid":{
      "lines_x":[3000,8000],
      "lines_y":[1000,4000],
      "inferred":{"outer_dimensions":[8700,4700],"outer_area":40.89,"perimeter":26800}
    },
    "room:Living":{
      "type":"living",
      "x":[0,1],
      "y":[0,2],
      "window":{"wall":"left","offset":1000,"width":1500}
    },
    "room:Store":{"type":"storage","x":[1,2],"y":[0,1]},
    "room:Bedroom":{
      "type":"bedroom",
      "x":[1,2],
      "y":[1,2],
      "inferred":{"inner_dimensions":[4900,2900],"area":14.21,"access":["Living"]},
      "window":{"wall":"right","offset":1000,"width":1200},
      "bed":{"wall":"bottom","offset":1000,"width":1600,"inferred":{"depth":2000}}
    },
    "door:outside-Living":{"between":["outside","Living"],"side":"bottom","width":900},
    "door:Living-Store":{"between":["Living","Store"],"width":800},
    "door:Living-Bedroom":{
      "between":["Living","Bedroom"],
      "width":800,
      "inferred":{
        "wall":"Bedroom.left",
        "offset":100,
        "hinge":"left",
        "opening":"inward",
        "connects":["Bedroom","Living"],
        "swings_into":"Bedroom"
      }
    }
  }
}
```

An object's `"inferred"` holds facts the compiler computes. You never have to write them: `plandl infer` rewrites the plan with the current values, so the facts sit in the object they describe. Normalized output always uses recomputed values.

The facts are:

| Object | Its `"inferred"` |
|---|---|
| `"grid"` | `outer_dimensions`, `outer_area`, `perimeter`, and with storeys `total_area` (all storeys) |
| `storey` | `elevation` (floor level above the first storey), `area` (net area of its rooms and stairs) |
| `room`, `terrace` | `inner_dimensions`, `area`, `access` (the spaces its doors and openings lead to); for a terrace, `inner_dimensions` and `area` measure its [ground](#a-terraces-ground): past its grid lines where it faces the open, up to the house wall's outer face |
| `stair` | `inner_dimensions`, `risers`, `riser` (riser height), `going` (tread depth), `access` (on both storeys) |
| `void` | `inner_dimensions`, `area` |
| `building` (on a plot) | `outer_dimensions` (after the turn), `area` (the net area of its plan, all storeys) |
| `door`, `opening` | `connects`, `swings_into`, and with `between` also `wall`, `offset`, `hinge`, `opening`, `slide`, those the door has |
| furniture | `depth`, when the standard depth is used |

A terrace has an `area` of its own, but it is not floor inside the building. The net area `plandl check` prints, a storey's `area` and `total_area` count only rooms and stairs.

`outer_dimensions` is the size of the house: the rectangle round the outer faces of its outer walls, on all storeys. Terraces and porches are not counted. `outer_area` and `perimeter` are that rectangle's area and the length round it. A plan with no outer walls, such as a terrace alone, is measured over its whole grid.

If you write a value in `"inferred"` yourself, `plandl check` compares it with the computed one and reports `INFER_MISMATCH` when they differ. Writing an expectation such as `"inferred":{"area":12}` on a bedroom is a cheap way to find out whether the plan is what you think it is. Resolved JSON uses millimetres and square millimetres.

## Windows, doors, and openings

### Between two spaces

```json
"door:outside-Hall":{"between":["outside","Hall"],"side":"bottom","width":900},
"door:Hall-Bedroom":{"between":["Hall","Bedroom"],"width":800,"at":"end"},
"opening:Kitchen-Dining":{"between":["Kitchen","Dining"],"width":1200,"at":"center"}
```

The usual way to write a door is to name the two spaces it connects. The compiler finds the wall they share and places the door there. Such a door or opening belongs to the plan, or to its storey, not to either space: one with `between` inside a room is `DOOR_IN_ROOM`, which says where to move it. Name it after its two spaces, as above, or anything else unique beside it.

`"at":"start"` (the default) puts it 100 mm from the corner at the low X or Y end of the shared stretch, `"at":"end"` at the other end, and `"at":"center"` in the middle. A door is hinged on the corner side and swings into the second space, so listing the hall first makes doors open into the rooms. `outside` names the exterior; `"between":["outside","Hall"]` is an entrance into the hall.

When the spaces share more than one wall, which is always the case with `outside`, `side` picks the side of the second space to use: `top`, `bottom`, `left`, `right`, or `diagonal` for the diagonal of a [half room](#diagonal-walls). Without it, the longest shared stretch is used. `hinge` and `opening` can still override the defaults, and [`leaves` and `type`](#double-doors) make it a double, sliding or pocket door. If the spaces share no wall, or not enough of it for the width, `check` rejects the plan and lists what the room does border.

`plandl infer` writes the chosen `wall`, `offset`, `hinge`, `opening` and `slide` in the door's `"inferred"`, those the door has and you did not write yourself.

### On a named wall

```json
"room:Bedroom":{
  "window":{"wall":"right","offset":1000,"width":2000,"curtains":true},
  "door":{"wall":"left","offset":3000,"width":800,"hinge":"left","opening":"inward"}
},
"room:Living":{
  "opening:1":{"wall":"left","offset":1000,"width":3000}
}
```

Windows are always written this way, in the room whose wall they are in, and doors and openings can be when the exact position matters. All three use the same wall and offset coordinates as furniture. `hinge` is `left` or `right` as seen from inside the room the door is in and defaults to `left`, except beside a corner (below). `opening` is `inward` or `outward` relative to that room and defaults to `inward`.

A door on an inner wall is a door of the adjoining room too. `plandl describe` lists it for both rooms, the other one mirrored: its side, hinge, and swing reversed, and its offset recomputed from the adjoining room's inner wall face. Write each door once, in either room, never in both. Its `"inferred"` says which spaces it `connects` and which one it `swings_into`.

Windows belong in outer walls, the walls to the outside or to a terrace. Doors and openings are what connect rooms: every room needs one, and the plan needs a door to `outside`.

### Door width and leaf

A door's `width` is the structural opening in the wall, between the outer edges of its frame. The frame takes 50 mm on each side, so the leaf is `width` − 100 mm wide, and it is 40 mm thick. That is a typical interior door set: an 826 mm leaf hangs in an opening about 926 mm wide, and leaves are 35–44 mm thick. A door with `"width":900` has an 800 mm leaf.

The leaf hangs on the inner edge of one jamb and sweeps a quarter circle as wide as the leaf, on the side the door opens to. `plandl check` uses that circle for furniture in a door swing and for two doors swinging into each other, and the door's landing on that side is at least as deep as the leaf is wide. Drawings show both jambs, the leaf open at 90°, and the arc from its free end back to the other jamb. An `opening` has no frame or leaf: its `width` is all clear. Nor has a [garage door](#garages-and-garage-doors) (`"type":"sectional"`, `"roller"`, or `"tilt"`), which opens overhead: its `width` is the clear way in. Between two rooms a door often stays open, so `plandl check` also warns when its open leaf stands in front of another doorway, within 600 mm and over more than half of it (`DOOR_BLOCKS_DOORWAY`), and says when the other `hinge` clears it. A door to the outside or a terrace is shut behind you and does not count.

A door beside a corner hangs from the corner's side, so that open, its leaf folds back flat against the wall there instead of sticking out into the room. Without `hinge`, a door whose handle would come within 500 mm of a wall on the side it opens to is hung from that side, when its leaf swings clear of everything there; a door in the middle of its wall keeps `left`, or with `between` the end it is placed at. A `hinge` written the other way gets advice (`DOOR_HINGE_SIDE`) that gives the side to write.

### Double doors

```json
"door:Hall-Living":{"between":["Hall","Living"],"width":1500,"at":"center","leaves":2}
```

`"leaves":2` is a double door: a pair of leaves, one hinged on each jamb, that meet in the middle. Each is half the width of a single leaf, so each sweeps its own, smaller quarter circle: the pair above has two 700 mm leaves. `opening` swings both the same way, and a pair takes no `hinge`. Ready-made pairs are 1.2–1.7 m wide. In the [3D view](../3d-view/) the two leaves open and shut together.

### Sliding and pocket doors

```json
"door:Hall-Bath":{"between":["Hall","Bath"],"width":800,"type":"pocket","slide":"end"},
"door:Hall-Pantry":{"between":["Hall","Pantry"],"width":900,"type":"sliding"},
"door:Hall-Dining":{"between":["Hall","Dining"],"width":1600,"at":"center","type":"sliding","leaves":2}
```

`"type":"sliding"` hangs its leaf on the face of the wall and slides it along; `"type":"pocket"` slides it into the wall. Neither swings, so neither takes `hinge`, and no floor is swept. They need wall instead: the leaf is as wide as the opening (`width`), so it laps the frame by 50 mm each side, and open it needs as much free wall beside the opening.

- `slide` is the end of the wall the leaf slides toward to open: `"start"` the low X or Y end, where `offset` is 0, `"end"` the high one. Both rooms name the same end. Without it, the door slides toward the end with more free wall, and `plandl infer` writes which.
- `opening` on a `sliding` door is the side of the wall its leaf hangs on: `"inward"`, the default, in the room the door is in, or in the second space of `between`; `"outward"` on the other side. A `pocket` door is inside the wall and takes no `opening`.
- `"leaves":2` is a pair that parts in the middle, each leaf half as wide and sliding to its own side, so it needs half as much wall on each side and takes no `slide`.

A drawing shows a sliding leaf open, along the wall, with the place it shuts over dashed across the opening, and a pocket leaf half out of the white slot it slides into; an arrow shows the way each opens. `plandl check` warns when the free wall is too short before the wall ends, another wall meets it, or another door, opening or window (`SLIDING_DOOR_NO_WALL`), when furniture stands or hangs within 60 mm of the wall where a sliding leaf runs (`SLIDING_DOOR_BLOCKED`), and when a pocket is cut into a wall thinner than 100 mm (`POCKET_WALL_TOO_THIN`) or into a bearing or outer wall (`POCKET_IN_BEARING_WALL`). It also warns about what is fixed to the wall a pocket is in, on either side: a basin, toilet, bidet, shower or bath with its pipes there, or a wall cabinet, hood or row of hooks screwed to it (`POCKET_WALL_FIXTURE`). Furniture may stand against that wall, and a mirror may hang on it. The 800 mm landing on each side stays, as for any door.

### Tall windows

```json
"room:Living":{
  "window":{"wall":"right","offset":2600,"width":2000,"tall":true}
}
```

A window is fixed glass: nobody goes through it, and whatever opens is a `door`. (A plan does not say which windows have a sash to open for air, so `check` still keeps a `cooktop` out from under every window.) `"tall":true` takes its glass down to the floor, and a tall window keeps the usual head, level with the doors, and loses its sill and the wall under it. `"tall":"ceiling"` takes the glass up to the ceiling as well, 2.75 m in a 3 m storey, so the glass goes on over a [door set into it](#doors-in-windows). Drawings show a tall window in the blue of the other windows, with the gap through the wall white between grey jamb lines, and tell it apart in two ways: there are no sill lines on the wall faces, its glass is drawn doubled in the middle of the wall, and a thin grey threshold runs across the opening just inside the outer face, where the floor runs out to the outside.

A tall window keeps the same 600 mm [clearance](#clearances) as any other, free of tall furniture, a wardrobe or a fridge. A sofa, a desk or a bed may stand before it, though it then hides the foot of the glass. A window lets in light, but it is not a way in or out: a way onto a garden or a balcony is a `door`. In the [3D view](../3d-view/) the sun reaches further into the room through a tall window, and above the first storey one with no floor outside it, terrace or room, has a glass guard across it outside, as high as a balcony's.

### Glass doors

```json
"door:outside-Hall":{"between":["outside","Hall"],"side":"bottom","width":1000,"glass":true},
"door:Hall-Living":{"between":["Hall","Living"],"width":1500,"at":"center","leaves":2,"glass":true},
"door:Hall-Study":{"between":["Hall","Study"],"width":900,"type":"pocket","glass":true}
```

`"glass":true` makes a door's leaves glass, a pane in a frame: an entrance, a patio door, or a door between two rooms. It goes on a hinged, double, sliding or pocket door, not on a garage door, and changes nothing else about the door: its width, its swing and its landings are the same.

A glass door in an outer wall, to the outside or to a terrace, lets in daylight, so a living room, kitchen, dining room, bedroom or study with one needs no window (`NO_WINDOW`). One between two rooms does not count. Drawings show the leaves and their swing in the window blue, where an ordinary door's are green. In the [3D view](../3d-view/) you see through them and the sun shines through them.

Above the first storey, a door to `outside` with no floor outside it has a guard across it, and is no way in or out: a Juliet balcony. The guard stands outside, so the door opens inward; `"opening":"outward"` there is `DOOR_OVER_DROP`. With a `terrace` outside it, it is the door to a balcony.

### Doors in windows

```json
"room:Hall":{
  "window":{"wall":"bottom","offset":400,"width":2400,"tall":"ceiling"},
  "door":{"wall":"bottom","offset":1100,"width":1000,"glass":true}
},
"room:Study":{
  "window":{"wall":"top","offset":500,"width":2300},
  "door":{"wall":"top","offset":500,"width":900,"glass":true}
}
```

A `door` that lies wholly inside a `window` on the same wall is set into it. Write both, each with its own `offset` and `width`; there is nothing else to write. The window's glass goes on beside the door, on one side or both, and over it when the window is higher than the door, which is `"tall":"ceiling"`:

- `"tall":"ceiling"` with a door in it is a glass wall: here 700 mm of glass on each side of the entrance and 650 mm over it.
- `"tall":true` is as high as the doors, so the glass is only beside the door.
- A window with a sill keeps its sill and the wall under it beside the door: a balcony door with a window next to it.

The door may be glass or solid, and hinged, double or sliding. A sliding leaf needs no free wall there: it runs along the glass, in the frame of a tall window that reaches as far as it slides. A `pocket` door has no wall to slide into, so it cannot be set into a window. One window may hold several doors. The door keeps its landings and its swing, and the window keeps its 600 mm only in front of the glass beside the door. A door that sticks out of the window is `OPENINGS_OVERLAP`, and the message gives the `offset` or the `width` that fits it in.

### French windows

French windows are glass doors: a `door` with `"leaves":2,"glass":true`, in a `window` of their own width when they have `curtains`. A window never opens, so it takes no `opening`, `leaves` or `hinge`:

```json
"room:Living":{
  "window":{"wall":"top","offset":4200,"width":2000,"tall":true,"curtains":true},
  "door":{"wall":"top","offset":4200,"width":2000,"leaves":2,"glass":true}
}
```

The door connects the room to the terrace or the garden, so it also keeps an 800 mm landing on each side.

### Curtains

`"curtains":true` on a `window` hangs curtains in front of it. They take floor like furniture: 150 mm out from the inner wall face, and 200 mm past each side of the window so they can be drawn clear of the glass, as far as the wall goes. Furniture may not stand there (`CURTAINS_BLOCKED`), so a desk or a counter under a curtained window needs `"padding":150` or more. Drawings show the curtains drawn open: the track along the wall across the window, and the fabric gathered in a zigzag at each side. The [3D view](../3d-view/) hangs them from a rod over the window, down to the floor.

## Furniture

The kinds of furniture are `bed`, `cot`, `desk`, `cabinet`, `wall_cabinet`, `sink`, `fridge`, `oven`, `cooktop`, `hood`, `mirror`, `sofa`, `armchair`, `tv_stand`, `table`, `island`, `toilet`, `bidet`, `shower`, `bathtub`, `wardrobe`, `hooks`, `shoe_bench`, `washer`, `dishwasher`, `lounger`, `car`, `bench`, `heater`, `barbecue`, `plant`, and `planter`; a [plot](#plot-specs) and a [garden terrace](#a-terrace-that-is-a-garden) add `tree`, `bush`, and `flowers`, and its `carport` and `pool` hold a car and a pool. Their standard depths and typical widths are listed in the [guide](../../guide.txt) and on the [Defaults](../defaults/) page.

```json
"room:Bedroom":{
  "type":"bedroom",
  "x":[1,3],
  "y":[1,2],
  "bed":{"wall":"bottom","offset":1000,"padding":50,"width":1800}
}
```

A piece of furniture goes in the room or terrace it stands in, named by a number or anything else unique there. `wall` is one of the space's sides, `top`, `bottom`, `left`, or `right`, as drawn (furniture never stands on a [diagonal](#diagonal-walls)). They are not compass directions: a plan can be turned to suit its site, and the wall names stay the same. A piece may also stand in the plan, or its storey, with a named wall: `"wall":"Bedroom.bottom"`. `offset` runs along the inner wall face from its lowest X or Y coordinate. `padding` is the gap from that face and defaults to zero. `width` runs along the wall; optional `depth` extends into the room and otherwise uses the furniture type's standard depth. In a compound room a piece may stand across into the other members, since no wall divides them: it must stay on the compound's floor, not on its wall's member. A `sofa` on the bottom wall of an open kitchen merged into the living room, with `"padding":3600`, can stand in the living room, facing a TV on `Living.top`.

`rotate` turns a piece about its middle, in whole degrees clockwise as drawn, from 0 to 359: an armchair angled toward the TV, or facing out of a corner.

```json
"room:Living":{
  "armchair:1":{"wall":"left","offset":300,"padding":300,"width":850,"rotate":15},
  "armchair:2":{"wall":"top","offset":180,"padding":180,"width":850,"rotate":315}
}
```

- At 0, or without `rotate`, a piece stands square to its wall, its back to it. `offset`, `padding`, `width` and `depth` place it there first; then it turns on the spot, so changing `rotate` never moves its middle. A quarter turn to the left is 270, not -90.
- Turned, its corners swing out: an armchair 850 mm square needs 100 mm of `padding` at 15 degrees, 160 mm at 30 and 180 mm at 45, and as much `offset` in a corner of the room. Where a corner would stand in a wall, `FURNITURE_OUTSIDE_ROOM` gives the `offset` and `padding` that hold it.
- Everything about the piece turns with it: its clearance, a desk's or a table's chairs, a bed's nightstands, a sofa's corner. `front`, `back`, `start` and `end` stay the piece's own sides.
- Loose furniture turns: `bed`, with its nightstands and foot bench, `cot`, `sofa`, `armchair`, `desk`, `table`, `tv_stand`, `cabinet`, `wardrobe`, `island`, `bench`, `shoe_bench`, `lounger`, `barbecue`, `planter` and `flowers`. What hangs on its wall (`wall_cabinet`, `hood`, `mirror`, `hooks`), is piped to it (`sink`, `toilet`, `bidet`, `shower`, `bathtub`, `washer`, `dishwasher`), stands in a row of kitchen units (`fridge`, `oven`, `cooktop`) or is fixed in its place (`heater`, `fireplace`, `pool`, `car`) takes no `rotate`, nor does a `plant`, a `tree` or a `bush`, which is round. A sink or cooktop is not set into a turned cabinet or island.
- [`plandl orient`](../tooling/) keeps the look: a turned plan leaves `rotate` as it is, since it counts from the piece's wall, and a mirrored one writes 360 less it.

A compound's wall steps where one member's wall gives way to another's: `Living.bottom` runs along the hall wall under the living room, then along the kitchen's far wall under an open kitchen. Each such stretch is a wall segment, and `offset` counts along the segments one after another. A piece placed on one segment may run on past its end, across the step, if all of it stays on the compound's floor; its `offset` and `padding` count on the segment it starts on. So a sofa with its back to the hall wall can run on across the opening into the kitchen, centred under a TV on `Living.top`.

Outside such a step, furniture must fit on one wall segment and within the room perpendicular to the wall. `offset` starts at the inside corner, not at the grid line: a room between grid lines at 0 and 4 m has inner faces at 50 mm and 3950 mm, so its top and bottom walls are 3.9 m long. Items on perpendicular walls meet in the corner, and a door's leaf sweeps a quarter circle as wide as the leaf (`width` − 100 mm, see [Door width and leaf](#door-width-and-leaf)), so keep furniture clear of both; `plandl check` reports overlaps and furniture in door swings.

A bed's nightstands are part of the bed. `nightstands` with `"start"`, `"end"`, or `"both"` puts a 450 mm wide, 400 mm deep nightstand against the wall beside the headboard. `start` is the end at the lowest X or Y coordinate. `offset` and `width` stay the bed's own, so the nightstands stand on the wall beyond them. They must fit on that wall, and `plandl check` counts them for overlaps and door swings.

A bench at the foot of a bed is part of the bed too: `"foot_bench":true`. It stands against the foot, always centred on the bed and 200 mm shorter than the bed is wide, so it follows when the bed moves or changes width. It is 400 mm deep, and the 600 mm of clear floor starts from its front, on a single bed too, so a 2 m bed with a bench takes 2.4 m from its wall and 3 m with the floor past it. Write no `bench` for it: one of its own there is in the bed's way (`CLEARANCE_BLOCKED`).

```json
"room:Bedroom":{
  "bed":{"wall":"top","offset":1000,"width":1600,"nightstands":"both","foot_bench":true}
},
"room:Living":{
  "sofa:1":{"wall":"top","offset":0,"width":2800,"corner":"start"},
  "sofa:2":{"wall":"bottom","offset":0,"width":2600,"chaise":"end","return":1700},
  "armchair":{"wall":"right","offset":1000,"width":850},
  "tv_stand":{"wall":"left","offset":1200,"width":1600}
},
"terrace:Patio":{
  "lounger":{"wall":"top","offset":500,"width":700}
}
```

A `cot` is a baby's cot, or crib. It stands with a long side on its wall, about 1250 mm of `width` and 700 mm deep, or end-on, with `depth` the longer: `"width":700,"depth":1250`. A cot bed is about 1450 × 760 mm. One whose longer side is under 900 mm is an error. A `bedroom` with a cot and no bed is a nursery, and complete.

A cot keeps 600 mm clear along one long side, to lift the child out: its front, or end-on the freer of its two sides. With a long side right against a bed's side, within 50 mm of it, it is a bedside cot: it is reached from the bed, so it needs no clear side of its own and is not in the bed's way; [turned](#furniture) at an angle to the bed it is not one. `padding` takes it past a nightstand:

```json
"room:Main":{
  "bed":{"wall":"top","offset":1000,"width":1600,"nightstands":"both"},
  "cot":{"wall":"top","offset":2600,"padding":400,"width":700,"depth":1250}
},
"room:Nursery":{
  "cot":{"wall":"left","offset":300,"width":1250}
}
```

Stand a cot 300 mm or more from any window, out of the sun and out of reach of blind cords (`COT_AT_WINDOW`, advice). The [Defaults](../defaults/#cots) page has the sources.

A `table`'s `width` × `depth` is its top, and chairs are drawn round it. `chairs` lists the sides they stand on: `"front"` (away from the wall), `"back"` (toward it), `"start"`, and `"end"`, or `[]` for none. Without it, chairs stand on the front and back, one per 650 mm of `width`, and at both ends of a table 700 mm or more deep. Leave `back` out to push a table against its wall, or leave out an end as well to put it in a corner:

```json
"room:Kitchen":{
  "table":{"wall":"top","offset":1000,"width":1200,"chairs":["front","start","end"]}
},
"room:Dining":{
  "table":{"wall":"top","offset":0,"width":1200,"depth":800,"chairs":["front","end"]}
}
```

`"shape":"round"` makes the top round, `width` across. A round table is as deep as it is wide, so leave `depth` out: a different `depth` is an error that points you to `"shape":"oval"`. An oval is drawn as a stadium, two semicircles `depth` across joined by straight sides, the shape an extending round table takes with its leaf in. Its `width` runs along the wall and must be longer than its `depth`, which is 1000 mm unless you write it; to turn an oval the other way, stand it on a wall at right angles.

```json
"room:Dining":{
  "table:1":{"wall":"top","offset":1500,"padding":1100,"width":1000,"shape":"round"},
  "table:2":{"wall":"left","offset":1200,"padding":1100,"width":1800,"shape":"oval"}
},
"room:Nook":{
  "table":{"wall":"bottom","offset":1700,"width":900,"shape":"round","chairs":["front","start","end"]}
}
```

Chairs stand round a round or oval top, facing its middle, one per 650 mm of its edge. With chairs all round, a round table has one facing its front, and an oval one at each end; an oval always seats an even number, so a 900–1000 mm round table seats 4 and a 1600–1800 × 900–1000 mm oval seats 6. `chairs` names sides here too: each side is the quarter of the edge that faces that way, along with an oval's straight side, and the chairs are spread evenly over the sides you name. Leave `back` out to push a round table against its wall, as in the nook above. The [table shapes example](../../examples/table-shapes/) shows a rectangular, a round, and an oval table, and a round one against its wall.

`"type":"coffee"` makes a coffee table: a low table for a sofa, 420 mm high in the 3D view where other tables are 750 mm. It has no chairs, so naming a side in `chairs` is an error (`"chairs":[]` is allowed, and says the same thing again). It is 600 mm deep unless you write `depth`, and an oval one is too; a round one is as deep as it is wide. Make it about two-thirds as long as the sofa and place it from the sofa's wall: `padding` is the sofa's `padding` and `depth`, and 300 to 450 mm more for your knees.

```json
"room:Living":{
  "sofa":{"wall":"top","offset":1000,"width":2200},
  "table":{"wall":"top","offset":1400,"padding":1300,"width":1400,"type":"coffee"}
},
"room:Den":{
  "table":{"wall":"top","offset":1700,"padding":1300,"width":750,"type":"coffee","shape":"round"}
}
```

A table with `"chairs":[]` and no `type` stays at its ordinary height, for a worktable or a console nobody sits at. The [living room example](../../examples/living-room-furniture/) has a rectangular, a round, and an oval coffee table, and the [Defaults](../defaults/#coffee-tables) page has their sizes and sources.

A `desk` with `"type":"vanity"` is a vanity desk, also called a dressing table: a small desk with an oval mirror on it, for make-up, in a bedroom or a dressing room. The one object is the desk, its mirror and its chair. It is 450 mm deep unless you write `depth`; make it 800 to 1200 mm wide. The mirror stands in the middle of the desk's back, facing the chair. It is 400 mm wide, at most 60% of the desk's width, and runs from 900 to 1450 mm up. Drawings show it as a pane of hatched glass on the desk, and the [3D view](../3d-view/) reflects the room in it.

```json
"room:Bedroom":{
  "bed":{"wall":"top","offset":600,"width":1600,"nightstands":"both"},
  "desk":{"wall":"top","offset":3200,"width":1000,"type":"vanity"}
}
```

The mirror is part of the desk, so `plandl check` treats it as one:

- A [`mirror`](#mirrors) on the wall behind the desk's own is hidden by it: `FURNITURE_OVERLAP`, which says to remove the `mirror`.
- A plain desk may stand under a window, but this mirror rises above the sill. Within 300 mm of the window's wall it covers part of the glass: `HANGS_OVER_WINDOW`, with the `offset`s that move it clear. Stand the desk beside the window instead.
- With `padding` the desk stands free of its wall, and the mirror stands on it all the same.
- The chair keeps 900 mm in front, as at any desk. On a terrace the desk is `MISPLACED_FIXTURE`, as a `mirror` is.

In a bathroom, "vanity" means something else, a basin in a cabinet: write that as a `sink`, set into a `cabinet` if you like. The [bedroom example](../../examples/bedroom-furniture/) has a vanity desk beside a double bed, and the [Defaults](../defaults/#vanity-desks) page has the sizes and their sources.

An `island` is a freestanding kitchen counter, placed from a wall with `padding` like any piece; its `width` × `depth` is the worktop. `"stools":"front"` or `"stools":"back"` seats counter stools along that long side, `front` away from the island's wall and `back` toward it, one per 600 mm of `width`. `seats` sets how many; `check` warns `ISLAND_TOO_MANY_STOOLS` when they need more than 600 mm each. `stools` names a side, like a table's `chairs`, and the count follows from the length, so `seats` is only needed to seat fewer. On the stools' side the worktop overhangs the base by 300 mm for knees, so the island is at least 600 mm deep (`ISLAND_TOO_SHALLOW`); the default 900 mm leaves a standard 600 mm base. That side keeps 1100 mm of floor clear instead of the 1000 mm work aisle, so people can walk past behind the stools. Seat the side away from the kitchen run, where nobody cooks:

```json
"room:Kitchen":{
  "island":{"wall":"left","offset":1500,"padding":1600,"width":1800,"stools":"front"}
}
```

```json
"room:Kitchen":{
  "island":{"wall":"left","offset":1500,"padding":1600,"width":2400,"stools":"front","seats":3}
}
```

The sizes follow the NKBA kitchen planning guidelines: 24 in (600 mm) of counter a seat, 15 in (380 mm) of knee space at a 36 in counter, and 44 in (about 1100 mm) from the counter to anything behind a seated diner where people walk past. Kitchen makers overhang a breakfast bar 250–300 mm. The stools are counter stools, seats 650 mm high at the 900 mm worktop, and the 3D view and walk mode treat them as pieces of their own, like a table's chairs.

`"corner":"start"` or `"corner":"end"` makes a sofa L-shaped. `width` is its whole length on the wall, `depth` is the seat, and at that end a second seated side reaches `return` from the wall (1700 mm by default). Put that end in the room's corner and the sofa uses both walls. `"chaise":"start"` or `"chaise":"end"` adds a chaise longue at that end instead, with `return` 1600 mm by default. An `armchair` is a single seat. A `tv_stand` is a low cabinet, 450 mm deep by default, drawn with the screen along its back; it is low enough to stand under a window, and keeps a 1.2 m viewing zone free in front of it, so a sofa facing it sits about 2 to 3 m from the screen. Furniture faces away from its wall, so a sofa faces the TV when it is on the opposite wall, or on the same side with `padding` so it stands free in the room. A `lounger` is a sun lounger for a terrace, drawn with its backrest against the wall.

A plain `shower` is a tray with its door along the front. Four other enclosures, the common shapes in bathroom catalogues, are written like a corner sofa, with the shape set to the end it belongs at:

```json
"room:Bathroom":{
  "shower:1":{"wall":"top","offset":0,"width":900,"quadrant":"start"},
  "shower:2":{"wall":"bottom","offset":0,"width":1400,"walk_in":"end"}
},
"room:Ensuite":{
  "shower":{"wall":"right","offset":1100,"width":1200,"depth":800,"quadrant":"end"}
},
"room:ShowerRoom":{
  "shower":{"wall":"top","offset":0,"width":900,"pentagon":"start"}
},
"room:Cloakroom":{
  "shower":{"wall":"left","offset":0,"width":800,"depth":800,"corner":"start"}
}
```

`quadrant` has a curved sliding door, `pentagon` a door on the diagonal, and `corner` two sliding doors that meet at the outer corner. All three stand in a room corner and are entered across it, so the end you name must be in the corner: `"offset":0` for `start`, or the wall's length minus `width` for `end`, with no `padding`. `plandl check` warns `SHOWER_NOT_IN_CORNER` otherwise, and says which `offset` puts it there. `width` × `depth` is the tray; `depth` defaults to 900 mm, so write it for an 800 mm or an offset tray. `walk_in` has a fixed glass screen along its front and the open entry at the end you name. A shaped shower needs less free floor than a plain one: only the space in front of its entry (see [Clearances](#clearances)).

A `car` is a car seen from above, parked nose to its wall: `width` is its width across, without mirrors (2000 mm), and `depth` its length, 5000 mm unless you write it: a large SUV. A family car is about 1800 × 4700 mm. It drives in from the side away from its wall, so it keeps no clearance there. It keeps 700 mm beside its doors on both long sides and 700 mm across its nose, so stand it off its wall with `padding`; `check` gives the distance. A car belongs in a [garage](#garages-and-garage-doors); a plot's [carport](#carports) parks its own.

```json
"room:Garage":{
  "car:1":{"wall":"top","offset":1000,"padding":700,"width":2000},
  "car:2":{"wall":"left","offset":1000,"padding":700,"width":1750,"depth":4200}
}
```

A `wardrobe` is 700 mm deep unless `depth` says otherwise, and never less than 600 mm, or 450 mm in a `storage` room, a walk-in wardrobe with an open rail: `plandl check` warns `WARDROBE_TOO_SHALLOW` below that. A wardrobe near the end of its wall should run right to the side wall: `plandl check` warns `WARDROBE_WALL_GAP` when an end stops less than 150 mm short of it, a slot too narrow to use.

`hooks` is a row of coat hooks on a board, hung on the wall with the hooks 1.6 m up. Its `depth`, 100 mm, is only the board and the hooks, and it keeps 700 mm in front for the coats, which hang about 300 mm out, and for someone taking one. A `shoe_bench` is a bench to sit on while you put your shoes on, a seat 450 mm high over open shoe shelves, 350 mm deep. A `shoe_bench` or a `bench` may stand under `hooks` on the same wall, in each other's clearance, the usual layout of a hall; any other piece under the hooks overlaps them, and hooks keep clear of a window like tall furniture:

```json
"room:Hall":{
  "hooks":{"note":"Inside the front door: coat hooks over a shoe bench.","wall":"right","offset":1100,"width":1000},
  "shoe_bench":{"wall":"right","offset":1100,"width":1000}
}
```

### Sinks and cooktops in a worktop

A `cooktop` is a hob: a glass top with its cooking zones and no oven. An `oven` is a cooker, an oven with its hob on top; where the same open space also has a `cooktop`, the oven is a built-in one, with a plain worktop over it. A `kitchen` needs either.

A `sink` or a `cooktop` that lies wholly inside a `cabinet` or an `island`, written on the same wall, is set into its worktop. There is nothing more to write: the two do not overlap, and the base units are drawn as one plain worktop with the sink and the cooktop let into it.

```json
"room:Kitchen":{
  "cabinet":{"wall":"top","offset":0,"width":3200},
  "sink":{"wall":"top","offset":300,"width":800},
  "cooktop:1":{"wall":"top","offset":2000,"width":600},
  "island":{"wall":"top","offset":500,"padding":1600,"width":2400,"stools":"front"},
  "cooktop:2":{"wall":"top","offset":1400,"padding":1600,"width":600}
}
```

- In an island, give the piece the island's wall and its `padding`, or a little more to move it across the worktop. It is used from the side away from the `stools`; in an island with none, from the long side it is nearer to.
- The floor in front of the unit serves it, so it adds no clearance of its own, unless the unit keeps less (`"clearance":0`).
- On its own, beside other units, a `sink` or a `cooktop` is a 600 mm deep base unit, as before.
- One that reaches out of the worktop, or overlaps another in it, is `FURNITURE_OVERLAP`, and the message gives the `offset` and `padding` that set it in.

A cooktop needs worktop beside it to put hot pans down on: `plandl check` asks at least 300 mm on one side and 380 mm on the other, and 230 mm behind its glass on an island (`COOKTOP_NO_LANDING`). Units that touch count as one worktop, also round the corner of an L, up to a sink, an oven, a tall unit or a wall. It also keeps a cooktop from under a window on its wall (`COOKTOP_UNDER_WINDOW`), where the sink goes better. The [kitchen furniture example](../../examples/kitchen-furniture/) has a cooktop and a sink in its run and a second sink in its island.

### Wall cabinets and hoods

A `wall_cabinet` is a run of kitchen wall units, the upper cabinets over the worktop, and a `hood` is a chimney cooker hood over the hob of an `oven` or over a `cooktop`. Both are written like any other furniture, on the wall they hang on. Wall units are 350 mm deep and hang with their underside 1.45 m up, 550 mm over the 900 mm worktop, to 2.17 m: kitchen makers hang them 500–600 mm over the worktop, and the units are 300–350 mm deep (US wall cabinets are 12 in, 305 mm). A hood is 500 mm deep and 600–900 mm wide, at least as wide as the hob, with its canopy 1.55 m up, 650 mm over the hob, where hood makers ask 650–750 mm over a gas hob and 550–650 mm over an electric one; its chimney runs up to the ceiling.

They take no floor, so they keep no clearance of their own and hang over the base units, the sink and the oven below them without overlapping them or standing in their work aisle. Drawings show them dashed over the units below, as plans draw wall units:

```json
"room:Kitchen":{
  "cabinet":{"wall":"top","offset":0,"width":1300,"depth":650},
  "oven":{"wall":"top","offset":1300,"width":600,"depth":650},
  "sink":{"wall":"top","offset":1900,"width":1000,"depth":650},
  "wall_cabinet:1":{"note":"Over the worktop: wall units either side of a 900mm hood, centred on the oven.","wall":"top","offset":0,"width":1150},
  "hood":{"wall":"top","offset":1150,"width":900},
  "wall_cabinet:2":{"wall":"top","offset":2050,"width":850}
}
```

`plandl check` still keeps them apart from what reaches up to them: they overlap tall furniture under them (a `fridge`, a `wardrobe`, `hooks`) and each other (`FURNITURE_OVERLAP`), and they block a door's landing and swing. A wall unit or a hood never hangs in front of a window on its wall (`HANGS_OVER_WINDOW`): stop the run at the window's edge. A hood hangs over the whole width of an `oven` on its wall (`HOOD_NOT_OVER_OVEN`), and the warning gives the `offset` and `width` that centre it there. The [open-plan example](../../examples/open-plan/) has both.

### Mirrors

A `mirror` is a mirror on the wall, written like any other furniture on the wall it hangs on. It is 25 mm deep with its frame, and its glass runs from 1.15 m up to 1.95 m, 800 mm tall, so its middle is at about eye height and it shows a tall adult's face and a child's: bathroom mirrors hang with their bottom 1.1–1.2 m up. Give it about the basin's `width`. `"tall":true` makes a full-length mirror, 0.3 m to 2 m up, which shows a standing person head to foot; make it 400–600 mm wide.

A mirror takes no floor and keeps no clearance, so it hangs over a basin (`sink`), a `cabinet` or a `desk` on the same wall without overlapping it (a vanity desk has its own), and stands in no one's way: a mirror in the clearance in front of a bath or a bed is no obstacle. A full-length mirror comes down almost to the floor, so nothing may stand in front of it, and every mirror overlaps tall furniture and other pieces hung on the wall (`FURNITURE_OVERLAP`). Drawings show a mirror as a thin pane of hatched glass on the wall, dashed where it hangs over the pieces under it, and solid at full length:

```json
"room:Bathroom":{
  "sink":{"wall":"left","offset":200,"width":600,"depth":450},
  "mirror:1":{"note":"Over the basin, as wide as it.","wall":"left","offset":200,"width":600}
},
"room:Bedroom":{
  "mirror:1":{"note":"A full-length mirror, facing the bed.","wall":"left","offset":2500,"width":500,"tall":true}
}
```

`plandl check` keeps a mirror off a window and a doorway on its wall: in front of a window it is `HANGS_OVER_WINDOW`, across a door or an opening `HANGS_OVER_DOOR`, and the warning gives the `offset`s that move it clear on either side. A mirror hangs indoors: on a terrace it is `MISPLACED_FIXTURE`. It goes in any room; no room type needs one. The [3D view](../3d-view/) shows its glass reflecting the room while you walk, and the [three-bedroom house](../../examples/three-bedroom-house/) has one over each basin and a full-length one in the main bedroom.

### Corner baths

```json
"room:Bathroom":{
  "bathtub":{"wall":"top","offset":0,"width":1400,"quadrant":"start"}
},
"room:Ensuite":{
  "bathtub":{"wall":"top","offset":800,"width":1500,"depth":1000,"pentagon":"end"}
}
```

A plain `bathtub` is a rectangle with its long side on its wall. A corner bath is named as a corner [shower](#furniture) is: `quadrant` has a curved front, `pentagon` a straight one across the corner, and the end you give, `"start"` or `"end"`, is the one in the room's corner. So write `"offset":0` for `start`, or the wall's length minus `width` for `end`, with no `padding`; `plandl check` gives the `offset` otherwise (`BATH_NOT_IN_CORNER`).

`width` × `depth` is the rectangle round the bath, and `depth` is `width` unless you write it, which makes a symmetric bath, usually 1.2–1.5 m along each wall. Write `depth` for an offset one, about 1.5 × 1 m. The wall it is on and the end in the corner make it left- or right-handed. It keeps a 700 × 700 mm square free in front of the middle of its front, turned to face it.

### Toilets

A `toilet` is a seated toilet by default: a pedestal pan with its seat and its cistern against the wall. `"type":"squat"` makes it a squat pan, the Asian or Turkish toilet common across East, South and Southeast Asia, the Middle East and parts of Europe: set in the floor with its hooded end toward the wall, a ridged footrest on each side and a flush cistern high on the wall behind it. `"type":"seated"` may be written too. Either one is the `toilet` a `wc` needs, and goes only in a wet room (`MISPLACED_FIXTURE` elsewhere).

```json
"room:WC":{
  "toilet":{"note":"A squat pan about 450mm wide, centred in an 800mm-wide WC.","wall":"top","offset":175,"width":450,"type":"squat"}
}
```

A wall-hung toilet is a `toilet` too. Its cistern and flush button are in a box that stands out from the wall; with a 540 mm pan that takes about 690 mm, so the standard 700 mm has room for it. Count the box in a `depth` you write.

A squat toilet takes the same 700 mm from its wall as a seated one: the pan, 530–630 mm long, and the drain and flush pipe behind it. Its clearance is the room to squat: 800 mm wide, centred on the pan, from the wall to 500 mm in front of it, 1.2 m deep in all, for knees and elbows beside the pan and heels past its open end. A side wall nearer than 175 mm to a 450 mm pan is `CLEARANCE_INTO_WALL`, and the warning gives the `offset` that centres it. Drawings show the pan from above, its bowl under the hood and the two footrests, with the cistern dashed on the wall; the [3D view](../3d-view/) sets the white pan into the floor under the cistern. A wrong `type` is an error that names the right one: `"turkish"`, `"asian"` or `"indian"` asks for `"squat"`, `"western"` for `"seated"`. The sizes and their sources are on the [Defaults](../defaults/#squat-toilets) page.

### Bidets

A `bidet` is a ceramic bidet, usually beside the toilet, its tap on the ledge at the back and its rim 400 mm up. It stands on its own foot by default; `"type":"wall_hung"` hangs it on its wall, 100 mm clear of the floor. `"type":"floor_standing"` writes the default out.

```json
"room:Bathroom":{
  "bidet":{"note":"A bidet on the floor and a toilet side by side, 260mm apart.","wall":"top","offset":1830,"width":360},
  "toilet":{"wall":"top","offset":2450,"width":500}
},
"room:Ensuite":{
  "bidet":{"note":"Hung on the wall.","wall":"left","offset":1200,"width":360,"type":"wall_hung"}
},
"room:GuestBath":{
  "bidet":{"note":"On a box, in line with a wall-hung toilet's.","wall":"left","offset":1200,"width":360,"type":"wall_hung","boxed":true}
}
```

Both kinds are 350–370 mm wide. Without `depth` a floor-standing one reaches 570 mm from its wall and a wall-hung one 540 mm, as makers' do.

A wall-hung toilet stands out from its wall, because the box behind it holds the cistern and the flush button. A bidet has neither, so it needs no box. `"boxed":true` gives a wall-hung bidet one all the same, so that it lines up with the toilet beside it: 150 mm deep, 540 mm wide and 840 mm high, drawn behind the bidet. `depth` then counts the box, and is 690 mm unless you write it; write the toilet's own `depth` to bring their fronts level. Under 630 mm there is no room for the box and a bidet (`BIDET_TOO_SHALLOW`). Nothing may stand in the box, though a window may be over it.

Both are used alike, so both keep the same floor clear. A bidet is sat astride: it keeps 800 mm clear, centred on it, from its wall to 600 mm in front. A 360 mm bidet therefore stands at least 220 mm from a side wall (`CLEARANCE_INTO_WALL`) and from the toilet, basin or bath beside it (`CLEARANCE_BLOCKED`), and both warnings give the `offset` that clears it. The floor in front of the bidet and in front of the toilet may overlap: one person uses both.

A wall-hung bidet takes its floor as one standing on it does: nothing stands under it, and a door may not swing into it. A bidet of either kind may go under a window, but not in front of a [tall](#tall-windows) one. It belongs in a wet room (`MISPLACED_FIXTURE` elsewhere), its pipes cannot run in a pocket door's wall (`POCKET_WALL_FIXTURE`), no room type needs one, and it does not count as the `toilet` a `wc` needs. A toilet with a bidet seat is a `toilet`.

Drawings show a bidet from above with its round front, its bowl and drain, and the tap behind them, where a toilet has its cistern. The rim hides the foot of one and the gap under the other, so the two kinds look the same; the SVG marks a wall-hung one with `data-type="WALL_HUNG"`. A boxed one has its box behind it, wider than the bidet. The [3D view](../3d-view/) shows one on its foot and the other clear of the floor. A wrong `type` is an error that names the right one: `"wall_mounted"` or `"hung"` asks for `"wall_hung"`, `"pedestal"` or `"back_to_wall"` for `"floor_standing"`. The sizes and their sources are on the [Defaults](../defaults/#bidets) page.

### Indoor plants and flowers

An add-on. A `plant` is a potted plant, in any room, on a terrace or on a balcony. It is round: `width` is how far its leaves spread, which is also how far it reaches from its wall, so it takes no `depth` and no `rotate`. A `planter` is a long box of plants, 450 mm high and 300 mm deep unless you write `depth`. `"flowers":true` on a `table` stands a vase of flowers in the middle of its top:

```json
"room:Living":{
  "plant:1":{"wall":"left","offset":100,"padding":100,"width":1000,"type":"palm"},
  "plant:2":{"wall":"left","offset":3800,"padding":100,"width":800},
  "planter":{"wall":"right","offset":1200,"padding":4300,"width":2200},
  "table":{"wall":"right","offset":1450,"padding":1300,"width":1800,"flowers":true}
}
```

`type` says what the plant looks like, and with its `width` how tall it stands in the [3D view](../3d-view/):

| `type` | Looks like | Such as | Height |
|---|---|---|---|
| `"leafy"` (default) | broad leaves up its stems | ficus, monstera, rubber plant, fern | 1.8 × its `width`, at most 1.9 m |
| `"palm"` | long arching fronds | kentia, areca, yucca | 2 × its `width`, at most 2.2 m |
| `"upright"` | stiff leaves, narrow | snake plant, cactus, aloe | 2.5 × its `width`, at most 1.5 m |
| `"flowering"` | low leaves under flowers | orchid, peace lily | 1.4 × its `width`, at most 900 mm |

A plant's own name is an error that gives the type to write: `"type":"monstera"` is told `"type":"leafy"`.

A plant or planter needs no clear floor of its own, but it stands on the floor as any piece does: `check` reports one in a door's swing, in the way through an opening, or in the floor a sofa, a counter or a table needs. It may stand in front of any window, a tall one too, since a pot is moved to reach the glass, but not where [curtains](#curtains) hang (`CURTAINS_BLOCKED`).

A planter is a rectangular piece like a cabinet, and takes `rotate`. It stands along a wall or a terrace's open edge, or out in an open room as a low divider: `padding` holds it off its wall, as behind the sofa above, or `"width":300` with a long `depth` stands it end-on.

`"flowers":true` works on a table of any shape, on a coffee table, and on a table in the garden. The vase is part of the table: always in its middle, it moves and turns with it and takes no floor. No other furniture takes it.

What grows in the ground, a tree, a bush or a bed of `flowers`, belongs on the [plot](#trees-bushes-flowers-and-barbecues). The [indoor plants example](../../examples/indoor-plants/) has every type, and the [Defaults](../defaults/#indoor-plants-and-flowers) page has the sizes and their sources.

## Clearances

Furniture is only usable with free floor next to it: an aisle to work at a counter, room to pull out a chair, space to walk round a bed. PlanDL calls that floor a **clearance**. Every piece of furniture, door, opening, and window has one, and `plandl check` keeps it free:

- No other furniture may stand in a clearance (`CLEARANCE_BLOCKED`).
- A clearance may not run into a wall (`CLEARANCE_INTO_WALL`): a kitchen counter needs 1 m of floor in front of it, not a wall at 800 mm.
- A clearance ends at a wall. What stands behind the wall, in the next room or outside, is not in it, except straight through a doorless `opening`.
- Clearances may overlap each other. One aisle serves the counters on both sides of a galley, and a bed's side and a wardrobe's front can share the same strip of floor.

Each furniture type has a standard clearance, measured from its footprint (for a `table` and a `desk`, from the top, so the chairs stand in it). The values are listed on the [Defaults](../defaults/#clearances) page: 1 m in front of kitchen units, 900 mm in front of a desk, 700 mm in front of a wardrobe, a 1.2 m viewing zone in front of a TV stand, and an activity space 600 mm deep in front of a toilet, 760 mm wide, or a bidet, 800 mm wide. A straight shower or bath keeps 700 mm in front of it, and 700 mm of its width free, anywhere along it, is enough to step out: a basin may stand before the rest. So is 700 mm of an open end. In front of a desk 700 mm of its width is enough, and beside a lounger 1000 mm of one side. In front of a sauna bench 600 mm of its length is enough, and the heater may stand before the rest, at its safety distance. Of the shaped showers, a `quadrant`, `pentagon` or `corner` one keeps only a 700 × 700 mm square in front of its corner door, turned to face it, and a `walk_in` one 700 mm in front of its opening, as wide as the opening. Kitchen units on perpendicular walls meet in the corner of an L and do not block each other; neither do two wardrobes, nor a bench under coat hooks. [Wall cabinets and hoods](#wall-cabinets-and-hoods) take no floor and may hang in any clearance but a door's landing.

Something narrow that only pokes into a clearance, no more than 300 mm wide and at least 700 mm away, is walked round, and `check` does not warn about it: a chair's corner at the end of a run of cabinets, a thin post behind a table. A `barbecue` and a `heater` keep their whole distance.

Where two sides that meet at a corner both have a clearance, the corner between them is clear too, so the free floor runs on round the item and you can walk round it. Past a corner, the distance is measured straight to the item: a chair 690 mm from the corner of a bed is clear of its 600 mm, wherever round the corner it stands:

- A dining `table` keeps 1100 mm clear on every side its chairs stand on (see `chairs` under [Furniture](#furniture)): 750 mm to pull a chair out and sit, and room to walk behind it. `check` warns when less than 900 mm is left, the least to edge past, or less than 750 mm to a wall. A side without chairs keeps a 700 mm walkway, unless a wall is nearer than that: nobody walks between a table and a wall 300 mm away, so a side without chairs may stand against its wall (`padding` behind the table) or a side wall (the free wall beyond an end). If a table's chairs back onto a wall, `check` says which side to leave out of `chairs`. Its corners keep nothing: people cut past them. A `round` or `oval` table keeps a ring of clear floor round its top instead, 1100 mm deep beside the sides with chairs and 700 mm beside the others, measured from the edge of the top. The ring only runs on past the line of a side that keeps a clearance itself, so it stops level with the back of a round table pushed against its wall.
- A rectangular table's side without chairs may also be pushed against another piece, within 50 mm, such as the end of an island.
- A coffee table (`"type":"coffee"`) may stand in front of a `tv_stand`, and in front of a `sofa` or an `armchair` at least 300 mm from it, close enough to reach and with room for your knees. A `table` with `"chairs":[]` and no `type` is checked the same way.
- An `island` keeps 1000 mm on both long sides, the work aisles, and 1100 mm from the worktop's edge on the side with `stools`, room to sit and to walk past behind the stools. If that side runs into a wall or another piece, `check` gives the distance to move it, or suggests seating the other side.
- A `car` keeps 700 mm across its nose and 700 mm beside its doors, which is the middle of each long side, so the strips do not meet round its corners. In a plot's carport the posts count like walls: none may stand in those strips.
- A double `bed` (`width` 1300 mm or more) keeps 600 mm at the foot, along both sides and at both foot corners, to walk round it and make it. 1200 mm of each side is enough, and `check` warns of a wall beside it only under 450 mm. A single bed keeps 600 mm along one side only, the side it is got into from: its other side and its foot may stand against a wall or a wardrobe. The clear side is the freer one, so a single bed pushed into a corner is used from its open side, and 800 mm of its length free is enough to get in and out: a desk may stand beside the rest. A seat or a bench may stand at the foot of either.
- A `cabinet` keeps 1000 mm in a kitchen, living or dining room, and 700 mm elsewhere, to open it. A dining table may stand before kitchen units with its top 1000 mm and its chairs 750 mm from them.

Doors and openings keep a landing 800 mm deep on each side that has a space. It is as wide as the opening, or for a hinged door as the way through between its jambs, `width` less 100 mm. On the side a door swings into, the landing is at least as deep as the leaf is wide, so it covers the whole swing of the leaf. Furniture may stand in the rest of a landing where it leaves a way 600 mm wide straight through. A window keeps 600 mm in front of it free of tall furniture (`wardrobe` and `fridge`) and of `hooks`, whose coats would hang over it: a desk, a bed, a sofa, a TV stand, or a counter may stand under a window, a wardrobe may not. A [tall window](#tall-windows) keeps the same. A window with a [door set into it](#doors-in-windows) keeps them only in front of the glass beside the door.

`clearance` overrides the standard depth on every side the item has one, corners included (a table's sides with and without chairs alike), and `"clearance":0` turns it off. Use it for a deliberate exception, and say why in a `"note"`:

```json
"room:Dressing":{
  "wardrobe":{"note":"A walk-in dressing room: 600mm in front of the rail is enough.","wall":"top","offset":200,"width":2400,"clearance":600}
},
"door:Hall-Bedroom":{"between":["Hall","Bedroom"],"width":800,"clearance":1200}
```

`plandl compile --clearances` shades every clearance (furniture amber, doors and openings green, windows blue), and the documentation viewers have a Clearances toggle. Resolved JSON lists each item's `clearance` as rectangles with the side they are on (`FRONT`, `BACK`, `START`, `END`, or a corner: `FRONT_START`, `FRONT_END`, `BACK_START`, `BACK_END`) and their depth.

## Plot specs

A plan holds the building alone: its rooms, and its terraces, balconies and porches. The land it stands on is a plot: the plot's shape, its fence and gates, the paths across it, its trees, plants and garden furniture, and its `building`s, each built to a plan. A file with a plot holds the plot, `"plot:Garden"`, and next to it the plans its buildings are built to, each a `"plan:"` of its own; or a building names a plan stored elsewhere by its hash. One plot can take one house today and another tomorrow: give its house a bigger plan and what is placed from it moves, the paths follow its door, and the gate moves to meet them.

```json
{
  "version":"1.0",
  "plot:Garden":{
    "points":[[0,0],[22000,0],[22000,20000],[0,23000]],
    "beyond":"neighbour",
    "fence:1":{"edge":1,"type":"open","beyond":"road"},
    "building:House":{"plan":"House","at":[5000,6000],"surround":800},
    "building:Shed":{
      "size":[3000,2500],
      "from":"House.top_right",
      "anchor":"bottom_right",
      "at":[0,3000],
      "entrance":"left"
    },
    "gate:Front":{"edge":1},
    "path:Walk":{"from":"Front","to":"House"},
    "path:1":{"from":"House","to":"Shed","width":1000},
    "tree":{"at":[4000,19000],"width":5000,"type":"conifer"},
    "bush":{"wall":"Walk.left","offset":1000,"padding":300,"width":1000,"type":"flowering"}
  },
  "plan:House":{
    "grid":{"lines_x":[7000],"lines_y":[5000]},
    "room:Living":{
      "type":"living",
      "x":[0,1],
      "y":[0,1],
      "window":{"wall":"left","offset":1500,"width":1800},
      "sofa":{"wall":"top","offset":2000,"width":2200}
    },
    "door:outside-Living":{"between":["outside","Living"],"side":"bottom","width":1000}
  }
}
```

A plot has no grid: everything on it is placed in millimetres from the plot's origin, x to the right and y up, each point a pair such as `[5000,6000]`. A plan of the file that no building is built to is `UNUSED_PLAN`; a building naming a plan the file does not hold is `UNKNOWN_PLAN`. A file has one plot (`SEVERAL_PLOTS`), and two plans need a plot to build them on (`SEVERAL_PLANS`). A plot cannot be turned with [`plandl orient`](../tooling/): its corners are the land's.

### The plot and its fence

`points` lists the plot's corners in order round it, each coordinate 0 or more: a polygon of any shape, at least three corners, with its edges meeting only at its corners (`INVALID_PLOT_SHAPE`). Its edges are numbered from the first corner: edge 1 runs from the first corner to the second, and the last edge back to the first corner.

The whole edge is a fence. `"fence":"solid"`, the default, is a close-boarded fence that nobody sees through: a thick line in the drawing and a 1.2 m board fence in 3D. `"fence":"open"` is a see-through fence of rails, pickets, or mesh: a thin rail with pickets in the drawing and a see-through panel between metal posts in 3D, which casts no shadow. Drawings show the fence with a post every 2.4 m.

`beyond` says what lies past the fence: `"road"`, a street cars drive on; `"footpath"`, a pavement or walkway; `"field"`; `"forest"`; or `"neighbour"`, a neighbour's garden. Drawings show it as a band outside the edge. On the `plot` it sets every edge, and a `fence` object sets one edge's `type` and `beyond` over it (a second on an edge is `DUPLICATE_FENCE`, an edge past the last `UNKNOWN_EDGE`):

```json
"fence:3":{"edge":3,"beyond":"forest"}
```

`north` binds the plot to the compass: the degrees, from 0 up to 360, that north points clockwise from the top of the drawing, the way the [sun's compass](../sunlight/#which-way-is-north) measures it. 0 is a plot whose top faces north, and 90 one with north to the right. Without it, north is the viewer's to set:

```json
"plot:Lot":{"points":[[0,0],[18000,0],[18000,26000],[0,26000]],"north":160}
```

The land is on the compass; a plan is not. A plan has no north of its own: it is turned with the building built to it (`rotate`, `mirror`), and its `top` stays the wall drawn on top. `"north"` in a plan is `SCHEMA`, whose message says to write it on the plot. A viewer showing a plot with `north` takes its compass and the sun's path from it.

### Gates and paths

A `gate` stands in the fence of edge `edge`. Without `offset` it stands where its path comes out of the fence: the compiler places it where the paths from it to the buildings are shortest with the fewest turns, and moves it when a building with its door elsewhere is placed. It is as wide as its widest path unless `width` says. A gate with no path has nowhere to stand (`GATE_NO_PATH`). `offset` fixes a gate that far along its edge from the edge's first corner; past the edge's end is `GATE_OUTSIDE_FENCE`, and on another gate `GATE_OVERLAP`. Drawings show each gate open into the plot, with two leaves when it is wider than 1.5 m.

```json
"gate:Back":{"edge":3,"offset":6000,"width":1000}
```

A `path` is a paved path or drive from a gate or building to another, named in `from` and `to` (`UNKNOWN_PATH_END`). It has no shape of its own: the compiler routes it along X and Y, round the buildings, the trees' trunks and what stands on the land, inside the fence, the shortest way with few turns, square out of the gate and into the building's entrance. No way through is `PATH_NO_ROUTE`. Its `width` is 1.2 m unless written. A path's name lets plants and furniture stand along it; one that needs none takes a number, `"path:1"`, or is the bare `"path"` when it is the plot's only one. Names are unique across the plot, its gates, spots, carports, pools and paths (`DUPLICATE_NAME`).

`check` follows the way in from the street:

- `PLOT_NO_GATE`: a fence with no gate. The warning gives the `gate` and the `path` to add.
- `PLOT_NO_STREET_GATE`: no gate on an edge with a road or footpath beyond it, where the plot has one.
- `BUILDING_NO_PATH`: no path leads to a building, carport or pool from a gate, directly or through other buildings.
- `PLOT_NO_DRIVEWAY`: no path at least 3 m wide leads to a carport, or to the ramp of a [garage in a basement](#a-garage-in-the-basement), from a gate as wide. `DRIVE_NOT_FROM_ROAD`: the drive's gate opens onto no road.
- `PATH_TOO_NARROW`: a path less than 900 mm across.
- `PATH_BLOCKED`: a plant or a piece of furniture stands on a path.

### Trees, bushes, flowers, and barbecues

Plants grow on the plot's land, as here, and in a plan on a terrace with [`"type":"garden"`](#a-terrace-that-is-a-garden), where they stand along its sides.

```json
"tree:1":{"at":[4000,19000],"width":5000},
"tree:2":{"at":[18000,17000],"width":3000,"type":"fruit"},
"bush":{"wall":"House.left","offset":1000,"padding":500,"width":1000,"type":"evergreen"},
"flowers":{"wall":"edge3","offset":2000,"padding":300,"width":4000,"depth":1000},
"barbecue":{"at":[16000,15000],"width":1400}
```

A `tree` stands where it grows: `at` is the middle of its trunk, a fixed point on the plot that buildings keep off (`BUILDING_ON_TREE`). A `bush`, `flowers`, and garden furniture, a `barbecue`, `lounger`, `table`, or `bench`, stand `at` a point, the middle of the piece, or along something, with `wall`, `offset` along it and `padding` out from it, as furniture stands along a wall:

- `"wall":"edge2"`: the fence of edge 2, `offset` from its first corner and `padding` into the plot;
- `"wall":"House.left"`: a side of a building, carport or pool, `offset` from its bottom or left end and `padding` away from it. It moves with it;
- `"wall":"Walk.left"`: a side of a named path, `left` or `right` as you walk it from `from` to `to`, `offset` along it and `padding` out from its edge. It moves with the path.

`rotate` turns `flowers` or garden furniture about its middle, clockwise as drawn, as [indoors](#furniture): with `at`, about that point.

Each stands inside the fence (`OUTSIDE_PLOT`), off the buildings, carports and pools (`ON_BUILDING`), and within what it stands along (`FURNITURE_OUTSIDE_WALL`). Two that overlap are `FURNITURE_OVERLAP`.

A `tree` or `bush` is round: `width` is how far it spreads, a tree's crown, and it takes no `depth`. Only a tree's 400 mm trunk, at the middle, stands on the ground, so a lounger or a table may stand under its crown but not on its trunk. Trees are drawn last, their crowns over whatever stands beneath them. Tree roots reach about as far as the tree is tall, so plant big trees well away from the house: on clay soils, NHBC Standards 4.2 deepens the foundations of a house near a thirsty tree.

`type` says what kind of tree or bush it is. `"deciduous"`, the default, is a broadleaf that drops its leaves in autumn, such as an oak, a maple or a rowan. The other kinds of tree are:

| `type` | What it is | In 3D | Typical `width` |
|---|---|---|---|
| `deciduous` | a broadleaf: oak, maple, rowan | 6 m, a round crown on branches | 3000–5000 mm small, 6000–10000 mm large |
| `conifer` | pine, spruce, fir: evergreen needles | 9 m, a narrow cone | 2500–4000 mm |
| `birch` | a white trunk and a light, high crown | 8 m | 3000–4000 mm |
| `fruit` | apple, pear, cherry: low and spreading | 4 m, blossom in spring, fruit in late summer | 2500–4000 mm |
| `palm` | a bare trunk with fronds at the top | 7 m | 3000–5000 mm |

A bush is `deciduous`, `evergreen` (box, holly, laurel: in leaf all year) or `flowering` (lilac, hydrangea, rose). Each kind has its own symbol on the drawing: a conifer's needles in a star, a birch's light crown with marks on its bark, a fruit tree's fruit, a palm's fronds, an evergreen bush's darker leaves and a flowering bush's blossom. A common name is not a type: `"type":"pine"` is an error that tells you to write `"conifer"`, and `"type":"apple"` one that asks for `"fruit"`.

When the [3D view](../3d-view/#seasons) shows the [sun](../sunlight/), it also shows the season of its date and place: the broadleaves are bare in winter, in blossom and fresh leaf in spring and turning in autumn, while conifers, palms and evergreen bushes stay green all year.

`flowers` is a flower bed or border: `width` along what it stands by and `depth` out from it, 1000 mm by default.

A `barbecue` is a grill, 600 mm deep: below 900 mm `width` it is drawn as a round kettle grill, wider as a gas grill with side shelves. On a plot it stands 3 m from every building, where its smoke stays out of the windows and its heat off the walls: US fire codes ask 10 ft (3 m) at a block of flats and fire services advise it at houses. Nearer is `BARBECUE_NEAR_HOUSE`, which says how much further to move it. A plan may have one on an open terrace too, placed from the terrace's edge; in a `room`, or under a [covered terrace's](#covered-terraces) roof, it is `MISPLACED_FIXTURE`. Anything that burns keeps 600 mm from it on every side and round its corners, as grill manuals ask: a house wall there is `CLEARANCE_INTO_WALL`, which gives the `padding` to write.

### Buildings on a plot

```json
"building:House":{"plan":"House","at":[5000,6000],"surround":800},
"building:Sauna":{"hash":"6bnNvyRYCyuK5X2UWEuF4Nib2hRe9xPwX4Yk51Pvmeuq","size":[4000,3000],"from":"House.bottom_right","at":[3000,0]}
```

A `building` stands on the plot: a house, a shed, a sauna, a garage. It is built to a plan: `plan` names a plan of the same file, `"plan":"House"` for `"plan:House"`; `hash` names a plan stored elsewhere by [its hash](#finding-a-building-by-its-hash). Two buildings may be built to the same plan. With its plan, the building takes the plan's size, to its outer walls and terraces, and the plan's front door is its entrance: of the doors from its first storey to the outside, a hall's first and a garage door last. Until a plan is found for it, or when it names none, `size` is its width and depth, drawn dashed with its size, and `entrance` (the side, `bottom` by default) and `entrance_offset` (along that side from its bottom or left end, the middle by default) stand in for the door.

`at` places its `anchor` corner, `bottom_left` by default: at a point of the plot, or, with `from`, that far from a corner of another building, carport or pool, such as `"from":"House.bottom_right"`, so it moves when that one grows or shrinks. Give a 10 × 10 m `House` an 11 × 9 m plan and a sauna placed from `House.bottom_right` moves a metre right with its corner, and the path to it follows. One placed `from` a name not on the plot is `UNKNOWN_BUILDING`, and two placed from each other are `BUILDING_CYCLE`.

`surround` paves a band that wide all round it: a path round the house. Each building, carport and pool stands inside the fence (`BUILDING_OUTSIDE_PLOT`, which gives its corners past it), off the others (`BUILDING_OVERLAP`, which says how far to move) and off the trees' trunks (`BUILDING_ON_TREE`).

The plan is mirrored left to right when `"mirror":true`, then turned clockwise by `rotate` degrees, `0` (the default), `90`, `180`, or `270`, exactly as [`plandl orient`](../tooling/) turns a plan, before the building is placed. A stored plan's errors are one `PLAN_INVALID` error and its warnings one `PLAN_WARNINGS` warning, each quoting the first with where it is in the plan, so `check --strict` on a plot fails until its plans pass `--strict` too. A building whose hash names a plot is `PLAN_NESTED`. `plandl infer` writes a building's `outer_dimensions` and `area`, from its plan. The plot draws each building's first storey, labelled with its number of storeys, and the 3D view shows every storey.

### Carports

```json
"carport:Carport":{"size":[3500,6000],"from":"House.top_left","anchor":"top_right","at":[-1000,0],"entrance":"top"},
"gate:Drive":{"edge":3,"width":3500},
"path:Driveway":{"from":"Drive","to":"Carport","width":3000}
```

A `carport` is a structure the compiler builds itself: a roof on 120 mm posts over its `size`, open on every side, where one car parks nose to the side away from `entrance`, the side it drives in from. It is placed as a building is, with `size`, `at`, `from` and `anchor`. The drawing shows its edges dashed, the roof's edge overhead, with a post at each corner and more along an edge longer than 6 m. One car needs at least 3.0 × 5.5 m (`CARPORT_TOO_SMALL`), and the posts leave room to drive in between them (`CARPORT_NO_ENTRY`). The drive to it is a `path` at least 3 m wide from a gate as wide on a road (`PLOT_NO_DRIVEWAY`, `DRIVE_NOT_FROM_ROAD`). The [carport example](../../examples/carport/) shows one, and the [Defaults](../defaults/#carports-and-cars) page gives the sizes and their sources. A garage built into the house is a [`room` with `"type":"garage"`](#garages-and-garage-doors) of the building.

### Swimming pools

```json
"pool:Pool":{"size":[8000,4000],"from":"House.top_left","at":[0,3000],"steps":"start"}
```

A `pool` is the compiler's too, placed the same way: `size` is the water, and a deck `deck` wide, 1.2 m unless written, is paved all round it, so the edge can be walked round and nobody steps out of the water onto grass. It takes up the water with its deck. `"steps":"start"` or `"steps":"end"` draws entry steps across its left or right end; without `steps` the pool has a ladder. The drawing shows the water hatched with rows of waves, and the 3D view lowers it below the deck.

### Finding a plan by its hash {#finding-a-building-by-its-hash}

A plan in the plot's own file needs no finding. `hash` names a plan stored elsewhere by its content: base58 of the SHA-256 of its file's bytes (UTF-8, with LF line endings), which is also its id on plandl.com. `plandl hash house.plandl.json` prints it. A hash names exactly one text, so any edit to the house, even a note or `plandl infer`, gives it a new hash, and the plot goes on naming the old text until you write the new hash on its building. `plandl` looks for each hash in turn:

1. in the `.plandl.json` files in the plot's folder and the folders below it (hidden folders and `node_modules` are skipped);
2. in the plan cache, `~/.cache/plandl/plans` (`$XDG_CACHE_HOME/plandl/plans`, or `$PLANDL_CACHE_DIR`), as `<hash>.plandl.json`;
3. on plandl.com, which stores every plan `plandl publish` stores under its hash. A plan fetched there is kept in the cache.

Every text is checked against its hash, wherever it comes from, so what a plot draws depends only on its own bytes. `--offline` on any command that reads a plan skips plandl.com: a plot whose plans are in its file, its folder or the cache needs no network. If no plan has the hash, `PLAN_NOT_FOUND` says where `plandl` looked. `--building House=house.plandl.json` builds the plot's building `House` to that file's plan instead, whatever its `hash` or `plan`, to try a house on the plot before it is saved. The [three houses example](../../examples/site-three-houses/) keeps its houses in `examples/site-three-houses/`, next to the plot, and the [house and studio example](../../examples/house-and-shed/) holds the plans of its two buildings in the plot's own file.

## Options

A plan can offer alternatives that a reader picks: a bedroom furnished for a couple, a child or a guest, a porch or none. Any object but a `grid`, `gridline`, `storey`, `default`, `plot` or `group` may add `:group:option` to its key, and is then in the plan only when that option is picked. An object without one is in the plan whatever is picked, objects with the same option come and go together, and what stands in a space goes with it:

```json
"group:Bedroom":{"label":"The bedroom"},
"group:Outside":{"label":"Outdoor spaces","pick":"any"},
"group:Porch_roof":{"pick":"any"},
"room:Bedroom":{
  "type":"bedroom",
  "x":[0,1],
  "y":[1,2],
  "bed:1:Bedroom:Couple":{"wall":"left","offset":900,"width":1600,"nightstands":"both"},
  "wardrobe:1:Bedroom:Couple":{"wall":"right","offset":0,"width":1600},
  "bed:1:Bedroom:Kid":{"wall":"left","offset":200,"width":900},
  "desk:1:Bedroom:Kid":{"wall":"right","offset":0,"width":1200}
},
"terrace:Porch:Outside:Porch":{"x":[1,2],"y":[0,1]},
"roof:1:Outside:Porch:Porch_roof:Porch_roof":{"over":"Porch"}
```

The key names the option and the group it is in, the options a reader is offered together: `"bed:1:Bedroom:Kid"` is the bed of option `Kid` in group `Bedroom`. An option is in one group, and every key that names it names that group (`OPTION_GROUP`). A `group` object, beside the plan's grid or in the plot, says how a group is picked:

- `"pick":"one"`, the default, is radio buttons: exactly one of the group's options is picked, the first the plan names unless `default` names another. A group with no `group` object picks one.
- `"pick":"any"` is checkboxes: any of the options, or none. None is picked until a reader picks one, unless `default` lists some, `"default":["Porch"]`.
- `label` is the text a viewer shows for the group. An option is shown by its name, with `_` as a space.

An option that is a checkbox of its own is a group of one, named after it, that picks any: `"group:Porch_roof":{"pick":"any"}`. A key with several pairs, as the roof's `:Outside:Porch:Porch_roof:Porch_roof`, puts the object in the plan only when every option it names is picked: the porch's roof needs the porch. Options and groups are named as spaces are, and apart from them. A space's name need only be unique among the objects picked together, so a room may be written once in each of a group's options, `"room:Bedroom:Size:Small"` and `"room:Bedroom:Size:Large"`. Every option shares the grid and its [named lines](#named-grid-lines), the storeys and the wall thicknesses; a grid line, named or not, that only some options use is still used.

`plandl check` checks the plan as its defaults pick it, then once for each set of options a key names, with those picked and the rest as by default, so every object is checked and `--strict` holds every option to it. A problem only such a selection has begins `With option Kid picked:`. `plandl infer` writes each object's values as the first such selection has them, and its `"inferred"` is held to them, also when `--option` picks other options. On `check`, `compile`, `png` and `describe`, `--option name` picks an option (repeat it for more) and `--no-option name` clears a checkbox, and the plan is read with that selection alone:

```sh
plandl png house.plandl.json --option Kid --option Porch
```

The viewers and the playground show an **Options** menu under a plan with options, each group as radio buttons or checkboxes, and draw the plan as picked; a view link keeps the selection as `opt=`, as in `https://plandl.com/view#<id>?2d&opt=Kid,Porch`. `plandl publish` stores the whole plan, and with `--option` prints links that open it with those options picked; `default` on the `group` objects picks what everyone else opens it with. The [options example](../../examples/options/) has a house to try them on, and [checks](../checks/#errors) lists the errors.

A [plot](#plot-specs)'s objects take options the same way, all but the plot itself, whose corners every option shares: a carport or a garage beside the house, a pool or none, an open fence or a closed one. Objects of different options may share a name, as the drive to the carport and the drive to the garage do:

```json
"group:Parking":{"default":"Carport"},
"carport:Carport:Parking:Carport":{"size":[3500,6000],"from":"House.top_left","anchor":"top_right","at":[-1000,0]},
"building:Garage:Parking:Garage":{"plan":"Garage","from":"House.top_left","anchor":"top_right","at":[-1000,0]},
"path:Driveway:Parking:Carport":{"from":"Drive","to":"Carport","width":3000},
"path:Driveway:Parking:Garage":{"from":"Drive","to":"Garage","width":3000}
```

A building takes its plan as the plan's own defaults pick its options. To offer a plan's options on the plot, give each version a building with an option of its own. The [carport example](../../examples/carport/) offers its garage this way.

## Changing a plan

A plan already written is changed with a [JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7386) (RFC 7386): a JSON object holding only the part of the plan that changes. Its objects merge into the plan's, its values replace the plan's, and `null` deletes. So a model writes the change instead of the whole plan again:

```json
{
  "plan:House":{
    "room:Living":{"sofa":null},
    "door:Hall-Bath":{"width":900},
    "room:Bath":{
      "window":{"wall":"bottom","offset":600,"width":600}
    }
  }
}
```

`plandl apply` writes the changed plan and lists on standard error what was added, changed and removed, and `--changes` on `check`, `png` and the other commands checks or draws it first. A plot is changed the same way, its buildings, paths and gates picked by their keys, and so are the plans in its file. [Changing a plan](../changes/) has the rules.
