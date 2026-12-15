---
title: Which model reads a floor plan best?
seoTitle: "Which AI model reads floor plans best? A benchmark"
description: "Claude, GPT and nine other vision models turned floor-plan pictures into PlanDL. Scores on three real houses, cost per plan, speed, and how each one fails."
linkTitle: Vision models compared
date: 2026-12-15
topic: Review
plate: house-3-sol.svg
teaser: "Fifteen vision models turned pictures of floor plans into PlanDL. The best got every room of three real houses, for about 13 cents each."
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

## The verdict

**GPT-6.2 Sol at medium effort is our pick.** On three real houses it scored 97.6 out of 100, took a median 77 seconds and cost $0.127 per plan. None of its nine runs scored below 95. GPT-6.1 Terra at medium effort is the one to take if money or time matters more: 91.0, for $0.059 in 48 seconds.

At low effort Sol takes half the time, but we no longer trust it: two of its nine runs came back with most of the plan missing.

The Claude models came behind. Claude Opus 5.5 scored 85.3 and Claude Sonnet 5.5 70.6. The cheapest models, Claude Haiku 5.5 and GPT-6 Luna, cost a few cents or less and fell apart on real houses. From the other makers, only Kimi K3 read plans well, and it took over three minutes for each.

<div class="review-stats">
  <div class="review-stat"><b>97.6</b><span>out of 100 on three real houses: GPT-6.2 Sol, medium effort</span></div>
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
| Rooms cover the same floor | 30 |
| Doors and openings join the right rooms | 20 |
| Sizes | 15 |
| Neighbouring rooms | 10 |
| Windows, by room and side | 10 |
| Room types | 10 |
| Furniture, by kind and room | 5 |

A picture that gives no valid plan scores 0. Where two labelled spaces are wide open to each other, reading them as one room or as two is equally right. Those rules were fixed before the first run on the real houses. Furniture counts if the right piece is in the right room; where it stands in the room is not scored.

Costs use Bedrock's standard prices in the us-west-2 region on 15 December 2026. They assume an import on its own, with nothing already in the prompt cache, and include the correction rounds.

## Results on the real houses

These runs use PlanDL 0.8.0, three for each house and setting.

| Setting | Score | Worst run | Rooms | Doors | Windows | Median time | Cost |
|---|---|---|---|---|---|---|---|
| GPT-6.2 Sol, medium | **97.6** | 95 | 99% | 98% | 100% | 77 s | $0.127 |
| GPT-6.1 Terra, medium | **91.0** | 84 | 92% | 94% | 97% | 48 s | $0.059 |
| GPT-6.1 Terra, low | **86.1** | 79 | 85% | 93% | 97% | 19 s | $0.039 |
| Claude Opus 5.5, medium | **85.3** | 77 | 89% | 88% | 85% | 95 s | $0.267 |
| GPT-6.2 Sol, low | **79.3** | 0 | 83% | 74% | 77% | 36 s | $0.094 |
| Claude Sonnet 5.5, medium | **70.6** | 63 | 73% | 79% | 56% | 40 s | $0.088 |

Rooms, doors and windows are the averages of those parts of the score.

