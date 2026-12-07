---
title: An agent designs a house
seoTitle: "An agent designs a house: Claude Code, the PlanDL skill, and one unedited run"
description: "We gave Claude Code the PlanDL skill and a one-paragraph brief for a 110 m² family house. In four minutes it read the specification, wrote an 86-line plan, fixed one error and three warnings from plandl check, and looked at its own drawing. Here is the run, step by step."
linkTitle: An agent designs a house
date: 2026-12-04
topic: Review
plate: house.svg
teaser: "Claude Code with the PlanDL skill designs a 110 m² house in four minutes: one error, then three warnings, then a clean plan."
sidebar:
  hide: true
images: ["/og/blog/agents.png"]
imageAlt: "The house Claude Code designed with the PlanDL skill: three bedrooms, a family bathroom, a shower room, a WC and utility room, and a large living, dining and kitchen area off a straight hall"
---

{{< review-style >}}

PlanDL was written to be written by agents. Everything an agent needs now comes from two public sources, with nothing to set up:

- **The `plandl` CLI on [npm](https://www.npmjs.com/package/plandl).** `npx -y plandl` runs it without installing. `spec` prints the whole language, `check` lists what is wrong with a plan, `png` draws it, and `publish` turns it into a [plandl.com](https://plandl.com) editor link.
- **The agent skill.** `npx skills add plandl/plandl` installs it, and it is listed on [skills.sh](https://skills.sh/plandl/plandl). It tells the agent when PlanDL applies and gives it one loop to follow: read the spec, write the plan, check it, render it, look at the picture, and repeat until it checks clean and looks right.

To see whether that is enough, we ran it once, start to finish, and kept everything.

## The run

An empty folder with the skill installed, and Claude Code running headless (`claude -p`) on Claude Opus 5.5. It was allowed to edit files and to run `npx plandl`, and nothing else. The whole brief:

> Design a single-storey family house of about 110 m²: three bedrooms, one of them with its own shower room, a family bathroom, a separate WC near the entrance, a utility room, and an open-plan kitchen, dining and living area. Save it as house.plandl, make sure it checks clean, and render it to house.png.

The brief doesn't mention PlanDL. The agent picked the skill because the task matched it.

<div class="review-stats">
  <div class="review-stat"><b>4 min</b><span>from the brief to a clean plan and its drawing</span></div>
  <div class="review-stat"><b>18</b><span>tool calls, 4 of them <code>plandl check</code></span></div>
  <div class="review-stat"><b>1 → 3 → 0</b><span>an error, then three warnings, then none</span></div>
</div>

{{< review-sheet src="house.svg" alt="The agent's house: a 13 by 9 metre rectangle with a straight hall from the front door; on its left Bedroom 2, the family bathroom and Bedroom 3; on its right the WC and utility room by the door, the main bedroom with its shower room beside it, and a large L-shaped living, dining and kitchen area" caption="house.plandl · the agent's final plan" >}}
- **13 × 9 m, 110.4 m² net.** A straight 1.1 m hall runs from the front door to the back wall, with the bedroom wing on one side and the living space on the other.
- **Every room off the hall.** Only the shower room is reached through another room, the main bedroom, as an en suite should be.
- **One L-shaped living space.** Living, the kitchen and a small nook where the hall opens into them are three rectangles merged into one room of 46 m².
{{< /review-sheet >}}

## The loop

**1. Read the language.** The agent loaded the skill, ran `npx -y plandl spec`, and read all of it, about 35 KB, before writing anything.

**2. Write the whole plan.** Its first draft was 86 lines long and complete: a grid, 11 rooms with types and labels, every door, opening and window, and the furniture. Like the skill's example, it opened with a comment listing the grid lines in metres, so a reader can follow the indices.

**3. Check.** One error:

```text
house.plandl: invalid, 1 error
house.plandl:85:1: error FURNITURE_OUTSIDE_ROOM SOFA extends beyond Living.
```

This was the one message in the run that did not say by how much. The agent ran `plandl describe` to read Living's extent in millimetres, tried to test three sofa positions with a shell loop, which its permissions refused, and settled for taking the sofa's 1500 mm `PADDING` off the wall.

The message has numbers now, from plandl 0.2.0 on. The same line gets:

```text
house.plandl:85:1: error FURNITURE_OUTSIDE_ROOM SOFA on Living_TOP (OFFSET 500mm, WIDTH 2400mm)
  reaches 2400mm from its wall (PADDING 1500mm and DEPTH 900mm), but Living has only 1700mm of
  floor in front of it. Make PADDING at most 800mm.
```

**4. Check again.** Valid, with three warnings, each with its numbers:

```text
house.plandl: valid, 3 warnings
house.plandl:22:1: warning ROOM_TOO_SMALL Nook (LIVING) is too small for its type: its area
  is 2.63 m² (minimum 10 m²) and its narrow side is 1.55m (minimum 2.8m).
house.plandl:85:1: warning CLEARANCE_BLOCKED SOFA on Living_TOP (OFFSET 500mm, WIDTH 2400mm)
  stands by 0.2 m² in the 800mm landing on the Nook side of the opening on Nook_LEFT
  (OFFSET 250mm-1450mm).
house.plandl:86:1: warning CLEARANCE_BLOCKED TV_STAND on Living_BOTTOM (OFFSET 900mm, WIDTH
  1600mm) stands by 0.4 m² in the 600mm clearance in front of SOFA on Living_TOP (OFFSET 500mm,
  WIDTH 2400mm).
```

**5. Look.** It rendered the plan with `png --grid --clearances` and opened the image, which shows exactly what the two clearance warnings describe: the sofa in the doorway from the hall, and the TV stand in front of the sofa.

{{< review-sheet src="draft.svg" alt="The second draft with clearances shaded: the sofa stands across the opening from the hall into the living room, with the TV stand close in front of it" label="draft · 3 warnings" src2="final-clearances.svg" alt2="The final plan with clearances shaded: the sofa turned to face the TV stand on the wall shared with the WC and utility room, the table moved further from the kitchen, and no furniture in another clearance" label2="final · no warnings" caption="the agent's two drafts · compile --clearances" >}}
- **The nook.** The nook between the hall and the living room was typed `LIVING`, so it was measured as a living room of its own, and at 2.6 m² it failed. It is part of Living, which already carries the type, so the agent removed the nook's `TYPE`.
- **The sofa.** It moved out of the landing at the hall opening and now stands free in the room, 2.8 m off the side wall, facing the TV.
- **The TV stand.** It moved to the opposite wall, the one shared with the WC and utility room.
- **The table.** It moved 500 mm along its wall, clear of the sofa's new place.
{{< /review-sheet >}}

**6. Check, look, and finish.** The third check came back `valid` with no warnings. The agent opened the drawing once more, ran `check --strict --quiet` and rendered `house.png` without the overlays.

The agent changed four lines between the second check and the third, all of them where the messages pointed: the line numbers, the codes and the numbers were enough to fix each warning without guessing. It needed the picture as well. The warnings told it what was wrong, and the drawing showed it where there was room to put things instead.

## What it said about its own plan

The agent ended with a room schedule and two things it would change, neither of which `check` reports:

- **The sofa stands in front of the front window,** about 0.3 m off that wall.
- **The hall runs the full depth of the house,** so a short stretch past the last bedroom doors leads nowhere.

Both are fair. The first is a judgement no check makes yet; the second is circulation that works but is wasted, which the checks only count as a share of the floor (9% here).

## Limits

- **One run is a demonstration, not a benchmark.** The [agent review of 0.2](../agent-review-0-2/) tested eleven agents; this is one model, one brief, one try.
- **The run found a message without numbers.** `FURNITURE_OUTSIDE_ROOM` cost the agent a detour through `describe`. It now says how much floor there is and what fits, as shown above, but the agent in this run never saw that version.
- **Clean is not the same as good.** `check` measures whether a plan works as a home: rooms reached, furniture usable, fixtures and windows present. It does not judge views, light, or whether a corridor is longer than it needs to be.
- **Publishing makes a plan readable by anyone with the link.** The skill tells the agent to run `plandl publish` only when the user asks to share a plan, and this run never did.

## Try it

In any folder, with Node.js 18 or later:

```sh
npx skills add plandl/plandl
```

Then ask your agent for a floor plan. The skill and the loop it follows are described in [AI agents](../../docs/ai-agents/).
