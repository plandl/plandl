---
title: How to get ChatGPT or Claude to draw a floor plan that works
linkTitle: ChatGPT and Claude
seoTitle: "ChatGPT floor plans: how to get one that works"
description: "Chat models draw floor plans that look right but don't work. Ask ChatGPT or Claude for PlanDL text, check it with plandl check, then render it."
weight: 3
---

Ask ChatGPT or Claude for a floor plan and you get a picture or a list of rooms that looks right, but nothing has checked that every room has a door, that the furniture fits, or that the sizes add up. Ask for the plan as PlanDL text instead, run `plandl check` on it, and paste what it reports back to the model until it passes. Then render it: the drawing is made from a plan a program has checked.

If you already have a plan from a chat, see [How to check a floor plan an AI made](../check-ai-floor-plans/).

## Why chat plans break

A model can write a plan that reads well and still does not work. In our [agent review](../../blog/agent-review-0-2/), 11 agent runs wrote plans from the PlanDL specification alone. All 11 were valid, but **8 of the 11 had at least one defect an architect would redline**: a bedroom reached only through the kitchen, a kitchen with no window, a kitchen with a sink but no cooker or fridge, a sofa in the swing of two doors, front and bathroom doors that swing into each other. 6 of the 11 spent 19–23% of the floor on halls and corridors. The checker of that version saw none of it. It does now, and that is what makes the steps below work: the model writes text, and `plandl check` tells it, with numbers, what is wrong.