<figure class="vm-chart"><div class="vm-key"><span><i class="o"></i>OpenAI</span><span><i class="a"></i>Anthropic</span></div><div class="vm-rows" role="img" aria-label="Average, best and worst score of each setting on the three houses; the same numbers are in the table above"><div class="vm-row" title="GPT-6.2 Sol, medium: average 97.6, from 95 to 99 in 9 runs"><b>Sol medium</b><div class="vm-track"><u class="o" style="left:95.38%;width:4.06%"></u><i class="o" style="left:97.56%"></i></div><span>97.6</span></div><div class="vm-row" title="GPT-6.1 Terra, medium: average 91.0, from 84 to 96 in 9 runs"><b>Terra medium</b><div class="vm-track"><u class="o" style="left:84.49%;width:11.46%"></u><i class="o" style="left:90.95%"></i></div><span>91.0</span></div><div class="vm-row" title="GPT-6.1 Terra, low: average 86.1, from 79 to 93 in 9 runs"><b>Terra low</b><div class="vm-track"><u class="o" style="left:79.31%;width:13.85%"></u><i class="o" style="left:86.10%"></i></div><span>86.1</span></div><div class="vm-row" title="Claude Opus 5.5, medium: average 85.3, from 77 to 95 in 9 runs"><b>Opus medium</b><div class="vm-track"><u class="a" style="left:77.12%;width:17.38%"></u><i class="a" style="left:85.32%"></i></div><span>85.3</span></div><div class="vm-row" title="GPT-6.2 Sol, low: average 79.3, from 0 to 96 in 9 runs"><b>Sol low</b><div class="vm-track"><u class="o" style="left:0.00%;width:96.09%"></u><i class="o" style="left:79.32%"></i></div><span>79.3</span></div><div class="vm-row" title="Claude Sonnet 5.5, medium: average 70.6, from 63 to 80 in 9 runs"><b>Sonnet medium</b><div class="vm-track"><u class="a" style="left:62.80%;width:17.32%"></u><i class="a" style="left:70.64%"></i></div><span>70.6</span></div><div class="vm-row vm-axis"><b></b><div class="vm-track"><em style="left:0.00%">0</em><em style="left:20.00%">20</em><em style="left:40.00%">40</em><em style="left:60.00%">60</em><em style="left:80.00%">80</em><em style="left:100.00%">100</em></div><span></span></div></div><figcaption>Average score on the three houses, with a line from the worst run to the best. Nine runs per setting.</figcaption></figure>

Three things stand out:

- **Sol at medium effort is steady.** Over all our rounds it read the real houses 21 times. It found every room every time, and never scored below 94.
- **Low effort can lose the plan.** Twice, on the second house, Sol at low effort answered the checker's errors with only part of the plan: once just the rooms, once just the grid. A fragment has no errors, so the checker passed it. Those runs scored 61 and 0. The other seven scored from 87 to 96. Nothing in our loop catches this yet.
- **Claude misses windows.** Opus found 85% of them and Sonnet 56%, against 97% or more for Sol and Terra at medium effort. Opus also costs the most, at 27 cents a plan.

## What the plans look like

This is the largest house, with 14 rooms and a terrace, as five models read it. Each drawing is the run closest to that setting's average on this house. The rooms, walls, doors and furniture are the model's; PlanDL only draws them.

<div class="vm-plans">
  <figure><div><img src="house-3-answer.svg" alt="The answer: four bedrooms, three bathrooms and a row of small rooms around a central living room, with a terrace at the top" loading="lazy"></div><figcaption><b>The answer</b>, our transcription, now corrected</figcaption></figure>
  <figure><div><img src="house-3-sol.svg" alt="GPT-6.2 Sol's plan, nearly the same as the answer" loading="lazy"></div><figcaption><b>GPT-6.2 Sol, medium · 97.</b> Every room, the right doors between them, and most of the furniture. One bathroom window became two</figcaption></figure>
  <figure><div><img src="house-3-terra.svg" alt="GPT-6.1 Terra's plan, with all rooms and slightly different widths" loading="lazy"></div><figcaption><b>GPT-6.1 Terra, medium · 89.</b> All the rooms, but one bedroom window is on the wrong wall and the living room is nearly empty</figcaption></figure>
  <figure><div><img src="house-3-opus.svg" alt="Claude Opus 5.5's plan, with all rooms and several windows missing or moved" loading="lazy"></div><figcaption><b>Claude Opus 5.5, medium · 82.</b> The right layout, with several windows missing or moved</figcaption></figure>
  <figure><div><img src="house-3-sonnet.svg" alt="Claude Sonnet 5.5's plan, with simplified rooms and little furniture" loading="lazy"></div><figcaption><b>Claude Sonnet 5.5, medium · 69.</b> Simplified rooms, half the windows, little furniture</figcaption></figure>
  <figure><div><img src="house-3-haiku.svg" alt="Claude Haiku 5.5's plan, with the terrace turned into a room and invented small rooms" loading="lazy"></div><figcaption><b>Claude Haiku 5.5, medium · 33.</b> The terrace became a room, and several rooms are invented (first round)</figcaption></figure>
</div>

The weaker plans are still valid PlanDL. The checker can tell a model that a door has no wall to sit in. It cannot tell it that the picture shows something else.

