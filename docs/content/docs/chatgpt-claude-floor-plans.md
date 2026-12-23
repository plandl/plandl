---
title: How to get ChatGPT or Claude to draw a floor plan that works
linkTitle: ChatGPT and Claude
seoTitle: "ChatGPT floor plans: how to get one that works"
description: "Chat models draw floor plans that look right but don't work. Ask ChatGPT or Claude for a PlanDL plan, check it with plandl check, then render it."
weight: 3
---

Ask ChatGPT or Claude for a floor plan and you get a picture or a list of rooms that looks right, but nothing has checked that every room has a door, that the furniture fits, or that the sizes add up. Ask for the plan as PlanDL instead, a small JSON format, run `plandl check` on it, and paste what it reports back to the model until it passes. Then render it: the drawing is made from a plan a program has checked.

If you already have a plan from a chat, see [How to check a floor plan an AI made](../check-ai-floor-plans/). If you would rather talk than type, [SkyPlanDL](../../blog/skyplandl-voice-floor-plans/) is a desktop app that draws the plan while you speak.

## Why chat plans break

A model can write a plan that reads well and still does not work. In our [agent review](../../blog/agent-review-0-2/), 11 agent runs wrote plans from the PlanDL specification alone. All 11 were valid, but **8 of the 11 had at least one defect an architect would redline**: a bedroom reached only through the kitchen, a kitchen with no window, a kitchen with a sink but no cooker or fridge, a sofa in the swing of two doors, front and bathroom doors that swing into each other. 6 of the 11 spent 19–23% of the floor on halls and corridors. The checker of that version saw none of it. It does now, and that is what makes the steps below work: the model writes the plan, and `plandl check` tells it, with numbers, what is wrong.

