---
title: How to get a floor plan that works from Claude or ChatGPT
linkTitle: Claude and ChatGPT
seoTitle: "Get a floor plan that works from Claude or ChatGPT"
description: "Can an AI chat draw a floor plan that works? Yes, if a program checks it. How to do it by hand in Claude, ChatGPT or any chat, with a real run in Claude."
weight: 3
---

A chat model can make a floor plan that works, but not always on the first try. Ask for the plan as text that a program can check, paste what the check finds back into the chat, and repeat until nothing is left to fix. Claude Sonnet needed two corrections to get to this one-bedroom flat:

{{< plandl-view name="chats/claude-flat" source=true alt="The one-bedroom flat Claude Sonnet wrote, after two corrections: a bedroom with a double bed and a wardrobe at the top left, a bathroom with a shower below it, a small entrance hall, and on the right a living room with a sofa, a television and a table for two, open to a kitchen along the bottom wall" >}}

The text format is [PlanDL](../), a small JSON language for floor plans. You can do every step in a browser, free and without an account.

**We have tested this in Claude, and not yet in ChatGPT.** The steps only need a chat that takes a long text and answers in text, so we expect them to work the same way in ChatGPT, Gemini or any other. On some ChatGPT plans you can also add PlanDL to ChatGPT, which then checks and draws the plan itself: [Can ChatGPT draw a floor plan?](https://plandl.com/chatgpt) on plandl.com shows how. This page is the way by hand.

If you already have a plan from a chat, see [How to check a floor plan an AI made](../check-ai-floor-plans/). If you would rather talk than type, [SkyPlanDL](../../blog/skyplandl-voice-floor-plans/) is a desktop app that draws the plan while you speak.

## Steps

### 1. Give the model the language

The model has to know PlanDL before it can write it. Open [plandl.org/spec/main.txt](../../spec/main.txt), select all of it, and paste it into a new chat. If the chat won't take that much text, save the page as `plandl.txt` and attach the file.

It is about 80 KB of plain text: the language, the standard sizes, what each type of room needs, and how much free floor furniture takes. That is everything an ordinary home needs. If the model has less room, use the short version, [plandl.org/spec/core.txt](../../spec/core.txt), about 15 KB. For a roof, a garden, a garage or a pool, add [plandl.org/addons.txt](../../addons.txt).

### 2. Ask for a plan

Put your request after that text, in the same message. Say which rooms you want and about how big the home is, and ask for the plan's JSON only. This is the request we used:

```text
Using the PlanDL specification above, write a floor plan for a one-bedroom flat of about 45 m²: an entrance hall, a bathroom, a bedroom with a double bed, and a kitchen open to the living room. Reply with the plan's JSON only.
```

### 3. Check it

Open the [editor on the front page](../../#try-plandl), select everything in it, and paste the model's answer over it. If the answer came in a code block, leave out the `` ``` `` lines. The editor draws the plan and lists every error and warning under the drawing, each with the numbers to change.

The [plandl.com editor](https://plandl.com/edit#4AxwsZ4scE17bkHpQphb3EdthURDi9ggFpWcKcaZFeuZ) does the same: paste the answer over everything in **Source**, then open **Checks**. There you can also move walls and furniture by hand.

### 4. Paste the messages back

If there are errors or warnings, copy them into the same chat, and ask for the whole corrected plan:

```text
The check says:

(paste the errors and warnings here)

Fix the plan and reply with the whole corrected JSON only.
```

Repeat steps 3 and 4 until no errors or warnings are left. Advice, which the editor may also list, is a matter of judgement.

### 5. Look at it

Look at the drawing before you use the plan. The check tells you whether the plan works as a home, not whether it is the home you wanted. Measure and ask a professional before you build anything from it.

## What happened when we ran it

On 23 December 2026 we sent the request above to Claude Sonnet 5.6, once, and followed the steps. It took three answers. The last one is below in full, exactly as Claude wrote it.

### First answer: one error

Claude wrote a whole plan, but with one mistake in the language, so there was nothing to draw yet. The check said:

```text
flat.plandl.json: invalid, 1 error
flat.plandl.json:8:5: error SCHEMA at /plan:Flat/room:Bathroom/mirror: /plan:Flat/room:Bathroom/mirror: mirror is not allowed here. A mirror is always named, as "mirror:1".
(a list of what a bathroom can hold followed here)
```

### Second answer: a table on the kitchen units

Claude renamed the mirror and changed nothing else. Now the plan could be drawn, and the check found what was wrong with the flat itself:

<img src="../../chat/claude-flat-second-answer.svg" alt="Claude's second answer with five numbered marks in red: the cooker, the sofa in front of the opening from the hall, and the dining table, which stands on the kitchen units with a chair inside the outer wall" width="1200" height="867" loading="lazy">

```text
flat.plandl.json: valid, 5 warnings in 3 places
flat.plandl.json:26:5: warning CLEARANCE_BLOCKED at /plan:Flat/room:Kitchen/oven: The oven in Living room and kitchen is 500 mm from the front of the table. Keep 1100 mm free there to pull out a chair and walk past behind it (900 mm is the least).
flat.plandl.json:35:5: warning CLEARANCE_BLOCKED at /plan:Flat/room:Living/sofa: The sofa in Living room and kitchen stands in front of the opening between Living room and kitchen and Entrance hall. Keep 800 mm free there to walk through.
flat.plandl.json:38:5: warning FURNITURE_OVERLAP at /plan:Flat/room:Living/table:2: The table in Living room and kitchen overlaps the cabinet (/plan:Flat/room:Kitchen/cabinet:2) by 550 x 600 mm. Move one of them.
flat.plandl.json:38:5: warning FURNITURE_OVERLAP at /plan:Flat/room:Living/table:2: The table in Living room and kitchen overlaps the washing machine by 600 x 600 mm. Move one of them.
flat.plandl.json:38:5: warning CLEARANCE_INTO_WALL at /plan:Flat/room:Living/table:2: The table in Living room and kitchen is 100 mm from the wall on its lower side. Keep 1100 mm free there to pull out a chair and walk past behind it (900 mm is the least). If nobody sits on that side, write "chairs":["front"] and it may stand against the wall.
```

In plain words: the dining table stood on the kitchen units, one of its chairs was inside the outer wall, and the sofa was in the way from the hall.

### Third answer: nothing left to fix

Claude moved the sofa, the coffee table, the television and the dining table up the room. The check found no errors and no warnings: `flat.plandl.json: valid`. That is the plan at the top of this page: 44.57 m² of floor, 6% of it hall.

It is not perfect. The table seats two, and the hall has hooks but no room for a cupboard. The check leaves such choices to you.

```json
{"version":"1.0","plan:Flat":{
  "grid":{"lines_x":[2000,3500,8400],"lines_y":[2000,5600]},
  "room:Bathroom":{
    "type":"bathroom","x":[0,1],"y":[0,1],
    "shower":{"wall":"bottom","offset":0,"width":900,"depth":800},
    "toilet":{"wall":"bottom","offset":1300,"width":400},
    "sink":{"wall":"top","offset":200,"width":600,"depth":400},
    "mirror:1":{"wall":"top","offset":200,"width":600}
  },
  "room:Hall":{
    "type":"circulation","label":"Entrance hall","x":[1,2],"y":[0,1],
    "hooks":{"wall":"left","offset":0,"width":700}
  },
  "room:Bedroom":{
    "type":"bedroom","x":[0,2],"y":[1,2],
    "window":{"wall":"left","offset":1100,"width":1500},
    "bed":{"wall":"right","offset":1300,"width":1600,"nightstands":"both"},
    "wardrobe":{"wall":"bottom","offset":0,"width":1300,"depth":600}
  },
  "room:Kitchen":{
    "type":"kitchen","x":[2,3],"y":[0,1],
    "window":{"wall":"right","offset":750,"width":1000},
    "fridge":{"wall":"bottom","offset":900,"width":600},
    "sink":{"wall":"bottom","offset":1500,"width":800},
    "cabinet:1":{"wall":"bottom","offset":2300,"width":600},
    "oven":{"wall":"bottom","offset":2900,"width":600},
    "cabinet:2":{"wall":"bottom","offset":3500,"width":700},
    "washer":{"wall":"bottom","offset":4200,"width":600},
    "hood":{"wall":"bottom","offset":2900,"width":600},
    "wall_cabinet":{"wall":"bottom","offset":3500,"width":1300}
  },
  "room:Living":{
    "type":"living","label":"Living room and kitchen","x":[2,3],"y":[1,2],"merge":["Kitchen"],
    "window":{"wall":"top","offset":1200,"width":2400},
    "sofa":{"wall":"left","offset":3350,"width":2000},
    "table:1":{"wall":"left","offset":3800,"padding":1300,"width":1100,"type":"coffee"},
    "tv_stand":{"wall":"right","offset":3550,"width":1500},
    "table:2":{"wall":"right","offset":2050,"width":800,"depth":800,"chairs":["front","start"]}
  },
  "door:outside-Hall":{"between":["outside","Hall"],"width":1000,"side":"bottom","at":"center"},
  "door:Hall-Bathroom":{"between":["Hall","Bathroom"],"width":800,"at":"end"},
  "door:Hall-Bedroom":{"between":["Hall","Bedroom"],"width":900,"at":"center"},
  "opening:Hall-Kitchen":{"between":["Hall","Kitchen"],"width":900,"at":"center"}
}}
```

### How we ran it

- **The model** was `claude-sonnet-5-6`, through `claude -p` with every tool turned off, so it could only answer in text, as in a chat.
- **The first message** was the text of `plandl spec --main` from `plandl` 0.12.0, then the request. We pasted back the whole output of `plandl check --strict`, between the line `plandl check --strict says:` and the last line of step 4.
- **The check** was `plandl` 0.12.0 too. That version skipped its checks of the home as a whole here, because it did not count a kitchen that is open to the living room. We ran the plan through the corrected checker as well, and it passed.
- **One request, one run.** Read it as an example, not a benchmark. Another run would give another flat.

## Other runs

These were made before PlanDL moved to JSON, so the plans were written in an older format.

| Run | Model | First check | Rounds to a clean plan |
|---|---|---|---|
| The same flat, 7 December 2026 | Claude Sonnet | no errors, no warnings | 0 |
| The same flat, 7 December 2026 | Claude Haiku | 1 warning | 1 |
| [An agent designs a house](../../blog/agents/), a 110 m² family house | Claude Opus 5.5 in Claude Code | 1 error, then 3 warnings | 2 |
| [Agent review of PlanDL 0.2](../../blog/agent-review-0-2/), six briefs | 11 agent runs | 8 of 11 valid at once, all 11 within four checks | 8 of 11 still had defects the checker of 0.2 could not see |

The last row is why the check matters. All 11 plans were valid, and still **8 of the 11 had at least one defect an architect would redline**, such as a bedroom reached only through the kitchen, or a sofa in the swing of two doors. The checker did not look for those then. It does now.

## From a terminal

The same steps as commands need [Node.js](https://nodejs.org/) 20 or newer. `npx -y` runs the [`plandl` package](https://www.npmjs.com/package/plandl) without installing it.

```sh
npx -y plandl spec --main > plandl.txt
```

That writes the text for step 1. Save the model's answer as `flat.plandl.json`, then check it:

```sh
npx -y plandl check flat.plandl.json --strict
```

`--strict` treats warnings as failures, so exit code `0` means the plan has neither. Draw it as a picture, `flat.png`:

```sh
npx -y plandl png flat.plandl.json
```

A long plan is slow to write out again for one change. Ask for a [JSON Merge Patch](../changes/) instead, the change alone: end your message with `Reply with a JSON Merge Patch only: the part of the plan that changes, with null for what goes.` Save the answer as `patch.json` and apply it:

```sh
npx -y plandl apply flat.plandl.json patch.json --write
```

`apply` refuses a change that leaves the plan with errors, and says why.

## With a coding agent

A coding agent such as Claude Code, Codex or Cursor can run the check itself and look at its own drawing. [AI agents](../ai-agents/) shows how to install the PlanDL skill that tells it how.
