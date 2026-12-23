---
title: Which model reads a floor plan best?
seoTitle: "Which AI model reads floor plans best? 36 tested"
description: "A benchmark of 36 vision models reading one floor plan image into PlanDL: scores, prices, speed, and every model's plan with its mistakes marked in red."
linkTitle: Vision models compared
date: 2026-12-16
lastmod: 2026-12-17
topic: Review
plate: claude-fable-5.2.svg
teaser: "We gave 36 vision models the same picture of a house. GPT-6.2 Sol got nearly everything right for 16 cents. Five gave us no plan at all."
sidebar:
  hide: true
images: ["/og/blog/vision-models.png"]
imageAlt: "A house with three bedrooms, an office and a terrace, as Claude Fable 5.2 read it from a picture and wrote it in PlanDL"
---

{{< review-style >}}

<style>
  .vm-chart { --on: #257de0; --ink: #485466; --rule: rgba(127, 127, 127, 0.28); --bg: #ffffff; margin: 1.75rem 0; }
  html.dark .vm-chart { --on: #338ced; --ink: #a3adbb; --bg: #111111; }
  .vm-chart figcaption { font-size: 0.85rem; line-height: 1.45; color: var(--ink); margin-top: 0.75rem; }
  .vm-plot { padding: 0.5rem 0.5rem 1.75rem 2rem; }
  .vm-area { position: relative; height: 400px; border-bottom: 1px solid var(--ink); }
  .vm-area s { position: absolute; left: 0; right: 0; border-top: 1px solid var(--rule); text-decoration: none; }
  .vm-area em { position: absolute; font-style: normal; font-size: 0.75rem; color: var(--ink); white-space: nowrap; transform: translateX(-50%); }
  .vm-area em.y { left: -0.6rem; transform: translate(-100%, 50%); }
  .vm-area em.x { top: calc(100% + 6px); }
  .vm-area i { position: absolute; width: 12px; height: 12px; border-radius: 50%; box-sizing: border-box; transform: translate(-50%, 50%); background: color-mix(in srgb, var(--ink) 50%, var(--bg)); }
  .vm-area i.on { background: var(--on); box-shadow: 0 0 0 2px var(--bg); z-index: 1; }
  .vm-area i.ring { background: var(--bg); border: 2.5px solid var(--on); z-index: 1; }
  .vm-area u { position: absolute; width: 2px; background: var(--on); opacity: 0.5; transform: translateX(-50%); text-decoration: none; }
  .vm-area i span { position: absolute; left: 16px; top: -4px; font-style: normal; font-size: 0.78rem; line-height: 1.25; white-space: nowrap; }
  .vm-area i.l span { left: auto; right: 16px; }
  .vm-area i.lb span { left: auto; right: 0; top: 14px; }
  .vm-sheet { background: #ffffff; border: 1px solid rgba(127, 127, 127, 0.3); border-radius: 6px; padding: 12px; margin: 1.5rem 0; }
  .vm-sheet img { width: 100%; height: auto; margin: 0 !important; display: block; }
  .vm-plans { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px 16px; margin: 1.5rem 0; }
  .vm-plans figure { margin: 0; display: flex; flex-direction: column; gap: 8px; }
  .vm-plans a { display: flex; align-items: center; background: #ffffff; border: 1px solid rgba(127, 127, 127, 0.3); border-radius: 6px; padding: 8px; aspect-ratio: 5 / 4; overflow: hidden; }
  .vm-plans img { width: 100%; height: 100%; object-fit: contain; margin: 0 !important; display: block; }
  .vm-plans figcaption { font-size: 0.88rem; line-height: 1.45; }
  @media (max-width: 620px) {
    .vm-plans { grid-template-columns: minmax(0, 1fr); }
    .vm-plot { padding-right: 0; padding-left: 1.6rem; }
    .vm-area i span { font-size: 0.68rem; }
    .vm-area i:not(.on) span { display: none; }
  }
</style>

We gave 36 vision models the same picture of a house, and asked each to write it in PlanDL: every room, wall, door, window and piece of furniture. Then we scored the plans against the right one.

## The verdict

**Start with GPT-6.2 Sol.** It scored 96.5 out of 100 in two minutes, for 16 cents. Claude Fable 5.2 scored the same and placed the furniture best, but cost nine times as much.

- **GPT-6.3 Astra and Gemini 4 Neon are as good**, at 95.9 each. Astra was the fastest of the ten best, at 97 seconds and 52 cents.
- **For the least money, take Muse Ember 1.1.** It found every room for less than a cent, in 52 seconds, and scored 77. Expect to fix doors, windows and furniture.
- **Check any plan before you use it.** None of the 36 models got everything right.
- **To try one picture with nothing to set up,** use Import in the editor on [plandl.com](https://plandl.com/). It runs on GPT-6.3 Astra.

<div class="review-stats">
  <div class="review-stat"><b>36</b><span>models from 21 makers, each with one run</span></div>
  <div class="review-stat"><b>28</b><span>gave a plan that PlanDL accepts</span></div>
  <div class="review-stat"><b>9</b><span>of those turned the terrace into a room</span></div>
  <div class="review-stat"><b class="red">18</b><span>put furniture on other furniture or in the way of a door</span></div>
</div>

This is one picture and one run of each model. The same model can do better or worse next time, so treat scores a few points apart as equal.

## The house

<div class="vm-sheet"><img src="right-plan.svg" width="1200" height="951" alt="The right plan: an office, three bedrooms, three bathrooms and a row of small rooms round a living room with a kitchen, and a terrace cut into the top of the house"></div>

This is the right answer. The house has 14 rooms, 15 doors and openings, 13 windows and 47 pieces of furniture. **[Walk through it in 3D](https://plandl.com/view#2237YLrALV9Wxg4ty3P8C9j5LvH3wh5v2S2jUjoFn3H8?3d&roof&walk=0,8440,-3170,90,0)**, starting at the front door, or switch to the 2D plan there.

The picture was drawn from this plan, so we know exactly where everything is. It showed the models the same drawing, with the overall size and each room's area written on it, and no room names.

Each model also got PlanDL's specification, and up to three rounds with its checker, which says what is wrong with a plan but never what the picture shows. [The method](https://github.com/plandl/plandl-bench/blob/main/METHOD.md) has the details.

## The scores

<div class="pd-ranked">

| | Model | Maker | Score | Without the cap | Doors | Windows | Furniture | Time | Cost |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Claude Fable 5.2 | Anthropic | **96.5** |  | 100% | 100% | 98% | 4&nbsp;min | $1.49 |
| 2 | GPT-6.2 Sol | OpenAI | **96.5** |  | 100% | 100% | 88% | 2&nbsp;min | $0.16 |
| 3 | GPT-6.3 Astra | OpenAI | **95.9** |  | 100% | 100% | 86% | 2&nbsp;min | $0.52 |
| 4 | Gemini 4 Neon | Google | **95.9** |  | 100% | 100% | 92% | 11&nbsp;min | $1.09 |
| 5 | Qwen4 Max | Qwen | **92.5** |  | 97% | 100% | 85% | 17&nbsp;min | $0.50 |
| 6 | Claude Opus 5.5 | Anthropic | **91.6** |  | 97% | 96% | 87% | 4&nbsp;min | $0.68 |
| 7 | Kimi K3.1 Pro | MoonshotAI | **91.0** |  | 93% | 100% | 85% | 8&nbsp;min | $0.64 |
| 8 | Gemini 4 Carbon | Google | **80.0** | 94.5 | 100% | 96% | 95% | 21&nbsp;min | $2.18 |
| 9 | GPT-6.1 Terra | OpenAI | **80.0** | 93.9 | 100% | 100% | 85% | 6&nbsp;min | $0.10 |
| 10 | Gemini 4 Hydrogen | Google | **80.0** | 85.6 | 83% | 96% | 81% | 4&nbsp;min | $0.42 |
| 11 | GLM 5.3 Flash | Z.ai | **80.0** | 80.8 | 93% | 77% | 66% | 8&nbsp;min | $0.072 |
| 12 | Muse Ember 1.1 | Meta | **76.6** |  | 90% | 64% | 56% | 52&nbsp;s | $0.008 |
| 13 | GLM 5.4 | Z.ai | **75.3** |  | 80% | 96% | 68% | 4&nbsp;min | $0.37 |
| 14 | Muse Wonder | Meta | **74.9** |  | 93% | 64% | 64% | 2&nbsp;min | $0.46 |
| 15 | Gemini 4 Argon | Google | **72.9** |  | 93% | 92% | 64% | 2&nbsp;min | $0.31 |
| 16 | DeepSeek V4.1 Flash 1214 | DeepSeek | **72.2** |  | 87% | 67% | 46% | 15&nbsp;min | $0.057 |
| 17 | Claude Sonnet 5.5 | Anthropic | **69.0** |  | 100% | 92% | 16% | 81&nbsp;s | $0.19 |
| 18 | MiMo-V2.6-Pro | Xiaomi | **65.2** |  | 73% | 50% | 50% | 24&nbsp;min | $0.81 |
| 19 | Claude Haiku 5.5 | Anthropic | **64.9** |  | 71% | 70% | 46% | 4&nbsp;min | $0.032 |
| 20 | Qwen4 35B A3B | Qwen | **55.0** |  | 48% | 70% | 39% | 2&nbsp;min | $0.018 |
| 21 | Muse Spark 1.3 | Meta | **46.2** |  | 26% | 69% | 38% | 7&nbsp;min | $0.23 |
| 22 | Glimpse | Elorian | **45.1** |  | 40% | 54% | 33% | 3&nbsp;min | $0.14 |
| 23 | GPT-6 Luna | OpenAI | **37.7** |  | 39% | 61% | 23% | 2&nbsp;min | $0.013 |
| 24 | Qwen3.8 Flash | Qwen | **36.7** |  | 32% | 52% | 31% | 18&nbsp;min | $0.040 |
| 25 | Mistral Large 4 | Mistral | **33.3** |  | 13% | 36% | 24% | 30&nbsp;min | $0.42 |
| 26 | Gemma 4 31B | Google | **31.3** |  | 18% | 12% | 19% | 56&nbsp;s | $0.014 |
| 27 | Inkling 2 Small | Thinking Machines | **29.6** |  | 13% | 61% | 21% | 5&nbsp;min | $0.065 |
| 28 | Nemotron 3.5 Super VL | NVIDIA | **17.5** |  | 0% | 17% | 15% | 3&nbsp;min | $0.067 |

</div>

Doors, windows and furniture are three parts of the score; the [full table](https://github.com/plandl/plandl-bench/blob/main/results/README.md) has the rest. **The cap:** a plan with furniture on other furniture, in a door's swing or across a doorway gets 80 at most, because somebody has to fix it first. [How the score works](https://github.com/plandl/plandl-bench/blob/main/METHOD.md#the-score)

<figure class="vm-chart"><div class="vm-plot" role="img" aria-label="Score against cost for the 28 models that gave a valid plan; the same numbers are in the table above"><div class="vm-area"><s style="bottom:20%"></s><em class="y" style="bottom:20%">20</em><s style="bottom:40%"></s><em class="y" style="bottom:40%">40</em><s style="bottom:60%"></s><em class="y" style="bottom:60%">60</em><s style="bottom:80%"></s><em class="y" style="bottom:80%">80</em><s style="bottom:100%"></s><em class="y" style="bottom:100%">100</em><em class="x" style="left:6.03%">$0.01</em><em class="x" style="left:24.59%">$0.03</em><em class="x" style="left:44.94%">$0.10</em><em class="x" style="left:63.51%">$0.30</em><em class="x" style="left:83.85%">$1.00</em><i class="on lb" style="left:90.62%;bottom:96.52%" title="Claude Fable 5.2: 96.5, $1.49"><span>Fable 5.2</span></i><i class="on" style="left:52.66%;bottom:96.51%" title="GPT-6.2 Sol: 96.5, $0.16"><span>GPT-6.2 Sol</span></i><i style="left:72.64%;bottom:95.87%" title="GPT-6.3 Astra: 95.9, $0.52"><span>GPT-6.3 Astra</span></i><i style="left:85.25%;bottom:95.87%" title="Gemini 4 Neon: 95.9, $1.09"></i><i style="left:72.26%;bottom:92.51%" title="Qwen4 Max: 92.5, $0.50"></i><i style="left:77.23%;bottom:91.58%" title="Claude Opus 5.5: 91.6, $0.68"><span>Opus 5.5</span></i><i style="left:76.29%;bottom:90.96%" title="Kimi K3.1 Pro: 91.0, $0.64"></i><u style="left:97.02%;bottom:80.00%;height:14.48%"></u><i class="ring" style="left:97.02%;bottom:94.48%" title="Gemini 4 Carbon: 80.0, 94.5 without the cap, $2.18"></i><i class="l" style="left:97.02%;bottom:80.00%" title="Gemini 4 Carbon: 80.0, 94.5 without the cap, $2.18"><span>Gemini 4 Carbon</span></i><u style="left:45.15%;bottom:80.00%;height:13.86%"></u><i class="ring" style="left:45.15%;bottom:93.86%" title="GPT-6.1 Terra: 80.0, 93.9 without the cap, $0.10"></i><i class="on" style="left:45.15%;bottom:80.00%" title="GPT-6.1 Terra: 80.0, 93.9 without the cap, $0.10"><span>GPT-6.1 Terra</span></i><u style="left:69.11%;bottom:80.00%;height:5.60%"></u><i class="ring" style="left:69.11%;bottom:85.60%" title="Gemini 4 Hydrogen: 80.0, 85.6 without the cap, $0.42"></i><i style="left:69.11%;bottom:80.00%" title="Gemini 4 Hydrogen: 80.0, 85.6 without the cap, $0.42"></i><u style="left:39.42%;bottom:80.00%;height:0.81%"></u><i class="ring" style="left:39.42%;bottom:80.81%" title="GLM 5.3 Flash: 80.0, 80.8 without the cap, $0.072"></i><i class="on l" style="left:39.42%;bottom:80.00%" title="GLM 5.3 Flash: 80.0, 80.8 without the cap, $0.072"><span>GLM 5.3 Flash</span></i><i class="on" style="left:2.43%;bottom:76.59%" title="Muse Ember 1.1: 76.6, $0.008"><span>Muse Ember 1.1</span></i><i style="left:67.14%;bottom:75.30%" title="GLM 5.4: 75.3, $0.37"></i><i style="left:70.61%;bottom:74.90%" title="Muse Wonder: 74.9, $0.46"></i><i style="left:64.32%;bottom:72.89%" title="Gemini 4 Argon: 72.9, $0.31"></i><i style="left:35.40%;bottom:72.22%" title="DeepSeek V4.1 Flash 1214: 72.2, $0.057"></i><i style="left:55.94%;bottom:68.97%" title="Claude Sonnet 5.5: 69.0, $0.19"><span>Sonnet 5.5</span></i><i style="left:80.38%;bottom:65.15%" title="MiMo-V2.6-Pro: 65.2, $0.81"></i><i style="left:25.74%;bottom:64.87%" title="Claude Haiku 5.5: 64.9, $0.032"></i><i style="left:15.63%;bottom:54.96%" title="Qwen4 35B A3B: 55.0, $0.018"></i><i style="left:58.90%;bottom:46.16%" title="Muse Spark 1.3: 46.2, $0.23"></i><i style="left:50.37%;bottom:45.13%" title="Glimpse: 45.1, $0.14"></i><i style="left:10.17%;bottom:37.75%" title="GPT-6 Luna: 37.7, $0.013"></i><i style="left:29.30%;bottom:36.73%" title="Qwen3.8 Flash: 36.7, $0.040"></i><i style="left:69.25%;bottom:33.34%" title="Mistral Large 4: 33.3, $0.42"></i><i style="left:11.89%;bottom:31.25%" title="Gemma 4 31B: 31.3, $0.014"></i><i style="left:37.65%;bottom:29.65%" title="Inkling 2 Small: 29.6, $0.065"></i><i style="left:38.24%;bottom:17.48%" title="Nemotron 3.5 Super VL: 17.5, $0.067"><span>Nemotron 3.5 Super VL</span></i></div></div><figcaption>Score against cost per plan, on a logarithmic cost scale. Better is up and to the left. Blue: no cheaper model read the plan better. A ring is the score without the cap. On a computer, hover over a dot for its name. The table above names every model.</figcaption></figure>

## Five models with no plan

They score 0, for different reasons:

- **Grok 4.7, Step 5 and Nova 2 Lite** wrote plans that PlanDL still refused after three rounds. Grok came closest: two of its rooms were thinner than their own walls.
- **Command A+** said that the picture was too complex.
- **Ling 3.2 Air** used up its first answer on reasoning, then said that it couldn't do it reliably.

MiniMax M4, Hy4 and Seed 2.1 Turbo have no score. Each had two tries, and neither finished within the 30 minutes we allowed.

## Every model's plan

Best score first. The rooms, walls, doors and furniture are the model's; PlanDL only draws them.

**Red is what PlanDL's checker finds wrong in the plan itself.** It hasn't seen the picture, so it can't mark a missing window or a room in the wrong place. For those, compare with the right plan above, where it finds nothing wrong. Many of the marks are small, such as a wardrobe a few centimetres too shallow. Click a plan to see it larger; the [list of every numbered issue](https://github.com/plandl/plandl-bench/blob/main/results/plans.md) is on GitHub.

<div class="vm-plans">
  <figure><a href="claude-fable-5.2.svg"><img src="claude-fable-5.2.svg" width="1200" height="952" alt="Claude Fable 5.2's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Claude Fable 5.2 · 96.5</b><br>The best at furniture: 45 of the 47 pieces, nearly all in their places. Two wardrobes are too shallow for hangers (1, 2).</figcaption></figure>
  <figure><a href="gpt-6.2-sol.svg"><img src="gpt-6.2-sol.svg" width="1200" height="952" alt="GPT-6.2 Sol's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GPT-6.2 Sol · 96.5</b><br>Every room, door and window is right, and the rooms' sizes are about 1% off. It took the pantry's shelves for wardrobes (5, 6, 7).</figcaption></figure>
  <figure><a href="gpt-6.3-astra.svg"><img src="gpt-6.3-astra.svg" width="1200" height="952" alt="GPT-6.3 Astra's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GPT-6.3 Astra · 95.9</b><br>As exact as GPT-6.2 Sol. It took the shelves in the office and the pantry for wardrobes (2, 4, 5, 6).</figcaption></figure>
  <figure><a href="gemini-4-neon.svg"><img src="gemini-4-neon.svg" width="1200" height="936" alt="Gemini 4 Neon's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Gemini 4 Neon · 95.9</b><br>Every room, door and window. One bathroom has a shower where the corner bathtub should be.</figcaption></figure>
  <figure><a href="qwen4-max.svg"><img src="qwen4-max.svg" width="1200" height="946" alt="Qwen4 Max's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Qwen4 Max · 92.5</b><br>It split a bathroom in two, and a door lands on the line between the halves (4). So there is no way into that bathroom or the sauna (2, 3).</figcaption></figure>
  <figure><a href="claude-opus-5.5.svg"><img src="claude-opus-5.5.svg" width="1200" height="952" alt="Claude Opus 5.5's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Claude Opus 5.5 · 91.6</b><br>The same slip with the same door (4). The terrace and the pantry are empty.</figcaption></figure>
  <figure><a href="kimi-k3.1-pro.svg"><img src="kimi-k3.1-pro.svg" width="1200" height="952" alt="Kimi K3.1 Pro's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Kimi K3.1 Pro · 91.0</b><br>Every window. The office has a second sofa instead of a desk, and two doors get in each other's way (1).</figcaption></figure>
  <figure><a href="gemini-4-carbon.svg"><img src="gemini-4-carbon.svg" width="1200" height="921" alt="Gemini 4 Carbon's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Gemini 4 Carbon · 80.0</b> (94.5 without the cap)<br>Every room and door. One chair on the terrace is in the swing of the door (3), and that costs it 14 points.</figcaption></figure>
  <figure><a href="gpt-6.1-terra.svg"><img src="gpt-6.1-terra.svg" width="1200" height="955" alt="GPT-6.1 Terra's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GPT-6.1 Terra · 80.0</b> (93.9 without the cap)<br>A bathtub overlaps the washing machine and is in the swing of a door (7, 8), and a wardrobe blocks another door (6).</figcaption></figure>
  <figure><a href="gemini-4-hydrogen.svg"><img src="gemini-4-hydrogen.svg" width="1200" height="929" alt="Gemini 4 Hydrogen's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Gemini 4 Hydrogen · 80.0</b> (85.6 without the cap)<br>The dressing room has no way into the living room, so a bedroom and a bathroom are cut off too (1, 3, 4).</figcaption></figure>
  <figure><a href="glm-5.3-flash.svg"><img src="glm-5.3-flash.svg" width="1200" height="941" alt="GLM 5.3 Flash's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GLM 5.3 Flash · 80.0</b> (80.8 without the cap)<br>A toilet is in the swing of a door (9), and the sauna became a laundry.</figcaption></figure>
  <figure><a href="muse-ember-1.1.svg"><img src="muse-ember-1.1.svg" width="1200" height="965" alt="Muse Ember 1.1's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Muse Ember 1.1 · 76.6</b><br>Every room for less than a cent. But the office became a bedroom with no bed (1), and the kitchen island is missing.</figcaption></figure>
  <figure><a href="glm-5.4.svg"><img src="glm-5.4.svg" width="1200" height="958" alt="GLM 5.4's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GLM 5.4 · 75.3</b><br>The sauna became a pantry, and a wardrobe in the real pantry is in the swing of the door (8).</figcaption></figure>
  <figure><a href="muse-wonder.svg"><img src="muse-wonder.svg" width="1200" height="942" alt="Muse Wonder's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Muse Wonder · 74.9</b><br>A sink stands on a toilet (19), and the sofa blocks a door (12).</figcaption></figure>
  <figure><a href="gemini-4-argon.svg"><img src="gemini-4-argon.svg" width="1200" height="1051" alt="Gemini 4 Argon's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Gemini 4 Argon · 72.9</b><br>Every room, but the terrace is 4.5 m deep instead of 2.7. The bench blocks the sauna's door (15).</figcaption></figure>
  <figure><a href="deepseek-v4.1-flash-1214.svg"><img src="deepseek-v4.1-flash-1214.svg" width="1200" height="913" alt="DeepSeek V4.1 Flash 1214's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>DeepSeek V4.1 Flash 1214 · 72.2</b><br>The hob and the sink are on the wrong wall, a wardrobe overlaps a bed (3), and the sofa blocks an opening (13).</figcaption></figure>
  <figure><a href="claude-sonnet-5.5.svg"><img src="claude-sonnet-5.5.svg" width="1200" height="953" alt="Claude Sonnet 5.5's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Claude Sonnet 5.5 · 69.0</b><br>Every room and door is right, but there are only four pieces of furniture: three beds and a table.</figcaption></figure>
  <figure><a href="mimo-v2.6-pro.svg"><img src="mimo-v2.6-pro.svg" width="1200" height="933" alt="MiMo-V2.6-Pro's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>MiMo-V2.6-Pro · 65.2</b><br>The terrace became a dining room, so the living room has no daylight (1). There are 19 windows instead of 13.</figcaption></figure>
  <figure><a href="claude-haiku-5.5.svg"><img src="claude-haiku-5.5.svg" width="1200" height="849" alt="Claude Haiku 5.5's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Claude Haiku 5.5 · 64.9</b><br>The terrace became a room, the front porch is missing, and so are 30 of the 47 pieces of furniture.</figcaption></figure>
  <figure><a href="qwen4-35b-a3b.svg"><img src="qwen4-35b-a3b.svg" width="1200" height="936" alt="Qwen4 35B A3B's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Qwen4 35B A3B · 55.0</b><br>The terrace became a room, and a bedroom became the kitchen. The living room has no daylight (3).</figcaption></figure>
  <figure><a href="muse-spark-1.3.svg"><img src="muse-spark-1.3.svg" width="1200" height="933" alt="Muse Spark 1.3's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Muse Spark 1.3 · 46.2</b><br>A wardrobe overlaps a bed (13), and the hob stands in front of the terrace door (18).</figcaption></figure>
  <figure><a href="glimpse.svg"><img src="glimpse.svg" width="1200" height="501" alt="Glimpse's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Glimpse · 45.1</b><br>It took three small rooms for staircases, up to a second floor that isn't there.</figcaption></figure>
  <figure><a href="gpt-6-luna.svg"><img src="gpt-6-luna.svg" width="1200" height="933" alt="GPT-6 Luna's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GPT-6 Luna · 37.7</b><br>The terrace became a room, and a strip through the middle of the house belongs to no room (1 to 21).</figcaption></figure>
  <figure><a href="qwen3.8-flash.svg"><img src="qwen3.8-flash.svg" width="1200" height="824" alt="Qwen3.8 Flash's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Qwen3.8 Flash · 36.7</b><br>A bedroom can only be entered through a bathroom (5), and the sofa blocks a door (12).</figcaption></figure>
  <figure><a href="mistral-large-4-0.svg"><img src="mistral-large-4-0.svg" width="1200" height="974" alt="Mistral Large 4's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Mistral Large 4 · 33.3</b><br>A bedroom has no door (2), the living room has no daylight (3), and eight pieces of furniture are misplaced.</figcaption></figure>
  <figure><a href="gemma-4-31b-it.svg"><img src="gemma-4-31b-it.svg" width="1200" height="1036" alt="Gemma 4 31B's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Gemma 4 31B · 31.3</b><br>From the front door you can't get to 11 of its 14 rooms, and there are 4 windows instead of 13.</figcaption></figure>
  <figure><a href="inkling-2-small.svg"><img src="inkling-2-small.svg" width="1200" height="949" alt="Inkling 2 Small's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Inkling 2 Small · 29.6</b><br>The terrace became a dining room. The washing machine stands in a shower (27), and the fridge overlaps the TV stand (15).</figcaption></figure>
  <figure><a href="nemotron-3.5-super-vl.svg"><img src="nemotron-3.5-super-vl.svg" width="1200" height="849" alt="Nemotron 3.5 Super VL's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Nemotron 3.5 Super VL · 17.5</b><br>Only 7 of the 14 rooms are where they should be, and no door joins the right two rooms.</figcaption></figure>
</div>

## What goes wrong

**Furniture in the way.** Eighteen of the 28 plans have at least one misplaced piece. The checker tells the model about these once, and the model may still leave them. This is what holds four models at 80. Gemini 4 Carbon would have scored 94.5, but one chair on the terrace stands where the door opens.

**The terrace.** It is cut into the top of the house. Nine models closed it off as a room, which usually leaves the living room without a window. The 17 best all got it right.

**The sauna.** Nothing in the picture says what that room is, only a bench and a heater. Fifteen models worked it out, all of the ten best among them. The others made it a pantry, a laundry or a hall, or didn't say.

**A clean plan can still be wrong.** Claude Sonnet 5.5 has only two marks in red, and it left out 43 of the 47 pieces of furniture. The checker knows how homes work. Only a comparison with the picture shows whether this is the right home.

**A higher price doesn't always help.** Gemini 4 Carbon cost the most, $2.18, and came eighth. GPT-6.1 Terra cost 10 cents and read the house about as well, with the same score.

## How far to trust this

- **One house, drawn in one style.** The picture is clean, and PlanDL drew it. A scan or a photo may be harder to read, and could change the order.
- **One run each.** It shows what a model can do, not how often.
- **The instructions were written with GPT and Claude models**, and improved on three houses, one of them with almost the same layout as this one. That may favour both.
- **One of the contestants helped.** Claude Opus 5.5 was the coding agent that wrote the benchmark and drafted this post. It came sixth.

The first version of this page, from 16 December, used another picture and an earlier PlanDL. Its scores can't be compared with these.

## Run it yourself

Everything is in [plandl/plandl-bench](https://github.com/plandl/plandl-bench) on GitHub:

- [how to run it](https://github.com/plandl/plandl-bench#running-it), with this house and twelve smaller homes
- [the method and the scoring](https://github.com/plandl/plandl-bench/blob/main/METHOD.md)
- [every answer of every model](https://github.com/plandl/plandl-bench/blob/main/results/runs.jsonl)

Whichever way you read a picture, [check the plan](../../docs/check-ai-floor-plans/) before you rely on it.
