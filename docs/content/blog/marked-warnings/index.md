---
title: Eleven warnings, five problems
seoTitle: "Floor plan warnings, marked on the drawing"
description: "plandl check can now mark each warning on the plan, in red and numbered. On one AI-made flat, the drawing turned 11 warnings into five problems."
linkTitle: Warnings on the plan
date: 2026-12-15T20:00:00+05:00
topic: Tool
plate: before.svg
teaser: "`plandl png --issues` marks each warning on the drawing. One flat had 11 warnings, and five of them were the same table."
sidebar:
  hide: true
images: ["/og/blog/marked-warnings.png"]
imageAlt: "A two-bedroom flat drawn by PlanDL, with 11 numbered red marks where plandl check found something wrong"
---

{{< review-style >}}

`plandl check` describes every warning in words and numbers: which wall, which offset, how many square metres. That suits a language model, which can put the numbers straight back into the plan. A person has to find `Kitchen_TOP` and measure 1100 mm along it, once for each warning.

Since PlanDL 0.9.0 the drawing can show you instead:

```sh
npx plandl png flat.plandl --issues
```

## The verdict

**A list counts warnings. A drawing shows which of them are the same problem.** The flat below has 11 warnings, and on the plan they sit in five places. Five of the 11 are about one dining table.

<div class="review-stats">
  <div class="review-stat"><b>11</b><span>warnings from <code>plandl check</code></span></div>
  <div class="review-stat"><b>5</b><span>places on the plan where something is wrong</span></div>
  <div class="review-stat"><b>6</b><span>warnings left once the dining table is out</span></div>
</div>

## One flat, marked

Claude Haiku designed this flat for our page on [checking a floor plan an AI made](../../docs/check-ai-floor-plans/). Each number on it is a line in the list that the command prints.

{{< review-sheet src="before.svg" alt="The flat with 11 numbered red marks: two on the desk and bed in bedroom 2, two where the bathroom door meets the bath, one beside the toilet, five round the kitchen table, and one between the sofa and the armchair" caption="flat.plandl · png --issues" >}}
- **1 and 2.** The bed stands where the desk's chair goes.
- **3 and 4.** The bath is in the way of the bathroom door.
- **5.** The toilet is 100 mm too close to the wall beside it.
- **6 to 10.** The table blocks the worktop, the sink and the way in from the living room, and its own chairs have no room to move back.
- **11.** The corner of the sofa is in front of the armchair.
{{< /review-sheet >}}

In the list, those five table warnings name a cabinet, another cabinet, a sink, a wall and an opening. It is easy to start by moving the cabinet in number 6. On the drawing they are all round the table, so the table is what has to move.

## How to read a mark

- **A filled area** is where two things clash, such as a bath and the swing of a door. It can also be floor that is missing: number 5 is drawn inside the wall, because that is where the toilet's free space would have to be.
- **A dashed outline** is the thing the warning is about: a piece of furniture, a room, a door, a wall or a column.
- **The number** is the warning's place in the list.

Some warnings are about the whole plan, such as too much hall (`CIRCULATION_SHARE`) or no front door (`NO_ENTRANCE`). They keep their number and get no mark.

## Five problems, six edits

We moved five things and took one out:

```text
BED       OFFSET 1500 to 900 mm, away from the desk
DOOR      bathroom, OFFSET 900 to 600 mm, away from the bath
SINK      bathroom, OFFSET 100 to 0 mm, to make room for the door
TOILET    OFFSET 1800 to 1700 mm, as the message says
ARMCHAIR  OFFSET 300 to 0 mm, into the corner
TABLE     out: this kitchen has no room for it
```

That left one warning, and it would be hard to see without a mark:

{{< review-sheet src="one-left.svg" alt="The same flat after the edits, with one mark: a thin red strip at the back of the desk's chair in bedroom 2" caption="after six edits · 1 warning" >}}
- **1.** The desk's chair reaches 50 mm into the 600 mm beside the bed. It is the thin red strip at the back of the chair, 0.02 m².
- **The fix.** Move the bed another 50 mm, to `OFFSET=850mm`. After that, `plandl check --strict` passes.
{{< /review-sheet >}}

A clean check still doesn't say where this household eats. That is a decision for whoever lives there, not for a checker.

## Two new checks

Version 0.9.0 also adds two warnings about doors. Both come from writing [our post on sliding doors](../sliding-doors/), which ended with two faults that `check` didn't catch.

{{< review-sheet src="doorway.svg" alt="A bedroom door standing open in front of the pocket door to the ensuite, with the blocked part of the doorway marked in red" caption="DOOR_BLOCKS_DOORWAY" >}}
- **`DOOR_BLOCKS_DOORWAY`.** The bedroom door, standing open, covers 650 of the 700 mm you walk through to reach the ensuite. The message gives the fix: `HINGE=RIGHT`.
- **`POCKET_WALL_FIXTURE`.** A basin, a toilet or a wall cabinet is fixed to the part of the wall where a pocket door slides in.
{{< /review-sheet >}}

## Where to find it

- **In a terminal or for an agent:** `--issues` works with `png` and `compile`. The [agent skill](../../docs/ai-agents/) tells an agent that can look at images to draw the marked plan before it moves anything.
- **In the [playground](../../#try-plandl):** the marks follow you as you type. Press a warning to bring its mark forward. The Issues icon under the plan, a circle with an exclamation mark, turns them off.
- **In your own app:** `plandl check --json` gives each warning a `place`, with its areas and outlines in millimetres, and `renderSvg(plan, { issues })` in `@plandl/svg` draws them. [The format](../../docs/tooling/#where-a-warning-is) is in the docs.

## Limits

- **We haven't measured whether it helps a model.** The messages already carry the numbers a model needs. Whether it also fixes a plan in fewer rounds when it sees the marked drawing is something we have yet to test.
- **Crowded corners get crowded.** Marks for the same spot overlap, as 3 and 4 do above. In the playground you can bring one forward. In a PNG you need the list beside it.
- **A mark shows where, not what to do.** The fix is in the message, so read the two together.
