# PlanDL

**Documentation, examples and a live playground: [plandl.org](https://plandl.org/).** For an agent's prompt, the core to read first: [plandl.org/spec/core.txt](https://plandl.org/spec/core.txt), with an index of the sections that hold the rest. The language of an ordinary home is at [plandl.org/spec.txt](https://plandl.org/spec.txt), what `check` expects of a plan at [plandl.org/guide.txt](https://plandl.org/guide.txt), and the add-ons (roofs, gardens, garages, pools, sites, options) at [plandl.org/addons.txt](https://plandl.org/addons.txt).

<table>
  <tr>
    <td colspan="2"><a href="https://plandl.org/examples/site-three-houses/"><img src="docs/static/readme/site-three-houses-sunset.jpg" width="100%" alt="Three houses on one plot at sunset, seen from low down at the end of their shared path: a one-storey house with a blue car under its carport, a two-storey house, and a smaller house beyond. The sun is setting behind the two-storey house and the sky glows orange along the horizon."></a><br><sub><b>Sunset:</b> the <a href="https://plandl.org/examples/site-three-houses/">three houses</a> example, each house a plan of its own that a building of the plot spec names by its hash; London, 21 June, 20:08 (<a href="https://plandl.org/docs/sunlight/">sunlight</a>)</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://plandl.org/examples/three-bedroom-house/"><img src="docs/static/readme/three-bedroom-house-2d.svg" width="100%" alt="Floor plan drawing of a three-bedroom house in a fenced garden: a living room with a kitchen island and a round table, a study, a utility room, a store, an entrance hall, a walk-in wardrobe, a shower room, a bathroom and two bedrooms, a terrace with a table, a barbecue and two loungers, flower beds and trees. Each room is labelled with its name and area, and the distances between grid lines run along the top and the left."></a><br><sub><b>2D:</b> the <a href="https://plandl.org/examples/three-bedroom-house/">three-bedroom house</a> from <code>plandl compile --grid</code>, the distances between its grid lines along the edges</sub></td>
    <td width="50%"><a href="https://plandl.org/docs/3d-view/#top-outside-and-walk"><img src="docs/static/readme/three-bedroom-house-3d.jpg" width="100%" alt="The same house as a 3D model, roofs off, seen from above at an angle the way the drawing is laid out: furnished rooms with wooden floors, walls cut through and capped dark, low evening sun falling through the French window onto the living-room floor, and the garden with its fence, flower beds and trees."></a><br><sub><b>3D:</b> the same plan, the roofs off; press 3D under any plan on plandl.org (<a href="https://plandl.org/docs/3d-view/">3D view</a>)</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://plandl.org/docs/3d-view/#walking-through"><img src="docs/static/readme/three-bedroom-house-walk.jpg" width="100%" alt="Eye level inside the three-bedroom house at sunset: a sofa and an armchair in the foreground, the round table in front of an open French window, the kitchen island to the left, and an orange sky over the garden fence. The lamps are on and the room is lit warm."></a><br><sub><b>Walk:</b> eye level in its living room, 20:26, the lamps on; walk with W A S D or click a floor (<a href="https://plandl.org/docs/3d-view/#walking-through">walking through</a>)</sub></td>
    <td width="50%"><a href="https://plandl.org/examples/veranda/"><img src="docs/static/readme/veranda-dusk.jpg" width="100%" alt="A one-storey cottage at dusk under a pink sky: a veranda on posts along its garden side with a dining table and two loungers, a pavilion with a hip roof and a round table beside it, and warm light from the windows falling on the grass."></a><br><sub><b>Dusk:</b> the <a href="https://plandl.org/examples/veranda/">veranda and pavilion</a> example, two terraces under a <code>roof</code> <code>"over"</code> each, 20:34 with the house lights on</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><a href="https://plandl.org/docs/3d-view/#walking-in-from-the-drawing"><img src="docs/static/readme/three-bedroom-house-walk-in.webp" width="50%" alt="Animation: a press on the living room in the floor plan drawing puts down a small person with a wedge for their view; dragging turns the wedge towards the French window; on letting go the drawing turns into the 3D model, and the camera flies down past the sunset into the living room, facing the round table and the French window."></a><br><sub><b>Walk in from the drawing:</b> press Walk, then a floor, drag to turn, let go (<a href="https://plandl.org/docs/3d-view/#walking-in-from-the-drawing">walking in from the drawing</a>)</sub></td>
  </tr>
</table>

**PlanDL 1.0 (work in progress).** Everything described here is version 1.0 of the language. It is still a draft: features are being added before 1.0 is released. A plan is JSON, and declares the version it is written in with `"version":"1.0"`.

PlanDL is an LLM-first language for floor plans: small, strict, on a grid, and written as JSON. Its authors are language models and the agents they run in; people brief them, read the drawing and edit what they like. Plans define a rectangular grid, typed rooms and terraces by grid-index ranges, doors that connect named rooms, wall-attached furniture and windows, and wall thicknesses. The compiler validates the geometry, then checks the plan as a home: every room reachable, nothing in the way of a door, windows and fixtures where the room type needs them. Every warning carries the numbers needed to fix it. It infers dimensions, areas, and access, can write those facts back into the source, emits normalized JSON, and renders deterministic SVG. On [plandl.org](https://plandl.org/docs/3d-view/) every plan also opens as a 3D model: look down into it with the roofs off, see it from outside, walk through it at eye height with its doors open, in at the front door, from room to room and up the stairs, or press a spot on the drawing and fly in there. The [sun](https://plandl.org/docs/sunlight/) of a chosen place, day and time lights it, and after sunset its lamps come on. The front page has a live playground: edit a plan and its drawing, or its model, follows as you type.

The language exists so that AI agents can produce coherent floor plans, and its design follows from that. It is JSON, which models already write well. The grid and wall-relative placement remove most geometric errors; the checker reports the relational ones a model cannot see, each with the numbers that fix it. The specification comes as a 15 KB core for a prompt, with sections to load when a brief needs them, and a change is a JSON Merge Patch rather than the whole plan again.

PlanDL deliberately stays small; it is not trying to replace BIM. [PlanDL and ArchLang](https://plandl.org/docs/comparison/) compares it with a broader floor-plan language.

## Quick start

Run the CLI, the [`plandl` npm package](https://www.npmjs.com/package/plandl), with npx (Node.js 20 or newer, nothing to install):

```sh
npx plandl spec                                # the core for an agent's prompt, ending with an index of sections
npx plandl spec clearances                     # one section; spec --main prints the main specification, --all the checks and add-ons too
npx plandl check house.plandl.json             # errors, warnings and a room table (alias: lint)
npx plandl png house.plandl.json               # writes house.png, 1600px wide
npx plandl png house.plandl.json --issues      # the same with each warning marked in red and numbered
npx plandl png house.plandl.json --units us    # areas in ft², lengths in feet and inches
npx plandl compile house.plandl.json -o house.svg --grid
npx plandl publish house.plandl.json           # stores it on plandl.com, prints a public editor link
npx plandl apply house.plandl.json patch.json --write   # applies a JSON Merge Patch
npx plandl schema                              # the JSON Schema of a plan
```

Let a coding agent (Claude Code, Codex, Cursor and others) write, check and draw plans on its own by installing the PlanDL skill in its project:

```sh
npx skills add plandl/plandl
```

In Claude Code, install it as a plugin instead. The plugin adds the skill and the [plandl.com MCP server](https://plandl.com/mcp), which loads, saves, checks and renders plans with no sign-in:

```
/plugin install plandl --marketplace plandl/plandl
```

The same repository installs as a Gemini CLI extension (`gemini extensions install https://github.com/plandl/plandl`), and carries plugin manifests for Cursor and Codex, each with the skill and the MCP server.

The MCP server works on its own too: add `https://plandl.com/mcp` as a remote MCP server in any client. Its privacy policy is at [plandl.com/privacy](https://plandl.com/privacy).

An agent changes a plan it has written with a JSON Merge Patch, the part of the plan that changes, rather than writing the whole plan again; see [Changing a plan](#changing-a-plan) and [AI agents](https://plandl.org/docs/ai-agents/).

## Development

Working on PlanDL itself requires Node.js 26.13.0 or newer.

```sh
nvm use
npm install
npm run build
node modules/cli/dist/cli.js --help
node modules/cli/dist/cli.js check examples/open-plan.plandl.json
node modules/cli/dist/cli.js infer examples/open-plan.plandl.json
node modules/cli/dist/cli.js compile examples/open-plan.plandl.json -o open-plan.svg --grid
node modules/cli/dist/cli.js compile examples/two-storey.plandl.json -o upper.svg --storey Upper
node modules/cli/dist/cli.js compile examples/three-bedroom-house.plandl.json -o clearances.svg --clearances
node modules/cli/dist/cli.js png examples/three-bedroom-house.plandl.json -o three-bedroom-house.png
node modules/cli/dist/cli.js apply examples/changeset.plandl.json examples/changeset/patch.json
```

Other commands:

```sh
node modules/cli/dist/cli.js describe examples/open-plan.plandl.json
node modules/cli/dist/cli.js schema
node modules/cli/dist/cli.js defaults
node modules/cli/dist/cli.js spec
node modules/cli/dist/cli.js version
```

## Syntax

A plan is a JSON object in a `.plandl.json` file. It starts with `"version":"1.0"`, the version of the language it is written in; a plan without it is read as 1.0 with a `MISSING_VERSION` warning, and a version this compiler does not read (`"2.0"`, `"abc"`) is an error. `plandl schema` prints the JSON Schema of a plan.

Everything in a plan is a named object, keyed `kind:name`: `"plan:House"` is the plan, `"room:Living"` a room in it, `"window:1"` a window in that room. A plan has its `"grid"` and its `"default"` wall thicknesses once, keyed by their kind alone, and the only one of a kind in its object may be too: `"bed"` for a room's one bed, `"window:1"` and `"window:2"` for two windows. Rooms and the other spaces always keep their names, and so do a `mirror`, an `opening` and a `fence`, whose words are parameters too. Parameters and the language's words are lowercase (`"type":"bedroom"`, `"side":"bottom"`, `"glass":true`); names are written as they are, and a wall of a named space is `Name.side`, as in `Living.top`. Lengths are numbers of millimetres (below), and a point is a pair, `[1500,4000]`. Any object may have a `"note"`, which the compiler keeps and does not read.

Every length is a number of millimetres, with no unit: `"width":900`, `"height":2700`. A length written as a string, `"900mm"`, is the error `LENGTH_AS_STRING`, which gives the number to write. Areas, which only `plandl infer` writes, are numbers of square metres. Grid indices are integers.

## Example

```json
{
  "version":"1.0",
  "plan:House":{
    "grid":{"lines_x":[1600,9000],"lines_y":[4000]},
    "room:Hall":{"type":"circulation","x":[0,1],"y":[0,1]},
    "room:Bedroom":{
      "type":"bedroom",
      "x":[1,2],
      "y":[0,1],
      "window":{"wall":"right","offset":1000,"width":1800},
      "bed":{"wall":"top","offset":3000,"padding":50,"width":1600}
    },
    "door:outside-Hall":{"between":["outside","Hall"],"side":"bottom","width":900,"at":"center"},
    "door:Hall-Bedroom":{"between":["Hall","Bedroom"],"width":800,"at":"end"}
  }
}
```

`plandl check` reports `valid` with a room table. `plandl infer` writes the computed facts into each object's `"inferred"`, for example:

```json
"room:Bedroom":{
  "type":"bedroom",
  "x":[1,2],
  "y":[0,1],
  "inferred":{"inner_dimensions":[7300,3900],"area":28.47,"access":["Hall"]},
  "window":{"wall":"right","offset":1000,"width":1800},
  "bed":{"wall":"top","offset":3000,"padding":50,"width":1600,"inferred":{"depth":2000}}
},
"door:Hall-Bedroom":{
  "between":["Hall","Bedroom"],
  "width":800,
  "at":"end",
  "inferred":{"wall":"Bedroom.left","offset":3000,"hinge":"right","opening":"inward","connects":["Bedroom","Hall"],"swings_into":"Bedroom"}
}
```

## Grid

A plan starts with its `"grid"`:

```json
"grid":{"lines_x":[1000,3000],"lines_y":[3000]}
```

There is always a grid line at 0, and `lines_x`/`lines_y` list the lines after it, each its distance from line 0 in millimetres, ascending. This example creates vertical lines at x=0, x=1m, and x=3m, and horizontal lines at y=0 and y=3m. x runs to the right and y runs up the drawing. Wall thickness does not change grid coordinates.

To add a line to a plan already written without renumbering the indices after it, name it with a `gridline`, measured from line 0 or `from` another line, and write its name where an index would go:

```json
"gridline:Core":{"x":-1200,"from":2},
"room:Pantry":{"x":[1,"Core"],"y":[0,1]}
```

## Rooms, terraces, and compound spaces

```json
"room:Bedroom":{"type":"bedroom","x":[1,3],"y":[1,2]},
"terrace:Patio":{"x":[0,1],"y":[0,1]}
```

`x` and `y` are start and end grid lines: indices, or the name of a `gridline`. Rectangles must be nonempty, and room and terrace names are unique. The optional `type` is one of `living`, `kitchen`, `dining`, `bedroom`, `bathroom`, `wc`, `circulation`, `storage`, `utility`, `office`, `sauna`, or `garage`, and enables the room-type checks.

Names are words of letters, digits, `_` and `-` (`Bed-2`, `En-suite`), and every reference uses them. To draw something else, such as text with spaces, add a `label`; rooms, terraces, stairs, voids, and storeys take one:

```json
"room:MainBedroom":{"label":"Main bedroom","type":"bedroom","x":[0,2],"y":[0,1]}
```

A terrace is paved; `"type":"garden"` makes it grass, a planted courtyard for instance, where a `tree`, a `bush` and `flowers` stand along its sides as furniture does. A courtyard the house closes in is outdoors, but no way in.

A room or terrace can merge other spaces of the same kind:

```json
"grid":{"lines_x":[2000,4000],"lines_y":[3000,3600]},
"room:Wardrobe":{"x":[0,1],"y":[1,2]},
"room:Bedroom":{"x":[0,2],"y":[0,1],"merge":["Wardrobe"]}
```

Each member is its own non-overlapping rectangle; never draw the parent as a bounding box around its members. Walls between members of a compound space are omitted. A space can have only one merge parent, and merge cycles are invalid.

A room with `half` keeps one triangle of its rectangle, the one with its right angle at the named corner, behind a diagonal wall. The other half is outside (an outer diagonal, with a window `"wall":"diagonal"` in it) or the room with the opposite `half` (an inner diagonal). Merging each half into a different room runs a wall at an angle between them:

```json
"room:BedNook":{"x":[1,2],"y":[0,1],"half":"bottom_left"},
"room:LivingNook":{"x":[1,2],"y":[0,1],"half":"top_right"}
```

Diagonals are never bearing, and furniture stands only on straight walls.

## Storeys and stairs

A plan without storeys is a single storey. A house with several floors writes each floor as a `storey`, lowest first, holding its spaces, doors, openings, and furniture. All storeys share the plan's one grid, so walls line up between floors:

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

A `stair` is written once, in the storey it starts from, and takes the same cells on the storey above, where it is the stairwell; `up` is the direction you walk going up. `"shape":"u"` or `"l"` with `"turn":"left"` or `"right"` makes a half-turn or quarter-turn stair, two flights joined by a landing, or by winder steps with `"winders":true`; `"shape":"c"` turns twice, three flights round three sides; `width` sets the flight width of an L or C, and `first` or `last` the length of a U's or C's shorter flight, which leaves floor in front of it for a room's door (`examples/uneven-stair.plandl.json`). It keeps its name on both storeys, so each storey connects to it by name. On the lower one a room may take the stair's cells under its landing and later flights, wherever there is 900 mm or more under them: a WC or a wardrobe under the stairs (`examples/wc-under-stairs.plandl.json`, `examples/wardrobe-under-stairs.plandl.json`). Upstairs a room or a terrace may reach over its first steps where 2 m stays free, the next stair up may stand in the same cells (`examples/townhouse.plandl.json`), and on either storey a room, or upstairs a `void`, may take the floor inside an L or C and in front of a short flight. An `opening` between such a room and the steps bares them, with a railing (`examples/open-stair.plandl.json`). Room names are unique across the plan, so wall names such as `Landing.top` need no storey prefix. A room upstairs that projects beyond the storey below is marked `"overhang":true`; a terrace upstairs is a balcony; a `void` opens a floor onto a double-height room below. An `opening` onto a stair or a void goes up to the ceiling, and upstairs has a railing across the drop, except at the stair's head. The `grid`, `default`, `gridline`s and `bearing`s are the plan's and apply to every storey. See `examples/two-storey.plandl.json`.

A basement is a storey below the ground, `"storey:Basement":{"height":2700,"basement":true}`, written first and reached by a stair written in it. It has no terrace, and no way outside but the garage door of a garage, which comes with the ramp down to it. It may reach past the house, out under the ground. Only the storey just below the ground storey has windows, and each looks out into a window well dug out of the ground in front of it, its floor at the window's 1100 mm sill; the drawing shows the well outside the wall, and the 3D model a hole in the ground with retaining walls. A living room or bedroom on a storey deeper down, which no well reaches, has a `vent` in its wall instead. See `examples/basement.plandl.json` and, for three storeys below the ground, `examples/shelter.plandl.json`.

Every part of a storey with nothing above it gets a roof in 3D, hipped at 35° unless a `roof` in that storey (or in the plan, without storeys) says otherwise: `type` `hip`, `gable`, `shed` or `flat`, `pitch` in degrees, `overhang`, `down` for a shed roof, and `gables` to name the walls that end in a gable:

```json
"roof":{"type":"gable","pitch":40,"gables":["Bed1.left","Bed2.right"]}
```

A `roof` with `"over"` puts a roof on posts over a terrace instead: a veranda, a covered patio or a porch. Without `type` it is a lean-to at 10°, falling away from the house and staying under its eaves; `"flat"`, `"hip"` or `"gable"` give other roofs, and `overhang` is how far it reaches past the terrace's ground, 300 mm by default. Posts stand along its open edges, at most 4.5 m apart, and `check` warns when one stands in a door's landing or under furniture:

```json
"terrace:Veranda":{"x":[1,3],"y":[2,3]},
"roof":{"over":"Veranda"}
```

To carry the house's own roof on over a terrace beside it, list the terrace in the storey's `roof`: `"roof":{"covers":["Terrace"]}` gives one hip roof over the rooms and the terrace. Its open edges stand on your columns, or on posts, as above.

Along its edge a terrace, porch or balcony takes `steps` down to the ground and a `railing`: open, a `"solid"` parapet, `"glass"` or a screen of `"slats"`. A railing without a `wall` takes every open side the steps leave. An outside door with no terrace before it takes its steps itself (`examples/steps-and-railings.plandl.json`):

```json
"terrace:Porch":{"x":[1,2],"y":[0,1],"steps":{"wall":"bottom"},"railing":{}},
"door:outside-Kitchen":{"between":["outside","Kitchen"],"side":"right","width":900,"steps":2}
```

## Plot specs

A plan holds the building: rooms, terraces, balconies and porches. The land round it is a plot, `"plot:Site"`, which has no grid: points are in millimetres from the plot's bottom left, and `"north"` binds it to the compass. The plot is any polygon, `points`, its edges numbered from the first corner, and fenced; `beyond` says what lies past a fence (`road`, `footpath`, `field`, `forest`, `neighbour`). A `building` stands on the plot, placed `at` a point or `from` another's corner, and is built to a plan. Its `"plan"` names a plan in the same file, beside the plot; its `"hash"` names a plan of its own file by its hash, base58 of the SHA-256 of its bytes (its plandl.com id, which `plandl hash house.plandl.json` prints). The building takes the plan's size and its front door, `size` standing in until a hashed plan is found, and what is placed from it moves. A `carport` and a `pool` are placed the same way, and the compiler builds them. A `path` is routed from a gate to a building's entrance, and a `gate` without `offset` stands where its path meets the fence. Trees stand `at` fixed points; bushes, flowers and garden furniture stand at a point or along the fence, a path or a building's side:

```json
"plot:Site":{
  "points":[[0,0],[42000,0],[42000,22000],[0,22000]],
  "beyond":"neighbour",
  "fence:1":{"edge":1,"type":"open","beyond":"road"},
  "building:CarportHouse":{"hash":"9gja3PuVkkZaP98kTntvGS2LvPEFoL8nbEqcFM67GckD","size":[8000,7000],"at":[6500,3000]},
  "building:TwoStorey":{"hash":"6ieGYuweMMW3CZ7EJXKUuMDFXzgY6ygB2So4uCAufnMV","size":[10000,11000],"at":[17000,3000],"rotate":90},
  "building:CornerHouse":{"hash":"CvfstYGNT1bMj4Pq3rLfL141nZNHjLBvAP17CGFm56UV","size":[9000,9000],"at":[30000,3000],"rotate":270,"mirror":true},
  "carport:Carport":{"size":[3500,6000],"from":"CarportHouse.top_left","anchor":"top_right","at":[-500,0]},
  "gate:Drive":{"edge":1,"width":3500},
  "gate:Front":{"edge":1,"width":1200},
  "path:Driveway":{"from":"Drive","to":"Carport","width":3000},
  "path:1":{"from":"Front","to":"CarportHouse"},
  "tree":{"at":[3000,19000],"width":4000,"type":"fruit"}
}
```

`plandl` finds each hashed house in the `.plandl.json` files in the plot's folder and below it, then in its cache, then on plandl.com (`--offline` skips plandl.com), and checks every text against its hash; `--building CornerHouse=house.plandl.json` builds the building CornerHouse to that file's plan instead. `check` reports a hash it cannot find, a house past the fence or overlapping another, a path with no route, and a house's own errors and warnings. The plot draws every house in full at its turn. See `examples/site-three-houses.plandl.json`, and `examples/house-and-shed.plandl.json` for a plot whose file holds the plans of its buildings.

## Options

A plan can offer alternatives within itself: a bedroom furnished for a couple or a child, a porch or none. An object whose key ends in `:group:option`, as `"bed:1:Bedroom:Kid"`, is in the plan only when that option of that group is picked. A group picks one option (radio buttons, the default, starting on its first, or its `default`) or, with `"pick":"any"`, any (checkboxes, starting off), and its `"group:Name"` object gives its `label`, `pick` and `default`. A key with two pairs needs both options:

```json
"group:Outside":{"pick":"any"},
"group:Porch_roof":{"pick":"any"},
"room:Bedroom":{
  "x":[0,1],
  "y":[1,2],
  "bed:1:Bedroom:Couple":{"wall":"left","offset":900,"width":1600,"nightstands":"both"},
  "bed:1:Bedroom:Kid":{"wall":"left","offset":200,"width":900}
},
"terrace:Porch:Outside:Porch":{"x":[1,2],"y":[0,1]},
"roof:1:Outside:Porch:Porch_roof:Porch_roof":{"over":"Porch"}
```

`check` checks the default selection and then each option once, and says which option a problem comes with; `--option name` and `--no-option name` read the plan with one selection, and on `publish` give it to the links printed. The viewers and the playground show an Options menu. See `examples/options.plandl.json`.

## Changing a plan

A patch changes a plan without writing it again. It is a [JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7386) (RFC 7386): the part of the plan that changes, keyed as the plan is. A key the plan has changes that object, a new key adds one, and `null` deletes:

<!-- nocheck: a patch, not a whole plan -->
```json
{
  "plan:House":{
    "room:Living":{
      "sofa":null,
      "armchair":{"wall":"left","offset":200,"width":800}
    },
    "door:Hall-Bath":{"width":900},
    "room:Bath":{
      "window":{"wall":"bottom","offset":600,"width":600}
    }
  }
}
```

`plandl apply <file> <patch>` prints the changed plan (`--write` keeps it) and lists on stderr each object added, changed or removed, by its JSON Pointer; a changed plan with errors is not written unless `--force`. `--changes <patch>` on `check`, `png` and the other commands reads the plan with the change first. `applyPatch` in `@plandl/core` does the same in code. See [Changing a plan](https://plandl.org/docs/changes/) and `examples/changeset/patch.json`.

## Wall thickness and bearing lines

```json
"default":{"inner_thickness":100,"bearing_thickness":250,"outer_thickness":400},
"bearing:1":{"x":[2,4]},
"bearing:2":{"y":[1]},
"column:1":{"x":2,"y":1},
"column:2":{"x":4,"y":2,"shape":"round","width":300}
```

`default` overrides any of the three thicknesses, keeping `inner_thickness` ≤ `bearing_thickness` ≤ `outer_thickness`. A `bearing` marks complete vertical or horizontal grid lines. A `column` stands where two grid lines cross, at least one of them bearing, 250mm square unless `width`, `depth` or `"shape":"round"` says otherwise. In an outer wall or on a terrace's open side its outer face lines up with the outer wall's; elsewhere it is centred on the crossing.

A `partition` in a room is a wall that does not divide it: `"partition":{"wall":"top","offset":2200,"depth":600}` closes the end of a wardrobe. Write `depth` for one that stands out from its wall, or `width` and `padding` for one along it; the other size is its thickness. `"type":"glass"` or `"slats"` and `"height"` make a screen or a low wall. In a `terrace` it is a wall outside: along an edge, where it carries the terrace's roof, or out from the house. See [Partitions](https://plandl.org/docs/language/#partitions).

Inner and bearing walls are centered on grid lines. Outer walls put half the applicable inner or bearing thickness inside and the rest of the outer thickness outside. With the defaults, a non-bearing outer wall extends 50mm inside and 350mm outside; a bearing outer wall extends 125mm inside and 275mm outside. A terrace has no walls; its ground reaches past its open grid lines by the same 350mm (275mm on a bearing line), so its edges line up with the outer faces, and stops at a house wall's outer face. It stays on the grid line beside another terrace or a half room.

## Chimneys and vent channels

```json
"room:Living":{"x":[0,1],"y":[0,1],"chimney":{"wall":"top","offset":1600,"width":1200}},
"room:Bath":{"x":[1,2],"y":[0,1],"vent":{"wall":"bottom","offset":300,"width":300}}
```

A `chimney` and a `vent` are shafts in a wall, `width` along it from `offset`, through the wall and `depth` out into the room as a breast (by default as far as a 400mm chimney or a 250mm vent needs). Written on a storey, a shaft rises through every storey above that stands over it and out of the roof, where the 3D view stands its stack as high as the rules ask: 900mm above where it leaves the roof and 600mm above any roof within 3m. `check` keeps furniture, doors, windows and stairs out of it on every storey, warns about a fireplace with no chimney behind it, and about a chimney whose stack would stand more than 4.5 times its width above the roof. In the 3D view a click on a fireplace lights its fire.

## Inference

`"inferred"` holds compiler-derived facts: the house's outer size, area and perimeter on its `grid`, measured round its outer walls without terraces and porches (and total area with storeys); storey elevation and area; room inner size, area and access; stair risers, riser height and tread depth; the wall, offset, hinge, swing and slide chosen for `between` doors, and what each door connects; standard furniture depths. `plandl infer` writes them into the plan. Values in an `"inferred"` are checked against the computed ones, and a difference is reported as `INFER_MISMATCH`. Resolved JSON from `plandl describe` always contains recomputed values, in millimetres and square millimetres.

## Checks

`plandl check` rejects plans with errors, and reports warnings on valid plans: rooms without access, rooms entered through a bathroom or kitchen, doors swinging into corridors or into each other, furniture overlapping, blocking a door swing, wall units or a hood in front of a window, a hood not over the hob, standing in another item's clearance or in front of curtains, windows in inner walls or missing from habitable rooms, missing fixtures, undersized rooms, a sauna door that opens in or a sauna with no shower next door, a garage without a garage door wide enough for a car, a high share of circulation, and `"inferred"` values that do not match. With storeys it follows stairs from the entrance to every storey, and reports stairs that are not connected on both storeys, entered at the wrong end, too steep or too narrow, upper rooms standing over nothing, basement window wells that are too deep or run into a terrace, path or another well, and bearing walls and columns with nothing under them. It also warns about a sliding or pocket door without the free wall its leaf needs, a door that swings over the foot of a stair, a basin or a wall cabinet fixed to a pocket door's wall, an inside door that stands open in front of another doorway, a cooktop without worktop beside it, a corner bath out of its corner, a column in a doorway or on a stair, a chimney or vent channel cut by a door or window or rising through a stair on any storey, a fireplace with no chimney, and a chimney stack too tall for its width. What is a matter of judgement, such as a high share of circulation, a bathroom under 1.4 m wide or a bearing wall over nothing, is advice, listed after the warnings. It then prints a room table with areas and access. `--strict` makes warnings fail the command. `plandl lint` is the same command. Diagnostics read `file:line:column: error|warning|advice CODE at /json/pointer: message`, the JSON Pointer naming the object the problem is about, in source order, with the closest name for a misspelt room or wall; JSON that does not parse, or a key or parameter the schema does not allow, is an error that says where. The exit status is 0 for a valid plan, 1 for errors (or warnings with `--strict`), and 2 for bad arguments or an unreadable file.

## Furniture

Furniture stands inside its room, keyed by its kind: `bed`, `cot`, `desk`, `cabinet`, `wall_cabinet`, `sink`, `fridge`, `oven`, `cooktop`, `hood`, `mirror`, `sofa`, `armchair`, `tv_stand`, `table`, `island`, `toilet`, `bidet`, `shower`, `bathtub`, `wardrobe`, `hooks`, `shoe_bench`, `washer`, `dishwasher`, `lounger`, `car`, `bench`, `heater`, `barbecue`, `fireplace`, `plant`, and `planter`; a terrace with `"type":"garden"` takes `tree`, `bush` and `flowers` too; a plot has `tree`, `bush`, `flowers`, `pool` and garden furniture:

```json
"room:Bedroom":{"x":[1,2],"y":[0,1],"bed":{"wall":"bottom","offset":1000,"padding":50,"width":1800}},
"room:Living":{"x":[0,1],"y":[0,1],"sofa":{"wall":"top","offset":500,"width":2500,"depth":900}}
```

A `bed` takes `nightstands` (`"start"`, `"end"` or `"both"`), nightstands that are part of the bed, and `"foot_bench":true`, a bench across its foot. A `cot` is a baby's, a long side on its wall or end-on. A `sofa` takes `corner` (`"start"` or `"end"`) for an L-shaped corner sofa or `chaise` for a chaise longue, with an optional `return` for how far that end reaches from the wall. A `table` takes `chairs`, the sides chairs stand on, as `["front","start","end"]`; leave out `"back"` to stand it against its wall. `"shape":"round"` makes the top a circle `width` across, and `"shape":"oval"` a stadium `width` long and `depth` deep, with chairs spaced round the edge and a ring of clear floor round it. `"type":"coffee"` makes it a low coffee table for a sofa, without chairs, and `"flowers":true` stands a vase of flowers in the middle of any table. A `desk` takes `"type":"vanity"`, a make-up desk (a dressing table) with its own mirror. An `island` takes `stools` (`"front"` or `"back"`), counter stools along that long side, one per 600 mm of `width` or `seats`; the worktop overhangs 300 mm there and that side keeps 1.1 m clear. An `armchair` is a single seat, a `tv_stand` a low cabinet with the screen on it, and a `lounger` a sun lounger for terraces. A `plant` is a potted plant, round, `width` across its leaves, its `type` `leafy`, `palm`, `upright` or `flowering`, and a `planter` a long box of plants. A `cooktop` is a hob with no oven under it; a `sink` or `cooktop` written wholly inside a `cabinet` or an `island`, on the same wall, is set into its worktop. A `bathtub` takes `quadrant` (`"start"` or `"end"`) for a corner bath with a curved front or `pentagon` for one cut straight across, the named end in the room's corner; it is as deep as it is wide unless `depth` makes it an offset one. A `wardrobe` is 700 mm deep by default and never less than 600 mm. A `car` parks in a carport or a garage. `hooks` is a row of coat hooks on the wall and a `shoe_bench` a seat over shoe shelves, which may stand under them. A `wall_cabinet` is a run of kitchen wall units, 350 mm deep and hung 550 mm over the worktop, and a `hood` a cooker hood over the hob of an `oven` or over a `cooktop`; both hang on the wall over the units below, take no floor, and are drawn dashed. `check` warns when one hangs in front of a window (`HANGS_OVER_WINDOW`) or a hood misses the hob (`HOOD_NOT_OVER_OVEN`). A `mirror` is a mirror on the wall, its glass 1.15–1.95 m up over a basin, a cabinet or a desk, and `"tall":true` makes a full-length one from 0.3 m to 2 m; it takes no floor, and `check` keeps it off a window and a doorway on its wall (`HANGS_OVER_DOOR`). A `toilet` with `"type":"squat"` is a squat pan set in the floor, with footrests and a cistern high on the wall; it keeps 800 mm clear beside and 500 mm in front of it, and counts as the toilet a WC needs. A `bidet` is a bidet on its own foot, usually beside the toilet, 360 mm wide and 570 mm deep, and `"type":"wall_hung"` hangs it on its wall, 540 mm deep, or 690 mm with `"boxed":true`, which puts it on a box in line with a wall-hung toilet's; either keeps 800 mm clear, centred on it, from the wall to 600 mm in front. A `bench` and a `heater` furnish a sauna, where a `bench` has two tiers, an upper bench against the wall and a lower one in front, 1050 mm deep in all (`tiers` 1, 2 or 3). A `pool` is a swimming pool on the plot, with a 1.2 m deck clear round it and `steps` (`"start"` or `"end"`) for entry steps (a ladder without). A `tree`, `bush`, and `flowers` grow on the plot (below), placed from its fence; a tree or a bush is round, `width` across, and only a tree's trunk stands on the ground. A `tree` takes `type` `deciduous`, `conifer`, `birch`, `fruit` or `palm`, and a `bush` `deciduous`, `evergreen` or `flowering`; each is drawn as its kind, and with the sun on, the 3D view shows the season of the day and place: snow and bare branches in winter, blossom in spring, turning leaves in autumn. A `barbecue` stands on an open terrace or the plot and keeps anything that burns, the house wall included, 600 mm away. A `fireplace` stands against its wall, `corner` (`"start"` or `"end"`) in a corner, and `"type":"freestanding"` is a metal stove off the wall; each keeps a hearth and 900 mm clear in front, and its flue joins the `chimney` behind it.

`wall` is a side of the room the piece is in: `top`, `bottom`, `left`, or `right`, the room's sides as drawn. They are not compass directions, so a plan can be turned to suit its site without renaming anything. On a plot, `wall` names a side of something else, as `Pool.top`, or a fence, as `edge3`. `offset` and `width` run along the inner wall face from its lowest x or y coordinate. `padding` defaults to zero. `depth` extends into the room and uses the furniture type's standard depth when omitted. `rotate` then turns a loose piece, such as an armchair, about its middle, in whole degrees clockwise as drawn: `"armchair":{"wall":"left","offset":300,"padding":300,"width":850,"rotate":15}`.

Furniture, doors, and windows keep a **clearance**: floor that must stay free for them to be used, such as the 1 m work aisle in front of a kitchen counter, 900 mm to pull out a desk chair, 600 mm around a double bed, 1.2 m of viewing room in front of a TV stand, or an 800 mm landing on each side of a door. No other furniture may stand in a clearance and a clearance may not run into a wall, but clearances may overlap each other. `"clearance"` overrides the standard depth, and `compile --clearances` shades them all.

## Windows, doors, and openings

Doors and openings usually name the two spaces they connect, and the compiler finds the shared wall. Such a door belongs to the plan (or its storey), not to either room, and is keyed by the two names:

```json
"door:outside-Hall":{"between":["outside","Hall"],"side":"bottom","width":900},
"door:Hall-Bedroom":{"between":["Hall","Bedroom"],"width":800,"at":"end"},
"opening:Kitchen-Dining":{"between":["Kitchen","Dining"],"width":1200,"at":"center"}
```

The door is placed near the start (default), centre, or end of the shared stretch, hinged on the corner side, and swings into the second space. `outside` names the exterior, and `side` picks a side of the second space when they share several walls. Doors and openings can also be written inside a room, on one of its walls at an `offset`, which is the only form for windows:

```json
"room:Bedroom":{
  "x":[1,2],
  "y":[0,1],
  "window":{"wall":"right","offset":1000,"width":2000,"curtains":true},
  "door":{"wall":"left","offset":1000,"width":800,"hinge":"left","opening":"inward"}
},
"room:Living":{"x":[0,2],"y":[1,2],"opening:1":{"wall":"left","offset":1000,"width":3000}}
```

Openings use the same wall coordinates as furniture. A window is fixed glass; `"tall":true` takes it down to the floor, and `"tall":"ceiling"` up to the ceiling as well, and nothing may stand in front of it. `"glass":true` makes a door glass, and a `door` written inside a `window` on the same wall is set into it, with the window's glass beside it and, under `"tall":"ceiling"`, over it. `"curtains":true` hangs curtains at a window: they take 150 mm from the wall and run 200 mm past each side, and furniture may not stand there. `hinge` is `"left"` or `"right"` as seen from inside the room and defaults to `"left"`, except that a door beside a corner hangs from the corner's side, where its leaf folds back against the wall. `opening` is `"inward"` or `"outward"` relative to that room and defaults to `"inward"`. `"type":"sectional"`, `"roller"`, or `"tilt"` makes a door a garage door, which opens overhead with no hinge or swing: `"door:outside-Garage":{"between":["outside","Garage"],"side":"bottom","width":2500,"type":"sectional"}`. `"leaves":2` makes a double door, and `"type":"sliding"` or `"pocket"` one that slides along the wall or into it, toward `slide` (`"start"` or `"end"`), where it needs as much free wall as its leaf is wide.

A door on an inner wall serves the room on its other side too: the compiler finds that room, and the door's `"inferred"` says which two spaces it `connects` and which it `swings_into`. Resolved JSON from `plandl describe` lists such a door for each room it opens from, the one the compiler adds with an `inferred` flag.

## Repository layout

- `modules/core` — [`@plandl/core`](https://www.npmjs.com/package/@plandl/core): reading a plan's JSON (its JSON Schema, JSON Merge Patch, and diagnostics located by JSON Pointer), the syntax highlighter the playground and the site's code blocks use, defaults, grid and room resolver, inference, normalized model, validation, the relational checks, and each storey's roof outline with its weighted straight skeleton.
- `modules/renderer` — [`@plandl/svg`](https://www.npmjs.com/package/@plandl/svg): deterministic SVG renderer and furniture symbols, and PNGs (`src/png.ts`, with the Roboto subset in `fonts/`).
- `modules/renderer-3d` — [`@plandl/3d`](https://www.npmjs.com/package/@plandl/3d): the 3D view: a scene of solids built from the resolved plan, the roofs a plan's `roof` objects ask for, built on core's roof outlines, a three.js viewer with a sky and grass, the sun's position (NOAA's equations) and the sunlit floor through windows, lamps after sunset, doors that open, fires that light, chimney stacks over the roof, and walking through the house at eye height.
- `modules/cli` — `check` (`lint`), `infer`, `apply` (JSON Merge Patches), `orient`, `compile`, `png`, `publish`, `describe`, `hash`, `schema`, `defaults`, `spec`, and `version` commands, and finding the plans a plot spec names by hash (`src/library.ts`).
- `modules/viewer` — [`@plandl/viewer`](https://www.npmjs.com/package/@plandl/viewer): the plan viewer on the site and plandl.com, with one bar of controls for 2D, 3D, Outside and Walk, the sun, the storeys, a plan's options and full screen; `mountViewer`, a `<plandl-viewer>` element, and `plandl-viewer.js` for a script tag.
- `modules/playground` — the live browser editor used on the documentation front page.
- `examples` — the example plans the site shows: houses from a small open plan to the three-bedroom house and the sauna, pool and garage, a house round a planted courtyard, a two-storey house, a bungalow over a basement with window wells, a house with a garage in its basement and the ramp down to it, a shelter three storeys below the ground, a three-storey house with a chimney and vent channels through its floors, stair, shower and table shapes, diagonal walls, a carport, a veranda and pavilion under roofs `"over"` them, a terrace under the house's roof with `"covers"`, a porch, a deck and a balcony with steps and railings, plots that hold their plans in the same file, a plot with three houses (`site-three-houses.plandl.json`, whose houses are in `site-three-houses/` and placed by hash), a house with options (`options.plandl.json`), and a patch next to the plan it changes (`changeset.plandl.json` and `changeset/patch.json`). Every plan is a `.plandl.json` file. Each checks with `--strict`. `step-by-step/` is the tutorial, one plan per step.
- `packages/plandl` — the [`plandl` npm package](https://www.npmjs.com/package/plandl): the CLI bundled into one file by `npm run package:build` (`npm run package:pack` makes the tarball). It and the four `@plandl` packages are released together, with one version: `npm run packages:check` tests the five as an app installs them.
- `skills/plandl` — the agent skill installed by `npx skills add plandl/plandl`.
- `docs` — Hugo/Hextra documentation site.
- `scripts` — example generation, site builds, preview, and storing the site's plans on plandl.com.
- `tools/raster-to-plandl` — converts a raster floor plan into PlanDL.

## Documentation development

A Hugo Extended version compatible with current Hextra is required (0.146 or newer; the project uses 0.156.0).

```sh
npm run build
npm run site:build
npm run site:serve
```

`npm run site:generate` validates the examples and regenerates their SVGs plus the machine-readable defaults and compact specification used by the site.

### Plans on plandl.com

Every plan the site shows, the examples and each tutorial step, is also stored on [plandl.com](https://plandl.com/), the visual editor, so its viewer can offer an **Open in editor** link to `https://plandl.com/edit#<id>`. A plan's id is the base58 (Bitcoin alphabet) of the SHA-256 of its bytes, the plan file with LF line endings, so the build computes every id offline.

`npm run site:plans` posts each plan to `https://plandl.com/api/plans` one at a time, retries when plandl.com throttles (429), checks that the id it returns matches the computed one, and records the ids plandl.com confirmed it stores in `.cache/plandl-com-stored.json` (not committed). `npm run site:plans -- open-plan step-by-step/03-windows` uploads only those plans and keeps the recorded results for the rest. The hashing and upload code is shared with [`plandl publish`](https://plandl.org/docs/tooling/#commands) and lives in `modules/cli/src/plandl-com.ts`, so run `npm run build` first.

`scripts/generate-site.mjs` then writes `docs/static/examples/plans.json`, which maps each plan's name to its id and whether it is stored; only stored plans get the link. A plan plandl.com refuses (for example a 422 when plandl.com does not yet read a newer part of the language) is listed with plandl.com's reason and shown without a link, and if plandl.com cannot be reached the record is emptied. `npm run site:build` and `npm run site:serve` upload nothing: they link the plans the last upload on this machine stored, as long as a plan is unchanged since, so a fresh checkout has no links. `node --test scripts/plandl-com.test.mjs` checks the base58 encoding against plandl.com's test vectors.

The maintainers publish plandl.org from a separate repository; this one holds no deployment configuration.

## Project scope

PlanDL 1.0 (work in progress) supports rectangular grids, typed rectangular and compound rooms, half rooms behind diagonal walls, paved and planted terraces, roofs and roofs over terraces on posts, several storeys on one grid joined by straight, L, U and C stairs with landings or winders, basements with window wells and garages with their ramps, voids and overhangs, inner/bearing/outer walls, columns on bearing lines, partitions inside a room, dimension, area and access inference, doors between named rooms, wall-attached furniture with clearances, windows, hinged, double, sliding, pocket, glass and garage doors, doors set into windows, openings, inner doors placed from either room, relational checks, plot specs of any shape holding their plans or naming them by their hash, carports, pools, routed paths, fences, gates and planting, turning and mirroring a plan by rewriting its source, changing a plan with a JSON Merge Patch, normalized JSON, SVG and PNG, and on the site a 3D model with sunlight that you can walk through. It does not currently target other off-grid geometry, curved rooms, automatic layout, DXF/PDF, IFC, or full BIM semantics.

## License

PlanDL is created by [Dmitry Degtyarev](https://www.linkedin.com/in/mitek/). The language, its tools and this documentation are released under the [MIT License](LICENSE).
