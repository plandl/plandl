---
title: Tooling
seoTitle: "Tooling: the plandl CLI and npm packages"
description: "The PlanDL toolchain: the plandl npm package and its commands check, png, compile, publish, infer, orient, describe, hash, schema and spec."
weight: 10
---

PlanDL provides deterministic output, normalized data, structured diagnostics, generated examples, and a compact specification suitable for agent workflows.

## The plandl package

The CLI is published to npm as [`plandl`](https://www.npmjs.com/package/plandl), so it runs without installing anything (Node.js 20 or newer):

```sh
npx plandl check house.plandl.json
npx plandl png house.plandl.json
```

Agents should call `npx -y plandl`, which skips npm's install prompt. `npm install -g plandl` puts `plandl` on the path instead. To let a coding agent use PlanDL on its own, install the [agent skill](../ai-agents/).

The package is the CLI bundled into one file with esbuild, on `@plandl/core` and `@plandl/svg` below. `png` uses `@resvg/resvg-js`, which ships prebuilt binaries for macOS, Linux and Windows. To build and pack it from this repository:

```sh
npm run package:build   # packages/plandl/dist/plandl.js
npm run package:pack    # packages/plandl/plandl-<version>.tgz
```

## Libraries

The language, the renderers and the viewer are published as npm packages too, for apps that work with plans. They are ESM, with TypeScript types, and are all released together with the same version as `plandl`.

| Package | What it does | Runs in |
|---|---|---|
| [`@plandl/core`](https://www.npmjs.com/package/@plandl/core) | Reads, checks and resolves plans: the JSON Schema (`planSchema`), JSON Merge Patch (`applyPatch`), types, defaults, inference, the checks, summaries, units, plan ids, and the specification (`@plandl/core/spec`) and highlighter (`@plandl/core/highlight`). | Anywhere |
| [`@plandl/svg`](https://www.npmjs.com/package/@plandl/svg) | Deterministic SVG drawings of a resolved plan; `@plandl/svg/png` makes PNGs with resvg. | Anywhere; PNG in Node |
| [`@plandl/3d`](https://www.npmjs.com/package/@plandl/3d) | The 3D model, the sun and walking; `@plandl/3d/viewer` shows it with three.js. | Anywhere; the viewer in a browser |
| [`@plandl/viewer`](https://www.npmjs.com/package/@plandl/viewer) | The viewer on this site and plandl.com, 2D and 3D with all its controls, for any page: see [Embed a plan](../embed/). | A browser |

In this repository they are npm workspaces under `modules/` (`core`, `renderer`, `renderer-3d`, `viewer`), with the CLI (`modules/cli`) and the front page's editor (`modules/playground`), which are not published on their own. `npm run packages:check` packs all five packages, installs them in an empty project, and imports, bundles and typechecks them as an app would.

## Commands

```text
plandl check <file> [--json] [--strict] [--quiet] [--units metric|us] [--offline] [--option name] [--building Name=file]     (also: plandl lint)
plandl png <file> [-o file.png] [--width px | --scale n] [--grid] [--grid-labels dimensions|numbers] [--clearances] [--no-labels] [--issues] [--storey name] [--rotate degrees] [--mirror] [--units metric|us] [--option name]
plandl publish <file> [--force] [--json] [--option name]
plandl infer <file> [--write | -o file]
plandl apply <file> <patch> [--write | -o file] [--force]
plandl orient <file> [--rotate degrees] [--mirror] [--write | -o file]
plandl compile <file> [--output file.svg] [--grid] [--grid-labels dimensions|numbers] [--clearances] [--no-labels] [--issues] [--storey name] [--rotate degrees] [--mirror] [--units metric|us] [--option name]
plandl describe <file> [--option name]
plandl hash <file>...
plandl schema
plandl defaults [--json]
plandl spec [<section> | --section <section>] [--main | --addons | --all]
plandl guide [<section> | --section <section>] [--all]
plandl version
```

Every command that reads a plan also takes `--changes <patch>`, which applies a [JSON Merge Patch](../changes/) to it first, `--offline`, and `--building Name=file`. `--option` and `--no-option` read a plan with [options](../language/#options) with one selection.

In this repository, invoke the CLI with `node modules/cli/dist/cli.js` after `npm run build`.

`check` validates the plan, prints its [warnings](../checks/), then its advice, and ends with a table of rooms, areas, and access. Advice is a matter of judgement, counted apart from the warnings (`valid, 3 warnings in 3 places, 1 piece of advice`). `--strict` makes warnings fail the command, never advice; `--quiet` omits the table; `--units us` gives the table's sizes in feet and inches and its areas in square feet (diagnostics stay metric, like the plan they point at); `--json` returns the diagnostics and the summary as data, with [where each warning is](#where-a-warning-is). When several warnings are about one thing, the summary line counts the places as well, as in `valid, 6 warnings in 5 places`: fix one place and its warnings go together. `lint` is another name for `check`. Diagnostics read `file:line:column: error|warning|advice CODE at /json/pointer: message`, in the plan's order (the advice after the warnings): the line and column of the object in the file, and its [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901), such as `/plan:House/room:Bedroom`. They name the closest match for a misspelt room or wall, and a key or parameter the plan's kind does not take is a `SCHEMA` error that lists what it takes.

Every command exits with `0` on success, `1` when the plan has errors (for `check --strict`, also warnings, but not advice) or `publish` could not store it, and `2` for bad arguments or a file that cannot be read.

`png` draws the same picture as `compile` and rasterizes it with [resvg](https://github.com/linebender/resvg). It takes every drawing option of `compile` and writes `<file>.png` beside the plan, or the file given with `-o` (`-o -` writes to standard output). The image is 1600 pixels wide unless `--width` sets another width, or `--scale` multiplies the SVG's own 1200 pixels. Text is set in a bundled subset of Roboto (Apache License 2.0), so the image is the same on every machine whatever fonts it has; system fonts are loaded only for characters Roboto lacks, such as Chinese or Japanese labels.

`orient` rewrites the plan turned clockwise by `--rotate` degrees and mirrored left to right by `--mirror`. Wall sides are named as drawn, so it renames them too: the wall drawn at the top is always `"top"`. It rewrites the grid lines and indexes, `wall`, `side`, `up`, `offset`, `at`, the `"start"` and `"end"` of nightstands and sofas, door hinges, and a stair's `turn`, drops `"inferred"` values, and keeps each `"note"` as written. A `"gridline:Core"` keeps its name, and everything that names it still does; it is written from line 0, without `from`, on the axis it turns to. Every piece stands where it stood, turned. Where a merged room's or terrace's wall runs in several stretches, that can take another `padding`, or for loose furniture another wall and a `rotate`. A window, a fixture or steps on a wall that an option shortens cannot always be right both with the option and without it: they are right as the plan's defaults pick it. `compile --rotate` and the Rotate and Mirror buttons on this site draw the same turned plan. In the playground, the buttons rewrite the plan in the editor.

`apply` applies a [JSON Merge Patch](../changes/) ([RFC 7386](https://www.rfc-editor.org/rfc/rfc7386)), the part of the plan that changes, with `null` for what goes, and prints the changed plan, or writes it with `--write` or `-o`. On standard error it lists what the patch did, one object a line, as `added`, `changed` or `removed` and its JSON Pointer; a patch that writes a key already in the plan changes that object rather than adding one, and the list says so. It does not write a changed plan with errors unless `--force` is given. `--changes <patch>`, on any command that reads a plan, applies a patch to it first and leaves the file as it is. For both, `-` reads the patch from standard input.

`hash` prints a plan's hash, base58 of the SHA-256 of its bytes, which is also its plandl.com id: the value a plot's [building](../language/#buildings-on-a-plot) names a stored plan by, `"building:Home":{"hash":"..."}`. Given several files, it prints each hash followed by its file. A plot usually holds the plans of its buildings in the same file, `"plan:House"` beside `"plot:Lot"`, and a building is built to one with `"plan":"House"`. The plan of a building with a `"hash"` instead is looked for in the `.plandl.json` files in the plot's folder and below, in the plan cache, and then on plandl.com; `--offline`, on any command that reads a plan, keeps it from asking plandl.com, and `--building Home=house.plandl.json` builds the plot's building `Home` to that file's plan, whatever plan it names. `orient` and `--rotate` cannot turn a plot: turn each building with its `rotate` and `mirror`.

A plan with [options](../language/#options) is checked as its defaults pick them and then once for each option, and a problem only another option has says which. On `check`, `compile`, `png` and `describe`, `--option name` picks an option (repeat it for more) and `--no-option name` clears a checkbox: the plan is then read, checked and drawn with that selection alone. `infer` writes each object's values as the first selection with the object has them, and `orient` turns the objects of every option. Under the drawing, an **Options** menu offers each group of options as radio buttons or checkboxes.

`infer` and `orient` keep `"version"` as written. `infer` rewrites the plan with the facts the compiler computes, in each object's `"inferred"`: areas and access for rooms, the chosen wall, offset, hinge and swing for doors placed `"between"` two spaces, standard furniture depths. It prints to standard output, or updates the file with `--write`. `check` compares each `"inferred"` value with the one it computes and warns when they differ (`INFER_MISMATCH`). The loop that works well for agents is edit, `check`, `infer`, read the annotated plan, and edit again.

`compile` writes SVG to standard output unless `--output` or `-o` names a file (`-o -` is standard output too). `--grid` also draws the grid lines with a dimension string along the top and another down the left, as on a builder's drawing: the distance between each pair of neighbouring lines, and outside it the size of the house, from outer wall to outer wall: the grid's `outer_dimensions`, which leave out terraces and porches. A plot has no grid: there the dimension strings give the plot's width and depth. A spacing too narrow for its text, such as a 900mm path, moves its text beside its neighbours' with a short leader back to it. `--grid-labels numbers` draws the grid with numbered markers instead, X along the top and Y down the left, the indexes `"x":[..]` and `"y":[..]` use; `--grid-labels dimensions` is the default, and either one draws the grid without `--grid`. The renderer's `gridLabels` option (`"dimensions"` or `"numbers"`) is the same choice. `--clearances` shades the [clearances](../language/#clearances) furniture, doors, and windows need: furniture amber, doors and openings green, windows blue, darker where two overlap. `--no-labels` leaves out the room names (or `label`s) and areas. `--issues` marks [where each warning is](#where-a-warning-is). A plan with storeys is drawn storey by storey, side by side and lowest first, each titled with its name, height, and area, and each stair with its treads and an UP or DN arrow; `--storey Upper` draws one storey. `--rotate 90` (or 180, 270) turns the plan clockwise and `--mirror` flips it left to right first, to see a plan the way it would sit on a site; the file is not changed. `--units us` shows the drawing's numbers in U.S. customary units: room and storey areas in whole square feet (1 m² is 10.7639 ft²), and storey heights and the grid's dimensions in feet and inches, to the nearest inch (`12′ 6″`); metric dimensions are in metres to the millimetre (`3.425 m`). Plans are always written in metric; the default, `--units metric`, draws exactly what it always has. The documentation renders plans in the browser with the same renderer and one line of controls under each plan: a 2D / 3D switch and Sun, a Storey menu for plans with storeys, an Options menu for plans with [options](../language/#options), then Grid, Labels and Clearances as icons in 2D (on this site, where you are learning the language, Grid numbers the grid lines; plandl.com shows the distances between them), a Source button on the examples, and a **⋯** menu with what is needed less often: Rotate and Mirror, Units (metric or U.S.), Shading (the [3D view's](../3d-view/#light-and-surfaces) ambient occlusion: Auto, On or Off), Walking (whether [walking](../3d-view/#walking-through) in 3D passes through furniture and inner walls, Free, or is stopped by them, Solid), and Open in editor, which opens the plan, as written rather than turned, in the [plandl.com](https://plandl.com/) editor. A four-corners icon in the drawing's corner, and in the model's, shows the plan [full screen](../3d-view/#full-screen), where the drawing zooms and pans. The units, shading, walking and grid lines are remembered and apply to every plan on the site and to the playground. `describe` writes the complete resolved model, starting with the language version the plan was read as. `schema` prints the [JSON Schema](https://json-schema.org/) (draft 2020-12) of a plan, every kind with the parameters it takes and the kinds it holds, for an editor's completion or a model's structured output; `check` tests a plan against it first and reports what does not fit as `SCHEMA` errors. `spec` prints the core of the PlanDL 1.0 (work in progress) specification, about 15 KB, for an agent to read first. The core has the format, every kind a plan can hold with its parameters, the essentials of a simple plan, an example and the workflow. It ends with an index of sections. `spec <section>` (or `--section <section>`) prints one of them, for example `spec storeys-stairs` or `spec clearances`. An unknown section is an error that lists the ids. The main specification has two parts. The language says what each kind and parameter means, and its copy is [spec.txt](../../spec.txt). The guide covers the workflow, the commands, the default wall thicknesses and standard furniture sizes, each room type's rules, the clearances, inference and what `check` reports, and its copy is [guide.txt](../../guide.txt). Neither names a warning code: `spec checks` lists every error, warning and advice by its code. The sections divide both parts between them, so a section on a topic holds its language and then its guide rules. `spec --main` prints the whole main specification, the language and then the guide: everything an ordinary home needs. `spec --addons` lists the [add-ons](../language/#add-ons), `spec --addons --all` prints them, and `spec --all` prints the main specification, then the checks, then the add-ons. `guide` prints the guide's introduction and the index of the sections that hold guide text, `guide <section>` prints a section as `spec` does, and `guide --all` prints the whole guide. All of it is online too: the core at [spec/core.txt](../../spec/core.txt), the main specification at [spec/main.txt](../../spec/main.txt), the add-ons at [addons.txt](../../addons.txt), and each section at `spec/<section>.txt`. See [AI agents](../ai-agents/#reading-the-specification). `version` (or `--version`) prints the CLI version and the language version it reads, for example `plandl 0.10.0, PlanDL 1.0 (work in progress)`.

`publish` stores the plan on [plandl.com](https://plandl.com/), the visual editor, and prints two links: `https://plandl.com/edit#<id>` opens it in the editor, and `https://plandl.com/p/<id>` serves its text. **Anyone with the link can read the plan.** The id is the base58 of the SHA-256 of the plan's bytes, the same scheme plandl.org uses for its "Open in editor" links, so the same file always gets the same link and publishing it again changes nothing. `publish` checks the plan first and refuses one with errors unless `--force` is given; warnings do not stop it. If plandl.com reads an older PlanDL than the CLI it refuses newer plans with HTTP 422; `publish` prints its reason and exits with `1`. `--json` prints the id, the links, and the error and warning counts.

A plan with [options](../language/#options) is stored whole, with every option, and `publish` checks every option as `check` does. To share it opened on some options, give them with `--option` (and `--no-option`): the editor link and a third, `View:` link to the viewer then end with `?2d&opt=Kid,Porch`, which opens the plan with those picked. The stored plan and its id are the same whatever is picked; to change what it opens with for everyone, write `"default"` in its `"group:..."` objects.

### Where a warning is

`png --issues` and `compile --issues` draw the warnings of `check` on the plan, in red, each with a number, then its advice, in a quieter blue, and print the list with the same numbers on standard error, so an SVG on standard output stays whole:

```console
$ plandl png house.plandl.json --issues
1. house.plandl.json:18:5: warning MISSING_FIXTURE at /plan:House/room:Bedroom: Bedroom has no bed. Add "bed:…" (2000mm deep).
house.png
```

A filled area is where things clash, or the part that is missing or too small. A dashed outline is the thing the warning is about: a room, an opening, a wall, a column or a piece of furniture. A warning about the whole plan or a whole storey, such as `CIRCULATION_SHARE` or `NO_ENTRANCE`, keeps its number and has no mark. A plan with errors is drawn with `--issues` too, when it resolved far enough to be drawn, its errors marked in place of the warnings, such as a sofa through a wall; the command still exits with `1`. With `--storey` only that storey's warnings have marks, and with `--rotate` or `--mirror` the marks turn with the plan while the messages stay those of the file. On a plot, the warnings of a building's plan are one `PLAN_WARNINGS` at the building, with no mark.

In `check --json`, such a warning has a `place`, in millimetres from the grid's bottom-left corner, with Y up:

```json
"place": {
  "storey": "Upper",
  "areas": [[{ "x": 2250, "y": 3250 }, { "x": 2650, "y": 3250 }, { "x": 2650, "y": 3950 }, { "x": 2250, "y": 3950 }]],
  "outlines": [[{ "x": 2250, "y": 3250 }, { "x": 3750, "y": 3250 }, { "x": 3750, "y": 3950 }, { "x": 2250, "y": 3950 }]]
}
```

`storey` is there when the plan has storeys, and `areas` and `outlines` when there are any. The diagnostics come as `check` prints them: the warnings, then the advice, each in the plan's order, each with its `severity` and a `location` with its `line`, `column` and `pointer`. Each has its `number`, the one its mark has on the drawing, and its `problem`: warnings about the same object, or whose places overlap on the same storey, share a problem, numbered from 1 in the same order, and the top-level `problems` counts the warnings' problems; advice is never one problem with a warning. `warnings` and `advice` count each. Of a plan with errors, the errors are numbered, as `--issues` marks them. Each is a ring of points. A ring that runs clockwise is a hole in the one round it, and an outline of two points is a line, such as an unused grid line. In `@plandl/svg`, the same marks are `renderSvg(plan, { issues })`, numbered by each warning's position in the list you pass.

The [playground](../../#try-plandl) marks the warnings and advice as you type. Point at a warning in the list, or press it, to bring its mark forward. The **Issues** icon under the plan turns the marks off.

## Converting plan images

`tools/raster-to-plandl` converts a raster floor plan (PNG, JPEG or WebP) into a plan and scores the result against the image. It needs Python, OpenCV and Tesseract. It writes a `.plandl.json` plan that passes `plandl check`, using the PlanDL CLI to place each door, window and piece of furniture where it was measured. See [Raster to PlanDL](../../blog/raster-to-plandl/) for how it works and how accurate it is.

## Furniture symbols

The renderer includes pictograms for `bed` (with its nightstands and foot bench), `cot`, `desk`, `cabinet`, `wall_cabinet`, `sink`, `fridge`, `oven`, `cooktop`, `hood`, `mirror`, `sofa`, `armchair`, `tv_stand`, `table`, `island`, `toilet`, `bidet`, `shower`, `bathtub`, `wardrobe`, `hooks`, `shoe_bench`, `washer`, `dishwasher`, `lounger`, `car`, `bench`, `heater`, `pool`, `tree`, `bush`, `barbecue`, `flowers`, `plant` (by its `type`), and `planter`. A `table` with `"flowers":true` has its vase in the middle. A `toilet` with `"type":"squat"` is drawn as a squat pan, its hood toward the wall and a footrest each side. A `bidet` has a round front and its tap and drain, with no cistern; on the floor or wall-hung, it looks the same from above, and with `"boxed":true` its box is behind it. Base units, sinks, cooktops, ovens, dishwashers and washers that touch are drawn as one counter, with no line between their worktops: a `cabinet` is plain, with a short tick at its front between doors about 600mm wide, a cooker shows its four rings and its knobs, and a built-in oven its door dashed under the worktop. A `fridge` has a snowflake. A `desk` has a chair with arms, and one of `"type":"vanity"` a plain chair. An `island` with `stools` is drawn with its stools, and `hooks` over a shoe bench under them. `wall_cabinet` and `hood` hang on the wall, so they are drawn dashed over the units below them: wall units with a seam about every 600mm, a hood crossed, with its chimney at the back. A `mirror` is a thin pane of pale blue glass hatched with short diagonals, drawn 90mm deep so it shows; dashed where it hangs over the pieces under it, solid at full length, its `<g>` then carrying `data-shape="TALL"`. Symbols use the declared footprint and rotate to point into the room from the host wall. Doors are drawn as a door set: a jamb on each side of the opening, the leaf open at 90° and hinged on the inner edge of one jamb at the wall face, and the arc its free end sweeps back to the other jamb; windows with their glass and the reveal through the wall, a tall window with no sill lines, its glass doubled in the middle of the wall and a thin grey threshold just inside the outer face; a `"glass":true` door's leaves and swing in the window blue, and a window with a door set into it as its glass beside the door; curtains drawn open, the track across the window and the fabric gathered in a zigzag at each side. A shaped shower is drawn as its tray: `quadrant` with its curved front and sliding door, `pentagon` with the door on its diagonal, `corner` with a fixed panel and a sliding door on each front side meeting at the outer corner, and `walk_in` with its screen along the front up to the open entry; its `<g>` carries `data-shape` like a corner sofa's. A `tree` or `bush` is drawn as its `type`: a conifer as a star of needles with whorls of branches, a birch as a light crown with marks on its bark, a fruit tree with its fruit, a palm as fronds from the top of its trunk, an evergreen bush in darker, denser leaves and a flowering one with blossom; a typed plant's `<g>` carries `data-type`.

## Deliberate non-goals

The current toolchain does not attempt off-grid or curved geometry, DXF/PDF export, IFC/BIM exchange, automatic layout, a runtime scripting language, or a plugin system. The [checks](../checks/) catch common planning mistakes; they are not a building code.
