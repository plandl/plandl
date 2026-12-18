---
title: "PlanDL or ArchLang: which one does Claude design a house in more easily?"
seoTitle: "PlanDL vs ArchLang: 36 houses designed by Claude"
description: "Claude designed the same two houses 36 times in PlanDL and ArchLang, from scratch: Sonnet and Opus, then Opus again after PlanDL gained new checks."
linkTitle: PlanDL and ArchLang compared
date: 2026-12-18T16:00:00+05:00
topic: Review
plate: plate.png
teaser: "Same brief, same models, no help. Every one of the 36 runs gave a house that meets the brief. ArchLang was faster and cheaper with Sonnet; PlanDL took fewer turns, and drew the plot more fully. A second round with Opus tried PlanDL's new checks."
sidebar:
  hide: true
images: ["/og/blog/plandl-vs-archlang.png"]
imageAlt: "Two one-storey houses with three bedrooms, a pool, a barbecue area and a carport, designed by Claude Opus 5.5: on the left in PlanDL, on the right in ArchLang"
---

{{< review-style >}}

<style>
  .pa-plans { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px 16px; margin: 1.5rem 0; }
  .pa-plans figure { margin: 0; display: flex; flex-direction: column; gap: 8px; }
  .pa-plans a.pa-img { display: flex; align-items: center; background: #ffffff; border: 1px solid rgba(127, 127, 127, 0.3); border-radius: 6px; padding: 8px; aspect-ratio: 5 / 4; overflow: hidden; }
  .pa-plans img { width: 100%; height: 100%; object-fit: contain; margin: 0 !important; display: block; }
  .pa-plans figcaption { font-size: 0.88rem; line-height: 1.45; }
  @media (max-width: 620px) { .pa-plans { grid-template-columns: minmax(0, 1fr); } }
</style>

[ArchLang](https://archlang.uk) and PlanDL are both text languages for floor plans, written for AI agents to use. We wanted to know which one an agent finds easier to design a house in. So we gave Claude the same two briefs in each language, with nothing but what each project offers a newcomer, and let it work on its own.

We ran it twice. In the first round each brief went to Claude Sonnet 5.5 and Claude Opus 5.5, three times each: 12 runs in each language, 24 in all. Reading those plans by hand, we found flaws that PlanDL's checker had missed, and PlanDL gained checks for them. Then we gave Opus the same briefs again, 12 more runs with PlanDL as it now is. [Round two](#round-two) has those results; the rest of the page is about the first round, unless it says otherwise.

{{< review-sheet src="head-plandl-1.webp" alt="A one-storey house in PlanDL on a fenced plot: three bedrooms, the master with its own bathroom, a living room with a fireplace, a kitchen and a dining room; a terrace and a barbecue area behind it, a pool deck beyond, and a carport with two cars beside it" label="PlanDL · Opus · run 3 · 213 s · $0.99" src2="head-archlang-1.webp" alt2="A one-storey house in ArchLang, drawn with dimension strings: three bedrooms, the master with an en-suite and a walk-in wardrobe, a living room with a fireplace, a kitchen and a dining room; a pool, a terrace and a barbecue area in front, and a carport on four posts behind" label2="ArchLang · Opus · run 2 · 236 s · $1.27" caption="the one-storey house · first round · both checked clean" >}}
The same brief, written by Claude Opus 5.5 in each language. For each language we picked a run whose plan its own checker passed in full; [every plan](#every-plan) is further down.
{{< /review-sheet >}}

{{< review-sheet src="plandl-opus-a2-1.webp" alt="A two-storey house in PlanDL: the ground floor on its fenced plot with a pool deck, a terrace, a barbecue area and a carport with two cars, and the first floor with four bedrooms, an office and two bathrooms" label="PlanDL · Opus · run 1 · 234 s · $1.16" src2="head-archlang-2.webp" alt2="A two-storey house in ArchLang, one sheet per floor: the ground floor with a pool, a terrace, a barbecue area and two cars under a carport on six posts, and the first floor with four bedrooms, an office, two bathrooms and a linen room" label2="ArchLang · Opus · run 1 · 265 s · $1.50" caption="the two-storey house · first round" >}}
Four bedrooms and an office upstairs in both. ArchLang draws each floor on a sheet of its own, with dimension strings; PlanDL draws the floors side by side on the plot.
{{< /review-sheet >}}

## The verdict

**Both languages work.** All 36 runs ended with a house that meets the brief, checked by the language's own tools, and a 2D drawing of it. No run gave up or stalled, and none needed help.

- **With Sonnet, ArchLang was faster and cheaper:** 130 seconds and 36 cents on average, against 230 seconds and 58 cents in PlanDL. Sonnet thought for longer in PlanDL, writing more than twice as many tokens.
- **With Opus, they cost about the same in both rounds:** $1.21 in ArchLang and $1.15 in PlanDL in the first, $1.11 and $1.12 in the second. ArchLang was a little faster both times, by 25 seconds on average.
- **PlanDL took fewer steps.** Its runs took 13 turns on average, ArchLang's 18 with Sonnet and 25 with Opus; in the second round, 11 against 28. Opus checked a PlanDL plan 3 times on average in both rounds, and an ArchLang plan 10 or 11 times.
- **In the second round all six PlanDL plans ended clean**, with every one of its checks run, the new ones too. All six ArchLang plans ended with warnings that some rooms don't face the sun.
- **The drawings differ the most.** ArchLang draws a sheet for a builder: dimensions, a room schedule, a scale bar and a title block. PlanDL drew the whole plot: two cars in every carport, a fence with gates, a drive, trees.

<div class="review-stats">
  <div class="review-stat"><b>36</b><span>runs in two rounds, all of them finished with a plan that meets the brief</span></div>
  <div class="review-stat"><b>130 s</b><span>and $0.36: ArchLang with Sonnet, the fastest and cheapest</span></div>
  <div class="review-stat"><b>13</b><span>turns on average in PlanDL, against 18 to 25 in ArchLang</span></div>
  <div class="review-stat"><b>18 / 2</b><span>carports with two cars drawn in: PlanDL / ArchLang</span></div>
</div>

Three runs per model and brief are few. Treat differences of a few seconds or cents as noise. The larger ones, in time and cost with Sonnet and in turns with Opus, showed in nearly every run.

## The briefs

Every run got one of these, word for word:

1. A one-storey house with three bedrooms, one of them a master bedroom, and a fireplace, on a plot with a pool, a barbecue area, a terrace and a carport for two cars.
2. A two-storey house with four bedrooms and an office on the first floor, on a plot with the same: a pool, a barbecue area, a terrace and a carport for two cars.

The whole prompt was the same for both languages, apart from the language's name, the file's extension and one sentence on where to start. For PlanDL and the first brief it read:

```text
Design a house in PlanDL, a text language for floor plans. You have not used PlanDL before. PlanDL's documentation is at https://plandl.org. Its command-line tool runs with `npx -y plandl` (`npx -y plandl spec` prints the language), and its MCP server, https://plandl.com/mcp, is connected here.

The brief: A one-storey house with three bedrooms, one of them a master bedroom, and a fireplace, on a plot with a pool, a barbecue area, a terrace and a carport for two cars.

Write the plan in PlanDL and save it as plan.plandl in this folder. Check it with PlanDL's own tools and fix what they report. Then make a 2D drawing of the plan and save it in this folder as plan.png (or plan.svg if PNG is not possible). Work on your own: nobody will answer questions. When you are done, say in a few lines what the plan contains, how it meets the brief, and what the checks still report.
```

For ArchLang the second sentence and the file name were:

```text
ArchLang's documentation is at https://archlang.uk. Its command-line tool runs with `npx -y @chanmeng666/archlang` (`npx -y @chanmeng666/archlang context --for rules,start` prints where to start), and its MCP server, https://mcp.archlang.uk/mcp, is connected here.
…
Write the plan in ArchLang and save it as plan.arch in this folder.
```

Each "where to start" is the project's own: `plandl spec` is the first step in PlanDL's [llms.txt](https://plandl.org/llms.txt), and `context --for rules,start` the first in [ArchLang's](https://archlang.uk/llms.txt).

## What each run was given

- **Claude Code 2.1.346**, run headless (`claude -p`), with `claude-sonnet-5-5` or `claude-opus-5-5`.
- **A new, empty folder**, outside any project, with no CLAUDE.md, memory, skills or plugins of ours. A sandbox let its shell read only that folder, and reach the internet.
- **Four tools**: a shell, and reading, writing and editing files. Through the shell, `npx` fetched the language's command-line tool: [`plandl`](https://www.npmjs.com/package/plandl) 0.9.9 (PlanDL 1.0, a work in progress) or [`@chanmeng666/archlang`](https://www.npmjs.com/package/@chanmeng666/archlang) 1.74.1.
- **That language's hosted MCP server, and no other**: plandl.com/mcp, with tools to read the specification, check, render and save a plan; or mcp.archlang.uk/mcp, with tools to read the reference, compile, lint, validate, describe, fix and furnish one.
- **No skill.** Both languages publish one for agents, and neither was installed, so neither side had more than the other.
- **Limits** of 45 minutes and $15 a run. No run came near either.

The second round differed in two ways, both on PlanDL's side: see [round two](#round-two).

Eight runs went at a time, one of each language, model and brief. Three runs of the third round stopped early when our account hit its usage limit; we deleted them and ran them again from scratch.

## The numbers

For the first round, averages of three runs, with the lowest and the highest in brackets:

| Language | Model | Time | Turns | Output tokens | Cost | Check runs |
|---|---|---|---|---|---|---|
| ArchLang | Sonnet 5.5 | **130 s** (90–182) | 18 | 11,000 | **$0.36** (0.24–0.52) | 6.3 |
| PlanDL | Sonnet 5.5 | 230 s (166–301) | **13** | 29,000 | $0.58 (0.43–0.79) | 5.5 |
| ArchLang | Opus 5.5 | 225 s (129–269) | 25 | 20,000 | $1.21 (0.73–1.50) | 10.7 |
| PlanDL | Opus 5.5 | 250 s (196–313) | **13** | 27,000 | $1.15 (0.99–1.37) | **3.0** |

**Time** is wall-clock time from start to the final answer. **Turns**, **tokens** and **cost** are from Claude Code's result; cost is at list prices. Input tokens were almost all read from the prompt cache: about half a million a run in PlanDL, 0.6 million in ArchLang with Sonnet and 1.2 million with Opus. **Check runs** count calls to `plandl check` or `check_plan` in PlanDL, and to `validate` or `lint` in ArchLang, from the shell or the MCP server.

Every run:

| Run | Time | Turns | Output tokens | Cost | Check runs | Checks at the end |
|---|---|---|---|---|---|---|
| ArchLang · Sonnet · 1-storey · 1 | 90 s | 20 | 6,301 | $0.24 | 6 | clean |
| ArchLang · Sonnet · 1-storey · 2 | 104 s | 13 | 7,778 | $0.28 | 4 | clean |
| ArchLang · Sonnet · 1-storey · 3 | 182 s | 22 | 16,760 | $0.52 | 6 | 2 warnings |
| ArchLang · Sonnet · 2-storey · 1 | 92 s | 19 | 9,450 | $0.30 | 10 | clean |
| ArchLang · Sonnet · 2-storey · 2 | 171 s | 19 | 15,339 | $0.44 | 3 | 6 warnings |
| ArchLang · Sonnet · 2-storey · 3 | 139 s | 17 | 11,473 | $0.35 | 9 | clean |
| ArchLang · Opus · 1-storey · 1 | 218 s | 31 | 19,745 | $1.29 | 18 | clean |
| ArchLang · Opus · 1-storey · 2 | 236 s | 21 | 19,911 | $1.27 | 10 | clean |
| ArchLang · Opus · 1-storey · 3 | 129 s | 13 | 8,907 | $0.73 | 4 | 3 warnings |
| ArchLang · Opus · 2-storey · 1 | 265 s | 27 | 25,288 | $1.50 | 10 | 2 warnings |
| ArchLang · Opus · 2-storey · 2 | 269 s | 31 | 23,041 | $1.27 | 12 | 2 warnings |
| ArchLang · Opus · 2-storey · 3 | 231 s | 28 | 21,212 | $1.18 | 10 | 2 warnings |
| PlanDL · Sonnet · 1-storey · 1 | 173 s | 11 | 21,855 | $0.46 | 4 | clean |
| PlanDL · Sonnet · 1-storey · 2 | 177 s | 12 | 22,310 | $0.47 | 4 | clean |
| PlanDL · Sonnet · 1-storey · 3 | 166 s | 11 | 20,248 | $0.43 | 5 | 1 warning |
| PlanDL · Sonnet · 2-storey · 1 | 293 s | 13 | 37,539 | $0.70 | 6 | 1 warning |
| PlanDL · Sonnet · 2-storey · 2 | 269 s | 10 | 34,253 | $0.63 | 3 | clean |
| PlanDL · Sonnet · 2-storey · 3 | 301 s | 21 | 39,210 | $0.79 | 11 | clean |
| PlanDL · Opus · 1-storey · 1 | 196 s | 11 | 21,480 | $1.00 | 2 | clean |
| PlanDL · Opus · 1-storey · 2 | 235 s | 12 | 25,608 | $1.05 | 3 | clean |
| PlanDL · Opus · 1-storey · 3 | 213 s | 12 | 23,445 | $0.99 | 3 | clean |
| PlanDL · Opus · 2-storey · 1 | 234 s | 12 | 26,080 | $1.16 | 2 | clean |
| PlanDL · Opus · 2-storey · 2 | 313 s | 15 | 34,460 | $1.37 | 4 | clean |
| PlanDL · Opus · 2-storey · 3 | 307 s | 14 | 33,543 | $1.34 | 4 | clean |

**Checks at the end** is what each language's own checker says about the final plan, run again by us at its strictest: `plandl check`, and `archlang validate --strict`. All 24 plans are valid; the warnings are advice.

## Did they meet the brief?

We read every plan and its drawing. All 24 have every room the brief asks for: three bedrooms with a master bedroom and a fireplace in the one-storey house, and four bedrooms with an office upstairs in the two-storey one, with a stair between the floors. All have a pool, a barbecue, a terrace and a carport marked for two cars. Every room has a door, and every house a front door.

Where they differ:

- **The carport.** PlanDL has a carport and a car, so all 12 PlanDL carports have two cars parked in them. ArchLang has a garage and a car but no carport, so its runs drew one as a paved area labelled "Carport (2 cars)". Seven of the twelve put posts at its corners, and two parked cars in it.
- **The plot.** All 12 PlanDL runs fenced the plot, with a gate for the drive and one for the path to the front door, and most planted trees. ArchLang has lot boundaries, gardens and fences too; its runs drew a boundary in 11 plans out of 12, a fence in three, and no gates.
- **The master bedroom.** In five of the six one-storey plans in each language it has its own bathroom. Two PlanDL plans got it wrong in other ways: one master bedroom is no bigger than the second bedroom, and another is 38 m², as big as the living room.
- **Small rooms.** One PlanDL plan has a 7.8 m² fourth bedroom and a 6.5 m² office; another has five rooms upstairs of 9.9 m² each.

## What the checkers said

**PlanDL** 0.9.9 ended clean in 10 runs; its checker as it is now passes only one of the 12 ([see below](#first-round-rechecked)). The other two have one warning each, the same one: halls and stairs take 21% and 31% of the floor, where most homes need 10 to 15%. The models kept them and said why.

**ArchLang** ended clean in 6 runs. Five of the other six warn only that some rooms' windows don't face the sun, `W_ROOM_NOT_EQUATOR_FACING`: PlanDL doesn't check that at all. One also has a route through the house that is longer than it needs to be.

ArchLang is also open about what it could not check. In 9 of its 12 plans, `lint` reports that it ran its door, circulation or privacy checks only in part, because the plan didn't say which door is the main entrance, or which way is north. Its "no warnings" in those plans means less than it does in the other three. PlanDL has no such report: it takes the door to `OUTSIDE` as the way in.

So the two counts of clean plans don't compare. In 5 of ArchLang's 6 clean plans its orientation checks never ran, because the plan named no street and no hemisphere, and in the same five its circulation and privacy checks ran only in part. Every warning ArchLang gave came from a plan that described its site: the more a plan said, the more ArchLang could check. Its 6 of 12 and PlanDL's 10 of 12 measure different things.

Neither means the house is good. Looked at by hand, most plans in both languages have flaws no check flagged: bedrooms reached only through the living room, a main bedroom smaller than another, nowhere indoors to eat, one bathroom for four bedrooms and an office.

## Where ArchLang did better

- **Sonnet was faster and cheaper in it.** On average it took 100 seconds and 22 cents less than in PlanDL, and four of its six ArchLang runs were faster than any of its PlanDL runs.
- **The drawings are ready for a builder.** ArchLang's sheets have dimension strings, a room schedule with areas, a legend, a scale bar, a north arrow and a title block, one sheet per storey. Its `finish` command adds these, and furnishes empty rooms; four of the six Opus runs used it. PlanDL draws a plan to read, with grid distances and room areas, and nothing for a contractor.
- **It checks orientation**, and says which checks it skipped and why.
- **It has more tools for a plan.** `describe` lists every room with its neighbours, `score` measures a plan against a brief, and `fix` and `repair` change the source for you. Four runs used `describe`, one `score`.

## Where PlanDL did better

- **Fewer steps.** Both models read PlanDL's specification, wrote the whole plan in one go, then checked it, fixed what the check found and drew it: 13 turns on average. In ArchLang, Opus took 25, and checked nearly twice as often as Sonnet did.
- **Fewer checks with Opus:** 3 on average, against 11. In the first Opus run, for example, the first check found eight warnings, among them two sliding doors that ran into each other, and one round of fixes cleared them all.
- **The plot is drawn as well as the house:** a carport with two cars in it, a fence with gates, a drive, a pool with steps, sun loungers and trees. They are all part of the language, so `check` looks at them too.

## Round two: Opus, after PlanDL's new checks {#round-two}

Read by hand, most of the first round's plans had flaws that no check flagged. Between the rounds PlanDL gained checks for them:

- **Routes from the front door:** bedrooms, bathrooms or the office reached only through the living room, rooms reached only from outside, a kitchen or living room further in than the bedrooms, and corridors that run on past their last door.
- **The home as a whole:** somewhere indoors to eat, and enough bathrooms for the bedrooms.
- **The garden:** paving round the pool, a barbecue too near the house, a carport with no way into the house.
- **Bathrooms upstairs** with no wet room under them.
- **Advice**, a new level below a warning, for rules of thumb that `--strict` ignores, such as a bedroom too small for its bed.
- **A coverage line**, as ArchLang's `lint` has: `check` now says which families of checks ran.

PlanDL's main specification, the text a newcomer reads first, changed too: it no longer lists the warnings by name. It states each rule, and every warning says what to change; the list itself is a section of its own, `plandl spec checks`.

Then we gave Opus the two briefs again, three runs each in each language, in the same way as before. Two things changed on PlanDL's side:

- **Its command-line tool was PlanDL's main branch** at commit `4e00986`, since npm's `plandl` 0.9.9 didn't have the new checks yet. We built it, and `npx -y plandl` ran that build. It has since been released, unchanged but for its version number, as `plandl` 0.9.10.
- **No MCP server.** plandl.com's was still running the older checker and specification, so we left it out, and its sentence in the prompt. In the first round the Opus runs had used it only to read the specification, which the command-line tool prints too.

ArchLang was as before: version 1.74.1, with its MCP server. Four runs of the third set stopped early when our account hit its usage limit; we deleted them and ran them again from scratch.

| Language | Model | Time | Turns | Output tokens | Cost | Check runs | Checks at the end |
|---|---|---|---|---|---|---|---|
| ArchLang | Opus 5.5 | **222 s** (176–279) | 28 | 18,000 | **$1.11** (0.91–1.26) | 9.7 | warnings in 6 of 6 |
| PlanDL | Opus 5.5 | 246 s (204–334) | **11** | 27,000 | $1.12 (0.92–1.42) | **3.2** | clean in 6 of 6 |

Every run:

| Run | Time | Turns | Output tokens | Cost | Check runs | Checks at the end |
|---|---|---|---|---|---|---|
| ArchLang · Opus · 1-storey · 1 | 265 s | 32 | 20,803 | $1.07 | 12 | 3 warnings |
| ArchLang · Opus · 1-storey · 2 | 197 s | 24 | 15,669 | $0.91 | 10 | 3 warnings |
| ArchLang · Opus · 1-storey · 3 | 279 s | 32 | 19,122 | $1.26 | 10 | 3 warnings |
| ArchLang · Opus · 2-storey · 1 | 179 s | 27 | 16,915 | $1.18 | 8 | 2 warnings |
| ArchLang · Opus · 2-storey · 2 | 236 s | 28 | 22,171 | $1.19 | 10 | 1 warning |
| ArchLang · Opus · 2-storey · 3 | 176 s | 24 | 15,743 | $1.05 | 8 | 2 warnings |
| PlanDL · Opus · 1-storey · 1 | 209 s | 12 | 22,568 | $0.99 | 3 | clean |
| PlanDL · Opus · 1-storey · 2 | 204 s | 9 | 22,354 | $0.92 | 3 | clean |
| PlanDL · Opus · 1-storey · 3 | 225 s | 11 | 24,626 | $1.05 | 3 | clean |
| PlanDL · Opus · 2-storey · 1 | 284 s | 12 | 31,177 | $1.32 | 3 | clean |
| PlanDL · Opus · 2-storey · 2 | 334 s | 11 | 36,820 | $1.42 | 4 | clean |
| PlanDL · Opus · 2-storey · 3 | 223 s | 9 | 24,431 | $1.00 | 3 | clean |

**PlanDL** ended clean in all six runs, with every family of its checks run and no advice. The new checks did find things on the way: a corridor that ran on past its last door in three runs, and a bathroom upstairs over no wet room in two, and Opus fixed each before it finished. No run read the list of checks.

**ArchLang** ended with the same warning in all six, `W_ROOM_NOT_EQUATOR_FACING`: one to three rooms whose windows don't face the sun. This time every ArchLang plan said where the street is and which way is north, so its orientation checks ran in all six. Its `lint` left out only its entrance checks on the upper floors, which have no door to the outside.

The plans meet the brief in both languages, as in the first round. All six PlanDL carports have two cars parked in them; ArchLang's are paved areas labelled "Carport (2 cars)", five of them with posts, none with cars. The two-storey houses still have flaws no check flags: in all three PlanDL plans and one ArchLang plan the main bedroom has no bathroom of its own, though the brief didn't ask for one.

Two cautions. PlanDL's new checks were written after we had read plans for these very briefs, so its clean results here may flatter it; other houses would test the checks more fairly. And the two checkers still don't check the same things: ArchLang checks which way rooms face, and PlanDL doesn't.

### The first round's plans under the new checks {#first-round-rechecked}

We checked the 12 PlanDL plans of the first round again with the new checker. Only one is still clean:

| Plan | PlanDL 0.9.9 | PlanDL 0.9.10 |
|---|---|---|
| Opus · 1-storey · 1 | clean | 1 warning: a corridor runs on past its last door |
| Opus · 1-storey · 2 | clean | clean |
| Opus · 1-storey · 3 | clean | 3 warnings: the kitchen is further in than a bedroom, a hall runs on past its last door, no way from the carport into the house |
| Opus · 2-storey · 1 | clean | 1 warning: too little paving round the pool |
| Opus · 2-storey · 2 | clean | 3 warnings: too little paving round the pool, one bathroom for four bedrooms, a corridor runs on past its last door |
| Opus · 2-storey · 3 | clean | 1 warning: the barbecue 2.6 m from the house |
| Sonnet · 1-storey · 1 | clean | 3 warnings: nowhere indoors to eat, too little paving round the pool, the barbecue near the house; advice: two bedrooms small for their beds |
| Sonnet · 1-storey · 2 | clean | 3 warnings: nowhere indoors to eat, too little paving round the pool, the kitchen further in than a bedroom; advice: a bedroom reached through the living room |
| Sonnet · 1-storey · 3 | 1 warning | 3 warnings: too much hall, nowhere indoors to eat, the barbecue near the house |
| Sonnet · 2-storey · 1 | 1 warning | 4 warnings: too much hall, a corridor runs on past its last door, one bathroom for four bedrooms, too little paving round the pool; advice: four bedrooms small for their beds |
| Sonnet · 2-storey · 2 | clean | 4 warnings: no way from the carport into the house, one bathroom for four bedrooms, too little paving round the pool, a utility room reached only from outside |
| Sonnet · 2-storey · 3 | clean | 4 warnings: the barbecue near the house, a corridor runs on past its last door, one bathroom for four bedrooms, too little paving round the pool; advice: two bedrooms small for their beds, bedrooms reached through the living room |

## Every plan

Click a drawing to see it larger. Each is the drawing the run made, cut to the drawing's edges. ArchLang's two-storey runs wrote one sheet for each floor, and some saved only the ground floor's, so we drew both floors of those six plans again from their source with ArchLang's own compiler, and set them side by side. The source of each plan is under its caption, and each PlanDL plan also opens in the [plandl.com](https://plandl.com/) editor, where you can look at it and change it.

### Round one: one storey

<div class="pa-plans">
  <figure><a class="pa-img" href="plandl-sonnet-a1-1.webp"><img src="plandl-sonnet-a1-1.webp" alt="PlanDL, Sonnet, one-storey house, run 1" loading="lazy"></a><figcaption><b>PlanDL · Sonnet · 1</b> · 173 s · $0.46 · clean<br>The master bedroom has its own bathroom. The barbecue and the table stand on the terrace. <a href="plandl-sonnet-a1-1.plandl.txt">Source</a> · <a href="https://plandl.com/edit#A6qoBMj3ztBjirCt4ApGaUaLmyg5MMmpxPr1sBH7MRYo">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-sonnet-a1-1.webp"><img src="archlang-sonnet-a1-1.webp" alt="ArchLang, Sonnet, one-storey house, run 1" loading="lazy"></a><figcaption><b>ArchLang · Sonnet · 1</b> · 90 s · $0.24 · clean<br>No plot boundary; the carport is a paved area. One bathroom for all three bedrooms. <a href="archlang-sonnet-a1-1.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="plandl-sonnet-a1-2.webp"><img src="plandl-sonnet-a1-2.webp" alt="PlanDL, Sonnet, one-storey house, run 2" loading="lazy"></a><figcaption><b>PlanDL · Sonnet · 2</b> · 177 s · $0.47 · clean<br>The "master" bedroom is no bigger than bedroom 2, and bedroom 3 opens off the living room. <a href="plandl-sonnet-a1-2.plandl.txt">Source</a> · <a href="https://plandl.com/edit#BL4ow5G5qrMCshHTSPqug8jLtqu4vnJiLYDQfdtszjoN">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-sonnet-a1-2.webp"><img src="archlang-sonnet-a1-2.webp" alt="ArchLang, Sonnet, one-storey house, run 2" loading="lazy"></a><figcaption><b>ArchLang · Sonnet · 2</b> · 104 s · $0.28 · clean<br>A master bedroom with its own bathroom, and a fireplace in the living room. <a href="archlang-sonnet-a1-2.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="plandl-sonnet-a1-3.webp"><img src="plandl-sonnet-a1-3.webp" alt="PlanDL, Sonnet, one-storey house, run 3" loading="lazy"></a><figcaption><b>PlanDL · Sonnet · 3</b> · 166 s · $0.43 · 1 warning<br>The barbecue stands on a terrace of 162 m² round the pool. <a href="plandl-sonnet-a1-3.plandl.txt">Source</a> · <a href="https://plandl.com/edit#9DVoP12fryQNaeV97E9o3N41kjGbxq3yjRqPustt5WWL">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-sonnet-a1-3.webp"><img src="archlang-sonnet-a1-3.webp" alt="ArchLang, Sonnet, one-storey house, run 3" loading="lazy"></a><figcaption><b>ArchLang · Sonnet · 3</b> · 182 s · $0.52 · 2 warnings<br>The carport and the drive are one long paved strip. <a href="archlang-sonnet-a1-3.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="plandl-opus-a1-1.webp"><img src="plandl-opus-a1-1.webp" alt="PlanDL, Opus, one-storey house, run 1" loading="lazy"></a><figcaption><b>PlanDL · Opus · 1</b> · 196 s · $1.00 · clean<br>The master bedroom is 38 m², as big as the living room. <a href="plandl-opus-a1-1.plandl.txt">Source</a> · <a href="https://plandl.com/edit#5h9ZH27t8MD4uyg6Y6Ns9cJZTdzYyRgHmKewnaYUazWZ">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-opus-a1-1.webp"><img src="archlang-opus-a1-1.webp" alt="ArchLang, Opus, one-storey house, run 1" loading="lazy"></a><figcaption><b>ArchLang · Opus · 1</b> · 218 s · $1.29 · clean<br>A master suite with a walk-in wardrobe; a carport on four posts. <code>finish</code> added the sheet. <a href="archlang-opus-a1-1.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="plandl-opus-a1-2.webp"><img src="plandl-opus-a1-2.webp" alt="PlanDL, Opus, one-storey house, run 2" loading="lazy"></a><figcaption><b>PlanDL · Opus · 2</b> · 235 s · $1.05 · clean<br>A covered terrace, with the barbecue area beside it and a pool deck beyond. <a href="plandl-opus-a1-2.plandl.txt">Source</a> · <a href="https://plandl.com/edit#5sViKNaUqsr8DoMiVbyuMFyTz5jV32q8JNEdqhats4j8">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-opus-a1-2.webp"><img src="archlang-opus-a1-2.webp" alt="ArchLang, Opus, one-storey house, run 2" loading="lazy"></a><figcaption><b>ArchLang · Opus · 2</b> · 236 s · $1.27 · clean<br>One of the three ArchLang plans whose checks all ran in full. A carport on four posts by the entry. <a href="archlang-opus-a1-2.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="plandl-opus-a1-3.webp"><img src="plandl-opus-a1-3.webp" alt="PlanDL, Opus, one-storey house, run 3" loading="lazy"></a><figcaption><b>PlanDL · Opus · 3</b> · 213 s · $0.99 · clean<br>The master bedroom, the living room and the dining room all open onto the terrace. <a href="plandl-opus-a1-3.plandl.txt">Source</a> · <a href="https://plandl.com/edit#51dAmUyprE6Qo3AUvVCUMB2msboBAV1FAUmQejwZN1CG">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-opus-a1-3.webp"><img src="archlang-opus-a1-3.webp" alt="ArchLang, Opus, one-storey house, run 3" loading="lazy"></a><figcaption><b>ArchLang · Opus · 3</b> · 129 s · $0.73 · 3 warnings<br>The fastest Opus run. The front door opens into a utility room. <a href="archlang-opus-a1-3.arch.txt">Source</a></figcaption></figure>
</div>

### Round one: two storeys

<div class="pa-plans">
  <figure><a class="pa-img" href="plandl-sonnet-a2-1.webp"><img src="plandl-sonnet-a2-1.webp" alt="PlanDL, Sonnet, two-storey house, run 1" loading="lazy"></a><figcaption><b>PlanDL · Sonnet · 1</b> · 293 s · $0.70 · 1 warning<br>The stair sticks out of the side of the house, and every room upstairs is 9.9 m². <a href="plandl-sonnet-a2-1.plandl.txt">Source</a> · <a href="https://plandl.com/edit#D8DKjheEeBvwx9RUJqozBbPHBE9BCRGXh5ZNZAiHBuwA">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-sonnet-a2-1.webp"><img src="archlang-sonnet-a2-1.webp" alt="ArchLang, Sonnet, two-storey house, run 1" loading="lazy"></a><figcaption><b>ArchLang · Sonnet · 1</b> · 92 s · $0.30 · clean<br>The dining room can only be reached through the living room, and the stair is short for its storey, as the model said itself. <a href="archlang-sonnet-a2-1.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="plandl-sonnet-a2-2.webp"><img src="plandl-sonnet-a2-2.webp" alt="PlanDL, Sonnet, two-storey house, run 2" loading="lazy"></a><figcaption><b>PlanDL · Sonnet · 2</b> · 269 s · $0.63 · clean<br>A barbecue terrace on the side of the house, and every room upstairs off one landing. <a href="plandl-sonnet-a2-2.plandl.txt">Source</a> · <a href="https://plandl.com/edit#FCBmH6zwo1xpbb6ZFvseYH62uLtzmGWgokBXxfa88k6W">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-sonnet-a2-2.webp"><img src="archlang-sonnet-a2-2.webp" alt="ArchLang, Sonnet, two-storey house, run 2" loading="lazy"></a><figcaption><b>ArchLang · Sonnet · 2</b> · 171 s · $0.44 · 6 warnings<br>Its "en-suite WC" opens off the landing, not off a bedroom. <a href="archlang-sonnet-a2-2.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="plandl-sonnet-a2-3.webp"><img src="plandl-sonnet-a2-3.webp" alt="PlanDL, Sonnet, two-storey house, run 3" loading="lazy"></a><figcaption><b>PlanDL · Sonnet · 3</b> · 301 s · $0.79 · clean<br>Bedroom 4 is 7.8 m², and the office 6.5 m². <a href="plandl-sonnet-a2-3.plandl.txt">Source</a> · <a href="https://plandl.com/edit#DcwNmEe6aCmun6ABs1JFijt2DZQoSAHbWnhCjh5QK2DX">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-sonnet-a2-3.webp"><img src="archlang-sonnet-a2-3.webp" alt="ArchLang, Sonnet, two-storey house, run 3" loading="lazy"></a><figcaption><b>ArchLang · Sonnet · 3</b> · 139 s · $0.35 · clean<br>A carport on five posts; a stair hall of its own. <a href="archlang-sonnet-a2-3.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="plandl-opus-a2-1.webp"><img src="plandl-opus-a2-1.webp" alt="PlanDL, Opus, two-storey house, run 1" loading="lazy"></a><figcaption><b>PlanDL · Opus · 1</b> · 234 s · $1.16 · clean<br>The main bedroom has its own bathroom; the utility room opens into the carport. <a href="plandl-opus-a2-1.plandl.txt">Source</a> · <a href="https://plandl.com/edit#DLwE8DxoZL8REvBs6skMEDQFj66EMJp4b37ZDXcPgF9H">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-opus-a2-1.webp"><img src="archlang-opus-a2-1.webp" alt="ArchLang, Opus, two-storey house, run 1" loading="lazy"></a><figcaption><b>ArchLang · Opus · 1</b> · 265 s · $1.50 · 2 warnings<br>Two cars under a carport on six posts. Bedroom 1 has a bathroom and a dressing room. <a href="archlang-opus-a2-1.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="plandl-opus-a2-2.webp"><img src="plandl-opus-a2-2.webp" alt="PlanDL, Opus, two-storey house, run 2" loading="lazy"></a><figcaption><b>PlanDL · Opus · 2</b> · 313 s · $1.37 · clean<br>A shower room downstairs and one bathroom for the four bedrooms. <a href="plandl-opus-a2-2.plandl.txt">Source</a> · <a href="https://plandl.com/edit#5zn3qv42gh4sd7XMWDD2AKDgZ7t6C33UvDJhQqB4z1RL">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-opus-a2-2.webp"><img src="archlang-opus-a2-2.webp" alt="ArchLang, Opus, two-storey house, run 2" loading="lazy"></a><figcaption><b>ArchLang · Opus · 2</b> · 269 s · $1.27 · 2 warnings<br>Two cars in the carport. North is at the bottom of the sheet. <a href="archlang-opus-a2-2.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="plandl-opus-a2-3.webp"><img src="plandl-opus-a2-3.webp" alt="PlanDL, Opus, two-storey house, run 3" loading="lazy"></a><figcaption><b>PlanDL · Opus · 3</b> · 307 s · $1.34 · clean<br>A covered terrace, a pantry, and the main bedroom with its own bathroom. <a href="plandl-opus-a2-3.plandl.txt">Source</a> · <a href="https://plandl.com/edit#F9L7SCa3WXLnGf8Tk9BAewbPukNNp5LW8eqZQrEew5ta">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="archlang-opus-a2-3.webp"><img src="archlang-opus-a2-3.webp" alt="ArchLang, Opus, two-storey house, run 3" loading="lazy"></a><figcaption><b>ArchLang · Opus · 3</b> · 231 s · $1.18 · 2 warnings<br>A carport on six posts, a lawn, and a pool deck south of the house. <a href="archlang-opus-a2-3.arch.txt">Source</a></figcaption></figure>
</div>

### Round two: one storey

<div class="pa-plans">
  <figure><a class="pa-img" href="r2-plandl-opus-a1-1.webp"><img src="r2-plandl-opus-a1-1.webp" alt="PlanDL, Opus, second round, one-storey house, run 1" loading="lazy"></a><figcaption><b>PlanDL · Opus · 1</b> · 209 s · $0.99 · clean<br>Living and dining share one room, with the fireplace; the kitchen opens off it. <a href="r2-plandl-opus-a1-1.plandl.txt">Source</a> · <a href="https://plandl.com/edit#2okJ2AASAomiRWFTBW5nTiE7w2M4aw1pEXxQkfFNorJc">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="r2-archlang-opus-a1-1.webp"><img src="r2-archlang-opus-a1-1.webp" alt="ArchLang, Opus, second round, one-storey house, run 1" loading="lazy"></a><figcaption><b>ArchLang · Opus · 1</b> · 265 s · $1.07 · 3 warnings<br>Living, dining and kitchen in one long room; a carport on four posts. <a href="r2-archlang-opus-a1-1.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="r2-plandl-opus-a1-2.webp"><img src="r2-plandl-opus-a1-2.webp" alt="PlanDL, Opus, second round, one-storey house, run 2" loading="lazy"></a><figcaption><b>PlanDL · Opus · 2</b> · 204 s · $0.92 · clean<br>A 30 m² master bedroom with its own bathroom, and a dining room of its own. <a href="r2-plandl-opus-a1-2.plandl.txt">Source</a> · <a href="https://plandl.com/edit#8dpyQEWgJsnEJNLPjJbHiMgM9Zt6JpGm8T6upP5jJcD6">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="r2-archlang-opus-a1-2.webp"><img src="r2-archlang-opus-a1-2.webp" alt="ArchLang, Opus, second round, one-storey house, run 2" loading="lazy"></a><figcaption><b>ArchLang · Opus · 2</b> · 197 s · $0.91 · 3 warnings<br>The only one of the six ArchLang plans with a fence round the plot. <a href="r2-archlang-opus-a1-2.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="r2-plandl-opus-a1-3.webp"><img src="r2-plandl-opus-a1-3.webp" alt="PlanDL, Opus, second round, one-storey house, run 3" loading="lazy"></a><figcaption><b>PlanDL · Opus · 3</b> · 225 s · $1.05 · clean<br>A utility room beside the kitchen; the pool deck, the barbecue area and the terrace behind the house. <a href="r2-plandl-opus-a1-3.plandl.txt">Source</a> · <a href="https://plandl.com/edit#9S7pwBW7HgaQVKqAtq4SAm4ZwGvc15pQBCncoFgWSvX9">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="r2-archlang-opus-a1-3.webp"><img src="r2-archlang-opus-a1-3.webp" alt="ArchLang, Opus, second round, one-storey house, run 3" loading="lazy"></a><figcaption><b>ArchLang · Opus · 3</b> · 279 s · $1.26 · 3 warnings<br>The carport is a paved area with no posts. <a href="r2-archlang-opus-a1-3.arch.txt">Source</a></figcaption></figure>
</div>

### Round two: two storeys

<div class="pa-plans">
  <figure><a class="pa-img" href="r2-plandl-opus-a2-1.webp"><img src="r2-plandl-opus-a2-1.webp" alt="PlanDL, Opus, second round, two-storey house, run 1" loading="lazy"></a><figcaption><b>PlanDL · Opus · 1</b> · 284 s · $1.32 · clean<br>The main bedroom has no bathroom of its own: a bathroom and a shower room serve the floor. An 8 m² office. <a href="r2-plandl-opus-a2-1.plandl.txt">Source</a> · <a href="https://plandl.com/edit#GsgoJHBHmzd9NbjxZLJYGBvMzEuhE6NXWEKCpAGtLz8W">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="r2-archlang-opus-a2-1.webp"><img src="r2-archlang-opus-a2-1.webp" alt="ArchLang, Opus, second round, two-storey house, run 1" loading="lazy"></a><figcaption><b>ArchLang · Opus · 1</b> · 179 s · $1.18 · 2 warnings<br>One bathroom upstairs for four bedrooms and the office; a family room and a pantry downstairs. <a href="r2-archlang-opus-a2-1.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="r2-plandl-opus-a2-2.webp"><img src="r2-plandl-opus-a2-2.webp" alt="PlanDL, Opus, second round, two-storey house, run 2" loading="lazy"></a><figcaption><b>PlanDL · Opus · 2</b> · 334 s · $1.42 · clean<br>A snug and a shower room downstairs; a bathroom and a shower room for the four bedrooms upstairs. <a href="r2-plandl-opus-a2-2.plandl.txt">Source</a> · <a href="https://plandl.com/edit#qY1M3aTGu11NE6zd4qUJwoSQCjVPnQZYJmWgNt8EyeL">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="r2-archlang-opus-a2-2.webp"><img src="r2-archlang-opus-a2-2.webp" alt="ArchLang, Opus, second round, two-storey house, run 2" loading="lazy"></a><figcaption><b>ArchLang · Opus · 2</b> · 236 s · $1.19 · 1 warning<br>A boot room, a store and a WC by the entry, and a linen room upstairs. <a href="r2-archlang-opus-a2-2.arch.txt">Source</a></figcaption></figure>
  <figure><a class="pa-img" href="r2-plandl-opus-a2-3.webp"><img src="r2-plandl-opus-a2-3.webp" alt="PlanDL, Opus, second round, two-storey house, run 3" loading="lazy"></a><figcaption><b>PlanDL · Opus · 3</b> · 223 s · $1.00 · clean<br>The main bedroom is no bigger than bedroom 2, and has no bathroom of its own. <a href="r2-plandl-opus-a2-3.plandl.txt">Source</a> · <a href="https://plandl.com/edit#GX5NWfDJSvuicEsAs3ARS5LeMGm8Xwnab9NyeNyjK8hR">Open in the editor</a></figcaption></figure>
  <figure><a class="pa-img" href="r2-archlang-opus-a2-3.webp"><img src="r2-archlang-opus-a2-3.webp" alt="ArchLang, Opus, second round, two-storey house, run 3" loading="lazy"></a><figcaption><b>ArchLang · Opus · 3</b> · 176 s · $1.05 · 2 warnings<br>A 10 m long entry hall; the master bedroom has an en-suite 1.6 m wide. <a href="r2-archlang-opus-a2-3.arch.txt">Source</a></figcaption></figure>
</div>

## How far to trust this

- **We make PlanDL.** The test was designed, run and judged by PlanDL's maintainer, with Claude Opus 5.5, which is also one of the two models tested, as the agent that did the work and drafted this page. We tried to give both languages the same footing, and we report where ArchLang did better, but read it with that in mind.
- **Two briefs, two models, three runs each**, and three more with Opus. Other houses, other models, or ten runs each could move the numbers. Claude models may also know one language better than the other from their training.
- **"Meets the brief" is our reading.** We looked at each plan and its source. Each language's own checker judged its own plans, and the two check different things, so their warnings can't be compared one for one.
- **The prompts differ in one sentence**, the one each project gives as its first step. A skill, which both offer, might have changed either side's results.
- **Both languages change fast.** The first round was PlanDL 0.9.9 and ArchLang 1.74.1, with both hosted MCP servers as they were on 18 December 2026. The second was PlanDL's main branch at `4e00986`, the same checker as 0.9.10, without its MCP server, and ArchLang 1.74.1 with its MCP server, on the same day.
- **PlanDL's new checks came from these plans.** We wrote them after reading the first round's houses, so the second round tests them on the briefs they were made for.

For how the two languages differ in design, see [PlanDL and ArchLang](../../docs/comparison/).
