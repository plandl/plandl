---
name: plandl
description: Design, check and draw floor plans with PlanDL, an LLM-first JSON language for house layouts on a grid. Use when asked to plan, sketch, lay out, draw or revise a floor plan, house plan, apartment or room layout, or to place rooms, doors, windows or furniture; also when editing .plandl.json files, rendering them to PNG or SVG, sharing a plan as a plandl.com editor link, or turning a picture of a floor plan into an editable one.
---

# PlanDL floor plans

PlanDL is an LLM-first language for floor plans. A plan is JSON, in a `.plandl.json` file: a rectangular grid, rooms as ranges of grid cells,
doors that connect rooms by name, and windows and furniture placed along room walls. The `plandl` CLI checks a plan as
a home (reachable rooms, door swings, windows, fixtures, clearances) and renders it to PNG so you can look at it.
`plandl schema` prints the JSON Schema of a plan, for an editor or a validator; the specification says what the keys
mean and what check holds a plan to.

Run it with `npx -y plandl@1.0.0 <command>` (Node.js 20+, nothing to install). Read the specification a part at a time:

- `npx -y plandl@1.0.0 spec` prints the core, about 15 KB. Read all of it before writing a plan. It has the syntax, every
  key of an ordinary home with its values, the essentials of grid, walls, doors, windows, furniture and room types,
  an example and the workflow. It ends with an index of sections, each with its size. Those marked add-on (roofs,
  garages and cars, plots and their buildings, options, basements) have keys the core does not list: load one when the brief asks
  for it.
- `npx -y plandl@1.0.0 spec <section>` prints one section, such as `storeys-stairs`, `furniture`, `clearances`, `roofs` or
  `gardens`. Load a section when the plan needs that topic, or to look up a warning: `checks` lists every
  error, warning and advice code but the add-ons' own, which are in their sections.
  A topic's section gives the language's keys first, then the guide's rules and checks for them.
- `npx -y plandl@1.0.0 spec --main` prints the main specification whole, about 80 KB, and `--all` the checks and add-ons too, about 150 KB.
  Don't load either whole into a prompt.

