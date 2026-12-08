---
title: AI agents
seoTitle: "AI agents: let a coding agent write floor plans"
description: "With the PlanDL skill, AI agents such as Claude Code, Codex and Cursor write floor plans, check them with npx plandl, render them and fix what they see."
weight: 3
---

PlanDL is built for language models: the grid keeps geometry simple, and `plandl check` reports, with numbers, what a model cannot see in its own text. With the PlanDL skill a local coding agent works the same loop a person would: write the plan, check it, draw it, look at the picture, and fix it.

## Install the skill

In the project the agent works in:

```sh
npx skills add plandl/plandl
```

The skill is listed on [skills.sh](https://skills.sh/plandl/plandl). The [`skills`](https://www.npmjs.com/package/skills) CLI copies `skills/plandl/SKILL.md` from the [PlanDL repository](https://github.com/plandl/plandl/tree/main/skills/plandl) into `.agents/skills/plandl/`, where Codex, Cursor and other agents read it, and links it into `.claude/skills/plandl/` for Claude Code. Add `-g` to install it for your user instead of one project, and `-a <agent>` to pick the agents.

The skill tells the agent to use it for floor plans, house and apartment layouts, and `.plandl` files, and keeps itself short: one example plan and the commands. For the language it sends the agent to `npx plandl spec`, and for what `check` expects of a plan (standard sizes, room-type rules, clearances, warnings) to `npx plandl guide`, so it always reads the specification of the [`plandl` package](https://www.npmjs.com/package/plandl) it runs.

## The loop

1. Write `house.plandl`, starting with `VERSION 1.0`.
2. `npx -y plandl check house.plandl` and fix every error, then every warning. Each line reads `file:line:column: error|warning CODE message`, in source order, and the message gives the values to change. Exit code `0` means valid.
3. `npx -y plandl png house.plandl` writes `house.png`. The agent opens the image: proportions, door swings, where the furniture went. `--clearances` shades the floor each item needs, the areas the warnings speak of; `--grid-labels numbers` numbers the grid lines that `X=[..]` and `Y=[..]` refer to, and `--grid` writes the distances between them.
4. Edit and go back to step 2.

`-y` stops `npx` asking before it downloads the package the first time. Nothing else is installed: the `plandl` package needs Node.js 18 or newer, and `png` uses prebuilt [resvg](https://github.com/linebender/resvg) binaries with a bundled font, so images look the same on every machine.

## Sharing a plan

When you ask for a link, the agent runs `npx -y plandl publish house.plandl`, which stores the plan on [plandl.com](https://plandl.com/) and prints its editor link, `https://plandl.com/edit#<id>`, for you to open, edit and pass on. No browser or account is involved. The plan is then readable by anyone with the link, so the skill tells the agent to publish only when you ask for a link or to share the plan. See [`publish`](../tooling/#commands).

## Without the skill

Any agent that can run commands can use PlanDL from a prompt. Give it the specification and the guide, from `npx plandl spec --all` or [plandl.org/spec.txt](../../spec.txt) and [plandl.org/guide.txt](../../guide.txt), and the loop above. A chat model that cannot run commands works too, with you running `check` and pasting the result back: see [How to get ChatGPT or Claude to draw a floor plan that works](../chatgpt-claude-floor-plans/). The [agent review](../../blog/agent-review-0-2/) shows what models produce from the specification alone, and which checks were added because of it.
