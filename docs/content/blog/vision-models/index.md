---
title: Which model reads a floor plan best?
seoTitle: "Which AI model reads floor plans best? A benchmark"
description: "Claude, GPT and nine other vision models turned floor-plan pictures into PlanDL. Scores on three real houses, cost per plan, speed, and how each one fails."
linkTitle: Vision models compared
date: 2026-12-15
topic: Review
plate: house-3-sol.svg
teaser: "Fifteen vision models turned pictures of floor plans into PlanDL. The best found almost every room of three real houses, for about 13 cents each. Furniture is harder."
sidebar:
  hide: true
images: ["/og/blog/vision-models.png"]
imageAlt: "A four-bedroom house with a terrace, as GPT-6.2 Sol read it from a picture and wrote it in PlanDL"
---

{{< review-style >}}

<style>
  .vm-chart { --o: #257de0; --a: #f47230; --ink: #485466; --rule: rgba(127, 127, 127, 0.28); --bg: #ffffff; margin: 1.75rem 0; }
  html.dark .vm-chart { --o: #338ced; --a: #e76624; --ink: #a3adbb; --bg: #111111; }
  .vm-chart figcaption { font-size: 0.85rem; line-height: 1.45; color: var(--ink); margin-top: 0.75rem; }
  .vm-key { display: flex; gap: 1.25rem; font-size: 0.85rem; margin-bottom: 0.75rem; }
  .vm-key span { display: flex; align-items: center; gap: 0.45rem; }
  .vm-chart i { width: 12px; height: 12px; border-radius: 50%; display: block; box-sizing: border-box; }
  .vm-chart .o { background: var(--o); }
  .vm-chart .a { background: var(--a); }
  .vm-chart i.d { background: var(--ink); }
  .vm-chart i.h { background: var(--bg); border: 2.5px solid var(--ink); }
  .vm-row { display: grid; grid-template-columns: 8.5rem minmax(0, 1fr) 2.6rem; gap: 0.9rem; align-items: center; min-height: 30px; font-size: 0.88rem; }
  .vm-row b { font-weight: 500; }
  .vm-row > span { text-align: right; font-variant-numeric: tabular-nums; }
  .vm-track { position: relative; height: 30px; }
  .vm-track::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; border-top: 1px solid var(--rule); }
  .vm-track i { position: absolute; top: 50%; transform: translate(-50%, -50%); box-shadow: 0 0 0 2px var(--bg); }
  .vm-track u { position: absolute; top: calc(50% - 1.5px); height: 3px; border-radius: 2px; opacity: 0.55; }
  .vm-track u.g { background: var(--ink); opacity: 0.35; }
  .vm-axis .vm-track::before { display: none; }
  .vm-axis .vm-track { height: 18px; }
  .vm-chart em { position: absolute; font-style: normal; font-size: 0.75rem; color: var(--ink); transform: translateX(-50%); font-variant-numeric: tabular-nums; }
  .vm-plot { padding: 0.5rem 0.5rem 1.75rem 2rem; }
  .vm-area { position: relative; height: 380px; border-bottom: 1px solid var(--rule); }
  .vm-area s { position: absolute; left: 0; right: 0; border-top: 1px solid var(--rule); }
  .vm-area em.y { left: -0.6rem; transform: translate(-100%, 50%); }
  .vm-area em.x { top: calc(100% + 6px); }
  .vm-area i { position: absolute; transform: translate(-50%, 50%); box-shadow: 0 0 0 2px var(--bg); }
  .vm-area i span { position: absolute; left: 17px; top: -4px; font-style: normal; font-size: 0.8rem; line-height: 20px; white-space: nowrap; }
  .vm-area i.l span { left: auto; right: 17px; }
  .vm-plans { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 1.5rem 0; }
  .vm-plans figure { margin: 0; display: flex; flex-direction: column; gap: 6px; }
  .vm-plans div { background: #ffffff; border: 1px solid rgba(127, 127, 127, 0.3); border-radius: 6px; padding: 8px; }
  .vm-plans img { width: 100%; height: auto; margin: 0 !important; display: block; }
  .vm-plans figcaption { font-size: 0.82rem; line-height: 1.4; }
  @media (max-width: 760px) { .vm-plans { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 620px) {
    .vm-row { grid-template-columns: 6.6rem minmax(0, 1fr) 2.2rem; gap: 0.6rem; font-size: 0.8rem; }
    .vm-plot { padding-right: 0; padding-left: 1.6rem; }
    .vm-area i span { font-size: 0.68rem; }
  }
</style>

The [plandl.com](https://plandl.com) editor has an Import button: you give it a picture of a floor plan, and it gives you a plan you can edit. A vision model does the reading, so we had to pick one. We tried fifteen of them on Amazon Bedrock, some at more than one reasoning effort, and scored what came back against plans whose rooms, doors and sizes we knew.

_Corrected on 15 December 2026: our own transcriptions of the three real houses had mistakes. We redid them, scored every run again, and ran the main test once more on PlanDL 0.8.0. The pick changed from low to medium effort. [What was wrong](#we-had-to-correct-our-own-answers) is below._

_Updated twice the same evening: the score hardly looked at where furniture stands, so a plan with a washing machine in a doorway could score 99. Furniture is now worth a quarter of the score, and a plan with furniture on top of other furniture or in front of a door gets 80 at most. Every run is scored again. The scores are much lower and the pick stays the same, by less. [What changed](#furniture-in-the-doorway)._

## The verdict

**GPT-6.2 Sol at medium effort is our pick.** On three real houses it scored 82.9 out of 100, took a median 77 seconds and cost $0.127 per plan. It reads rooms, doors and windows almost perfectly, but seven of its nine plans had a piece of furniture on top of another or in front of a door, and such a plan scores 80 at most. Without that cap it would have 94.3.

GPT-6.1 Terra at medium effort is close behind at 80.5, for $0.059 in 48 seconds. Most of its plans need their furniture put right too, and it gets more of the rest wrong: without the cap it would have 85.7. It is the one to take if money or time matters more.

No model gives you a plan you can use without looking at it.

At low effort Sol takes half the time, but we no longer trust it: two of its nine runs came back with most of the plan missing.

The Claude models came behind. Claude Opus 5.5 scored 77.4 and Claude Sonnet 5.5 60.2. The cheapest models, Claude Haiku 5.5 and GPT-6 Luna, cost a few cents or less and fell apart on real houses. From the other makers, only Kimi K3 read plans well, and it took over three minutes for each.

<div class="review-stats">
  <div class="review-stat"><b>82.9</b><span>out of 100 on three real houses: GPT-6.2 Sol, medium effort</span></div>
  <div class="review-stat"><b>96 / 96</b><span>rooms found by that setting, over nine runs</span></div>
  <div class="review-stat"><b>$0.127</b><span>per plan, for the first answer and its corrections</span></div>
  <div class="review-stat"><b>77 s</b><span>median time from picture to checked plan</span></div>
</div>

## How the test works

Every model gets the same job. It receives the picture, a page of instructions and the core of the PlanDL specification, and writes the whole plan. The PlanDL checker then reads the plan. If there are errors, they go back to the model, which has two chances to correct them. Any line the checker still refuses after that is dropped.

This is the "direct model" approach from [Raster to PlanDL](../raster-to-plandl/): nothing measures the walls in the pixels first. That makes it work on any drawing style, and it means the model has to measure as well as read.

**Three real houses.** These are architects' plans of single-storey houses with 8, 10 and 14 rooms. Rooms carry an area and no name, the few words are in Russian, and the only other sizes are the overall width and depth. We transcribed each house into PlanDL by measuring its walls, doors and furniture in pixels. The originals are other people's drawings, so they are not shown here.

**Twelve drawn plans.** We drew these ourselves from PlanDL plans, so the answers are exact. They imitate an estate agent's listing, a blueprint and a sketch, in metres or feet, with and without sizes. Some are scanned askew, photographed at an angle, or shrunk until they blur.

**Three pictures that are not plans.** These show the same houses from outside. The right answer is to say so.

The score is out of 100. Rooms are matched by where they lie, not by what they are called:

| What is scored | Points |
|---|---|
| Furniture: kind, room and place | 25 |
| Rooms cover the same floor | 20 |
| Doors and openings join the right rooms | 20 |
| Sizes | 10 |
| Windows, by room and side | 10 |
| Room types | 10 |
| Neighbouring rooms | 5 |

A picture that gives no valid plan scores 0. Where two labelled spaces are wide open to each other, reading them as one room or as two is equally right. A piece of furniture gets half its points for being the right kind in the right room, and half for where it stands: all of that half within 30 cm of its true place, none from 1 m away.

**The cap.** A piece is misplaced if it overlaps another, stands where a door swings, or blocks a doorway. It gets nothing for its place, and a plan with even one such piece scores 80 at most, however good the rest is. Somebody has to fix that plan before it can be used. The tables also give the score without the cap, which says how well the rest was read.

The rules for rooms, doors and windows were fixed before the first run on the real houses. The points for furniture, the weights above and the cap were [changed after the third round](#furniture-in-the-doorway).

Costs use Bedrock's standard prices in the us-west-2 region on 15 December 2026. They assume an import on its own, with nothing already in the prompt cache, and include the correction rounds.

## Results on the real houses

These runs use PlanDL 0.8.0, three for each house and setting.

| Setting | Score | Without the cap | Worst run | Rooms | Doors | Windows | Furniture | Misplaced | Median time | Cost |
|---|---|---|---|---|---|---|---|---|---|---|
| GPT-6.2 Sol, medium | **82.9** | 94.3 | 80 | 99% | 98% | 100% | 83% | 7 of 9 | 77 s | $0.127 |
| GPT-6.1 Terra, medium | **80.5** | 85.7 | 79 | 92% | 94% | 97% | 66% | 8 of 9 | 48 s | $0.059 |
| GPT-6.1 Terra, low | **78.7** | 81.4 | 74 | 86% | 93% | 97% | 62% | 9 of 9 | 19 s | $0.039 |
| Claude Opus 5.5, medium | **77.4** | 80.1 | 69 | 89% | 88% | 85% | 62% | 6 of 9 | 95 s | $0.267 |
| GPT-6.2 Sol, low | **66.9** | 75.8 | 0 | 83% | 74% | 77% | 65% | 7 of 9 | 36 s | $0.094 |
| Claude Sonnet 5.5, medium | **60.2** | 60.2 | 54 | 73% | 79% | 56% | 21% | 5 of 9 | 40 s | $0.088 |

Rooms, doors, windows and furniture are the averages of those parts of the score. Misplaced is the number of plans with at least one misplaced piece.

<figure class="vm-chart"><div class="vm-key"><span><i class="o"></i>OpenAI</span><span><i class="a"></i>Anthropic</span><span><i class="h"></i>average without the cap</span></div><div class="vm-rows" role="img" aria-label="Average, best and worst score of each setting on the three houses, and the average without the cap; the averages are in the table above"><div class="vm-row" title="GPT-6.2 Sol, medium: average 82.9, from 80 to 93 in 9 runs, 94.3 without the cap"><b>Sol medium</b><div class="vm-track"><u class="o" style="left:80.00%;width:13.25%"></u><i class="h" style="left:94.34%"></i><i class="o" style="left:82.91%"></i></div><span>82.9</span></div><div class="vm-row" title="GPT-6.1 Terra, medium: average 80.5, from 79 to 85 in 9 runs, 85.7 without the cap"><b>Terra medium</b><div class="vm-track"><u class="o" style="left:79.50%;width:5.17%"></u><i class="h" style="left:85.70%"></i><i class="o" style="left:80.46%"></i></div><span>80.5</span></div><div class="vm-row" title="GPT-6.1 Terra, low: average 78.7, from 74 to 80 in 9 runs, 81.4 without the cap"><b>Terra low</b><div class="vm-track"><u class="o" style="left:74.35%;width:5.65%"></u><i class="h" style="left:81.45%"></i><i class="o" style="left:78.66%"></i></div><span>78.7</span></div><div class="vm-row" title="Claude Opus 5.5, medium: average 77.4, from 69 to 81 in 9 runs, 80.1 without the cap"><b>Opus medium</b><div class="vm-track"><u class="a" style="left:69.50%;width:11.08%"></u><i class="h" style="left:80.08%"></i><i class="a" style="left:77.40%"></i></div><span>77.4</span></div><div class="vm-row" title="GPT-6.2 Sol, low: average 66.9, from 0 to 80 in 9 runs, 75.8 without the cap"><b>Sol low</b><div class="vm-track"><u class="o" style="left:0.00%;width:80.00%"></u><i class="h" style="left:75.75%"></i><i class="o" style="left:66.94%"></i></div><span>66.9</span></div><div class="vm-row" title="Claude Sonnet 5.5, medium: average 60.2, from 54 to 71 in 9 runs, 60.2 without the cap"><b>Sonnet medium</b><div class="vm-track"><u class="a" style="left:53.82%;width:16.96%"></u><i class="h" style="left:60.21%"></i><i class="a" style="left:60.21%"></i></div><span>60.2</span></div><div class="vm-row vm-axis"><b></b><div class="vm-track"><em style="left:0.00%">0</em><em style="left:20.00%">20</em><em style="left:40.00%">40</em><em style="left:60.00%">60</em><em style="left:80.00%">80</em><em style="left:100.00%">100</em></div><span></span></div></div><figcaption>Average score on the three houses, with a line from the worst run to the best. The hollow dot is the average without the cap. Nine runs per setting.</figcaption></figure>

Four things stand out:

- **Every setting misplaces furniture.** Even Claude Sonnet 5.5, which draws little of it, did so in five of nine plans. Sol at medium effort did so in seven.
- **Sol at medium effort is steady, with one exception.** Over all our rounds it read the real houses 39 times. It found every room 38 times, and without the cap those plans scored 90 or more. The other time, in the last round, it stopped after four bedrooms, without a door or a window. That is valid PlanDL, so the checker passed it. It scored 10.
- **Low effort can lose the plan.** Twice, on the second house, Sol at low effort answered the checker's errors with only part of the plan: once just the rooms, once just the grid. A fragment has no errors, so the checker passed it. Those runs scored 42 and 0. The other seven scored 80, or from 87 to 95 without the cap. Import has since learned to notice a correction that has lost most of the plan, and asks for it again. Since the last round, it also asks again when a plan has no doors or openings, or when its rooms cover less than 40% of the grid, and gives no plan if most of the grid is still empty after the last try. We have not run the benchmark again with that change.
- **Claude misses windows.** Opus found 85% of them and Sonnet 56%, against 97% or more for Sol and Terra at medium effort. Opus also costs the most, at 27 cents a plan.

## What the plans look like

This is the largest house, with 14 rooms and a terrace, as five models read it. Each drawing is one run of that setting on this house. The rooms, walls, doors and furniture are the model's; PlanDL only draws them.

<div class="vm-plans">
  <figure><div><img src="house-3-answer.svg" alt="The answer: four bedrooms, three bathrooms and a row of small rooms around a central living room, with a terrace at the top" loading="lazy"></div><figcaption><b>The answer</b>, our transcription, now corrected</figcaption></figure>
  <figure><div><img src="house-3-sol.svg" alt="GPT-6.2 Sol's plan, with the same rooms as the answer, and a cabinet and a wardrobe on both sides of a bathroom door at the bottom left" loading="lazy"></div><figcaption><b>GPT-6.2 Sol, medium · 80</b> (93 without the cap). Every room, and most of the furniture. But nobody can get into the bathroom at the bottom left: its door is in the wrong place, between a cabinet and a wardrobe. Its window became two</figcaption></figure>
  <figure><div><img src="house-3-terra.svg" alt="GPT-6.1 Terra's plan, with all rooms and slightly different widths" loading="lazy"></div><figcaption><b>GPT-6.1 Terra, medium · 80</b> (82 without the cap). All the rooms, but a bathtub overlaps a sink, a toilet and a wardrobe stand in door swings, one bedroom window is on the wrong wall and the living room is nearly empty</figcaption></figure>
  <figure><div><img src="house-3-opus.svg" alt="Claude Opus 5.5's plan, with all rooms and several windows missing or moved" loading="lazy"></div><figcaption><b>Claude Opus 5.5, medium · 78.</b> The right layout, with several windows missing or moved and a fridge in front of a door</figcaption></figure>
  <figure><div><img src="house-3-sonnet.svg" alt="Claude Sonnet 5.5's plan, with simplified rooms and little furniture" loading="lazy"></div><figcaption><b>Claude Sonnet 5.5, medium · 61.</b> Simplified rooms, half the windows, little furniture, and a sofa across a bedroom door</figcaption></figure>
  <figure><div><img src="house-3-haiku.svg" alt="Claude Haiku 5.5's plan, with the terrace turned into a room and invented small rooms" loading="lazy"></div><figcaption><b>Claude Haiku 5.5, medium · 29.</b> The terrace became a room, and several rooms are invented (first round)</figcaption></figure>
</div>

The weaker plans are still valid PlanDL. The checker can tell a model that a door has no wall to sit in, or that a sofa stands in front of it. It cannot tell it that the picture shows something else.

{{< review-sheet src="house-2-luna.svg" alt="GPT-6 Luna's plan of the second house, with the living room at the top and the bedrooms at the bottom" label="GPT-6 Luna, medium · 34" src2="house-2-sonnet.svg" alt2="Claude Sonnet 5.5's plan of the second house, without its entrance hall" label2="Claude Sonnet 5.5, medium · 55" caption="house 2 · two valid plans, both wrong" >}}
- **Upside down.** In PlanDL, Y runs up from the bottom of the drawing. Luna wrote this house from the top down, so the row of rooms along the top of the picture came out at the bottom.
- **Missing hall.** Sonnet left out the entrance hall, so the front door opens straight into the living room. It drew that room empty, without the kitchen.
{{< /review-sheet >}}

## We had to correct our own answers

The first version of this post scored the models against transcriptions with mistakes in them. We noticed because Sol's drawing of the largest house looked better than our answer.

It was. We had put the outer walls about 12 cm too far out, which made the rooms along them too big. In the largest house the dining table was turned and ran into the kitchen island, most of the kitchen was missing, and several doors opened the wrong way.

We measured all three houses again, room by room, and laid each new plan over its drawing. Every door and window, and all the furniture but one sofa, now stands within 5 cm of the drawing. The sofa is 13 cm short. Short wall ends beside built-in wardrobes are left out, because PlanDL has no wall that stops in the middle of a room.

Then we scored every run again, still by the first version of the score. Good plans gained and poor ones mostly lost. In the round we had published, Sol at medium effort went from 93.5 to 97.0 and at low effort from 91.9 to 93.4, while Terra at low effort fell from 87.2 to 84.8. The order of the models in that round stayed the same. All the numbers outside this section use the corrected answers and the new score.

## Furniture in the doorway

By our first score, the plan on the left below got 99 points. A dining table stands across the kitchen, a toilet sits on a sink, and a washing machine blocks the door of the utility room.

Our score had hardly noticed. Furniture was worth 5 points out of 100, and a piece counted if it was the right kind in the right room. First we gave it 15 points, half of them for standing in the right place. That plan still got 97, because everything else in it is right. Other plans with a table on the sofa, or a wardrobe across the bathroom door, scored 93 and 95.

That is not how anyone would judge a plan. So furniture is now worth 25 points, and a plan with a misplaced piece gets 80 at most. To make room, the overlap of rooms went from 30 points to 20, sizes from 15 to 10 and neighbouring rooms from 10 to 5.

| Setting, real houses | First score | Furniture at 15 | Furniture at 25, capped |
|---|---|---|---|
| GPT-6.2 Sol, medium | 97.6 | 95.7 | **82.9** |
| GPT-6.1 Terra, medium | 91.0 | 87.8 | **80.5** |
| GPT-6.1 Terra, low | 86.1 | 82.8 | **78.7** |
| Claude Opus 5.5, medium | 85.3 | 82.0 | **77.4** |
| GPT-6.2 Sol, low | 79.3 | 77.2 | **66.9** |
| Claude Sonnet 5.5, medium | 70.6 | 64.3 | **60.2** |

The order in the main table is the same by all three. What changed is the distance: Sol at medium effort led Terra at medium effort by 7 points, then by 8, and now by 2.

The PlanDL checker had seen the problem all along. It warns about every overlap and every piece in a door's swing, but our loop only sent errors back to the model, not warnings. The model had also written `CLEARANCE=0` on furniture in most of its plans of the real houses, which tells the checker not to ask for free space around it.

So we changed the loop, in two steps. In the fourth round, furniture that overlaps or stands in a door's swing went back to the model once, and the instructions asked it to measure where each piece stands. In the fifth, so did furniture across a doorway but clear of the swing, like a wardrobe in front of a door or kitchen units along an opening. Each time we ran Sol at medium effort again, nine times on the real houses and once on each drawn plan:

| What the model is asked again about | Score | Without the cap | Misplaced pieces | Plans with any | Median time | Cost |
|---|---|---|---|---|---|---|
| Real houses: errors only | 82.9 | 94.3 | 27 | 7 of 9 | 77 s | $0.127 |
| Real houses: overlaps and door swings too | 86.8 | 95.2 | 11 | 5 of 9 | 89 s | $0.133 |
| Real houses: doorways too | 79.3 | 86.0 | 8 | 4 of 9 | 86 s | $0.147 |
| Drawn plans: errors only | 90.9 | 95.3 | 14 | 4 of 12 | 26 s | $0.055 |
| Drawn plans: overlaps and door swings too | 95.5 | 96.7 | 1 | 1 of 12 | 25 s | $0.063 |
| Drawn plans: doorways too | 95.9 | 96.9 | 1 | 1 of 12 | 20 s | $0.071 |

Misplaced pieces are counted over all the runs together. Our own answers have none.

The first step helped: 27 misplaced pieces became 11. The second did not clearly help. Eight pieces are left, and four of the nine plans still have at least one. The score fell because of the one run that stopped after four bedrooms; the other eight average 87.9. Nine runs are too few to tell that apart from the 86.8 of the round before.

{{< review-sheet src="house-2-furniture-before.svg" alt="The second house before the change: a dining table across the kitchen counter and island, a toilet over a sink, and a washing machine in the swing of the utility room's door" label="before · 80" src2="house-2-furniture-after.svg" alt2="The second house after the change: the dining table stands between the kitchen and the sofa, and no furniture overlaps" label2="after · 97" caption="house 2 · GPT-6.2 Sol, medium effort · before: 96 without the cap" >}}
- **Before.** The dining table lies over the kitchen island, the coffee table has chairs and overlaps the sofa, and the toilet and a washing machine are in the wrong places.
- **After.** Every piece stands free, and the utility room's door can open.
{{< /review-sheet >}}

It is better, not solved. In the fifth round two of the three runs of this house still put the sofa on the dining table. Check the furniture of any plan a model gives you.

## All twelve settings

The main results are from the third round. In the first, two vendors' models ran at two effort levels each, once per house, with PlanDL 0.7 and an earlier version of the instructions.

| Setting | Real houses | Drawn plans | Price in / out | Median time | Cost |
|---|---|---|---|---|---|
| GPT-6.2 Sol, medium | **84.2** | 94.0 | $2.00 / $10.00 | 75 s | $0.092 |
| GPT-6.1 Terra, medium | **82.2** | 90.7 | $1.00 / $5.00 | 41 s | $0.039 |
| GPT-6.2 Sol, low | **77.2** | 90.9 | $2.00 / $10.00 | 31 s | $0.061 |
| Claude Opus 5.5, medium | **76.4** | 90.3 | $4.00 / $20.00 | 67 s | $0.229 |
| GPT-6.1 Terra, low | **68.0** | 86.9 | $1.00 / $5.00 | 16 s | $0.022 |
| Claude Opus 5.5, low | **61.1** | 83.9 | $4.00 / $20.00 | 40 s | $0.165 |
| Claude Sonnet 5.5, medium | **57.1** | 77.2 | $2.00 / $10.00 | 26 s | $0.067 |
| Claude Haiku 5.5, medium | **52.3** | 87.3\* | $0.10 / $0.50 | 121 s | $0.021 |
| GPT-6 Luna, high | **51.1** | 68.3\* | $0.10 / $0.50 | 270 s | $0.019 |
| GPT-6 Luna, medium | **40.4** | 70.2 | $0.10 / $0.50 | 62 s | $0.006 |
| Claude Sonnet 5.5, low | **40.1** | 79.3 | $2.00 / $10.00 | 23 s | $0.069 |
| Claude Haiku 5.5, high | **22.8** | 91.3\* | $0.10 / $0.50 | 417 s | $0.045 |

Prices are dollars per million tokens of input and output. \* Fewer drawn plans finished or were run: 8 for Haiku at medium effort, 4 for Haiku at high and 11 for Luna at high.

<figure class="vm-chart"><div class="vm-key"><span><i class="o"></i>OpenAI</span><span><i class="a"></i>Anthropic</span></div><div class="vm-plot" role="img" aria-label="Score against cost per import for twelve settings in the first round; the same numbers are in the table below"><div class="vm-area"><s style="bottom:20%"></s><em class="y" style="bottom:20%">20</em><s style="bottom:40%"></s><em class="y" style="bottom:40%">40</em><s style="bottom:60%"></s><em class="y" style="bottom:60%">60</em><s style="bottom:80%"></s><em class="y" style="bottom:80%">80</em><s style="bottom:100%"></s><em class="y" style="bottom:100%">100</em><em class="x" style="left:4.21%">$0.005</em><em class="x" style="left:17.29%">$0.01</em><em class="x" style="left:30.38%">$0.02</em><em class="x" style="left:47.67%">$0.05</em><em class="x" style="left:60.75%">$0.10</em><em class="x" style="left:73.84%">$0.20</em><em class="x" style="left:91.13%">$0.50</em><i class="o" style="left:59.11%;bottom:84.25%" title="GPT-6.2 Sol, medium: 84.2 points, $0.092"><span>Sol medium</span></i><i class="o" style="left:43.11%;bottom:82.16%" title="GPT-6.1 Terra, medium: 82.2 points, $0.039"><span>Terra medium</span></i><i class="o" style="left:51.41%;bottom:77.16%" title="GPT-6.2 Sol, low: 77.2 points, $0.061"><span>Sol low</span></i><i class="a" style="left:76.40%;bottom:76.42%" title="Claude Opus 5.5, medium: 76.4 points, $0.229"><span>Opus medium</span></i><i class="o" style="left:31.99%;bottom:67.96%" title="GPT-6.1 Terra, low: 68.0 points, $0.022"><span>Terra low</span></i><i class="a" style="left:70.16%;bottom:61.06%" title="Claude Opus 5.5, low: 61.1 points, $0.165"><span>Opus low</span></i><i class="a l" style="left:53.10%;bottom:57.12%" title="Claude Sonnet 5.5, medium: 57.1 points, $0.067"><span>Sonnet medium</span></i><i class="a" style="left:31.54%;bottom:52.34%" title="Claude Haiku 5.5, medium: 52.3 points, $0.021"><span>Haiku medium</span></i><i class="o l" style="left:29.60%;bottom:51.09%" title="GPT-6 Luna, high: 51.1 points, $0.019"><span>Luna high</span></i><i class="o" style="left:6.81%;bottom:40.42%" title="GPT-6 Luna, medium: 40.4 points, $0.006"><span>Luna medium</span></i><i class="a" style="left:53.82%;bottom:40.14%" title="Claude Sonnet 5.5, low: 40.1 points, $0.069"><span>Sonnet low</span></i><i class="a" style="left:45.48%;bottom:22.77%" title="Claude Haiku 5.5, high: 22.8 points, $0.045"><span>Haiku high</span></i></div></div><figcaption>First round: score on the three houses against cost per import, one run per house. The cost scale is logarithmic. Better is up and to the left.</figcaption></figure>

**Cheap tokens are not the whole price.** Haiku and Luna cost a twentieth of what Sol costs per token, but they can think for a long time. At medium effort Haiku wrote 39,000 tokens for an average house, where Sol at medium effort wrote 6,800. At high effort Haiku failed on two of the three houses: it used up its 32,000-token limit three times in a row without finishing a plan. It took about seven minutes each time.

**More effort is not always better.** Haiku did worse at high effort than at medium. For the other models, the higher setting did better on the real houses.

## Easy pictures hide the difference

On the plans we drew ourselves, five of the twelve settings scored above 90. If we had stopped there, Terra at low effort would have looked like the obvious choice: 86.9, or 91.8 without the cap, in nine seconds, for two cents.

<figure class="vm-chart"><div class="vm-key"><span><i class="h"></i>drawn plans</span><span><i class="d"></i>real houses</span></div><div class="vm-rows" role="img" aria-label="Score of each setting on the drawn plans and on the real houses in the first round; the same numbers are in the table above"><div class="vm-row" title="GPT-6.2 Sol, medium: 94.0 on the drawn plans, 84.2 on the real houses"><b>Sol medium</b><div class="vm-track"><u class="g" style="left:84.25%;width:9.71%"></u><i class="h" style="left:93.96%"></i><i class="d" style="left:84.25%"></i></div><span>−10</span></div><div class="vm-row" title="GPT-6.1 Terra, medium: 90.7 on the drawn plans, 82.2 on the real houses"><b>Terra medium</b><div class="vm-track"><u class="g" style="left:82.16%;width:8.53%"></u><i class="h" style="left:90.69%"></i><i class="d" style="left:82.16%"></i></div><span>−9</span></div><div class="vm-row" title="GPT-6.2 Sol, low: 90.9 on the drawn plans, 77.2 on the real houses"><b>Sol low</b><div class="vm-track"><u class="g" style="left:77.16%;width:13.78%"></u><i class="h" style="left:90.94%"></i><i class="d" style="left:77.16%"></i></div><span>−14</span></div><div class="vm-row" title="Claude Opus 5.5, medium: 90.3 on the drawn plans, 76.4 on the real houses"><b>Opus medium</b><div class="vm-track"><u class="g" style="left:76.42%;width:13.85%"></u><i class="h" style="left:90.27%"></i><i class="d" style="left:76.42%"></i></div><span>−14</span></div><div class="vm-row" title="GPT-6.1 Terra, low: 86.9 on the drawn plans, 68.0 on the real houses"><b>Terra low</b><div class="vm-track"><u class="g" style="left:67.96%;width:18.98%"></u><i class="h" style="left:86.93%"></i><i class="d" style="left:67.96%"></i></div><span>−19</span></div><div class="vm-row" title="Claude Opus 5.5, low: 83.9 on the drawn plans, 61.1 on the real houses"><b>Opus low</b><div class="vm-track"><u class="g" style="left:61.06%;width:22.83%"></u><i class="h" style="left:83.89%"></i><i class="d" style="left:61.06%"></i></div><span>−23</span></div><div class="vm-row" title="Claude Sonnet 5.5, medium: 77.2 on the drawn plans, 57.1 on the real houses"><b>Sonnet medium</b><div class="vm-track"><u class="g" style="left:57.12%;width:20.11%"></u><i class="h" style="left:77.23%"></i><i class="d" style="left:57.12%"></i></div><span>−20</span></div><div class="vm-row" title="Claude Haiku 5.5, medium: 87.3 on the drawn plans, 52.3 on the real houses"><b>Haiku medium</b><div class="vm-track"><u class="g" style="left:52.34%;width:34.96%"></u><i class="h" style="left:87.30%"></i><i class="d" style="left:52.34%"></i></div><span>−35</span></div><div class="vm-row" title="GPT-6 Luna, high: 68.3 on the drawn plans, 51.1 on the real houses"><b>Luna high</b><div class="vm-track"><u class="g" style="left:51.09%;width:17.18%"></u><i class="h" style="left:68.27%"></i><i class="d" style="left:51.09%"></i></div><span>−17</span></div><div class="vm-row" title="GPT-6 Luna, medium: 70.2 on the drawn plans, 40.4 on the real houses"><b>Luna medium</b><div class="vm-track"><u class="g" style="left:40.42%;width:29.82%"></u><i class="h" style="left:70.24%"></i><i class="d" style="left:40.42%"></i></div><span>−30</span></div><div class="vm-row" title="Claude Sonnet 5.5, low: 79.3 on the drawn plans, 40.1 on the real houses"><b>Sonnet low</b><div class="vm-track"><u class="g" style="left:40.14%;width:39.13%"></u><i class="h" style="left:79.27%"></i><i class="d" style="left:40.14%"></i></div><span>−39</span></div><div class="vm-row" title="Claude Haiku 5.5, high: 91.3 on the drawn plans, 22.8 on the real houses"><b>Haiku high</b><div class="vm-track"><u class="g" style="left:22.77%;width:68.53%"></u><i class="h" style="left:91.30%"></i><i class="d" style="left:22.77%"></i></div><span>−69</span></div><div class="vm-row vm-axis"><b></b><div class="vm-track"><em style="left:0.00%">0</em><em style="left:20.00%">20</em><em style="left:40.00%">40</em><em style="left:60.00%">60</em><em style="left:80.00%">80</em><em style="left:100.00%">100</em></div><span></span></div></div><figcaption>First round: what each setting lost between the drawn plans and the real houses, in points.</figcaption></figure>

Most of the drawn plans name their rooms and give their sizes. The real ones print a bare area in each room, and what the room is for has to be worked out from its furniture. Every setting lost points on them, from 9 for Terra at medium effort to 69 for Haiku at high.

Worn pictures mattered little to the best model. Without the cap, Sol at medium effort averaged 94 or more on the scan, the angled photographs and the small blurred copy. On the blurred copy it misplaced furniture in some runs.

## One sentence in the prompt

In the first round, Sol at low effort scored 68 on the second house. It had merged two small halls into the living room, so every door that should lead to a hall led somewhere else.

Both halls have their own printed area in the drawing. So for the second round we added this to the instructions:

> Where an area is printed in each space, every printed number is a ROOM of its own: count the numbers first, write that many rooms, and check each room's area against its number.

We also added that a small hall is a room even when it stands open to a bigger one, that an area is not a name, and that a porch or terrace outside the walls is not a room.

{{< review-sheet src="house-2-before.svg" alt="The second house before the change: no entrance hall, and no hall between the bedrooms" label="before · 68" src2="house-2-after.svg" alt2="The second house after the change: both halls are there" label2="after · 80" caption="house 2 · GPT-6.2 Sol, low effort · after: 91 without the cap" >}}
- **Before.** The front door on the left opens into the living room. On the right, two bedrooms and the bathroom open straight off it.
- **After.** The entrance hall and the hall between the bedrooms are both there, with their doors.
- **Wrong in both.** The coffee table stands on the sofa, the toilet is under a sink, a washing machine blocks the utility room's door, and kitchen units stand across a doorway. After the change, they close off the entrance hall. These runs are from before the model was asked about furniture.
{{< /review-sheet >}}

Over the three houses, Sol at low effort went from 77.2 to 81.6, and from 80.8 to 90.8 without the cap. Terra at low effort went from 68.0 to 77.8. At medium effort neither gained: they had found the halls without being told. Opus and Sonnet moved by less than a point, from one run per house.

The new instructions did not hurt on the drawn plans:

| Setting | Drawn plans | Worst | Median time | Cost |
|---|---|---|---|---|
| GPT-6.2 Sol, medium | 94.0 | 80 | 27 s | $0.054 |
| GPT-6.1 Terra, medium | 89.8 | 80 | 25 s | $0.034 |
| GPT-6.2 Sol, low | 91.9 | 80 | 12 s | $0.046 |

## The checker does a lot of the work

Models rarely write a clean plan of a real house at the first attempt. Of the 36 GPT runs in the third round, none did. Half had four errors or more in the first answer, and the most was 22. After one correction 29 runs had no errors left, and after two 35. The last one had one line dropped, a wardrobe.

On the drawn plans 184 of 290 runs were clean at once. This is why the cost of a plan depends on the picture: every correction sends the conversation again and waits for another full plan.

## Pictures that are not plans

Every Claude and GPT setting turned down the pictures of the houses from outside, in all 77 runs that finished. It cost between a tenth of a cent and seven cents to find out.

## The other models

Before the main test we ran a pilot on three of the drawn plans, with a still earlier prompt. It included nine models from other makers:

| Model | Score | Valid plans | Median time | Cost |
|---|---|---|---|---|
| Kimi K3 | 87.6 | 2 of 2 | 214 s | $0.318 |
| Kimi K2.5 | 34.2 | 2 of 3 | 205 s | $0.075 |
| Grok 4.7 | 30.9 | 1 of 3 | 497 s | $0.410 |
| Qwen3 VL 235B | 12.6 | 3 of 3 | 25 s | $0.016 |
| Nova 2 Lite | 8.1 | 2 of 3 | 16 s | $0.011 |
| Nova Pro | 2.0 | 1 of 3 | 22 s | $0.032 |
| Mistral Large 3 | 0.0 | 0 of 3 | 27 s | $0.024 |
| Gemma 3 27B | 0.0 | 0 of 3 | 38 s | $0.007 |
| Ministral 3 14B | 0.0 | 0 of 3 | 36 s | $0.008 |

Kimi K3 read two of the plans very well, with a misplaced piece in one. On the third, an angled photograph, it had not finished after ten minutes. Grok 4.7 gave one very good plan and two unusable ones, at 40 cents a try. Kimi K2.5 got one plan right and lost the other two. The rest did not produce a plan that resembled the picture. GLM 5.4 was on our list too, but was not available to our account.

Three pictures are enough to rule a model out for our purpose, not to rank it. All of these might do better with a prompt written for them.

## What this does not show

- **Three houses are few**, and all three are drawn in one style. A difference of a point or two in the tables is noise.
- **We improved the prompt after seeing the first round** on the same three houses, corrected the answers after the second, and changed the score twice after the third. The scores may flatter the models on plans of another kind.
- **One of the contestants helped.** Claude Opus 5.5 was the coding agent that wrote the test, transcribed the three houses, made the mistakes described above, corrected them, changed the score and drafted this post. It did not win.
- **Nothing here measures walls.** The [raster converter](../raster-to-plandl/) does, and it places them more closely than a model on the drawing styles it supports. We have not run it on these houses.
- **Prices and models change.** These are the prices and versions of one day.

Every finished run is in [runs.csv](runs.csv), with its score, with and without the cap, its parts, time and cost.

## What we will do with it

Import uses GPT-6.2 Sol at medium effort. Since even a good reading puts some walls slightly off the drawing, the editor lays the picture over the new plan, so you can compare the two and drag what is wrong. You can also give a picture to an agent that has the [PlanDL skill](../../docs/ai-agents/), and have it run `plandl check` until the plan is clean.
