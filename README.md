# PlanDL

**Documentation, examples and a live playground: [plandl.org](https://plandl.org/).** For an agent's prompt, the core to read first: [plandl.org/spec/core.txt](https://plandl.org/spec/core.txt), with an index of the sections that hold the rest. The language of an ordinary home is at [plandl.org/spec.txt](https://plandl.org/spec.txt), what `check` expects of a plan at [plandl.org/guide.txt](https://plandl.org/guide.txt), and the add-ons (roofs, gardens, garages, pools, sites, options) at [plandl.org/addons.txt](https://plandl.org/addons.txt).

<table>
  <tr>
    <td colspan="2"><a href="https://plandl.org/examples/site-three-houses/"><img src="docs/static/readme/site-three-houses-sunset.jpg" width="100%" alt="Three houses on one plot at sunset, seen from low down at the end of their shared path: a one-storey house with a blue car under its carport, a two-storey house, and a smaller house beyond. The sun is setting behind the two-storey house and the sky glows orange along the horizon."></a><br><sub><b>Sunset:</b> the <a href="https://plandl.org/examples/site-three-houses/">three houses</a> example, each house a plan of its own that the plot spec plugs into a socket by its hash; London, 21 June, 20:08 (<a href="https://plandl.org/docs/sunlight/">sunlight</a>)</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://plandl.org/examples/three-bedroom-house/"><img src="docs/static/readme/three-bedroom-house-2d.svg" width="100%" alt="Floor plan drawing of a three-bedroom house in a fenced garden: a living room with a kitchen island and a round table, a study, a utility room, a store, an entrance hall, a walk-in wardrobe, a shower room, a bathroom and two bedrooms, a terrace with a table, a barbecue and two loungers, flower beds and trees. Each room is labelled with its name and area, and the distances between grid lines run along the top and the left."></a><br><sub><b>2D:</b> the <a href="https://plandl.org/examples/three-bedroom-house/">three-bedroom house</a> from <code>plandl compile --grid</code>, the distances between its grid lines along the edges</sub></td>
    <td width="50%"><a href="https://plandl.org/docs/3d-view/#top-outside-and-walk"><img src="docs/static/readme/three-bedroom-house-3d.jpg" width="100%" alt="The same house as a 3D model, roofs off, seen from above at an angle the way the drawing is laid out: furnished rooms with wooden floors, walls cut through and capped dark, low evening sun falling through the French window onto the living-room floor, and the garden with its fence, flower beds and trees."></a><br><sub><b>3D:</b> the same plan, the roofs off; press 3D under any plan on plandl.org (<a href="https://plandl.org/docs/3d-view/">3D view</a>)</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://plandl.org/docs/3d-view/#walking-through"><img src="docs/static/readme/three-bedroom-house-walk.jpg" width="100%" alt="Eye level inside the three-bedroom house at sunset: a sofa and an armchair in the foreground, the round table in front of an open French window, the kitchen island to the left, and an orange sky over the garden fence. The lamps are on and the room is lit warm."></a><br><sub><b>Walk:</b> eye level in its living room, 20:26, the lamps on; walk with W A S D or click a floor (<a href="https://plandl.org/docs/3d-view/#walking-through">walking through</a>)</sub></td>
    <td width="50%"><a href="https://plandl.org/examples/veranda/"><img src="docs/static/readme/veranda-dusk.jpg" width="100%" alt="A one-storey cottage at dusk under a pink sky: a veranda on posts along its garden side with a dining table and two loungers, a pavilion with a hip roof and a round table beside it, and warm light from the windows falling on the grass."></a><br><sub><b>Dusk:</b> the <a href="https://plandl.org/examples/veranda/">veranda and pavilion</a> example, two terraces under <code>ROOF OVER</code>, 20:34 with the house lights on</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><a href="https://plandl.org/docs/3d-view/#walking-in-from-the-drawing"><img src="docs/static/readme/three-bedroom-house-walk-in.webp" width="50%" alt="Animation: a press on the living room in the floor plan drawing puts down a small person with a wedge for their view; dragging turns the wedge towards the French window; on letting go the drawing turns into the 3D model, and the camera flies down past the sunset into the living room, facing the round table and the French window."></a><br><sub><b>Walk in from the drawing:</b> press Walk, then a floor, drag to turn, let go (<a href="https://plandl.org/docs/3d-view/#walking-in-from-the-drawing">walking in from the drawing</a>)</sub></td>
  </tr>
</table>

**PlanDL 1.0 (work in progress).** Everything described here is version 1.0 of the language. It is still a draft: features are being added before 1.0 is released. Plans declare the version they are written in with `VERSION 1.0` on their first line.

PlanDL is a small, strict, LLM-friendly language for grid-based floor plans. Plans define a rectangular grid, typed rooms and terraces by grid-index ranges, doors that connect named rooms, wall-attached furniture and windows, and wall thicknesses. The compiler validates the geometry, then checks the plan as a home: every room reachable, nothing in the way of a door, windows and fixtures where the room type needs them. Every warning carries the numbers needed to fix it. It infers dimensions, areas, and access, can write those facts back into the source, emits normalized JSON, and renders deterministic SVG. On [plandl.org](https://plandl.org/docs/3d-view/) every plan also opens as a 3D model: look down into it with the roofs off, see it from outside, walk through it at eye height with its doors open, in at the front door, from room to room and up the stairs, or press a spot on the drawing and fly in there. The [sun](https://plandl.org/docs/sunlight/) of a chosen place, day and time lights it, and after sunset its lamps come on. The front page has a live playground: edit a plan and its drawing, or its model, follows as you type.

The language exists so that AI agents can produce coherent floor plans. The grid and wall-relative placement remove most geometric errors; the checker reports the relational ones a model cannot see.

PlanDL deliberately stays small; it is not trying to replace BIM. [PlanDL and ArchLang](https://plandl.org/docs/comparison/) compares it with a broader floor-plan language.

## Quick start

Run the CLI, the [`plandl` npm package](https://www.npmjs.com/package/plandl), with npx (Node.js 18 or newer, nothing to install):

```sh
npx plandl spec                          # the core for an agent's prompt, ending with an index of sections
npx plandl spec clearances               # one section; spec --main prints the main specification, --all the checks and add-ons too
npx plandl check house.plandl            # errors, warnings and a room table (alias: lint)
npx plandl png house.plandl              # writes house.png, 1600px wide
npx plandl png house.plandl --issues     # the same with each warning marked in red and numbered
npx plandl png house.plandl --units us   # areas in ft², lengths in feet and inches
npx plandl compile house.plandl -o house.svg --grid
npx plandl publish house.plandl          # stores it on plandl.com, prints a public editor link
npx plandl apply house.plandl changes.txt --write   # applies a changeset: DELETE, REPLACE and APPEND lines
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

An agent changes a plan it has written with a changeset, a few lines that delete, replace and add plan lines, rather than writing the whole plan again; see [Changing a plan](#changing-a-plan) and [AI agents](https://plandl.org/docs/ai-agents/).

## Development

Working on PlanDL itself requires Node.js 26.13.0 or newer.

```sh
nvm use
npm install
npm run build
node modules/cli/dist/cli.js check examples/open-plan.plandl
node modules/cli/dist/cli.js infer examples/open-plan.plandl
node modules/cli/dist/cli.js compile examples/open-plan.plandl -o open-plan.svg --grid
node modules/cli/dist/cli.js compile examples/two-storey.plandl -o upper.svg --storey Upper
node modules/cli/dist/cli.js compile examples/three-bedroom-house.plandl -o clearances.svg --clearances
node modules/cli/dist/cli.js png examples/three-bedroom-house.plandl -o three-bedroom-house.png
printf 'DELETE SOFA IN=Living\n' | node modules/cli/dist/cli.js apply examples/storeys.plandl -
```

Other commands:

```sh
node modules/cli/dist/cli.js describe examples/open-plan.plandl
node modules/cli/dist/cli.js defaults
node modules/cli/dist/cli.js spec
node modules/cli/dist/cli.js version
```

## Syntax

A plan starts with `VERSION 1.0`, the version of the language it is written in; only comments and blank lines may come before it. A plan without it is read as 1.0 with a `MISSING_VERSION` warning, and a version this compiler does not read (`VERSION 2.0`, `VERSION abc`) is an error.

Each nonempty line starts with an uppercase command followed by space-separated `KEY=value` parameters. Strings can be bare words or double-quoted text. Scalars and arrays use forms such as `400mm`, `1.8m`, `45sqm`, `[3m,2m,3m]`, and `[Wardrobe,Storage]`. Lines beginning with `#` are comments.

Lengths accept `mm`, `cm`, and `m`; unitless lengths are millimetres. Areas accept `sqm`. Grid indices are unitless integers.

## Example

```text
VERSION 1.0
GRID LINES_X=[1.6m,9m] LINES_Y=[4m]
ROOM NAME=Hall TYPE=CIRCULATION X=[0,1] Y=[0,1]
ROOM NAME=Bedroom TYPE=BEDROOM X=[1,2] Y=[0,1]
DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm AT=CENTER
DOOR BETWEEN=[Hall,Bedroom] WIDTH=800mm
WINDOW WALL=Bedroom_RIGHT OFFSET=1m WIDTH=1.8m
BED WALL=Bedroom_TOP OFFSET=3m PADDING=50mm WIDTH=1.6m
```

`plandl check` reports `valid` with a room table. `plandl infer` rewrites it with the computed facts, for example:

```text
ROOM NAME=Bedroom TYPE=BEDROOM X=[1,2] Y=[0,1] INFER INNER_DIMENSIONS=[7.3m,3.9m] AREA=28.47sqm ACCESS=[Hall]
DOOR BETWEEN=[Hall,Bedroom] WIDTH=800mm INFER WALL=Bedroom_LEFT OFFSET=100mm HINGE=LEFT OPENING=INWARD CONNECTS=[Bedroom,Hall] SWINGS_INTO=Bedroom
```

## Grid

After `VERSION`, a plan starts with one `GRID` definition:

```text
GRID LINES_X=[1m,+2m] LINES_Y=[3m]
```

There is always a grid line at 0, and `LINES_X`/`LINES_Y` list the lines after it. Each entry is absolute (`3m`), measured from the previous line (`+3m`), or measured back to the next line (`-3m`), and the forms can be mixed: `[3m,6m,9m,12m]`, `[+3m,+3m,+3m,+3m]`, and `[3m,+3m,-3m,12m]` all give lines at 0, 3, 6, 9, and 12m. This example creates vertical lines at X=0, X=1m, and X=3m, and horizontal lines at Y=0 and Y=3m. X runs to the right and Y runs up the drawing. Wall thickness does not change grid coordinates.

To add a line to a plan already written without renumbering the indices after it, name it with `GRIDLINE`, measured from line 0 or `FROM` another line, and write its name where an index would go:

```text
GRIDLINE NAME=Core X=-1.2m FROM=2
ROOM NAME=Pantry X=[1,Core] Y=[0,1]
```

## Rooms, terraces, and compound spaces

```text
ROOM NAME=Bedroom TYPE=BEDROOM X=[1,3] Y=[1,2]
TERRACE NAME=Patio X=[0,1] Y=[0,1]
```

`X` and `Y` are start and end grid lines: indices, or the name of a `GRIDLINE`. Rectangles must be nonempty, and room and terrace names are unique. The optional `TYPE` is one of `LIVING`, `KITCHEN`, `DINING`, `BEDROOM`, `BATHROOM`, `WC`, `CIRCULATION`, `STORAGE`, `UTILITY`, `OFFICE`, `SAUNA`, or `GARAGE`, and enables the room-type checks.

Names are bare words of letters, digits, `_` and `-` (`Bed-2`, `En-suite`), and every reference uses them. To draw something else, such as text with spaces, add a `LABEL`; `ROOM`, `TERRACE`, `STAIR`, `VOID`, and `STOREY` take one:

```text
ROOM NAME=MainBedroom LABEL="Main bedroom" TYPE=BEDROOM X=[0,2] Y=[0,1]
```

A room or terrace can merge other spaces of the same type:

```text
VERSION 1.0
GRID LINES_X=[+2m,+2m] LINES_Y=[+3m,+0.6m]
ROOM NAME=Wardrobe X=[0,1] Y=[1,2]
ROOM NAME=Bedroom X=[0,2] Y=[0,1] MERGE=[Wardrobe]
```

Each member is its own non-overlapping rectangle; never draw the parent as a bounding box around its members. Walls between members of a compound space are omitted. A space can have only one merge parent, and merge cycles are invalid.

A room with `HALF` keeps one triangle of its rectangle, the one with its right angle at the named corner, behind a diagonal wall. The other half is outside (an outer diagonal, `WINDOW WALL=Bay_DIAGONAL ...`) or the room with the opposite `HALF` (an inner diagonal). Merging each half into a different room runs a wall at an angle between them:

```text
ROOM NAME=BedNook X=[1,2] Y=[0,1] HALF=BOTTOM_LEFT
ROOM NAME=LivingNook X=[1,2] Y=[0,1] HALF=TOP_RIGHT
```

Diagonals are never bearing, and furniture stands only on straight walls.

## Storeys and stairs

A plan without `STOREY` lines is a single storey. A house with several floors starts each floor with a `STOREY` line, lowest first; every space, opening, and furniture line after it belongs to that storey. All storeys share the one grid, so walls line up between floors:

```text
VERSION 1.0
GRID LINES_X=[4m,+1.6m,9.3m] LINES_Y=[3.6m,+1.6m,9.3m]

STOREY NAME=Ground HEIGHT=3.2m
ROOM NAME=Living TYPE=LIVING X=[0,3] Y=[2,3]
STAIR NAME=Stair X=[2,3] Y=[1,2] UP=LEFT
OPENING BETWEEN=[Living,Stair] WIDTH=1m AT=END

STOREY NAME=Upper HEIGHT=2.8m
ROOM NAME=Landing TYPE=CIRCULATION X=[1,2] Y=[1,2]
OPENING BETWEEN=[Landing,Stair] WIDTH=1m
```

A `STAIR` is written once, under the storey it starts from, and takes the same cells on the storey above, where it is the stairwell; `UP` is the direction you walk going up. `SHAPE=U` or `SHAPE=L` with `TURN=LEFT|RIGHT` makes a half-turn or quarter-turn stair, two flights joined by a landing, or by winder steps with `WINDERS=TRUE`; `SHAPE=C` turns twice, three flights round three sides; `WIDTH` sets the flight width of an L or C. It keeps its name on both storeys, so each storey connects to it by name. Room names are unique across the building, so wall names such as `Landing_TOP` need no storey prefix. A room upstairs that projects beyond the storey below is marked `OVERHANG=TRUE`; a terrace upstairs is a balcony; `VOID` opens a floor onto a double-height room below. `GRID`, `DEFAULT`, and `BEARING` apply to every storey. See `examples/two-storey.plandl`.

A basement is a storey below the ground, `STOREY NAME=Basement HEIGHT=2.7m BASEMENT=TRUE`, written first and reached by a stair written under it. It lies under the house, with no terrace or way outside. Only the storey just below the ground storey has windows, and each looks out into a window well dug out of the ground in front of it, its floor at the window's 1100 mm sill; the drawing shows the well outside the wall, and the 3D model a hole in the ground with retaining walls. See `examples/basement.plandl`.

Every part of a storey with nothing above it gets a roof in 3D, hipped at 35° unless a `ROOF` line under that storey says otherwise: `TYPE=HIP|GABLE|SHED|FLAT`, `PITCH` in degrees, `OVERHANG`, `DOWN` for a shed roof, and `GABLES` to name the walls that end in a gable:

```text
ROOF TYPE=GABLE PITCH=40 GABLES=[Bed1_LEFT,Bed2_RIGHT]
```

`ROOF OVER=` puts a roof on posts over a terrace instead: a veranda, a covered patio or a porch. Without `TYPE` it is a lean-to at 10°, falling away from the house and staying under its eaves; `TYPE=FLAT`, `HIP` or `GABLE` give other roofs, and `OVERHANG` is how far it reaches past the terrace's ground, 300 mm by default. Posts stand along its open edges, at most 4.5 m apart, and `check` warns when one stands in a door's landing or under furniture:

```text
TERRACE NAME=Veranda X=[1,3] Y=[2,3]
ROOF OVER=Veranda
```

To carry the house's own roof on over a terrace beside it, list the terrace on the storey's `ROOF` line: `ROOF COVERS=[Terrace]` gives one hip roof over the rooms and the terrace. Its open edges stand on your columns, or on posts, as above.

## Plot specs

A building's plan holds the building: rooms, terraces, balconies and porches. The land round it is a plot spec, a file of its own that starts with `PLOT` and has no grid: points are in metres from the plot's bottom left. The plot is any polygon, its edges numbered from the first corner, and fenced; `BEYOND` says what lies past a fence (`ROAD`, `FOOTPATH`, `FIELD`, `FOREST`, `NEIGHBOUR`). A `SOCKET` is a placeholder for a building, with a default `SIZE`, placed `AT` a point or `FROM` another socket's corner. `HASH` plugs in a house by its hash, base58 of the SHA-256 of its bytes (its plandl.com id, which `plandl hash house.plandl` prints): the socket takes the house's size and its front door, and the sockets placed from it move. `CARPORT` and `POOL` are sockets the compiler fills. A `PATH` is routed from a gate to a socket's entrance, and a `GATE` without `OFFSET` stands where its path meets the fence. Trees stand `AT` fixed points; bushes, flowers and garden furniture stand at a point or along the fence, a path or a socket's side:

```text
VERSION 1.0
PLOT NAME=Site POINTS=[(0m,0m),(42m,0m),(42m,22m),(0m,22m)] BEYOND=NEIGHBOUR
FENCE EDGE=1 TYPE=OPEN BEYOND=ROAD
SOCKET NAME=CarportHouse SIZE=[8m,7m] AT=(6.5m,3m) HASH=6bnNvyRYCyuK5X2UWEuF4Nib2hRe9xPwX4Yk51Pvmeuq
SOCKET NAME=TwoStorey SIZE=[10m,11m] AT=(17m,3m) ROTATE=90 HASH=3ohKomBaDbV8VT5WzXchbor38Vd1s4v6isui7mk4H2Wn
SOCKET NAME=CornerHouse SIZE=[9m,9m] AT=(30m,3m) ROTATE=270 MIRROR=TRUE HASH=EbkuEYGHZ87oeZNYFhBvFUMBRPWUNACQuHQvzRzfkme9
CARPORT NAME=Carport SIZE=[3.5m,6m] FROM=CarportHouse_TOP_LEFT ANCHOR=TOP_RIGHT AT=(-500mm,0m)
GATE NAME=Drive EDGE=1 WIDTH=3.5m
GATE NAME=Front EDGE=1 WIDTH=1.2m
PATH NAME=Driveway FROM=Drive TO=Carport WIDTH=3m
PATH FROM=Front TO=CarportHouse
TREE AT=(3m,19m) WIDTH=4m TYPE=FRUIT
```

`plandl` finds each house in the `.plandl` files in the plot spec's folder and below it, then in its cache, then on plandl.com (`--offline` skips plandl.com), and checks every text against its hash; `--socket CornerHouse=house.plandl` plugs a file in instead. `check` reports a hash it cannot find, a house past the fence or overlapping another, a path with no route, and a house's own errors and warnings. The plot spec draws every house in full at its turn. See `examples/site-three-houses.plandl`.

## Options

A plan can offer alternatives within itself: a bedroom furnished for a couple or a child, a porch or none. A line that ends with `OPTION=name` is in the plan only when that option is picked; `GROUP=name` puts its option in a group, and a `GROUP` line says whether the group picks one option (radio buttons, the default, starting on its first) or any (`PICK=ANY`, checkboxes, starting off). `OPTION=[Porch,Porch_roof]` needs both:

```text
GROUP NAME=Outside PICK=ANY
BED WALL=Bedroom_LEFT OFFSET=900mm WIDTH=1.6m NIGHTSTANDS=BOTH OPTION=Couple GROUP=Bedroom
BED WALL=Bedroom_LEFT OFFSET=200mm WIDTH=900mm OPTION=Kid GROUP=Bedroom
TERRACE NAME=Porch X=[1,2] Y=[0,1] OPTION=Porch GROUP=Outside
ROOF OVER=Porch OPTION=[Porch,Porch_roof]
```

`check` checks the default selection and then each option once, and says which option a problem comes with; `--option name` and `--no-option name` read the plan with one selection, and on `publish` give it to the links printed. The viewers and the playground show an Options menu. See `examples/options.plandl`.

## Changing a plan

A changeset changes a plan without writing it again. It is PlanDL text an agent writes as it writes a plan: `DELETE` and `REPLACE` pick one line of the plan by what it says, never by its number, and the plan lines after `REPLACE` or `APPEND IN=<name>` go in its place or at the end of that storey or room; a line with no `APPEND` above it goes after the last line about the room it names:

```text
DELETE SOFA IN=Living
ARMCHAIR WALL=Living_LEFT OFFSET=200mm WIDTH=800mm
REPLACE DOOR BETWEEN=[Hall,Bath]
DOOR BETWEEN=[Hall,Bath] WIDTH=900mm
APPEND IN=Bath
WINDOW WALL=Bath_BOTTOM OFFSET=600mm WIDTH=600mm
```

A selector must pick out exactly one line, and the changes apply all together or not at all; each error names the changeset's line and what to write. `plandl apply <file> <changes>` prints the changed plan (`--write` keeps it), `--changes <changes>` on `check`, `png` and the other commands reads the plan with the change first, and pasting a changeset into the playground on plandl.org applies it. `applyChanges` in `@plandl/core` does the same in code. See [Changing a plan](https://plandl.org/docs/changes/) and `examples/changeset/changes.txt`.

## Wall thickness and bearing lines

```text
DEFAULT INNER_THICKNESS=100mm BEARING_THICKNESS=250mm OUTER_THICKNESS=400mm
BEARING X=[2,4]
BEARING Y=[1]
COLUMN X=2 Y=1
COLUMN X=4 Y=2 SHAPE=ROUND WIDTH=300mm
```

`DEFAULT` overrides any of the three thicknesses and may appear once, keeping `INNER_THICKNESS` ≤ `BEARING_THICKNESS` ≤ `OUTER_THICKNESS`. `BEARING` marks complete vertical or horizontal grid lines. A `COLUMN` stands where two grid lines cross, at least one of them in `BEARING`, 250mm square unless `WIDTH`, `DEPTH` or `SHAPE=ROUND` says otherwise. In an outer wall or on a terrace's open side its outer face lines up with the outer wall's; elsewhere it is centred on the crossing.

Inner and bearing walls are centered on grid lines. Outer walls put half the applicable inner or bearing thickness inside and the rest of the outer thickness outside. With the defaults, a non-bearing outer wall extends 50mm inside and 350mm outside; a bearing outer wall extends 125mm inside and 275mm outside. A terrace or carport has no walls; its ground reaches past its open grid lines by the same 350mm (275mm on a bearing line), so its edges line up with the outer faces, and stops at a house wall's outer face. It stays on the grid line beside another terrace, a walkway or a half room, and on a site.

## Chimneys and vent channels

```text
CHIMNEY WALL=Living_TOP OFFSET=1.6m WIDTH=1.2m
VENT WALL=Bath_BOTTOM OFFSET=300mm WIDTH=300mm
```

`CHIMNEY` and `VENT` are shafts in a wall, `WIDTH` along it from `OFFSET`, through the wall and `DEPTH` out into the room as a breast (by default as far as a 400mm chimney or a 250mm vent needs). Written on a storey, a shaft rises through every storey above that stands over it and out of the roof, where the 3D view stands its stack as high as the rules ask: 900mm above where it leaves the roof and 600mm above any roof within 3m. `check` keeps furniture, doors, windows and stairs out of it on every storey, warns about a fireplace with no chimney behind it, and about a chimney whose stack would stand more than 4.5 times its width above the roof. In the 3D view a click on a fireplace lights its fire.

## Inference

`INFER` marks compiler-derived facts: the house's outer size, area and perimeter, measured round its outer walls without terraces and porches (and total area with storeys); storey elevation and area; room inner size, area and access; stair risers, riser height and tread depth; the wall, offset, hinge, swing and slide chosen for `BETWEEN` doors, and what each door connects; standard furniture depths. `plandl infer` writes them into the source. Values you write after `INFER` are checked against the computed ones, and a difference is reported as `INFER_MISMATCH`. Resolved JSON always contains recomputed values, in millimetres and square millimetres.

## Checks

`plandl check` rejects plans with errors, and reports warnings on valid plans: rooms without access, rooms entered through a bathroom or kitchen, doors swinging into corridors or into each other, furniture overlapping, blocking a door swing, wall units or a hood in front of a window, a hood not over the hob, standing in another item's clearance or in front of curtains, windows in inner walls or missing from habitable rooms, missing fixtures, undersized rooms, a sauna door that opens in or a sauna with no shower next door, a garage without a garage door wide enough for a car, a high share of circulation, and `INFER` values that do not match. With storeys it follows stairs from the entrance to every storey, and reports stairs that are not connected on both storeys, entered at the wrong end, too steep or too narrow, upper rooms standing over nothing, basement window wells that are too deep or run into a terrace, path or another well, and bearing walls and columns with nothing under them. It also warns about a sliding or pocket door without the free wall its leaf needs, a basin or a wall cabinet fixed to a pocket door's wall, an inside door that stands open in front of another doorway, a cooktop without worktop beside it, a corner bath out of its corner, a column in a doorway or on a stair, a chimney or vent channel cut by a door or window or rising through a stair on any storey, a fireplace with no chimney, and a chimney stack too tall for its width. It then prints a room table with areas and access. `--strict` makes warnings fail the command. `plandl lint` is the same command. Diagnostics read `file:line:column: error|warning CODE message`, in source order, with the closest name for a misspelt room, wall or command; the exit status is 0 for a valid plan, 1 for errors (or warnings with `--strict`), and 2 for bad arguments or an unreadable file.

## Furniture

The furniture commands are `BED`, `DESK`, `CABINET`, `WALL_CABINET`, `SINK`, `FRIDGE`, `OVEN`, `COOKTOP`, `HOOD`, `MIRROR`, `SOFA`, `ARMCHAIR`, `TV_STAND`, `TABLE`, `ISLAND`, `TOILET`, `BIDET`, `SHOWER`, `BATHTUB`, `WARDROBE`, `HOOKS`, `SHOE_BENCH`, `WASHER`, `DISHWASHER`, `LOUNGER`, `CAR`, `BENCH`, `HEATER`, `POOL`, `TREE`, `BUSH`, `FLOWERS`, `BARBECUE`, and `FIREPLACE`:

```text
BED WALL=Bedroom_BOTTOM OFFSET=1m PADDING=50mm WIDTH=1.8m
SOFA WALL=Living_TOP OFFSET=500mm WIDTH=2.5m DEPTH=900mm
```

`BED` takes `NIGHTSTANDS=START|END|BOTH`, nightstands that are part of the bed. `SOFA` takes `CORNER=START|END` for an L-shaped corner sofa or `CHAISE=START|END` for a chaise longue, with an optional `RETURN` for how far that end reaches from the wall. `TABLE` takes `CHAIRS=[FRONT,START,END]`, the sides chairs stand on; leave out `BACK` to stand it against its wall. `SHAPE=ROUND` makes the top a circle `WIDTH` across, and `SHAPE=OVAL` a stadium `WIDTH` long and `DEPTH` deep, with chairs spaced round the edge and a ring of clear floor round it. `TYPE=COFFEE` makes it a low coffee table for a sofa, without chairs. `DESK` takes `TYPE=VANITY`, a make-up desk (a dressing table) with its own mirror. `ISLAND` takes `STOOLS=FRONT|BACK`, counter stools along that long side, one per 600 mm of `WIDTH` or `SEATS=n`; the worktop overhangs 300 mm there and that side keeps 1.1 m clear. `ARMCHAIR` is a single seat, `TV_STAND` a low cabinet with the screen on it, and `LOUNGER` a sun lounger for terraces. A `COOKTOP` is a hob with no oven under it; a `SINK` or `COOKTOP` written wholly inside a `CABINET` or an `ISLAND`, on the same wall, is set into its worktop. `BATHTUB` takes `QUADRANT=START|END` for a corner bath with a curved front or `PENTAGON=START|END` for one cut straight across, the named end in the room's corner; it is as deep as it is wide unless `DEPTH` makes it an offset one. A `WARDROBE` is 700 mm deep by default and never less than 600 mm. `CAR` parks in a carport or a garage. `HOOKS` is a row of coat hooks on the wall and `SHOE_BENCH` a seat over shoe shelves, which may stand under them. `WALL_CABINET` is a run of kitchen wall units, 350 mm deep and hung 550 mm over the worktop, and `HOOD` a cooker hood over the hob of an `OVEN` or over a `COOKTOP`; both hang on the wall over the units below, take no floor, and are drawn dashed. `check` warns when one hangs in front of a window (`HANGS_OVER_WINDOW`) or a hood misses the hob (`HOOD_NOT_OVER_OVEN`). `MIRROR` is a mirror on the wall, its glass 1.15–1.95 m up over a basin, a cabinet or a desk, and `TALL=TRUE` makes a full-length one from 0.3 m to 2 m; it takes no floor, and `check` keeps it off a window and a doorway on its wall (`HANGS_OVER_DOOR`). `TOILET TYPE=SQUAT` is a squat pan set in the floor, with footrests and a cistern high on the wall; it keeps 800 mm clear beside and 500 mm in front of it, and counts as the toilet a WC needs. `BIDET` is a bidet on its own foot, usually beside the toilet, 360 mm wide and 570 mm deep, and `TYPE=WALL_HUNG` hangs it on its wall, 540 mm deep, or 690 mm with `BOXED=TRUE`, which puts it on a box in line with a wall-hung toilet's; either keeps 800 mm clear, centred on it, from the wall to 600 mm in front. `BENCH` and `HEATER` furnish a sauna, where a `BENCH` has two tiers, an upper bench against the wall and a lower one in front, 1050 mm deep in all (`TIERS=1|2|3`). `POOL` is a swimming pool on a terrace or in an untyped room, with a 1.2 m deck clear round it and `STEPS=START|END` for entry steps (a ladder without). `TREE`, `BUSH`, and `FLOWERS` grow on the plot (below), placed from its fence; a tree or a bush is round, `WIDTH` across, and only a tree's trunk stands on the ground. `TREE` takes `TYPE=DECIDUOUS|CONIFER|BIRCH|FRUIT|PALM` and `BUSH` takes `TYPE=DECIDUOUS|EVERGREEN|FLOWERING`; each is drawn as its kind, and with the sun on, the 3D view shows the season of the day and place: snow and bare branches in winter, blossom in spring, turning leaves in autumn. A `BARBECUE` stands on an open terrace or the plot and keeps anything that burns, the house wall included, 600 mm away. `FIREPLACE` stands against its wall, `CORNER=START|END` in a corner, and `TYPE=FREESTANDING` is a metal stove off the wall; each keeps a hearth and 900 mm clear in front, and its flue joins the `CHIMNEY` behind it.

`WALL` combines a room name with `TOP`, `BOTTOM`, `LEFT`, or `RIGHT`, the room's sides as drawn. They are not compass directions, so a plan can be turned to suit its site without renaming anything. `OFFSET` and `WIDTH` run along the inner wall face from its lowest X or Y coordinate. `PADDING` defaults to zero. `DEPTH` extends into the room and uses the furniture type's standard depth when omitted.

Furniture, doors, and windows keep a **clearance**: floor that must stay free for them to be used, such as the 1 m work aisle in front of a kitchen counter, 900 mm to pull out a desk chair, 600 mm around a double bed, 1.2 m of viewing room in front of a TV stand, or an 800 mm landing on each side of a door. No other furniture may stand in a clearance and a clearance may not run into a wall, but clearances may overlap each other. `CLEARANCE=length` overrides the standard depth, and `compile --clearances` shades them all.

## Windows, doors, and openings

Doors and openings usually name the two spaces they connect, and the compiler finds the shared wall:

```text
DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm
DOOR BETWEEN=[Hall,Bedroom] WIDTH=800mm AT=END
OPENING BETWEEN=[Kitchen,Dining] WIDTH=1.2m AT=CENTER
```

The door is placed near the start (default), centre, or end of the shared stretch, hinged on the corner side, and swings into the second space. `OUTSIDE` names the exterior, and `SIDE` picks a side of the second space when they share several walls. Doors and openings can also be placed on a named wall, which is the only form for windows:

```text
WINDOW WALL=Bedroom_RIGHT OFFSET=1m WIDTH=2m CURTAINS=TRUE
DOOR WALL=Bedroom_LEFT OFFSET=1m WIDTH=0.8m HINGE=LEFT OPENING=INWARD
OPENING WALL=Living_LEFT OFFSET=1m WIDTH=3m
```

Openings use the same wall coordinates as furniture. A window is fixed glass; `TALL=TRUE` takes it down to the floor, and `TALL=CEILING` up to the ceiling as well, and nothing may stand in front of it. `GLASS=TRUE` makes a door glass, and a `DOOR` written inside a `WINDOW` on the same wall is set into it, with the window's glass beside it and, under `TALL=CEILING`, over it. `CURTAINS=TRUE` hangs curtains at a window: they take 150 mm from the wall and run 200 mm past each side, and furniture may not stand there. `HINGE` is `LEFT` or `RIGHT` as seen from inside the named room and defaults to `LEFT`, except that a door beside a corner hangs from the corner's side, where its leaf folds back against the wall. `OPENING` is `INWARD` or `OUTWARD` relative to that room and defaults to `INWARD`. `TYPE=SECTIONAL`, `ROLLER`, or `TILT` makes a door a garage door, which opens overhead with no hinge or swing: `DOOR BETWEEN=[OUTSIDE,Garage] SIDE=BOTTOM WIDTH=2500mm TYPE=SECTIONAL`. `LEAVES=2` makes a double door, and `TYPE=SLIDING` or `POCKET` one that slides along the wall or into it, toward `SLIDE=START|END`, where it needs as much free wall as its leaf is wide.

A door on an inner wall generates a mirrored definition for the adjoining room. The compass side, hinge, and swing are reversed, and the offset is recomputed from the adjoining room's inner wall face. Resolved JSON includes explicit and inferred openings with an `inferred` flag. Leading `INFER DOOR`, `INFER WINDOW`, and `INFER OPENING` definitions are also accepted for generated source.

## Repository layout

- `modules/core` — [`@plandl/core`](https://www.npmjs.com/package/@plandl/core): the line-oriented parser and the PlanDL syntax highlighter the playground and the site's code blocks use, defaults, grid and room resolver, inference, normalized model, validation, the relational checks, and each storey's roof outline with its weighted straight skeleton.
- `modules/renderer` — [`@plandl/svg`](https://www.npmjs.com/package/@plandl/svg): deterministic SVG renderer and furniture symbols, and PNGs (`src/png.ts`, with the Roboto subset in `fonts/`).
- `modules/renderer-3d` — [`@plandl/3d`](https://www.npmjs.com/package/@plandl/3d): the 3D view: a scene of solids built from the resolved plan, the roofs a plan's `ROOF` lines ask for, built on core's roof outlines, a three.js viewer with a sky and grass, the sun's position (NOAA's equations) and the sunlit floor through windows, lamps after sunset, doors that open, fires that light, chimney stacks over the roof, and walking through the house at eye height.
- `modules/cli` — `check` (`lint`), `infer`, `apply` (changesets), `orient`, `compile`, `png`, `publish`, `describe`, `hash`, `defaults`, `spec`, and `version` commands, and finding placed plans by hash (`src/library.ts`).
- `modules/viewer` — [`@plandl/viewer`](https://www.npmjs.com/package/@plandl/viewer): the plan viewer on the site and plandl.com, with one bar of controls for 2D, 3D, Outside and Walk, the sun, the storeys, a plan's options and full screen; `mountViewer`, a `<plandl-viewer>` element, and `plandl-viewer.js` for a script tag.
- `modules/playground` — the live browser editor used on the documentation front page.
- `examples` — the example plans the site shows: houses from a small open plan to the three-bedroom house and the sauna, pool and garage, a two-storey house, a bungalow over a basement with window wells, a three-storey house with a chimney and vent channels through its floors, stair, shower and table shapes, diagonal walls, a carport, a veranda and pavilion under `ROOF OVER`, a terrace under the house's roof with `ROOF COVERS`, plot specs with their buildings in a folder of the same name, a plot with three houses (`site-three-houses.plandl`, whose houses are in `site-three-houses/` and plugged in by hash), a house with options (`options.plandl`), and a changeset next to the plan it changes (`changeset.plandl` and `changeset/changes.txt`). Each checks with `--strict`. `step-by-step/` is the tutorial, one plan per step.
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

PlanDL 1.0 (work in progress) supports rectangular grids, typed rectangular and compound rooms, half rooms behind diagonal walls, terraces, roofs and roofs over terraces on posts, several storeys on one grid joined by straight, L, U and C stairs with landings or winders, basements with window wells, voids and overhangs, inner/bearing/outer walls, columns on bearing lines, dimension, area and access inference, doors between named rooms, wall-attached furniture with clearances, windows, hinged, double, sliding, pocket, glass and garage doors, doors set into windows, openings, mirrored inner-door inference, relational checks, plot specs of any shape with sockets that buildings plug into by their hash, carports, pools, routed paths, fences, gates and planting, turning and mirroring a plan by rewriting its source, normalized JSON, SVG and PNG, and on the site a 3D model with sunlight that you can walk through. It does not currently target other off-grid geometry, curved rooms, automatic layout, DXF/PDF, IFC, or full BIM semantics.

## License

PlanDL is created by [Dmitry Degtyarev](https://www.linkedin.com/in/mitek/). The language, its tools and this documentation are released under the [MIT License](LICENSE).