{{< review-sheet src="house-2-luna.svg" alt="GPT-6 Luna's plan of the second house, with the living room at the top and the bedrooms at the bottom" label="GPT-6 Luna, medium · 39" src2="house-2-sonnet.svg" alt2="Claude Sonnet 5.5's plan of the second house, without its entrance hall" label2="Claude Sonnet 5.5, medium · 65" caption="house 2 · two valid plans, both wrong" >}}
- **Upside down.** In PlanDL, Y runs up from the bottom of the drawing. Luna wrote this house from the top down, so the row of rooms along the top of the picture came out at the bottom.
- **Missing hall.** Sonnet left out the entrance hall, so the front door opens straight into the living room. It drew that room empty, without the kitchen.
{{< /review-sheet >}}

## We had to correct our own answers

The first version of this post scored the models against transcriptions with mistakes in them. We noticed because Sol's drawing of the largest house looked better than our answer.

It was. We had put the outer walls about 12 cm too far out, which made the rooms along them too big. In the largest house the dining table was turned and ran into the kitchen island, most of the kitchen was missing, and several doors opened the wrong way.

We measured all three houses again, room by room, and laid each new plan over its drawing. Every door and window, and all the furniture but one sofa, now stands within 5 cm of the drawing. The sofa is 13 cm short. Short wall ends beside built-in wardrobes are left out, because PlanDL has no wall that stops in the middle of a room.

Then we scored every run again. Good plans gained and poor ones mostly lost. In the round we had published, Sol at medium effort went from 93.5 to 97.0 and at low effort from 91.9 to 93.4, while Terra at low effort fell from 87.2 to 84.8. The order of the models in that round stayed the same. All the numbers on this page use the corrected answers.

## All twelve settings

The results above are from the third round. In the first, two vendors' models ran at two effort levels each, once per house, with PlanDL 0.7 and an earlier version of the instructions.

| Setting | Real houses | Drawn plans | Price in / out | Median time | Cost |
|---|---|---|---|---|---|
| GPT-6.2 Sol, medium | **96.9** | 99.2 | $2.00 / $10.00 | 75 s | $0.092 |
| GPT-6.1 Terra, medium | **92.4** | 97.4 | $1.00 / $5.00 | 41 s | $0.039 |
| Claude Opus 5.5, medium | **83.8** | 96.6 | $4.00 / $20.00 | 67 s | $0.229 |
| GPT-6.2 Sol, low | **82.3** | 98.6 | $2.00 / $10.00 | 31 s | $0.061 |
| GPT-6.1 Terra, low | **75.3** | 96.6 | $1.00 / $5.00 | 16 s | $0.022 |
| Claude Sonnet 5.5, medium | **69.5** | 88.5 | $2.00 / $10.00 | 26 s | $0.067 |
| Claude Opus 5.5, low | **66.0** | 91.8 | $4.00 / $20.00 | 40 s | $0.165 |
| GPT-6 Luna, high | **61.0** | 75.2\* | $0.10 / $0.50 | 270 s | $0.019 |
| Claude Haiku 5.5, medium | **59.2** | 91.2\* | $0.10 / $0.50 | 121 s | $0.021 |
| Claude Sonnet 5.5, low | **47.8** | 90.1 | $2.00 / $10.00 | 23 s | $0.069 |
| GPT-6 Luna, medium | **46.1** | 77.5 | $0.10 / $0.50 | 62 s | $0.006 |
| Claude Haiku 5.5, high | **25.3** | 96.8\* | $0.10 / $0.50 | 417 s | $0.045 |

Prices are dollars per million tokens of input and output. \* Fewer drawn plans finished or were run: 8 for Haiku at medium effort, 4 for Haiku at high and 11 for Luna at high.

