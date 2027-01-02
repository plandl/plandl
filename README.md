# PlanDL

PlanDL is an LLM-first language for floor plans: small, strict, on a grid, and written as JSON. A language model writes a plan, `plandl check` tells it what is wrong and with which numbers to fix it, and the same file becomes a drawing, or a 3D model you can walk through.

**[plandl.org](https://plandl.org/)** has the documentation, the examples and a playground to try it in. **[plandl.com](https://plandl.com/)** is the free visual editor.

<table>
  <tr>
    <td colspan="2"><a href="https://plandl.org/examples/site-three-houses/"><img src="https://plandl.org/readme/site-three-houses-sunset.jpg" width="100%" alt="Three timber houses with dark roofs on one fenced plot at sunset, seen from above: a one-storey house in front and two two-storey houses behind it, each with a table on its terrace, round a lawn with trees, a flower bed, a long table and a barbecue. The low sun lights their walls orange, and a road runs past."></a><br><sub><b>Sunset:</b> the <a href="https://plandl.org/examples/site-three-houses/">three houses</a> example, two house plans, one of them built twice, that the plot's buildings name by hash; London, 21 June, 20:08 (<a href="https://plandl.org/docs/sunlight/">sunlight</a>)</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://plandl.org/examples/three-bedroom-house/"><img src="https://plandl.org/readme/three-bedroom-house-2d.svg" width="100%" alt="Floor plan drawing of a square three-bedroom house: a living room with a kitchen island, a round table and a corner sofa, a study, a utility room, a store, an entrance hall, a walk-in wardrobe, a shower room, a bathroom and three bedrooms, and a terrace with a table and two loungers. Each room is labelled with its name and area, and the distances between grid lines run along the top and the left."></a><br><sub><b>2D:</b> the <a href="https://plandl.org/examples/three-bedroom-house/">three-bedroom house</a> from <code>plandl compile --grid</code>, the distances between its grid lines along the edges</sub></td>
    <td width="50%"><a href="https://plandl.org/docs/3d-view/#top-outside-and-walk"><img src="https://plandl.org/readme/three-bedroom-house-3d.jpg" width="100%" alt="The same house as a 3D model, roofs off, seen from above at an angle the way the drawing is laid out: furnished rooms with wooden floors, walls cut through and capped dark, low evening sun falling through the French window onto the living-room floor, and the terrace with its table behind the house."></a><br><sub><b>3D:</b> the same plan, the roofs off; press 3D under any plan on plandl.org (<a href="https://plandl.org/docs/3d-view/">3D view</a>)</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://plandl.org/docs/3d-view/#walking-through"><img src="https://plandl.org/readme/three-bedroom-house-walk.jpg" width="100%" alt="Eye level inside the three-bedroom house at sunset: a corner sofa in the foreground, the round table beside an open French window, the kitchen island to the left, and trees behind the lawn. A cat sleeps on the sofa, the lamps are on and the room is lit warm."></a><br><sub><b>Walk:</b> eye level in its living room, 20:26, the lamps on; walk with W A S D or click a floor (<a href="https://plandl.org/docs/3d-view/#walking-through">walking through</a>)</sub></td>
    <td width="50%"><a href="https://plandl.org/examples/veranda/"><img src="https://plandl.org/readme/veranda-dusk.jpg" width="100%" alt="A one-storey timber cottage in the last sun, seen from above: a veranda on posts along its garden side with armchairs and a dining table, and a path from it to a pavilion with a hip roof and a round table, among trees."></a><br><sub><b>Evening:</b> the <a href="https://plandl.org/examples/veranda/">veranda and pavilion</a> example, two terraces under a <code>roof</code> <code>"over"</code> each, 20:12</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><a href="https://plandl.org/docs/3d-view/#walking-in-from-the-drawing"><img src="https://plandl.org/readme/three-bedroom-house-walk-in.webp" width="50%" alt="Animation: a press on the living room in the floor plan drawing puts down a small person with a wedge for their view; dragging turns the wedge towards the French window; on letting go the drawing turns into the 3D model, and the camera flies down past the sunset into the living room, facing the round table and the French window."></a><br><sub><b>Walk in from the drawing:</b> press Walk, then a floor, drag to turn, let go (<a href="https://plandl.org/docs/3d-view/#walking-in-from-the-drawing">walking in from the drawing</a>)</sub></td>
  </tr>
</table>

**PlanDL 1.0 is out since 31 December 2026.** A plan that works in it [keeps working](https://plandl.org/docs/compatibility/) in every 1.x version.

## Quick start

Save this as `house.plandl.json`:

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

Then check it and draw it. You need Node.js 20 or newer, and nothing to install:

```sh
npx plandl check house.plandl.json    # errors, warnings and a table of the rooms
npx plandl png house.plandl.json      # draws it: house.png
```

Move the bed to `"offset":6000` and check again: the error says that it does not fit on that wall, how long the wall is, and the largest offset that works.

More of the command line, all of it in [Command line](https://plandl.org/docs/tooling/):

```sh
npx plandl spec                                         # the core of the language, for an agent's prompt
npx plandl spec clearances                              # one section of the specification
npx plandl png house.plandl.json --issues               # marks each warning on the drawing
npx plandl png house.plandl.json --units us             # ft², feet and inches
npx plandl compile house.plandl.json -o house.svg --grid
npx plandl apply house.plandl.json patch.json --write   # changes the plan with a JSON Merge Patch
npx plandl schema                                       # the JSON Schema of a plan
npx plandl publish house.plandl.json                    # saves it on plandl.com, in public, and prints a link
```

## With an AI agent

**The skill** teaches Claude Code, Codex, Cursor and other coding agents to write, check and draw plans:

```sh
npx skills add plandl/plandl
```

A second skill, `trace-floor-plan`, comes with it: give the agent a picture of a floor plan, and it measures the walls, doors and windows on your computer, traces them into PlanDL and lays the plan over the picture to compare. What it reads well and what it doesn't is in [its instructions](skills/trace-floor-plan/SKILL.md).

**The plugin** adds the skills and the MCP server below. In Claude Code:

```
/plugin install plandl --marketplace plandl/plandl
```

In Gemini CLI, `gemini extensions install https://github.com/plandl/plandl`. The repository also has plugin manifests for Cursor and Codex.

**The MCP server**, `https://plandl.com/mcp`, works in any client that takes remote servers. It gives an agent the specification, checks, draws, saves and loads plans, opens a plan in the chat to view in 3D or edit, and changes the plan you have open in the editor when you give it a remote control code. No PlanDL account is needed. For a picture, a client with vision can read the image and follow the `image-to-plandl` section of `get_plandl_spec`. Only the draft JSON goes to PlanDL. With a shell, the [trace-floor-plan skill](skills/trace-floor-plan/SKILL.md) measures the drawing locally. See [plandl.com/mcp](https://plandl.com/mcp) and its [privacy policy](https://plandl.com/privacy).

**A chat without tools** can write plans from the specification alone: paste in [plandl.org/spec/core.txt](https://plandl.org/spec/core.txt), about 15 KB, which ends with an index of the sections that hold the rest. [Getting a floor plan from Claude or ChatGPT](https://plandl.org/docs/chatgpt-claude-floor-plans/) goes through it.

## The language in brief

- **Everything is a named object**, keyed `kind:name`: `"room:Living"`, `"window:2"`. The only one of its kind in a room needs no name: `"bed"`.
- **Rooms are ranges of grid lines.** Line 0 is always there, and `"lines_x":[1600,9000]` adds lines 1 and 2 at 1.6 m and 9 m, so `"x":[0,1]` is the first 1.6 m. x runs right and y runs up the drawing.
- **Lengths are numbers of millimetres**, with no unit: `"width":900`.
- **Doors name the rooms they join**, and the compiler finds the wall between them.
- **Windows and furniture stand on a wall** of their room, `"offset"` along it.

The compiler works out sizes, areas and access, checks the plan as a home (every room reachable, nothing in the way of a door, windows and fixtures where a room needs them, room to use the furniture), and draws the same picture every time. Each message says where the problem is and what to change.

The language goes on from there, each part with its page and examples:

| | |
| --- | --- |
| [Rooms](https://plandl.org/docs/language/) | L-shaped rooms, diagonal walls, terraces, columns, partitions, fireplaces and chimneys |
| [Storeys](https://plandl.org/examples/storeys/) | Straight, L, U, C and spiral stairs, exterior flights, voids, balconies, basements, habitable attics and roofs on each storey |
| [Plots](https://plandl.org/examples/plot-and-garden/) | The land round the house: fences with a road, footpath, field, forest, cliff, beach or neighbour beyond each edge, gates, paths, trees, pools, carports and buildings |
| [Options](https://plandl.org/examples/options/) | Alternatives in one plan, such as a room for a couple or for a child |
| [Changes](https://plandl.org/docs/changes/) | A patch with only the part that changes, so a model never writes the whole plan again |
| [Checks](https://plandl.org/docs/checks/) | Every error, warning and piece of advice |

A change is a [JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7396), keyed as the plan is. This one, as `patch.json`, makes the bed above narrower and adds a wardrobe; `null` in place of an object would take it out:

<!-- nocheck: a patch, not a whole plan -->
```json
{
  "plan:House":{
    "room:Bedroom":{
      "bed":{"width":1400},
      "wardrobe":{"wall":"bottom","offset":4000,"width":2000}
    }
  }
}
```

PlanDL stays small on purpose. It has no curved rooms, no walls off the grid but diagonals and partitions, no automatic layout, and no DXF, IFC or PDF output from the command line. [PlanDL and ArchLang](https://plandl.org/docs/comparison/) compares it with a broader language.

## The specification

The whole language is here as text, in [`spec/`](spec/README.md), and on the site: [the core](https://plandl.org/spec/core.txt) to read first, [the language](https://plandl.org/spec.txt), [what `check` expects](https://plandl.org/guide.txt) and [the add-ons](https://plandl.org/addons.txt) (roofs, gardens, garages, pools, sites, options). For people, the [language reference](https://plandl.org/docs/language/) says the same with pictures.

## Where everything is

This repository holds the language:

- `modules/core`: [`@plandl/core`](https://www.npmjs.com/package/@plandl/core), the compiler and checker, and the specification
- `modules/cli` and `packages/plandl`: the [`plandl`](https://www.npmjs.com/package/plandl) command
- `skills/plandl`: the agent skill, and `skills/trace-floor-plan`: the one that traces a picture of a plan
- `spec`: the specification as text files, written from `modules/core`

The rest of PlanDL:

- [plandl-render](https://github.com/plandl/plandl-render): the drawing, [`@plandl/svg`](https://www.npmjs.com/package/@plandl/svg), [`@plandl/3d`](https://www.npmjs.com/package/@plandl/3d) and [`@plandl/viewer`](https://www.npmjs.com/package/@plandl/viewer)
- [SkyPlanDL](https://github.com/plandl/skyplandl): a desktop app that draws a plan while you talk
- [plandl-bench](https://github.com/plandl/plandl-bench): how well vision models read a floor plan

Found a mistake, in the language or on the site? [Open an issue](https://github.com/plandl/plandl/issues).

## Development

Node.js 26.13.0 or newer.

```sh
npm install
npm run build
npm test
node modules/cli/dist/cli.js check modules/core/test/plans/open-plan.plandl.json
```

To see a change to the language drawn before it is released, link this checkout from one of plandl-render with `npm run try -- ../plandl` there. [AGENTS.md](AGENTS.md) says how the code is laid out and how to contribute.

## License

PlanDL is created by [Dmitry Degtyarev](https://www.linkedin.com/in/mitek/). The language and its tools are released under the [MIT License](LICENSE).
