---
title: Getting started
seoTitle: "Getting started: check and draw a floor plan"
description: "Copy a two-room floor plan, check it with npx plandl, see what a mistake looks like, and draw the plan as PNG or SVG. Needs Node.js, nothing to install."
weight: 2
---

Copy a small plan, check it, break it to see what the check says, and draw it. You need [Node.js](https://nodejs.org/) 20 or newer. `npx` runs the [`plandl` package](https://www.npmjs.com/package/plandl), so there is nothing to install. Without Node.js, paste the plan into the [editor on the front page](../../#try-plandl): it runs the same check and draws the plan as you type.

## Your first plan

Save this as `house.plandl.json`. It has a living room, a kitchen, two doors and two windows:

{{< plandl-file file="first-plan.plandl.json" lang="json" >}}

`lines_x` and `lines_y` draw the grid, in millimetres from line 0. Each room takes a rectangle of it: `"x":[0,1]` runs from line 0 to line 1. A window, an oven or a sink stands on a wall of its room, and a door joins two rooms by name.

## Check it

```sh
npx plandl check house.plandl.json
```

It prints that the plan is valid, which checks ran, and a table of the rooms:

{{< plandl-file file="first-plan.check.txt" lang="text" >}}

## See what a mistake looks like

Delete the last door, `"door:Living-Kitchen"`, with the comma before it, and check again. The first lines say what is wrong and what to write:

{{< plandl-file file="first-plan.no-door.txt" lang="text" lines="2" >}}

The message has the line and column, a code, the [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901) of the object, and the fix. Put the door back and the plan checks clean. This loop, write, check, fix, is how a person or a model works on a plan.

## Draw it

```sh
npx plandl png house.plandl.json                     # writes house.png
npx plandl compile house.plandl.json -o house.svg    # the same drawing as SVG
```

This is the drawing. Here you can also press **3D** and walk in:

{{< plandl-view name="first-plan" alt="The first plan: a living room on the left with the front door and a window, and a kitchen on the right with an oven, a sink, a fridge and a window" >}}

## Where to go next

- [Step by step](../../examples/step-by-step/) builds a furnished house in seven steps, with the check after each.
- The [language reference](../language/) has every kind of object, and the [examples](../../examples/) a small plan for each.
- [AI agents](../ai-agents/) installs the skill that teaches a coding agent this loop, and [floor plans from a chat](../chatgpt-claude-floor-plans/) does it in Claude or ChatGPT.

Other commands you may want first:

```sh
npx plandl spec                         # the core of the language, for a model's prompt
npx plandl spec storeys-stairs          # one section; --main prints the main specification, --all everything
npx plandl check house.plandl.json --json   # the diagnostics for a program to read
npx plandl describe house.plandl.json   # the resolved plan: coordinates, areas, walls and openings, as JSON
npx plandl schema > plandl.schema.json  # the JSON Schema, for an editor's completion
```

`check` returns a nonzero exit status when a plan has errors; `--strict` does so for warnings too. `describe` gives lengths in millimetres and areas in square millimetres. [Tooling](../tooling/#commands) lists every command.

## Build PlanDL from source

You only need this to work on PlanDL itself. It takes Node.js 26.13.0 or newer, npm, and for the documentation Hugo Extended (the project uses 0.156.0). In a clone of the [repository](https://github.com/plandl/plandl):

```sh
nvm use
npm install
npm run build
```

The CLI you built runs in place of `npx plandl`:

```sh
node modules/cli/dist/cli.js check examples/open-plan.plandl.json
node modules/cli/dist/cli.js png examples/open-plan.plandl.json -o open-plan.png
```

To build this site and look at it:

```sh
npm run site:build
npm run site:serve
```

Building the site checks every example again before drawing it. The production site is written to `docs/public/`.