<figure class="vm-chart"><div class="vm-key"><span><i class="o"></i>OpenAI</span><span><i class="a"></i>Anthropic</span></div><div class="vm-plot" role="img" aria-label="Score against cost per import for twelve settings in the first round; the same numbers are in the table below"><div class="vm-area"><s style="bottom:20%"></s><em class="y" style="bottom:20%">20</em><s style="bottom:40%"></s><em class="y" style="bottom:40%">40</em><s style="bottom:60%"></s><em class="y" style="bottom:60%">60</em><s style="bottom:80%"></s><em class="y" style="bottom:80%">80</em><s style="bottom:100%"></s><em class="y" style="bottom:100%">100</em><em class="x" style="left:4.21%">$0.005</em><em class="x" style="left:17.29%">$0.01</em><em class="x" style="left:30.38%">$0.02</em><em class="x" style="left:47.67%">$0.05</em><em class="x" style="left:60.75%">$0.10</em><em class="x" style="left:73.84%">$0.20</em><em class="x" style="left:91.13%">$0.50</em><i class="o" style="left:59.11%;bottom:96.91%" title="GPT-6.2 Sol, medium: 96.9 points, $0.092"><span>Sol medium</span></i><i class="o" style="left:43.11%;bottom:92.37%" title="GPT-6.1 Terra, medium: 92.4 points, $0.039"><span>Terra medium</span></i><i class="a" style="left:76.40%;bottom:83.81%" title="Claude Opus 5.5, medium: 83.8 points, $0.229"><span>Opus medium</span></i><i class="o" style="left:51.41%;bottom:82.25%" title="GPT-6.2 Sol, low: 82.3 points, $0.061"><span>Sol low</span></i><i class="o" style="left:31.99%;bottom:75.25%" title="GPT-6.1 Terra, low: 75.3 points, $0.022"><span>Terra low</span></i><i class="a l" style="left:53.10%;bottom:69.52%" title="Claude Sonnet 5.5, medium: 69.5 points, $0.067"><span>Sonnet medium</span></i><i class="a" style="left:70.16%;bottom:65.95%" title="Claude Opus 5.5, low: 66.0 points, $0.165"><span>Opus low</span></i><i class="o l" style="left:29.60%;bottom:61.00%" title="GPT-6 Luna, high: 61.0 points, $0.019"><span>Luna high</span></i><i class="a" style="left:31.54%;bottom:59.22%" title="Claude Haiku 5.5, medium: 59.2 points, $0.021"><span>Haiku medium</span></i><i class="a" style="left:53.82%;bottom:47.76%" title="Claude Sonnet 5.5, low: 47.8 points, $0.069"><span>Sonnet low</span></i><i class="o" style="left:6.81%;bottom:46.14%" title="GPT-6 Luna, medium: 46.1 points, $0.006"><span>Luna medium</span></i><i class="a" style="left:45.48%;bottom:25.34%" title="Claude Haiku 5.5, high: 25.3 points, $0.045"><span>Haiku high</span></i></div></div><figcaption>First round: score on the three houses against cost per import, one run per house. The cost scale is logarithmic. Better is up and to the left.</figcaption></figure>

**Cheap tokens are not the whole price.** Haiku and Luna cost a twentieth of what Sol costs per token, but they can think for a long time. At medium effort Haiku wrote 39,000 tokens for an average house, where Sol at medium effort wrote 6,800. At high effort Haiku failed on two of the three houses: it used up its 32,000-token limit three times in a row without finishing a plan. It took about seven minutes each time.

**More effort is not always better.** Haiku did worse at high effort than at medium. For the other models, the higher setting did better on the real houses.

## Easy pictures hide the difference

On the plans we drew ourselves, eight of the twelve settings scored above 91. If we had stopped there, Terra at low effort would have looked like the obvious choice: 96.6, in nine seconds, for two cents.

