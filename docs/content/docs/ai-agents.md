---
title: AI agents
seoTitle: "AI agents: let a coding agent write floor plans"
description: "With the PlanDL skill, AI agents such as Claude Code, Codex and Cursor write floor plans, check them with npx plandl, render them and fix what they see."
weight: 3
---

PlanDL is a floor plan language, written as JSON, that AI agents such as Claude Code, Codex and Cursor write and check. The grid keeps geometry simple, and `plandl check` reports, with numbers, what a model cannot see in its own text. With the PlanDL skill a local coding agent works the same loop a person would: write the plan, check it, draw it, look at the picture, and fix it.

## Install the skill

In the project the agent works in:

```sh
npx skills add plandl/plandl
```

The skill is listed on [skills.sh](https://skills.sh/plandl/plandl). The [`skills`](https://www.npmjs.com/package/skills) CLI copies `skills/plandl/SKILL.md` from the [PlanDL repository](https://github.com/plandl/plandl/tree/main/skills/plandl) into `.agents/skills/plandl/`, where Codex, Cursor and other agents read it, and links it into `.claude/skills/plandl/` for Claude Code. Add `-g` to install it for your user instead of one project, and `-a <agent>` to pick the agents.

The skill tells the agent to use it for floor plans, house and apartment layouts, and `.plandl.json` files, and keeps itself short: one example plan and the commands. For the language it sends the agent to `npx plandl spec`, so it always reads the specification of the [`plandl` package](https://www.npmjs.com/package/plandl) it runs.

### As a plugin

The repository is also a plugin, which adds the skill and the [plandl.com MCP server](https://plandl.com/mcp) (load, save, check and render plans, with no sign-in):

- **Claude Code:** `/plugin install plandl --marketplace plandl/plandl`
- **Gemini CLI:** `gemini extensions install https://github.com/plandl/plandl`
- **Cursor and Codex:** the repository carries a Cursor plugin (`.cursor-plugin/plugin.json`) and a portable Agent Plugins manifest (`plugin.json` and `mcp.json`), which Codex reads.

A plugin updates when a new version of the `plandl` package is released.

## Reading the specification

The specification comes in two. The **main specification** has everything an ordinary home is written with, and stands on its own. The **add-ons** are the rest: roofs and covered terraces, cars and garages, indoor plants, plot specs (the land with its fences, paths and plants, and the buildings, carports and pools placed on it), and options a reader picks between. An agent needs them only when the brief asks for one. The **checks** list every error, warning and advice `check` gives, by its code. Together they are about {{< spec-figure text="all" >}}, {{< spec-figure text="main" >}} of it the main specification. That is too much for one read: Claude Code, for one, saves a tool result that large to a file and the agent has to search it. So an agent reads it in parts:

- `npx plandl spec` prints the **core**, about {{< spec-figure text="core" >}}. It has the format, every kind of an ordinary home with its parameters, the essentials of the grid, walls, doors, windows, furniture and room types, an example plan that checks clean, and the workflow. That is enough to write a simple plan. The core ends with an index of sections, each with its size, and marks the add-ons.
- `npx plandl spec <section>` prints one **section**, for the topics the plan needs. Some sections cover a topic: `storeys-stairs`, `roofs`, `furniture`, `doors-windows`, `gardens`. Others cover the checks: `room-types`, `defaults` (standard sizes), `clearances`, and `checks`, which lists every error, warning and advice code but the add-ons' own. The main specification states each rule but names no code: every message `check` gives says what to change. A topic's section gives the language's kinds and parameters, then the guide's rules and checks for them. An add-on's section has its kinds, rules, sizes, clearances and warnings in one place.
- `npx plandl spec --main` prints the whole main specification: the language, then the guide. To compare models at writing PlanDL, give each of them this text and nothing else.
- `npx plandl spec --addons` lists the add-ons, and `npx plandl spec --addons --all` prints them.
- `npx plandl spec --all` prints everything: the main specification, the checks and the add-ons.

The [PlanDL MCP server](https://plandl.com/mcp) serves the same parts: its `get_plandl_spec` tool returns the core, or a section given `section`. The web has them too, for an agent that can only fetch: [spec/core.txt](../../spec/core.txt), `spec/<section>.txt` for each section, the main specification at [spec/main.txt](../../spec/main.txt), or in its two halves at [spec.txt](../../spec.txt) and [guide.txt](../../guide.txt), the checks at [spec/checks.txt](../../spec/checks.txt), and the add-ons at [addons.txt](../../addons.txt).

## The loop

1. Write `house.plandl.json`: `{"version":"1.0","plan:House":{...}}`. `npx plandl schema` prints its JSON Schema, for an agent that writes to one.
2. `npx -y plandl check house.plandl.json` and fix every error, then every warning. Each line reads `file:line:column: error|warning CODE at /json/pointer: message`, in the plan's order, and the message gives the values to change. Exit code `0` means valid.
3. `npx -y plandl png house.plandl.json` writes `house.png`. The agent opens the image: proportions, door swings, where the furniture went. `--clearances` shades the floor each item needs, the areas the warnings speak of; `--grid-labels numbers` numbers the grid lines that `"x":[..]` and `"y":[..]` refer to, and `--grid` writes the distances between them.
4. Edit and go back to step 2.

Once a plan is written, the agent changes it with a [JSON Merge Patch](../changes/) instead of writing the whole plan again: only the part of the plan that changes, by the same keys, with `null` for what goes. `npx -y plandl check house.plandl.json --changes patch.json` checks the plan as the patch would leave it, and `npx -y plandl apply house.plandl.json patch.json --write` keeps the change and lists what it added, changed and removed. A grid line added to a written plan is a [named grid line](../language/#named-grid-lines), `"gridline:Core"`, so no index in the plan changes. The core's workflow says both, and `npx plandl spec changes` has the rules. A plot is changed the same way, its buildings, paths and gates and the plans in its file picked by their keys.

`-y` stops `npx` asking before it downloads the package the first time. Nothing else is installed: the `plandl` package needs Node.js 20 or newer, and `png` uses prebuilt [resvg](https://github.com/linebender/resvg) binaries with a bundled font, so images look the same on every machine.

## Sharing a plan

When you ask for a link, the agent runs `npx -y plandl publish house.plandl.json`, which stores the plan on [plandl.com](https://plandl.com/) and prints its editor link, `https://plandl.com/edit#<id>`, for you to open, edit and pass on. No browser or account is involved. The plan is then readable by anyone with the link, so the skill tells the agent to publish only when you ask for a link or to share the plan. See [`publish`](../tooling/#commands).

A link such as `https://plandl.com/edit#<id>` is a saved plan. Its text is at `https://plandl.com/p/<id>`. To change it and save a new version, see [plandl.com/llms.txt](https://plandl.com/llms.txt).

## Without the skill

Any agent that can run commands can use PlanDL from a prompt. Give it the core, from `npx plandl spec` or [plandl.org/spec/core.txt](../../spec/core.txt), and the loop above. Tell it to load sections as it needs them. Or, if it has the room, give it the whole main specification: `npx plandl spec --main`, or [plandl.org/spec/main.txt](../../spec/main.txt). A chat model that cannot run commands works too, with you running `check` and pasting the result back: see [How to get a floor plan that works from Claude or ChatGPT](../chatgpt-claude-floor-plans/). The [agent review](../../blog/agent-review-0-2/) shows what models produce from the specification alone, and which checks were added because of it.