You need [Node.js](https://nodejs.org/) 18 or newer for the commands. `npx -y` runs the [`plandl` package](https://www.npmjs.com/package/plandl) without installing it.

## Steps

### 1. Give the model the specification

The model has to know the language before it writes it, and what `check` will ask of the plan. Save both, the language and the guide, to one file:

```sh
npx -y plandl spec --main > plandl.txt
```

Paste it into the chat or attach the file. It is about 76 KB of plain text: the language, then the guide with the standard sizes, each room type's rules and the clearances. That is everything an ordinary home needs. For a roof, a garden, a garage or a pool, use `spec --all` instead, about 128 KB, which adds the list of checks and [the add-ons](../language/#add-ons). For a model with less room, `npx -y plandl spec` prints the core instead, about 15 KB. It is enough for a simple plan, and it ends with an index of the sections that hold the rest. If the model can read web pages, you can give it [plandl.org/spec.txt](https://plandl.org/spec.txt) and [plandl.org/guide.txt](https://plandl.org/guide.txt) instead, the same two texts ([plandl.org/addons.txt](https://plandl.org/addons.txt) has the add-ons), or [plandl.org/llms.txt](https://plandl.org/llms.txt), an index of these docs that links to them.

### 2. Ask for a plan

Put your request after the specification, in the same message. Say what rooms you want and about how big, and ask for the plan's JSON only. This is the request we used after the specification, its last sentence brought up to date for PlanDL 1.0's JSON:

```text
Using the PlanDL specification above, write a floor plan for a one-bedroom flat of about 45 m²: an entrance hall, a bathroom, a bedroom with a double bed, and a kitchen open to the living room. Reply with the plan's JSON only.
```

Save the answer as `flat.plandl.json`. If the model wraps it in a code block, save only the text between the `` ``` `` lines.

### 3. Check it

```sh
npx -y plandl check flat.plandl.json --strict
```

`check` lists every error and warning with its line and column, a code, the [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901) of the object it is about, and the numbers to change. `--strict` treats warnings as failures, so exit code `0` means the plan has neither. When it passes, `check` prints a table of the rooms with their sizes, areas and doors.

### 4. Paste the diagnostics back

If `check` reports anything, paste its output back into the same chat and ask for the whole corrected plan. For a flat whose living room window runs into the kitchen's, the message reads:

```text
plandl check --strict says:

flat.plandl.json: valid, 1 warning, 1 piece of advice
flat.plandl.json:33:7: warning OPENINGS_OVERLAP at /plan:House/room:Kitchen/window: The window in Living (/plan:House/room:Kitchen/window) overlaps the window in Living (/plan:House/room:Living/window) by 1150 mm. Move one of them.
flat.plandl.json:14:5: advice BEDROOM_SMALL_FOR_BED at /plan:House/room:Bedroom: Bedroom is small for a 1600 mm bed: it has 10.15 m², and the UK's space standard asks 11.5 m² and 2550 mm of a double bedroom (doubles of 10-11 m² are common elsewhere). To meet it, make it 390 mm wider (3290 mm across) or 470 mm longer (3970 mm), or make its bed a single: "width":900 on /plan:House/room:Bedroom/bed.

(the room table that check prints followed here)

Fix the plan and reply with the whole corrected JSON only.
```

Claude Haiku's first answer to the request above had a warning like that one, two windows overlapping on the flat's right wall. Given the output, Haiku moved the living room window along its wall, from an offset of 1000mm to 3500mm, and the next check passed. Repeat steps 3 and 4 until `check --strict` passes: advice, a matter of judgement, never fails it.

A long plan is slow to write out again for a change to one value. Ask for a [JSON Merge Patch](../changes/) instead, the change alone, which the specification describes: end the message with `Reply with a JSON Merge Patch only: the part of the plan that changes, with null for what goes.` Save the answer as `patch.json` and apply it:

```sh
npx -y plandl apply flat.plandl.json patch.json --write
```

`apply` refuses a change that leaves the plan with errors, and says why; `npx -y plandl check flat.plandl.json --changes patch.json` shows what the changed plan would report before you keep it.

### 5. Render it and look

```sh
npx -y plandl png flat.plandl.json
```

This writes `flat.png` beside the plan. `npx -y plandl compile flat.plandl.json -o flat.svg` writes SVG instead. Add `--clearances` to shade the floor that furniture, doors and windows need, which is what the warnings measure.

Look at the drawing before you use the plan. `check` tells you whether the plan works as a home, not whether it is the home you wanted: Haiku's plan passed, but its bedroom opens off the living room instead of the hall.

To edit the plan in a browser, paste it into the editor on the [plandl.org front page](../../#try-plandl), or run `npx -y plandl publish flat.plandl.json`, which stores it on [plandl.com](https://plandl.com/) and prints an editor link. Anyone with that link can read the plan.

## The result

Claude Sonnet's first answer to the same request passed `check --strict` with no errors and no warnings. This is that plan, drawn by the same renderer the CLI uses. The model wrote it in the line syntax PlanDL had before 1.0; shown here in JSON, it is the same plan, unedited:

{{< plandl-view name="chat-flat" source=true alt="The one-bedroom flat Claude Sonnet wrote: a bedroom with a double bed and a bathroom with a shower on the left, a narrow hall from the front door between the bathroom and the living room, and an open kitchen along the top of the living room" >}}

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

## What we measured

| Run | Model | First check | Rounds to a clean plan |
|---|---|---|---|
| The request above, 7 December 2026 | Claude Sonnet | no errors, no warnings | 0 |
| The request above, 7 December 2026 | Claude Haiku | 1 warning | 1 |
| [An agent designs a house](../../blog/agents/), a 110 m² family house | Claude Opus 5.5 in Claude Code | 1 error, then 3 warnings | 2 |
| [Agent review of PlanDL 0.2](../../blog/agent-review-0-2/), six briefs | 11 agent runs | 8 of 11 valid at once, all 11 within four checks | 8 of 11 still had defects the checker of 0.2 could not see |

The two chat runs went through `claude -p` with every tool turned off, before PlanDL moved to JSON, so the model could only answer in text, as it does in a chat. Each request ran once, so read these as examples, not a benchmark. We did not run ChatGPT for this page. The steps do not depend on the model: the specification goes in as text and the plan comes back as JSON, so they are the same in ChatGPT, Claude, Gemini or any other chat model.

## With a coding agent

A coding agent such as Claude Code, Codex or Cursor can run steps 3 to 5 itself and look at its own drawing. [AI agents](../ai-agents/) shows how to install the PlanDL skill that tells it how.
