---
title: Getting started
seoTitle: "Getting started: draw your first floor plan"
description: "Copy a small floor plan, see it drawn in your browser or with npx plandl, change it, and read what the check says. Free, with no account."
weight: 2
---

Copy the small plan on this page and you get a drawing of it: in your browser with nothing to install, or as an image file with one command.

## In your browser

1. Copy [the plan below](#a-plan-to-copy).
2. Open the [editor on the front page](../../#try-plandl), select all the text in it, and paste the plan over it.

The drawing appears beside the text, or under it on a narrow screen, and follows every change you make. Anything wrong with the plan is listed under the drawing.

## A plan to copy

A home with a living room, a kitchen, a bedroom and a bathroom:

{{< plandl-file file="first-plan.plandl.json" lang="json" >}}

- **Lengths are in millimetres.** `4400` is 4.4 m.
- **`grid` sets the lines the walls stand on.** Count them from 0, the left or bottom edge. The living room's `"x":[0,1]` runs from line 0 to the next line, 4400 mm to the right.
- **Windows and furniture go inside their room**, each on one of its walls. `offset` is how far along the wall it starts, from the left or the bottom.
- **Doors join two rooms by name**, and `outside` is the way in.

## Check and draw it on your computer

You need [Node.js](https://nodejs.org/) 20 or newer. Save the plan as `house.plandl.json` in an empty folder, open a terminal in that folder, and check the plan:

```sh
npx plandl check house.plandl.json
```

`npx` comes with Node.js and runs the [`plandl` package](https://www.npmjs.com/package/plandl) without installing it. The first time, it asks to download the package: press Enter. npm may add a line or two of its own, starting with `npm`. Then the check prints:

{{< plandl-file file="first-plan.check.txt" lang="text" >}}

`valid` means there is nothing to fix. The table lists each room with its size inside the walls, the rooms it opens onto, and its windows.

Now draw it:

```sh
npx plandl png house.plandl.json
```

It prints `house.png`, the image it has written beside the plan. For an SVG instead:

```sh
npx plandl compile house.plandl.json -o house.svg
```

This is the drawing. On this page it also has the grid, with its lines numbered as the plan counts them, and buttons to see the home in 3D and walk through it:

{{< plandl-view name="first-plan" alt="The plan drawn: a living room with a sofa at the bottom left, a kitchen with a table for two above it, a bedroom with a double bed at the top right, and a bathroom with a basin, a toilet and a shower below it" >}}

## Change something

Make the sofa longer. In `room:Living`, change its `width` from 2000 to 2800:

```json
"sofa":{"wall":"left","offset":1200,"width":2800}
```

Check the plan again with the same command. Now it finds an error, which the browser editor lists under the drawing too:

{{< plandl-file file="first-plan.error.txt" lang="text" >}}

The second line says where the problem is (line 10, column 7 of the file), what it is, and what to do: the sofa runs past the end of the wall, so start it at 900 mm or less. Move it:

```json
"sofa":{"wall":"left","offset":900,"width":2800}
```

The plan is `valid` again, and `npx plandl png house.plandl.json` draws it with the longer sofa.

An **error** means the plan cannot be drawn. A **warning** means it can be drawn but would not work well as a home: a room with no door, or a wardrobe in the way of one. `check` reports both, and each message says what to change.

## Where to go next

- **Learn the language.** [Step by step](../../examples/step-by-step/) builds a house one change at a time, and the [language reference](../language/) has everything a plan can hold.
- **Start from an example.** The [examples](../../examples/) are complete plans to copy and change.
- **Let an AI agent write plans.** `npx skills add plandl/plandl` adds the [agent skill](../ai-agents/) to Claude Code, Codex, Cursor and others.
- **Connect an AI app.** The [MCP server](https://plandl.com/mcp), `https://plandl.com/mcp`, lets an app that takes MCP servers check, draw and save plans, with no account.
- **Use a chat.** [Get a floor plan from Claude or ChatGPT](../chatgpt-claude-floor-plans/) by pasting text back and forth.
- **See every command.** [Tooling](../tooling/#commands) lists them, and [Checks](../checks/) lists what `check` looks for.

## Build PlanDL from source

You need this only to work on PlanDL itself. It takes Git, Node.js 26.13.0 or newer, and npm:

```sh
git clone https://github.com/plandl/plandl.git
cd plandl
npm install
npm run build
```

The command you built runs in place of `npx plandl`:

```sh
node modules/cli/dist/cli.js check examples/first-plan.plandl.json
node modules/cli/dist/cli.js png examples/first-plan.plandl.json -o first-plan.png
```

To see this site as you change it, you also need [Hugo Extended](https://gohugo.io/installation/) 0.146 or newer (the project uses 0.156.0):

```sh
npm run site:serve
```

`npm run site:build` checks every example, draws it, and writes the finished site to `docs/public/`.