<figure class="vm-chart"><div class="vm-key"><span><i class="h"></i>drawn plans</span><span><i class="d"></i>real houses</span></div><div class="vm-rows" role="img" aria-label="Score of each setting on the drawn plans and on the real houses in the first round; the same numbers are in the table above"><div class="vm-row" title="GPT-6.2 Sol, medium: 99.2 on the drawn plans, 96.9 on the real houses"><b>Sol medium</b><div class="vm-track"><u class="g" style="left:96.91%;width:2.25%"></u><i class="h" style="left:99.16%"></i><i class="d" style="left:96.91%"></i></div><span>−2</span></div><div class="vm-row" title="GPT-6.1 Terra, medium: 97.4 on the drawn plans, 92.4 on the real houses"><b>Terra medium</b><div class="vm-track"><u class="g" style="left:92.37%;width:4.99%"></u><i class="h" style="left:97.35%"></i><i class="d" style="left:92.37%"></i></div><span>−5</span></div><div class="vm-row" title="Claude Opus 5.5, medium: 96.6 on the drawn plans, 83.8 on the real houses"><b>Opus medium</b><div class="vm-track"><u class="g" style="left:83.81%;width:12.74%"></u><i class="h" style="left:96.55%"></i><i class="d" style="left:83.81%"></i></div><span>−13</span></div><div class="vm-row" title="GPT-6.2 Sol, low: 98.6 on the drawn plans, 82.3 on the real houses"><b>Sol low</b><div class="vm-track"><u class="g" style="left:82.25%;width:16.31%"></u><i class="h" style="left:98.57%"></i><i class="d" style="left:82.25%"></i></div><span>−16</span></div><div class="vm-row" title="GPT-6.1 Terra, low: 96.6 on the drawn plans, 75.3 on the real houses"><b>Terra low</b><div class="vm-track"><u class="g" style="left:75.25%;width:21.30%"></u><i class="h" style="left:96.56%"></i><i class="d" style="left:75.25%"></i></div><span>−21</span></div><div class="vm-row" title="Claude Sonnet 5.5, medium: 88.5 on the drawn plans, 69.5 on the real houses"><b>Sonnet medium</b><div class="vm-track"><u class="g" style="left:69.52%;width:18.99%"></u><i class="h" style="left:88.51%"></i><i class="d" style="left:69.52%"></i></div><span>−19</span></div><div class="vm-row" title="Claude Opus 5.5, low: 91.8 on the drawn plans, 66.0 on the real houses"><b>Opus low</b><div class="vm-track"><u class="g" style="left:65.95%;width:25.80%"></u><i class="h" style="left:91.76%"></i><i class="d" style="left:65.95%"></i></div><span>−26</span></div><div class="vm-row" title="GPT-6 Luna, high: 75.2 on the drawn plans, 61.0 on the real houses"><b>Luna high</b><div class="vm-track"><u class="g" style="left:61.00%;width:14.24%"></u><i class="h" style="left:75.25%"></i><i class="d" style="left:61.00%"></i></div><span>−14</span></div><div class="vm-row" title="Claude Haiku 5.5, medium: 91.2 on the drawn plans, 59.2 on the real houses"><b>Haiku medium</b><div class="vm-track"><u class="g" style="left:59.22%;width:32.00%"></u><i class="h" style="left:91.23%"></i><i class="d" style="left:59.22%"></i></div><span>−32</span></div><div class="vm-row" title="Claude Sonnet 5.5, low: 90.1 on the drawn plans, 47.8 on the real houses"><b>Sonnet low</b><div class="vm-track"><u class="g" style="left:47.76%;width:42.34%"></u><i class="h" style="left:90.09%"></i><i class="d" style="left:47.76%"></i></div><span>−42</span></div><div class="vm-row" title="GPT-6 Luna, medium: 77.5 on the drawn plans, 46.1 on the real houses"><b>Luna medium</b><div class="vm-track"><u class="g" style="left:46.14%;width:31.31%"></u><i class="h" style="left:77.45%"></i><i class="d" style="left:46.14%"></i></div><span>−31</span></div><div class="vm-row" title="Claude Haiku 5.5, high: 96.8 on the drawn plans, 25.3 on the real houses"><b>Haiku high</b><div class="vm-track"><u class="g" style="left:25.34%;width:71.49%"></u><i class="h" style="left:96.83%"></i><i class="d" style="left:25.34%"></i></div><span>−71</span></div><div class="vm-row vm-axis"><b></b><div class="vm-track"><em style="left:0.00%">0</em><em style="left:20.00%">20</em><em style="left:40.00%">40</em><em style="left:60.00%">60</em><em style="left:80.00%">80</em><em style="left:100.00%">100</em></div><span></span></div></div><figcaption>First round: what each setting lost between the drawn plans and the real houses, in points.</figcaption></figure>

Most of the drawn plans name their rooms and give their sizes. The real ones print a bare area in each room, and what the room is for has to be worked out from its furniture. Every setting lost points on them, from 2 for Sol at medium effort to 71 for Haiku at high.

Worn pictures mattered little to the best model. Sol averaged 97 or more on the scan, the angled photographs and the small blurred copy.

## One sentence in the prompt

In the first round, Sol at low effort scored 69 on the second house. It had merged two small halls into the living room, so every door that should lead to a hall led somewhere else.

Both halls have their own printed area in the drawing. So for the second round we added this to the instructions:

> Where an area is printed in each space, every printed number is a ROOM of its own: count the numbers first, write that many rooms, and check each room's area against its number.

We also added that a small hall is a room even when it stands open to a bigger one, that an area is not a name, and that a porch or terrace outside the walls is not a room.

