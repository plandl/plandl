# plandl

Check, compile and render [PlanDL](https://plandl.org) floor plans from the command line.

PlanDL is an LLM-first language for floor plans, small, strict and written as JSON: a rectangular grid, typed rooms,
doors that connect rooms by name, wall-attached windows and furniture. `plandl check` validates the geometry and
then checks the plan as a home (every room reachable, nothing in a door's swing, windows and fixtures where a room
needs them), with a fix in every message. `plandl png` draws it, so you or an AI agent can look at the result.

<a href="https://plandl.org/examples/three-bedroom-house/"><img src="https://plandl.org/readme/three-bedroom-house-2d.svg" width="480" alt="A PlanDL floor plan drawing: a three-bedroom house with a living room and kitchen island, a study, two bathrooms and a terrace, in a fenced garden, with the distances between grid lines along the edges"></a>

The [three-bedroom house](https://plandl.org/examples/three-bedroom-house/) example, from `plandl compile --grid`. On [plandl.org](https://plandl.org/docs/3d-view/) the same plan opens as a 3D model you can walk through.

**PlanDL 1.0 comes out on 31 December 2026.** Until then a rule may still change. From then on, a plan that works [keeps working](https://plandl.org/docs/compatibility/) in every 1.x version.

## Use

A plan is JSON, in a `.plandl.json` file, with every length a number of millimetres. Save this one as `house.plandl.json`:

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

Then check it and draw it. No install needed (Node.js 20 or newer):

```sh
npx plandl check house.plandl.json # errors, warnings, and a room table
npx plandl png house.plandl.json   # writes house.png
npx plandl spec                    # the core for an agent's prompt, ending with an index of sections
npx plandl spec clearances         # one section; spec --main prints the main specification, --all the checks and add-ons too
```

## Commands

| Command | What it does |
|---|---|
| `plandl check <file> [--json] [--strict] [--quiet] [--units us]` | Validate a plan and list warnings, then print a room table (in feet and inches and ft² with `--units us`). `lint` is the same command. |
| `plandl png <file> [-o file.png] [--width px \| --scale n]` | Render a PNG (1600px wide by default) beside the plan. |
| `plandl compile <file> [-o file.svg]` | Render deterministic SVG. |
| `plandl publish <file> [--force] [--json] [--option name]` | Store the plan on [plandl.com](https://plandl.com) and print its editor link. Anyone with the link can read it. Plans with errors are refused unless `--force`. |
| `plandl infer <file> [--write]` | Write computed sizes, areas and access into each object's `"inferred"`. |
| `plandl orient <file> --rotate 90 [--mirror]` | Turn or mirror the source. |
| `plandl apply <file> <patch> [--write \| -o file] [--force]` | Apply a JSON Merge Patch (RFC 7396), the part of the plan that changes, where `null` deletes; print the changed plan, or write it, and list what was added, changed and removed. A changed plan with errors is not written unless `--force`. |
| `plandl describe <file>` | Print the resolved plan as JSON. |
| `plandl hash <file>...` | Print each plan's hash (its plandl.com id), for the `"hash"` of a plot's building. |
| `plandl schema` | Print the JSON Schema of a plan. |
| `plandl spec [<section>] [--main \| --addons \| --all]`, `guide` | The core of the specification (syntax, every kind of object, essentials, an example, the workflow) and an index of sections; one section by its id; `--main` the main specification (the whole language and guide of an ordinary home); `--addons` the index of the add-ons (roofs, garages, pools, plots and buildings, options), printed whole with `--all`; `--all` alone everything. `guide` lists the guide's sections, `guide --all` prints it whole. |
| `plandl defaults`, `version` | Default wall thicknesses, versions. |

`png` and `compile` take `--grid` (the grid with the distances between its lines; `--grid-labels numbers` numbers
them instead), `--clearances`, `--no-labels`, `--storey <name>`, `--rotate 90|180|270`,
`--mirror`, `--units metric|us`, and `--issues`, which marks each warning on the plan in red with a number, and each piece of
advice in blue, and prints them with the same numbers. Plans are written in metric; `--units us` labels the drawing in ft² and feet and
inches.

`--changes <file>` (`-` for stdin), on every command that reads a plan, applies a JSON Merge Patch to it first and leaves
the file as it is, so a change can be checked and drawn before `apply --write` keeps it:

```sh
echo '{"plan:House":{"room:Bedroom":{"bed":{"width":1400}}}}' | npx plandl check house.plandl.json --changes -
```

A plot's buildings can be plans in files of their own, named by their `"hash"`. The command looks for them in the plot's
folder and below, then on plandl.com; `--offline` keeps it from asking plandl.com, and `--building Home=house.plandl.json`
builds the building Home to that file instead.

On a plan with options (keys that end in `:group:option`), `check` covers the defaults and each option; `--option name` (and
`--no-option name`) reads it with one selection on `check`, `compile`, `png` and `describe`. `publish` stores and
checks every option, and with `--option` prints links that open the plan with those picked.

Diagnostics read `file:line:column: error|warning|advice CODE at <JSON Pointer>: message`, in source order. Exit codes: `0` success
(for `check`, a valid plan; with `--strict`, also no warnings), `1` the plan has errors (or warnings under
`--strict`, or a plan `publish` could not store), `2` bad arguments or a file that cannot be read.

## From a script

`plandl/node` has what the command does with files and with plandl.com: `planFinder` finds the plans a plot's buildings
name by `"hash"`, `hashOf` and `planId` give a plan's id, and `uploadPlan` stores a plan. The language itself is in
[`@plandl/core`](https://www.npmjs.com/package/@plandl/core).

## AI agents

Install the PlanDL skill, so coding agents (Claude Code, Codex, Cursor and others) write, check and render plans
on their own:

```sh
npx skills add plandl/plandl
```

An agent changes a plan it has written with a JSON Merge Patch rather than the whole plan again (`npx plandl spec changes`).

An agent without a shell can use the [plandl.com MCP server](https://plandl.com/mcp), `https://plandl.com/mcp`, which checks,
draws, saves and loads plans with no account.

## PNG rendering

`plandl png` rasterizes the SVG with [resvg](https://github.com/linebender/resvg) through `@resvg/resvg-js`, which
ships prebuilt binaries for macOS, Linux and Windows. Text is set in a bundled subset of Roboto (Apache License
2.0, see `fonts/LICENSE-Roboto.txt`), so images look the same on every machine; system fonts are loaded only for
characters it lacks. Every other command works without the native binary.

## Links

- Documentation, examples and a live playground: [plandl.org](https://plandl.org)
- For an agent's prompt, the core: [plandl.org/spec/core.txt](https://plandl.org/spec/core.txt), its sections at `plandl.org/spec/<section>.txt`. The main specification is [plandl.org/spec.txt](https://plandl.org/spec.txt), the language, and [plandl.org/guide.txt](https://plandl.org/guide.txt), what `check` expects; the add-ons are [plandl.org/addons.txt](https://plandl.org/addons.txt)
- Source and issues: [github.com/plandl/plandl](https://github.com/plandl/plandl)
- The visual editor: [plandl.com](https://plandl.com)
