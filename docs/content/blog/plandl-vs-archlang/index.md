---
title: "PlanDL or ArchLang: one house, designed by Claude in each"
seoTitle: "One brief, two languages: PlanDL and ArchLang"
description: "Claude Opus 5.5 designed the same two-storey house in PlanDL and in ArchLang, before PlanDL moved to JSON. Both met the brief and checked clean."
linkTitle: PlanDL and ArchLang compared
date: 2026-12-18T22:00:00+05:00
topic: Review
plate: plate.png
teaser: "One brief, one model, two languages. Claude Opus 5.5 designed a 10 × 10 m two-storey house in PlanDL and in ArchLang, on its own, and both houses met the brief. We look at both in 3D and hold them up to house-design advice."
sidebar:
  hide: true
images: ["/og/blog/plandl-vs-archlang.png"]
imageAlt: "The same two-storey house brief designed by Claude Opus 5.5 twice: on the left the upper floor of the PlanDL house, with the master bedroom, walk-in closet, en-suite and two bedrooms; on the right the ArchLang house as a 3D model, its upper floor lifted off the ground floor"
---

{{< review-style >}}

<style>
  .pa-sheet { background: #ffffff; border: 1px solid rgba(127, 127, 127, 0.3); border-radius: 6px; padding: 12px; margin: 1.5rem 0; }
  .pa-sheet img { width: 100%; height: auto; margin: 0 !important; display: block; }
  .pa-sheet figcaption, .pa-caption { font-size: 0.85rem; line-height: 1.45; color: #485466; margin-top: 0.6rem; }
  .pa-3d { width: 100%; height: 780px; border: 1px solid rgba(127, 127, 127, 0.3); border-radius: 6px; background: #f7f5f0; display: block; margin: 1.5rem 0 0; }
  .pa-table { width: 100%; font-size: 0.92rem; }
  .pa-table td, .pa-table th { vertical-align: top; }
  .pa-good { color: #1f7a3a; font-weight: 600; }
  .pa-bad { color: #b3261e; font-weight: 600; }
</style>

[ArchLang](https://archlang.uk) and PlanDL are both text languages for floor plans, written for AI agents to use. We wanted to see what an agent builds in each when it is given the same house to design and nothing but what each project offers a newcomer. So we gave Claude Opus 5.5 one brief, once in each language, and let it work on its own. For what each language can do, feature by feature, see [PlanDL and ArchLang compared](../../docs/comparison/).

## The brief

Both runs got this, word for word:

> A two-storey house, 10 × 10 m outside, with outer walls 400 mm thick. It has a master bedroom with a walk-in closet and an en-suite bathroom, two other bedrooms, an office, and a utility room of 5 m² with a window. No bed has its head against a window.

It is a small house with a lot asked of it. Taking off 400 mm walls leaves 9.2 × 9.2 m inside, about 85 m² a floor before any inner wall, for three bedrooms, two bathrooms, a walk-in closet, an office, a utility room, a kitchen, a living room and a stair. The last line rules out the commonest bedroom slip: a bed with a window behind its headboard.

Around the brief, each run got the same short prompt, with only the language's name and where to find it changed:

<details>
<summary>The full prompt</summary>

> Design a house in PlanDL, a text language for floor plans. You have not used PlanDL before. PlanDL's documentation is at https://plandl.org. Its command-line tool runs with `npx -y plandl` (`npx -y plandl spec` prints the language).
>
> The brief: *(as above)*
>
> Write the plan in PlanDL and save it as plan.plandl in this folder. Check it with PlanDL's own tools and fix what they report. Then make a 2D drawing of the plan and save it in this folder as plan.png (or plan.svg if PNG is not possible). Work on your own: nobody will answer questions. When you are done, say in a few lines what the plan contains, how it meets the brief, and what the checks still report.

For ArchLang the second and third sentences were: "ArchLang's documentation is at https://archlang.uk. Its command-line tool runs with `npx -y @chanmeng666/archlang` (`npx -y @chanmeng666/archlang context --for rules,start` prints where to start)."

</details>

Each run was Claude Code, from the command line, in an empty folder of its own, with Claude Opus 5.5. It had a shell and could read and write files in that folder, and nothing else: no project instructions, no memory, no MCP servers, and no way to ask anyone anything. Each language's tool came fresh from npm: plandl 0.9.10 and ArchLang 1.74.1.

## What Claude built in PlanDL

{{< review-sheet src="plandl.webp" alt="The PlanDL house, two floors side by side, each 10 by 10 metres with thick outer walls. Ground floor: a hall from the front door in the middle of the bottom wall, with an office to its right, a kitchen and dining room to its left, a living room above that, a U-shaped stair, a WC, a utility room and a store. Upper floor: a landing across the middle; the master bedroom above it with an L-shaped walk-in closet and an en-suite; bedroom 2, a family bathroom and bedroom 3 below it." label="PlanDL · Claude Opus 5.5 · 325 s · $1.46" caption="the drawing the run made itself, with plandl png" >}}
Ground floor on the left, upper floor on the right. The beds in bedrooms 2 and 3 have their heads against the bathroom walls between them; the master bed's head is against the landing wall.
{{< /review-sheet >}}

**Ground floor, 81 m² of floor:** the front door opens into a hall. Off it are the office (8.2 m², windows on two walls), the kitchen and dining room (21.5 m²), a living room (21.8 m²) that is also open to the kitchen, a WC, the utility room (5.00 m² exactly, with a window) with a store behind it, and a U-shaped stair of 16 risers.

**Upper floor, 75 m²:** a straight landing runs across the house. The master bedroom (17.2 m²) opens into an L-shaped walk-in closet (7.9 m²) with wardrobes on two walls, and an en-suite (5.8 m²) with a shower, a WC and a basin. Bedroom 2 (12.9 m²), the family bathroom with a bath (8.2 m²) and bedroom 3 (14.0 m²) are on the other side.

Here is the plan itself, in PlanDL's viewer: turn it, walk through it, open the doors, or look at it from outside in 3D. The Source button under it opens the plan as Claude wrote it, and what `plandl check` says about it.

{{< plandl-view name="as-written/opus-house" source=true view="outside" alt="Claude Opus 5.5's two-storey PlanDL house, in PlanDL's viewer" >}}

[Open it in the editor on plandl.com](https://plandl.com/edit#FJzCg6p49WwdKT9cAQS6jgNK4pB9cR6YkZaMymcA5A6w) to change it, or [read the plan as text](plan.plandl.txt).

## What Claude built in ArchLang

{{< review-sheet src="archlang.webp" alt="The ArchLang house, two sheets side by side, each floor 10 by 10 metres outside with dimension strings round it. Ground floor: living room top left, kitchen and dining room on the right, a snug below the living room, a hall with a straight stair from the front door at the bottom, a WC, a pantry and a utility room. Upper floor: bedroom 2 top left, a bathroom, the master bedroom top right with a walk-in closet and an en-suite below it, an office bottom right, bedroom 3 bottom left, and a landing round the stairwell." label="ArchLang · Claude Opus 5.5 · 234 s · $1.13" caption="the drawing the run made itself: ArchLang draws a sheet per floor, and Claude joined the two" >}}
North is up on both sheets. Every bed has its head against a wall with no window: the west wall for bedrooms 2 and 3, the east wall for the master.
{{< /review-sheet >}}

**Ground floor:** the front door opens into a hall that holds a straight stair. Off it are the living room (21.1 m²), a snug or playroom (12.2 m²) the brief did not ask for, a WC and a pantry. The kitchen and dining room (25.7 m²) takes the whole east side, and the utility room (5.1 m², with a window) is entered from the kitchen and from the pantry.

**Upper floor:** a landing wraps round an open stairwell. The master bedroom (17.8 m²) opens into a walk-in closet (3.6 m²) and an en-suite (3.3 m²) with a shower, a WC and a basin. Bedrooms 2 (12.8 m²) and 3 (14.0 m²), a family bathroom (6.3 m²) and the office (8.8 m², windows on two walls) open off the landing.

ArchLang has a 3D tool of its own, [archlang-3d](https://www.npmjs.com/package/@chanmeng666/archlang-3d). We gave it Claude's plan unchanged, and its `view --replay` command wrote the page below: it draws the plan as Claude wrote it, then raises it into a model. When it stops, drag to turn the model, scroll to zoom, and use the buttons to see one floor at a time.

<iframe class="pa-3d" src="/blog/plandl-vs-archlang/archlang-3d.html" title="Claude Opus 5.5's ArchLang house in archlang-3d's replay: the plan drawn, then raised into a 3D model you can turn" loading="lazy"></iframe>
<script>
  // The replay page is ours to serve and shares the origin: size the frame to it, as its text wraps on narrow screens.
  document.querySelectorAll("iframe.pa-3d").forEach((frame) => {
    const fit = () => { frame.style.height = `${Math.ceil(frame.contentDocument.querySelector("main").getBoundingClientRect().height) + 4}px`; };
    frame.addEventListener("load", () => { fit(); new ResizeObserver(fit).observe(frame.contentDocument.querySelector("main")); });
  });
</script>
<p class="pa-caption">Made by archlang-3d 0.12.0 from the plan as Claude wrote it; it passed all of archlang-3d's own checks. <a href="/blog/plandl-vs-archlang/archlang-3d.html">Open it on its own page</a>, <a href="https://playground.archlang.uk/#z=vVjLbuM2FN3rKy6SzQyQZCjZspMWXfSFFugULdoOZjmgRcoiQpMGScV2i_n34pKURVmy4-mim0S27jn3TZ7kFv7a6XvrtOEHaHRr-R3kBPb4YwO6dVYwfgdzQmDjP3MDOyqlfchu4Q-tNxao4cAM3Slw2r-DiitnuBSK26_ANRyeFgQ5_S-j9QbWRjDYytZCQ2UNus5uvWH0w_eOG6GDK9AKOK0awFBgLV64hZwQEqIkx8jw9UO2lVTBzWlSN_BPBtAq4SxsNhmEAEqSAWzplhv4dgaSKmYruuUZgNLGNdBuM4CGi3XjYIaO4Baote2GM-jYw9s3SjsQyuewMoLXb78GyZ31X1hHhYGq4dWzBdOqDIAJLFzrNFApswxA8hcugcDNT0a3ikEttTYhagglE-wbKV6EWgN18Ibckbdgxd8cygUh-3lBCEi64hJu3nurG2gttxAgA5Zn4aqGK0-D4CPTnBCyX-Y90y_R8h38IFTP2REw_-WAu6FSEs88Kwi5w7AieTEnZF_Oe_KfqZSREFEDGqvaNWy1PKy1wlwDT8oZnpeP_jmfnzzjoL1FYHiIHv9E1newlfSAjs5XaFf5FBJan0L-SMgef3SEH7-PHLtqgN9S5cyhLzDWtOMoCdkXZc_xu7eNPDhUdM0HZK0TUrjAhkQpW3HK9iEYR7oIzTyf31qojd54atsvGTZlS40TTmiFKxUAYWyxG847n5cluZvP-1RwX">open the plan in ArchLang's playground</a>, or <a href="plan.arch.txt">read the plan as text</a>.</p>

## How the two runs went

| | PlanDL | ArchLang |
|---|---|---|
| Time | 325 s | **234 s** |
| Cost | $1.46 | **$1.13** |
| Turns | **11** | 25 |
| Times it ran the checker | **4** | 9 |
| Tokens Claude wrote | 35,500 | **21,500** |
| What the checker said at the end | nothing: no errors, warnings or advice | nothing: no errors or warnings |
| Checks that ran | all but the garden's (no plot) | all but orientation (no site); door checks skipped upstairs |
| Outside size, by the tool | 10.0 × 10.0 m | 10.0 × 10.0 m |

ArchLang was faster and cheaper: about 90 seconds and 33 cents less. PlanDL took fewer turns. Claude read PlanDL's whole specification up front, in one go, wrote the plan, and ran the checker four times; its first check found six things to fix, a window in an inner wall, a fridge in front of a window, dining chairs too close to the kitchen units and to a doorway, a dead end on the landing, and a wardrobe without room to open. In ArchLang it read the rules a section at a time and went round the write-and-check loop more often, in shorter steps.

Neither language checked the last line of the brief while Claude worked. Both runs placed the beds by hand and said so. PlanDL has since gained a check for it, `BED_HEAD_AT_WINDOW`; this plan passes it.

ArchLang's drawing tool writes one image per floor, so Claude rendered both floors as SVG and joined them with a library it installed itself. PlanDL's `plandl png` drew both floors on one image.

## Held up to house-design advice

Both plans meet the brief, and both checkers are satisfied. That says the plans are sound, not that they are good homes. So we looked up what designers and standards advise for houses like this one, and measured both plans against it.

| Advice | PlanDL | ArchLang |
|---|---|---|
| A double bedroom is at least 11.5 m² and 2.55 m wide ([England's space standard](https://www.gov.uk/government/publications/technical-housing-standards-nationally-described-space-standard/technical-housing-standards-nationally-described-space-standard)) | <span class="pa-good">all three</span>: 17.2, 12.9 and 14.0 m² | <span class="pa-good">all three</span>: 17.8, 12.8 and 14.0 m² |
| A bed's headboard goes against a solid wall, not a window ([Livingetc](https://livingetc.com/news/bed-headboard-layout-tip)) | <span class="pa-good">yes</span>, all three | <span class="pa-good">yes</span>, all three |
| A walk-in closet is at least about 1.5 × 1.5 m, with some 600 mm to walk between rails ([HomeGuide](https://homeguide.com/articles/walk-in-closet-dimensions), [Plan7Architect](https://plan7architect.com/?p=70048)) | <span class="pa-good">yes</span>: 7.9 m², an L of two arms | <span class="pa-good">yes</span>: 3.6 m², about 1.9 × 1.9 m |
| Corner bedrooms get windows on two walls, for light and cross-ventilation ([Houzz](https://www.houzz.com.sg/magazine/7-architectural-considerations-in-designing-a-bedroom-stsetivw-vs~92325886)) | <span class="pa-good">two of three</span>: master and bedroom 2 | <span class="pa-bad">none</span>: each bedroom has one window |
| Bathrooms stack over each other or the kitchen, so the drains share one stack ([BRANZ](https://www.branz.co.nz/design-build/articles/designing-a-domestic-plumbing-system)) | <span class="pa-good">yes</span>: the en-suite over the WC, the bathroom over the kitchen sink | <span class="pa-bad">no</span>: the bathroom stands over the living room, the WC under bedroom 3 |
| A utility room sits by the kitchen, ideally with a door outside, and needs air ([Which?](https://www.which.co.uk/reviews/washing-machines/article/how-to-design-a-utility-room), [Homebuilding](https://www.homebuilding.co.uk/advice/utility-rooms)) | <span class="pa-bad">off the hall</span>, by the WC; window, no outside door | <span class="pa-good">off the kitchen</span>; window, no outside door |
| An office goes somewhere quiet, with the desk by a window ([Velux](https://www.velux.co.uk/magazine/the-ideal-home-office-setup)) | <span class="pa-good">yes</span>: by the front door, away from the bedrooms; desk at the window | <span class="pa-bad">half</span>: upstairs, among the bedrooms, but the desk stands against an inner wall, away from both windows |

Some points stand out.

**The master suites are built differently.** PlanDL's walk-in closet is 7.9 m², nearly half the size of the bedroom it serves, and the en-suite is a comfortable 5.8 m². ArchLang's are 3.6 and 3.3 m²: big enough, but a tight en-suite. ArchLang spent the space elsewhere, on a snug and a pantry downstairs that nobody asked for.

**PlanDL lined up the plumbing; ArchLang didn't.** In the PlanDL house the en-suite sits right over the WC and the family bathroom over the kitchen sink, which Claude did on its own and mentioned. In the ArchLang house no bathroom or WC is over another, and the family bathroom's drain would run down through the living room. ArchLang can measure this itself, as an advisory taste score, `archlang score --taste`, which Claude did not run: it rates this plan 0 out of 1 for stacking.

**ArchLang's bedrooms each look one way.** Every ArchLang bedroom has a single window, though bedrooms 2 and 3 and the master each have two outer walls. In PlanDL, the master and bedroom 2 have windows on two walls.

**The office went to opposite ends.** PlanDL put the office by the front door, where a visitor never goes further into the house and the bedrooms stay out of earshot. ArchLang put it upstairs, among the bedrooms: quiet, but every visitor climbs into the private half of the house, and its desk faces an inner wall with the windows behind and beside it. PlanDL's office is narrow, 2.1 m inside; ArchLang's is about 2.4 m.

**Neither house has a garden door.** Both have one door outside, the front door. The brief did not ask for a garden, but a utility room with a back door, which the advice favours, would have given both one.

**Circulation is similar.** Hall, landing and stair take 18% of the floor in PlanDL, by its own count, and about 16% in ArchLang, whose hall holds the stair. PlanDL's landing is a straight corridor 9.2 m long; ArchLang's wraps round an open stairwell.

## Pros and cons

What this one house shows about each language, as an agent meets it for the first time.

**PlanDL**

- <span class="pa-good">+</span> Fewer turns: Claude read the whole specification, wrote the plan nearly right, and fixed what four checks found.
- <span class="pa-good">+</span> The checker looks at furniture as well as rooms: a fridge before a window, chairs crowding a doorway, a wardrobe with no room to open, all fixed before the end.
- <span class="pa-good">+</span> One command draws both floors on one image, and the plan opens in a 3D viewer you can walk through, embedded right here.
- <span class="pa-good">+</span> It now checks a bed's head against a window.
- <span class="pa-bad">−</span> Slower and dearer on this run: 325 s and $1.46, and more tokens written.
- <span class="pa-bad">−</span> No check for stacked bathrooms; Claude lined them up without being asked or checked.

**ArchLang**

- <span class="pa-good">+</span> Faster and cheaper on this run: 234 s and $1.13.
- <span class="pa-good">+</span> A drawing for a builder: dimension strings on every wall, a scale bar and a north point.
- <span class="pa-good">+</span> Advisory taste scores that measure what a checker does not, such as stacked bathrooms and daylight per room, and a 3D tool that turns the plan into a model with no changes.
- <span class="pa-bad">−</span> More turns: 25 against 11, and nine runs of the checker.
- <span class="pa-bad">−</span> The taste scores are a separate command that Claude never ran, so the unstacked bathrooms went unreported.
- <span class="pa-bad">−</span> No check for a bed's head against a window, and the drawing comes one floor per image.

## How far to trust this

This is one run in each language, with one model and one brief. Run it again and both plans would come out differently, and the time and cost would move by tens of seconds and cents. What the two runs do show is the shape of the work: how each language leads an agent from nothing to a checked house, and what each checker catches or leaves to the agent. The design comments are ours, measured from the plans as they were written; neither plan was changed after its run.