The same text is online. [plandl.org/spec/core.txt](https://plandl.org/spec/core.txt) is the core and
`plandl.org/spec/<section>.txt` is each section; spec.txt and guide.txt there are the main specification,
spec/checks.txt the checks, addons.txt the add-ons.
[plandl.org/docs/ai-agents](https://plandl.org/docs/ai-agents/) explains how agents use PlanDL.

If the PlanDL MCP server is connected, its tools do the same work without the CLI. It is `https://plandl.com/mcp`,
which the Claude Code plugin installs. The workflow below does not change:

- `get_plandl_spec` gives the core and its index. Call it again with `section` for each section you need.
- `check_plan` checks a plan, and `infer_plan` and `orient_plan` work like `infer` and `orient`.
- `render_svg` draws the 2D plan as SVG or PNG, for you to look at.
- `open_plan` opens the plan for the user in the PlanDL app, inside the chat in hosts with MCP Apps (Claude, ChatGPT,
  VS Code and others). View shows the 2D drawing or the 3D model with the sun, storeys and a walk through it; Edit lets
  the user move grid lines, rooms, doors, windows and furniture. When the user presses Send, the edited plan is saved
  and comes back to you as a message with its new id and what changed. Hosts without apps show nothing; use
  `render_svg` there.
- `save_plan` stores a plan and returns its editor link, like `publish`.
- `load_plan` reads a saved plan from its id or link.
- `import_picture` reads a picture of an existing floor plan (PNG, JPEG, WebP or GIF, one plan to a picture) into PlanDL.
  It returns an `import_id`: call `get_import` with it, about every 10 seconds, until it returns the plan, usually
  within one to two minutes. Furniture is only approximate, so compare the plan with the picture, then check it and fix
  what is wrong. It is free, but the user has to sign in to plandl.com with Google, which the first call asks for, and
  there are limits: a few pictures an hour for each account, and a daily one shared by everyone. The picture goes through
  OpenRouter to an AI model at OpenAI, and plandl.com keeps it privately for 30 days: import one only when the user wants
  that, and leave out pictures with personal details.
- `remote_control_read` and `remote_control_change` work on the plan the user has open in the editor on plandl.com, while
  they watch. The user turns on Remote control in the editor's menu and gives you its code. Read the plan first, then send
  small JSON Merge Patches, each with the `revision` the last answer gave. A change that would bring an error is refused.
  Nothing is published, so don't call `render_svg` for a look: ask `remote_control_read` for its `picture`.

`render_svg` and `open_plan` also save the plan, publicly, to return a view link. Pass `link: false` unless the
user wants a link.

`import_picture` takes a public `https` link to the picture file as `image_url`, or in ChatGPT the user's own file. A
picture on disk can't be sent from the shell, since the call needs the user's sign-in: ask them to bring it in on
plandl.com themselves (Import a picture, in the editor's menu) and to give you the plan's link, or to start remote control.

For an accurate plan from a picture, use the `trace-floor-plan` skill instead, which `npx skills add plandl/plandl` installs beside
this one. It needs a shell, and nothing else: scripts measure the walls, doors and windows on this computer, you say what they are,
and the plan is laid over the picture and compared. `import_picture` is quicker and rougher.

## Workflow

1. List the rooms the brief needs, each with a `type` and a target size.
2. Write `<name>.plandl.json`, starting with `"version":"1.0"`. Put grid lines wherever a wall starts or stops.
3. `npx -y plandl@1.0.0 check <name>.plandl.json` and fix what it reports. Each diagnostic gives the line and column,
   a code, the JSON Pointer of what it is about (`/plan:House/room:Bedroom/bed:1`) and the numbers needed to fix
   it; fix errors first, then warnings, then run check again. Repeat until it prints `valid` with no warnings. Exit
   code 0 means valid; 1 means errors (with `--strict`, warnings too).
   If you can look at images and check prints warnings, run `npx -y plandl@1.0.0 png <name>.plandl.json --issues` and open
   `<name>.png` before you move anything: each warning is marked in red where it is, with a number, and the command
   prints the warnings with the same numbers. A filled area is where things clash; a dashed outline is the thing the
   warning is about. A plan with errors is not drawn, so fix errors first.
4. `npx -y plandl@1.0.0 png <name>.plandl.json` writes `<name>.png`. Open the image and look at it: room proportions,
   where doors and furniture landed, labels that collide. Add `--clearances` to see the free floor each item
   needs (the areas warnings talk about), `--grid-labels numbers` to see the grid-line indices that `"x":[..]` and
   `"y":[..]` use, and `--grid` for the grid with the distances between its lines.
5. Change the plan and go back to step 3 until the plan both checks clean and looks right.

## Example

```json
{
  "version":"1.0",
  "note":"A one-bedroom flat. Grid lines at x = 0, 2.4, 3.6, 7.5 m and y = 0, 3, 6 m.",
  "plan:House":{
    "grid":{"lines_x":[2400,3600,7500],"lines_y":[3000,6000]},
    "room:Bathroom":{
      "type":"bathroom",
      "x":[0,1],
      "y":[0,1],
      "shower":{"wall":"top","offset":0,"width":900},
      "sink":{"wall":"top","offset":1200,"width":600},
      "toilet":{"wall":"left","offset":400,"width":520}
    },
    "room:Hall":{"type":"circulation","x":[1,2],"y":[0,1]},
    "room:Bedroom":{
      "type":"bedroom",
      "x":[0,2],
      "y":[1,2],
      "window":{"wall":"left","offset":800,"width":1400},
      "bed":{"wall":"top","offset":950,"width":1600,"nightstands":"both"}
    },
    "room:Living":{
      "type":"living",
      "x":[2,3],
      "y":[0,1],
      "merge":["Kitchen"],
      "window":{"wall":"right","offset":800,"width":1400},
      "sofa":{"wall":"bottom","offset":900,"width":2200}
    },
    "room:Kitchen":{
      "type":"kitchen",
      "x":[2,3],
      "y":[1,2],
      "window":{"wall":"right","offset":800,"width":1200},
      "fridge":{"wall":"top","offset":0,"width":600},
      "cabinet:1":{"wall":"top","offset":600,"width":600},
      "sink":{"wall":"top","offset":1200,"width":900},
      "oven":{"wall":"top","offset":2100,"width":600},
      "cabinet:2":{"wall":"top","offset":2700,"width":600}
    },
    "door:outside-Hall":{"between":["outside","Hall"],"side":"bottom","width":900,"at":"center"},
    "door:Hall-Bathroom":{"between":["Hall","Bathroom"],"width":800,"at":"start"},
    "door:Hall-Bedroom":{"between":["Hall","Bedroom"],"width":800,"at":"center"},
    "opening:Hall-Living":{"between":["Hall","Living"],"width":900,"at":"end"}
  }
}
```

Every key that holds a part is `kind:Name`: `plan:House`, `room:Kitchen`, `window:2`. The only one of its kind in its
object may be keyed by the kind alone, `"sink"`, `"bed"`; spaces, storeys and groups keep their names, which
start with a capital (`MainBedroom`). A bare key takes no options. `"x"` and `"y"` are grid-line
indices (x runs right, y runs up the drawing). A window or a piece of furniture inside a room is on one of its walls,
`"wall":"top"`, and `"offset"` runs along that wall's inner face from its lowest x or y end (the inside corner). A door
`"between":["A","B"]` lets the compiler place it on the wall the two spaces share; `"outside"` is outside the building.
`"note"` holds a comment, since JSON has none.

## Commands

```sh
npx -y plandl@1.0.0 spec                            # the core: keys, essentials, workflow, index of sections
npx -y plandl@1.0.0 spec furniture                  # one section (spec storeys-stairs, spec clearances, spec checks, ...)
npx -y plandl@1.0.0 schema                          # the JSON Schema of a plan
npx -y plandl@1.0.0 check plan.plandl.json          # errors, warnings, room table (areas, access, windows)
npx -y plandl@1.0.0 check plan.plandl.json --json   # the same as data
npx -y plandl@1.0.0 png plan.plandl.json [-o out.png] [--width 1600] [--issues] [--clearances] [--grid | --grid-labels numbers] [--storey Name] [--units us]
npx -y plandl@1.0.0 compile plan.plandl.json -o plan.svg      # SVG, same drawing options as png
npx -y plandl@1.0.0 infer plan.plandl.json --write  # write computed sizes, areas and access into each object's "inferred"
npx -y plandl@1.0.0 apply plan.plandl.json patch.json --write # apply a JSON Merge Patch
npx -y plandl@1.0.0 check plan.plandl.json --changes patch.json  # check a change before keeping it
npx -y plandl@1.0.0 publish plan.plandl.json        # store on plandl.com, print the editor link (see below)
npx -y plandl@1.0.0 hash house.plandl.json          # a plan's hash, for a building's "hash" in a plot
```

To change a plan that is already written, write a JSON Merge Patch (RFC 7396), not the whole plan again: the part of
the plan that changes, with `null` for what goes (`spec changes`). `{"plan:House":{"room:Living":{"sofa":null,
"armchair":{"wall":"left","offset":200,"width":800}}}}` takes the sofa out and puts an armchair in;
`apply` lists what it added, changed and removed. A patch replaces a list whole, so a grid line goes in as a
`"gridline:Name":{"x":1200,"from":2}`, which renumbers nothing, not in `lines_x`. Options (`spec options`) keep a
plan's variants in one file, and a plot (below) holds the land round a house.

## Sharing a plan

`npx -y plandl@1.0.0 publish plan.plandl.json` stores the plan on plandl.com, the PlanDL editor, and prints an `Editor:` link
(`https://plandl.com/edit#<id>`) and a `Plan text:` link. Publishing makes the plan **publicly readable** by anyone
with the link, and it cannot be taken down from the CLI. Publish only when the user asks for a link or to share
the plan, never as a routine step; then give the user the editor link. The id comes from the file's bytes, so
publishing the same file again gives the same link, and every edit gives a new one.

`publish` runs check first and refuses a plan with errors (warnings are fine). If plandl.com refuses the plan
(HTTP 422, usually because it reads an older PlanDL than the CLI), tell the user its message; it exits 1.

A file holds a plan (`plan:House`: rooms, terraces, balconies, porches), or the land round its buildings, a
`plot:Lot` with `"points":[[0,0],[20000,0],[20000,16000],[0,16000]]` in millimetres from its bottom left and no
grid, with the plans its buildings are built to. A building stands on the plot, built to a plan of the file,
`"building:Home":{"plan":"House","at":[5000,4000]}` (with `"rotate":90` or `"mirror":true` if it must turn), and
takes the plan's size and front door; a building placed `"from":"Home.top_left"` moves with it. A building can also
name a plan in a file of its own by `"hash"` (what `plandl hash` prints for it): keep that file in the plot's folder
or below, where `check` finds it, and update the hash when you edit the house. Read `spec gardens` and `spec sites` before writing a plot.

Multi-storey houses put their rooms in `"storey:Ground":{...}` and `"storey:Upper":{...}` and climb by a
`"stair:Stair":{"x":[1,2],"y":[2,3],"up":"top"}`; `png` draws the storeys side by side, or one with `--storey`. A
`"roof"` in a storey sets its roof in 3D (`"type":"hip|gable|shed|flat"`, `"pitch"`, `"overhang"`, `"down"`,
`"gables":["Living.right"]`); without one it is hipped at 35°. `"roof":{"over":"Terrace"}` roofs a terrace on posts
(a veranda: a lean-to falling away from the house unless its `"type"` is `flat`, `hip` or `gable`); keep doors and
furniture clear of its posts; a column on an open edge replaces them. To put a terrace under the house's own roof
instead, list it in the storey's roof: `"covers":["Terrace"]`. A terrace, porch or balcony takes
`"steps":{"wall":"bottom"}` down to the ground and `"railing":{}` along every other open side (`"type"`
`open|solid|glass|slats`, `"wall"` for one side); an outside door with no terrace takes `"steps":2` itself. A `"column":{"x":1,"y":2}` (`"width"`,
`"shape":"round"`) stands where two grid lines cross, at least one of them bearing (`"bearing":{"x":[2]}`), and is as
solid as a wall. A wall that stands inside a room without dividing it, such as a wardrobe's end or a shower screen, is
a `"partition":{"wall":"top","offset":1000,"depth":1000,"type":"glass"}` in that room, on no grid line; in a terrace it is a wall outside, such as
the closed side of a porch. The sections (`npx -y plandl@1.0.0 spec <section>`) cover storeys and stairs (every
`"storey:Name"` has its `"level"`, 0 at the ground, 1 above it, -1 a basement; a basement's windows get window wells, and a garage's garage door there
the ramp down to it), `"merge"` (L-shaped rooms), garages (a room of
`"type":"garage"` with a door of `"type":"sectional|roller|tilt"`), saunas (`"type":"sauna"` with a `bench`, in two
tiers there, 1050mm deep (`"tiers":1|2|3`), and a `heater`, its door opening outward), plots (a fence edge open to the
road, `"fence:1":{"edge":1,"type":"open","beyond":"road"}`, a `gate` and a `"path":{"from":"Gate","to":"Home"}`
routed to the door, a carport and a pool, a `"tree":{"at":[2000,9000]}`, a `bush` and `flowers` along
`"wall":"edge3"`, a path's or a building's side, a `barbecue` 3m from every building), a planted courtyard
(`"terrace:Court":{"type":"garden",...}` is grass, with a `tree`, `bush` and `flowers` on its walls as furniture
stands; the house still needs a door to `outside`), round and oval tables
(`"shape":"round|oval"`), coffee tables (a table of `"type":"coffee"`, 420mm high, no chairs, 300-450mm in front of
the sofa), a bench at the foot of a bed (`"foot_bench":true` on the bed, never a `bench` of its own), a baby's
`cot` (a long side on its wall, or `"width":700,"depth":1250` end-on; right against the bed's side it is a bedside cot;
300mm or more from a window), potted plants (`"plant":{"wall":"left","offset":100,"width":800,"type":"palm"}`, or
`leafy`, `upright`, `flowering`; round, so no `depth`), a `planter` as a low divider, a vase of flowers on a table
(`"flowers":true` on the table), vanity desks for make-up (a desk of `"type":"vanity"`, 450mm deep, with its own oval
mirror and a chair: write no `mirror` for it, and stand it beside a window, not under it; a bathroom vanity is a `sink`),
L-shaped desks (`"corner":"start"` and `"return":1400`, how far the second top reaches), corner desks (`"corner"` alone)
and curved ones (`"shape":"curved"`), U-shaped sofas (`"corner":"both"`, or a `"corner"` at one
end and a `"chaise"` at the other), a wardrobe or a cabinet whose end by a door is cut back so its leaf and people get past
(`"angled":"end"`, or `"rounded"` for open shelves),
armchairs and other loose pieces turned to any angle (`"rotate":45`, degrees clockwise as drawn about the piece's
middle; its corners swing out, so an armchair at 45 needs `"padding":180`), floor-length
windows (`"tall":true`, or `"tall":"ceiling"` up to the ceiling; nothing may stand in front), glass doors
(`"glass":true`, which count as a window in an outer wall; a window never opens, so French windows are a door with
`"leaves":2,"glass":true`), a door set into a window (a door whose offset and width lie inside a window on the same
wall: a glass entrance, a balcony door), double doors (`"leaves":2`), the main entrance of several outside doors
(`"entrance":true` on it), sliding and pocket doors
(`"type":"sliding|pocket","slide":"start|end"`, no swing, but free wall as wide as the door on that side, and a pocket
only in an inner wall that is not bearing), curtains (a window with `"curtains":true`, which keep the floor under them
clear), counter stools at a kitchen island (`"stools":"front|back"`, `"seats":n`), coat `hooks` over a `shoe_bench`
in the hall, kitchen wall units (`wall_cabinet`) and a cooker `hood` over the `oven` or `cooktop` (a hob; a `sink` or
`cooktop` inside a `cabinet` or `island` on the same wall is set into its worktop), on the same wall as the base units
under them (they take no floor, but never hang over a window), a `mirror` over a basin or a mirror with `"tall":true`
full length (never over a window or a doorway on its wall), a corner bath (a bathtub with `"shape":"quadrant"`
curved, or `"pentagon"` straight across, and `"corner":"start|end"` the end in the room's corner), a squat toilet (`"type":"squat"`, 800mm
clear beside and 500mm in front), a `bidet` beside the toilet (`"type":"wall_hung"` hangs it on the wall, and
`"boxed":true` on a box in line with a wall-hung toilet's; 360mm wide, at least 220mm from its neighbours and the side
wall), and every furniture type. Enter a stair at its foot and leave it at its head: an opening in the side of a flight
counts only beside its first or last step (`STAIR_WRONG_END`), and a flight that ends at a solid wall is stepped off
sideways (`STAIR_ENDS_AT_WALL`). On a U or C, `"first":1100` or `"last":1100` makes that flight the shorter one and leaves
floor in front of it, on both storeys, where a room's door may open. A WC, a wardrobe or a store goes under the stairs by
taking the stair's cells there, under its landing or a later flight, in its own `"x"` and `"y"`: `check` says where the
stair is too low for it.