You need [Node.js](https://nodejs.org/) 18 or newer for the commands. `npx -y` runs the [`plandl` package](https://www.npmjs.com/package/plandl) without installing it.

## Steps

### 1. Give the model the specification

The model has to know the language before it writes it, and what `check` will ask of the plan. Save both, the language and the guide, to one file:

```sh
npx -y plandl spec --main > plandl.txt
```

Paste it into the chat or attach the file. It is about 76 KB of plain text: the language, then the guide with the standard sizes, each room type's rules and the clearances. That is everything an ordinary home needs. For a roof, a garden, a garage or a pool, use `spec --all` instead, about 128 KB, which adds the list of checks and [the add-ons](../language/#add-ons). For a model with less room, `npx -y plandl spec` prints the core instead, about 15 KB. It is enough for a simple plan, and it ends with an index of the sections that hold the rest. If the model can read web pages, you can give it [plandl.org/spec.txt](https://plandl.org/spec.txt) and [plandl.org/guide.txt](https://plandl.org/guide.txt) instead, the same two texts ([plandl.org/addons.txt](https://plandl.org/addons.txt) has the add-ons), or [plandl.org/llms.txt](https://plandl.org/llms.txt), an index of these docs that links to them.

### 2. Ask for a plan

Put your request after the specification, in the same message. Say what rooms you want and about how big, and ask for the PlanDL text only. This is the request we used, word for word, after the specification:

```text
Using the PlanDL specification above, write a floor plan for a one-bedroom flat of about 45 m²: an entrance hall, a bathroom, a bedroom with a double bed, and a kitchen open to the living room. Reply with the PlanDL text only.
```

Save the answer as `flat.plandl`. If the model wraps it in a code block, save only the text between the `` ``` `` lines.

### 3. Check it

```sh
npx -y plandl check flat.plandl --strict
```

`check` lists every error and warning with its line, a code, and the numbers to change. `--strict` treats warnings as failures, so exit code `0` means the plan has neither. When it passes, `check` prints a table of the rooms with their sizes, areas and doors.

### 4. Paste the diagnostics back

If `check` reports anything, paste its output back into the same chat and ask for the whole corrected plan. Claude Haiku's first answer to the request above had one warning, so this was our second message:

```text
plandl check --strict says:

flat.plandl: valid, 1 warning
flat.plandl:17:1: warning OPENINGS_OVERLAP The window on Living_RIGHT (OFFSET 1000mm) overlaps the window on Kitchen_RIGHT (OFFSET 800mm) by 1000mm.

(the room table that check prints followed here)

Fix the plan and reply with the whole corrected PlanDL text only.
```

Haiku changed one line, moving the living room window along its wall from `OFFSET=1000mm` to `OFFSET=3500mm`, and the next check passed. Repeat steps 3 and 4 until `check` reports nothing.

A long plan is slow to write out again for a change to one line. Ask for a [changeset](../changes/) instead, the change alone, which the specification describes: end the message with `Reply with a PlanDL changeset only: DELETE, REPLACE and APPEND lines.` Save the answer as `changes.txt` and apply it:

```sh
npx -y plandl apply flat.plandl changes.txt --write
```

`apply` refuses a change that leaves the plan with errors, and says why; `npx -y plandl check flat.plandl --changes changes.txt` shows what the changed plan would report before you keep it. Or paste the plan into the playground on the [plandl.org front page](../../#try-plandl), then paste the changeset into it too: the playground applies it to the whole plan.

### 5. Render it and look

```sh
npx -y plandl png flat.plandl
```

This writes `flat.png` beside the plan. `npx -y plandl compile flat.plandl -o flat.svg` writes SVG instead. Add `--clearances` to shade the floor that furniture, doors and windows need, which is what the warnings measure.

Look at the drawing before you use the plan. `check` tells you whether the plan works as a home, not whether it is the home you wanted: Haiku's plan passed, but its bedroom opens off the living room instead of the hall.

To edit the plan in a browser, paste it into the editor on the [plandl.org front page](../../#try-plandl), or run `npx -y plandl publish flat.plandl`, which stores it on [plandl.com](https://plandl.com/) and prints an editor link. Anyone with that link can read the plan.

## The result

Claude Sonnet's first answer to the same request passed `check --strict` with no errors and no warnings. This is that plan, unedited, drawn by the same renderer the CLI uses:

{{< plandl-view name="chat-flat" source=true alt="The one-bedroom flat Claude Sonnet wrote: a bedroom with a double bed and a bathroom with a shower on the left, a narrow hall from the front door between the bathroom and the living room, and an open kitchen along the top of the living room" >}}

```plandl
VERSION 1.0
GRID LINES_X=[2.4m,3.6m,7.5m] LINES_Y=[3m,6m]

ROOM NAME=Bathroom TYPE=BATHROOM X=[0,1] Y=[0,1]
ROOM NAME=Hall TYPE=CIRCULATION X=[1,2] Y=[0,1]
ROOM NAME=Bedroom TYPE=BEDROOM X=[0,2] Y=[1,2]
ROOM NAME=Living TYPE=LIVING X=[2,3] Y=[0,1] MERGE=[Kitchen]
ROOM NAME=Kitchen TYPE=KITCHEN X=[2,3] Y=[1,2]

DOOR BETWEEN=[OUTSIDE,Hall] SIDE=BOTTOM WIDTH=900mm AT=CENTER
DOOR BETWEEN=[Hall,Bathroom] WIDTH=800mm AT=START
DOOR BETWEEN=[Hall,Bedroom] WIDTH=800mm AT=CENTER
OPENING BETWEEN=[Hall,Living] WIDTH=900mm AT=END

WINDOW WALL=Bedroom_LEFT OFFSET=0.8m WIDTH=1.4m
WINDOW WALL=Living_RIGHT OFFSET=0.8m WIDTH=1.4m
WINDOW WALL=Kitchen_RIGHT OFFSET=0.8m WIDTH=1.2m

BED WALL=Bedroom_TOP OFFSET=0.95m WIDTH=1.6m NIGHTSTANDS=BOTH

SHOWER WALL=Bathroom_TOP OFFSET=0mm WIDTH=900mm
SINK WALL=Bathroom_TOP OFFSET=1.2m WIDTH=600mm
TOILET WALL=Bathroom_LEFT OFFSET=0.4m WIDTH=500mm

FRIDGE WALL=Kitchen_TOP OFFSET=0mm WIDTH=600mm
CABINET WALL=Kitchen_TOP OFFSET=600mm WIDTH=600mm
SINK WALL=Kitchen_TOP OFFSET=1200mm WIDTH=900mm
OVEN WALL=Kitchen_TOP OFFSET=2100mm WIDTH=600mm
CABINET WALL=Kitchen_TOP OFFSET=2700mm WIDTH=600mm

SOFA WALL=Living_BOTTOM OFFSET=0.9m WIDTH=2.2m
```

`check` measures 42.43 m² of floor, 8% of it hall.

## What we measured

| Run | Model | First check | Rounds to a clean plan |
|---|---|---|---|
| The request above, 7 December 2026 | Claude Sonnet | no errors, no warnings | 0 |
| The request above, 7 December 2026 | Claude Haiku | 1 warning | 1 |
| [An agent designs a house](../../blog/agents/), a 110 m² family house | Claude Opus 5.5 in Claude Code | 1 error, then 3 warnings | 2 |
| [Agent review of PlanDL 0.2](../../blog/agent-review-0-2/), six briefs | 11 agent runs | 8 of 11 valid at once, all 11 within four checks | 8 of 11 still had defects the checker of 0.2 could not see |

The two chat runs went through `claude -p` with every tool turned off, so the model could only answer in text, as it does in a chat. Each request ran once, so read these as examples, not a benchmark. We did not run ChatGPT for this page. The steps do not depend on the model: the specification goes in as text and the plan comes back as text, so they are the same in ChatGPT, Claude, Gemini or any other chat model.

## With a coding agent

A coding agent such as Claude Code, Codex or Cursor can run steps 3 to 5 itself and look at its own drawing. [AI agents](../ai-agents/) shows how to install the PlanDL skill that tells it how.
