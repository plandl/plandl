---
title: How to get a floor plan that works from Claude or ChatGPT
linkTitle: Claude and ChatGPT
seoTitle: "Get a floor plan that works from Claude or ChatGPT"
description: "Can an AI chat draw a floor plan that works? Yes, if a program checks it. How to do it by hand in Claude, ChatGPT or any chat, with two test runs in Claude."
weight: 3
---

Yes, a chat model can make a floor plan that works, if it writes the plan as text that a program can check. Claude Sonnet wrote this one-bedroom flat in one answer, and the checker found no errors and no warnings in it:

{{< plandl-view name="chat-flat" source=true alt="The one-bedroom flat Claude Sonnet wrote: a bedroom with a double bed and a bathroom with a shower on the left, a narrow hall from the front door between the bathroom and the living room, and an open kitchen along the top of the living room" >}}

The text format is [PlanDL](../), a small JSON language for floor plans. You give the model the language, ask for a plan, check the answer, and paste what the check says back into the chat until nothing is left to fix. You can do all of it in a browser.

We have tested these steps in Claude, and not yet in ChatGPT. They only need a chat that takes text and answers in text, so they are the same in ChatGPT, Gemini or any other. ChatGPT can also check and draw plans itself, inside the chat, once you add PlanDL to it: see [Draw floor plans in ChatGPT](https://plandl.com/chatgpt). This page is the way by hand.

If you already have a plan from a chat, see [How to check a floor plan an AI made](../check-ai-floor-plans/). If you would rather talk than type, [SkyPlanDL](../../blog/skyplandl-voice-floor-plans/) is a desktop app that draws the plan while you speak.

## Steps

Each step works in the browser. The commands do the same from a terminal: they need [Node.js](https://nodejs.org/) 20 or newer, and `npx -y` runs the [`plandl` package](https://www.npmjs.com/package/plandl) without installing it.

### 1. Give the model the specification

The model has to know the language before it writes it, and what the check will ask of the plan. Open [plandl.org/spec/main.txt](../../spec/main.txt), save the page as `plandl.txt`, and attach the file to the chat or paste its text. Or write the file with a command:

```sh
npx -y plandl spec --main > plandl.txt
```

It is about {{< spec-figure text="main" >}} of plain text: the language, then the guide with the standard sizes, each room type's rules and the clearances. That is everything an ordinary home needs. Two other sizes:

- **For a roof, a garden, a garage or a pool,** give it [the add-ons](../language/#add-ons) too, [plandl.org/addons.txt](../../addons.txt). `spec --all` prints everything, about {{< spec-figure text="all" >}}.
- **For a model with less room,** give it the core, [plandl.org/spec/core.txt](../../spec/core.txt), about {{< spec-figure text="core" >}}. It is enough for a simple plan, and it ends with an index of the sections that hold the rest.

If the model can read web pages, the links alone may do. [plandl.org/llms.txt](../../llms.txt) is an index of these docs that lists them.

### 2. Ask for a plan

Put your request after the specification, in the same message. Say what rooms you want and about how big, and ask for the plan's JSON only. This is the request we used, its last sentence brought up to date for PlanDL 1.0's JSON:

```text
Using the PlanDL specification above, write a floor plan for a one-bedroom flat of about 45 m²: an entrance hall, a bathroom, a bedroom with a double bed, and a kitchen open to the living room. Reply with the plan's JSON only.
```

### 3. Check it

**In the browser:** open the [editor on the front page](../../#try-plandl), select everything in it, and paste the model's answer over it. The editor draws the plan and lists every error and warning under the drawing, each with the numbers to change. If the model wrapped its answer in a code block, paste only the text between the `` ``` `` lines.

**With a command:** save the answer as `flat.plandl.json` and run

```sh
npx -y plandl check flat.plandl.json --strict
```

`check` lists every error and warning with its line and column, a code, the [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901) of the object it is about, and the numbers to change. `--strict` treats warnings as failures, so exit code `0` means the plan has neither. When it passes, `check` prints a table of the rooms with their sizes, areas and doors.

### 4. Paste the messages back

If anything is reported, copy it into the same chat and ask for the whole corrected plan. For a flat whose living room window runs into the kitchen's, the message reads:

```text
plandl check --strict says:

flat.plandl.json: valid, 1 warning, 1 piece of advice
flat.plandl.json:33:7: warning OPENINGS_OVERLAP at /plan:House/room:Kitchen/window: The window in Living (/plan:House/room:Kitchen/window) overlaps the window in Living (/plan:House/room:Living/window) by 1150 mm. Move one of them.
flat.plandl.json:14:5: advice BEDROOM_SMALL_FOR_BED at /plan:House/room:Bedroom: Bedroom is small for a 1600 mm bed: it has 10.15 m², and the UK's space standard asks 11.5 m² and 2550 mm of a double bedroom (doubles of 10-11 m² are common elsewhere). To meet it, make it 390 mm wider (3290 mm across) or 470 mm longer (3970 mm), or make its bed a single: "width":900 on /plan:House/room:Bedroom/bed.

(the room table that check prints followed here)

Fix the plan and reply with the whole corrected JSON only.
```

Claude Haiku's first answer to the request above had a warning like that one, two windows overlapping on the flat's right wall. Given the output, Haiku moved the living room window along its wall, from an offset of 1000mm to 3500mm, and the next check passed. Repeat steps 3 and 4 until there are no errors or warnings. Advice is a matter of judgement, and never fails the check.

A long plan is slow to write out again for a change to one value. Ask for a [JSON Merge Patch](../changes/) instead, the change alone, which the specification describes. End the message with:

```text
Reply with a JSON Merge Patch only: the part of the plan that changes, with null for what goes.
```

Paste the patch into the editor on the front page, with nothing selected there, and it changes the whole plan. Or save it as `patch.json` and apply it:

```sh
npx -y plandl apply flat.plandl.json patch.json --write
```

`apply` refuses a change that leaves the plan with errors, and says why; `npx -y plandl check flat.plandl.json --changes patch.json` shows what the changed plan would report before you keep it.

### 5. Look at it

Look at the drawing before you use the plan. The check tells you whether the plan works as a home, not whether it is the home you wanted: Haiku's plan passed, but its bedroom opens off the living room instead of the hall. In the editor, **Clearances** under the drawing shades the floor that furniture, doors and windows need, which is what the warnings measure.

To keep the drawing as a picture:

```sh
npx -y plandl png flat.plandl.json
```

This writes `flat.png` beside the plan. Add `--clearances` for the shading, or run `npx -y plandl compile flat.plandl.json -o flat.svg` for SVG. To share the plan, run `npx -y plandl publish flat.plandl.json`, which stores it on [plandl.com](https://plandl.com/) and prints an editor link. Anyone with that link can read the plan.

## Why chat plans break

Ask a chat for a floor plan with no such format, and you get a picture or a list of rooms that looks right, but nothing has checked that every room has a door, that the furniture fits, or that the sizes add up.

A model can write a plan that reads well and still does not work. In our [agent review](../../blog/agent-review-0-2/), 11 agent runs wrote plans from the PlanDL specification alone. All 11 were valid, but **8 of the 11 had at least one defect an architect would redline**: a bedroom reached only through the kitchen, a kitchen with no window, a kitchen with a sink but no cooker or fridge, a sofa in the swing of two doors, front and bathroom doors that swing into each other. 6 of the 11 spent 19–23% of the floor on halls and corridors. The checker of that version saw none of it. It does now, and that is what makes the steps below work: the model writes the plan, and `plandl check` tells it, with numbers, what is wrong.

## What we measured

| Run | Model | First check | Rounds to a clean plan |
|---|---|---|---|
| The request above, 7 December 2026 | Claude Sonnet | no errors, no warnings | 0 |
| The request above, 7 December 2026 | Claude Haiku | 1 warning | 1 |
| [An agent designs a house](../../blog/agents/), a 110 m² family house | Claude Opus 5.5 in Claude Code | 1 error, then 3 warnings | 2 |
| [Agent review of PlanDL 0.2](../../blog/agent-review-0-2/), six briefs | 11 agent runs | 8 of 11 valid at once, all 11 within four checks | 8 of 11 still had defects the checker of 0.2 could not see |

The two chat runs went through `claude -p` with every tool turned off, before PlanDL moved to JSON, so the model could only answer in text, as it does in a chat. Each request ran once, so read these as examples, not a benchmark.

## The flat as text

This is the plan at the top of the page, Claude Sonnet's first answer, which passed `check --strict` with no errors and no warnings. The drawing is made by the same renderer the CLI uses. The model wrote it in the line syntax PlanDL had before 1.0; shown here in JSON, it is the same plan, unedited:

```json
{
  "version":"1.0",
  "plan:House":{
    "grid":{"lines_x":[2400,3600,7500],"lines_y":[3000,6000]},
    "room:Bathroom":{
      "type":"bathroom",
      "x":[0,1],
      "y":[0,1],
      "shower":{"wall":"top","offset":0,"width":900},
      "sink":{"wall":"top","offset":1200,"width":600},
      "toilet":{"wall":"left","offset":400,"width":500}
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

`check` measures 42.43 m² of floor, 8% of it hall.

## With a coding agent

A coding agent such as Claude Code, Codex or Cursor can run the check itself and look at its own drawing. [AI agents](../ai-agents/) shows how to install the PlanDL skill that tells it how.