{{< review-sheet src="house-2-before.svg" alt="The second house before the change: no entrance hall, and no hall between the bedrooms" label="before · 69" src2="house-2-after.svg" alt2="The second house after the change: both halls are there" label2="after · 95" caption="house 2 · GPT-6.2 Sol, low effort" >}}
- **Before.** The front door on the left opens into the living room. On the right, two bedrooms and the bathroom open straight off it.
- **After.** The entrance hall and the hall between the bedrooms are both there, with their doors.
{{< /review-sheet >}}

Over the three houses, Sol at low effort went from 82.3 to 93.4, and Terra at low effort from 75.3 to 84.8. At medium effort neither gained: they had found the halls without being told. Opus and Sonnet did not gain either. Their scores fell by four points and two, from one run per house.

The new instructions did not hurt on the drawn plans:

| Setting | Drawn plans | Worst | Median time | Cost |
|---|---|---|---|---|
| GPT-6.2 Sol, medium | 99.2 | 97 | 27 s | $0.054 |
| GPT-6.1 Terra, medium | 97.0 | 90 | 25 s | $0.034 |
| GPT-6.2 Sol, low | 98.6 | 97 | 12 s | $0.046 |

## The checker does a lot of the work

Models rarely write a clean plan of a real house at the first attempt. Of the 36 GPT runs in the third round, none did. Half had four errors or more in the first answer, and the most was 22. After one correction 29 runs had no errors left, and after two 35. The last one had one line dropped, a wardrobe.

On the drawn plans 184 of 290 runs were clean at once. This is why the cost of a plan depends on the picture: every correction sends the conversation again and waits for another full plan.

## Pictures that are not plans

Every Claude and GPT setting turned down the pictures of the houses from outside, in all 71 runs that finished. It cost between a tenth of a cent and seven cents to find out.

## The other models

Before the main test we ran a pilot on three of the drawn plans, with a still earlier prompt. It included nine models from other makers:

| Model | Score | Valid plans | Median time | Cost |
|---|---|---|---|---|
| Kimi K3 | 98.5 | 2 of 2 | 214 s | $0.318 |
| Kimi K2.5 | 35.9 | 2 of 3 | 205 s | $0.075 |
| Grok 4.7 | 32.9 | 1 of 3 | 497 s | $0.410 |
| Qwen3 VL 235B | 15.6 | 3 of 3 | 25 s | $0.016 |
| Nova 2 Lite | 12.0 | 2 of 3 | 16 s | $0.011 |
| Nova Pro | 2.7 | 1 of 3 | 22 s | $0.032 |
| Mistral Large 3 | 0.0 | 0 of 3 | 27 s | $0.024 |
| Gemma 3 27B | 0.0 | 0 of 3 | 38 s | $0.007 |
| Ministral 3 14B | 0.0 | 0 of 3 | 36 s | $0.008 |

Kimi K3 read two of the plans almost perfectly. On the third, an angled photograph, it had not finished after ten minutes. Grok 4.7 gave one very good plan and two unusable ones, at 40 cents a try. Kimi K2.5 got one plan right and lost the other two. The rest did not produce a plan that resembled the picture. GLM 5.4 was on our list too, but was not available to our account.

Three pictures are enough to rule a model out for our purpose, not to rank it. All of these might do better with a prompt written for them.

## What this does not show

- **Three houses are few**, and all three are drawn in one style. A difference of a point or two in the tables is noise.
- **We improved the prompt after seeing the first round** on the same three houses, and corrected the answers after the second. The scores may flatter the models on plans of another kind.
- **One of the contestants helped.** Claude Opus 5.5 was the coding agent that wrote the test, transcribed the three houses, made the mistakes described above, corrected them and drafted this post. It did not win.
- **Nothing here measures walls.** The [raster converter](../raster-to-plandl/) does, and it places them more closely than a model on the drawing styles it supports. We have not run it on these houses.
- **Prices and models change.** These are the prices and versions of one day.

Every finished run is in [runs.csv](runs.csv), with its score, its parts, time and cost.

## What we will do with it

Import uses GPT-6.2 Sol at medium effort. Since even a good reading puts some walls slightly off the drawing, the editor will lay the picture over the new plan, so you can compare the two and drag what is wrong. To try the same thing today, give a picture to an agent that has the [PlanDL skill](../../docs/ai-agents/), and have it run `plandl check` until the plan is clean.
