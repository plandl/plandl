---
title: Which model reads a floor plan best?
seoTitle: "Which AI model reads floor plans best? 36 tested"
description: "36 vision models turned the same floor plan into PlanDL. Scores, prices, speed, and every model's plan with its mistakes marked in red."
linkTitle: Vision models compared
date: 2026-12-16
topic: Review
plate: gpt-6.3-astra.svg
teaser: "We gave 36 vision models the same picture of a house. GPT-6.3 Astra got nearly everything right for 46 cents. Six gave us no plan at all."
sidebar:
  hide: true
images: ["/og/blog/vision-models.png"]
imageAlt: "A four-bedroom house with a terrace, as GPT-6.3 Astra read it from a picture and wrote it in PlanDL"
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
  .vm-area i.b span { left: 0; top: 14px; }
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

**GPT-6.3 Astra reads a floor plan best.** It scored 96 out of 100 in 83 seconds, for 46 cents. Gemini 4 Carbon did as well, but took 23 minutes and cost four times as much.

- **For less money, take GPT-6.2 Sol.** It read nearly everything right for 16 cents. But it put two pieces of furniture at a bathroom door, and a plan with that kind of mistake scores 80 at most.
- **GPT-6.1 Terra is the cheapest we would start from**, at 7 cents. It found every room, but one of its bedrooms has no door.
- **Check any plan before you use it.** None of the 36 models got everything right.

<div class="review-stats">
  <div class="review-stat"><b>36</b><span>models from 21 makers, each with one run</span></div>
  <div class="review-stat"><b>28</b><span>gave a plan that PlanDL accepts</span></div>
  <div class="review-stat"><b>16</b><span>of those turned the terrace into a room</span></div>
  <div class="review-stat"><b class="red">12</b><span>put furniture on other furniture or in the way of a door</span></div>
</div>

This is one picture and one run of each model. The same model can do better or worse next time, so treat scores a few points apart as equal.

## The house

<div class="vm-sheet"><img src="right-plan.svg" alt="The right plan: four bedrooms, three bathrooms and a row of small rooms round a living room with a kitchen, and a terrace cut into the top of the house"></div>

This is the right answer: our own transcription of an architect's drawing. The house has 14 rooms, 15 doors and openings, 13 windows and 44 pieces of furniture.

The drawing says very little in words. It gives the overall width and depth, an area in each room and a single word, "shower" in Russian. A model has to tell a bedroom by its bed, and measure every wall for itself. We don't show the drawing here because we don't have the rights to it.

Each model also got PlanDL's specification, and up to three rounds with its checker, which says what is wrong with a plan but never what the picture shows. [The method](https://github.com/plandl/plandl-bench/blob/main/METHOD.md) has the details.

## The scores

| | Model | Maker | Score | Without the cap | Doors | Windows | Furniture | Time | Cost |
|---|---|---|---|---|---|---|---|---|---|
| 1 | GPT-6.3 Astra | OpenAI | **96.1** |  | 100% | 100% | 87% | 83&nbsp;s | $0.46 |
| 2 | Gemini 4 Carbon | Google | **95.8** |  | 100% | 100% | 95% | 23&nbsp;min | $1.80 |
| 3 | Gemini 4 Neon | Google | **92.8** |  | 100% | 96% | 88% | 6&nbsp;min | $0.55 |
| 4 | Claude Fable 5.2 | Anthropic | **89.4** |  | 93% | 79% | 81% | 2&nbsp;min | $0.85 |
| 5 | Gemini 4 Hydrogen | Google | **87.5** |  | 100% | 75% | 78% | 3&nbsp;min | $0.29 |
| 6 | Qwen4 Max | Qwen | **82.0** |  | 84% | 69% | 75% | 20&nbsp;min | $0.45 |
| 7 | GPT-6.2 Sol | OpenAI | **80.0** | 93.5 | 100% | 96% | 82% | 3&nbsp;min | $0.16 |
| 8 | Gemini 4 Argon | Google | **80.0** | 87.1 | 100% | 100% | 72% | 2&nbsp;min | $0.45 |
| 9 | GPT-6.1 Terra | OpenAI | **80.0** | 83.9 | 90% | 82% | 73% | 3&nbsp;min | $0.070 |
| 10 | Claude Opus 5.5 | Anthropic | **77.8** |  | 87% | 75% | 67% | 2&nbsp;min | $0.49 |
| 11 | MiniMax M4 | MiniMax | **71.9** |  | 76% | 50% | 69% | 17&nbsp;min | $0.28 |
| 12 | DeepSeek V4.1 Flash 1214 | DeepSeek | **71.1** |  | 93% | 57% | 43% | 10&nbsp;min | $0.062 |
| 13 | Inkling 2 Small | Thinking Machines | **70.8** |  | 87% | 67% | 58% | 3&nbsp;min | $0.090 |
| 14 | Claude Haiku 5.5 | Anthropic | **68.0** |  | 80% | 48% | 44% | 4&nbsp;min | $0.032 |
| 15 | Hy4 | Tencent | **58.3** |  | 65% | 53% | 30% | 19&nbsp;min | $0.41 |
| 16 | Kimi K3.1 Pro | MoonshotAI | **57.8** |  | 47% | 67% | 55% | 5&nbsp;min | $0.44 |
| 17 | GLM 5.4 | Z.ai | **56.0** |  | 71% | 40% | 47% | 4&nbsp;min | $0.27 |
| 18 | Claude Sonnet 5.5 | Anthropic | **54.5** |  | 71% | 44% | 0% | 34&nbsp;s | $0.13 |
| 19 | Muse Wonder | Meta | **52.7** |  | 65% | 55% | 40% | 2&nbsp;min | $0.41 |
| 20 | Glimpse | Elorian | **44.2** |  | 53% | 40% | 27% | 5&nbsp;min | $0.25 |
| 21 | Qwen3.8 Flash Next | Qwen | **41.0** |  | 28% | 48% | 34% | 30&nbsp;min | $0.039 |
| 22 | GPT-6 Luna | OpenAI | **40.9** |  | 32% | 48% | 17% | 72&nbsp;s | $0.009 |
| 23 | Mistral Large 4 | Mistral | **38.8** |  | 21% | 52% | 27% | 22&nbsp;min | $0.31 |
| 24 | Muse Ember | Meta | **35.9** |  | 34% | 40% | 24% | 61&nbsp;s | $0.014 |
| 25 | Gemma 4 31B | Google | **34.9** |  | 31% | 48% | 25% | 75&nbsp;s | $0.017 |
| 26 | GLM 5.3 Flash | Z.ai | **32.8** |  | 33% | 24% | 32% | 10&nbsp;min | $0.092 |
| 27 | Muse Spark 1.3 | Meta | **30.2** |  | 19% | 40% | 14% | 6&nbsp;min | $0.16 |
| 28 | Nemotron 3.5 Super VL | NVIDIA | **27.1** |  | 0% | 48% | 24% | 4&nbsp;min | $0.074 |

Doors, windows and furniture are three parts of the score; the [full table](https://github.com/plandl/plandl-bench/blob/main/results/README.md) has the rest. **The cap:** a plan with furniture on other furniture, in a door's swing or across a doorway gets 80 at most, because somebody has to fix it first. [How the score works](https://github.com/plandl/plandl-bench/blob/main/METHOD.md#the-score)

<figure class="vm-chart"><div class="vm-plot" role="img" aria-label="Score against cost for the 28 models that gave a valid plan; the same numbers are in the table above"><div class="vm-area"><s style="bottom:20%"></s><em class="y" style="bottom:20%">20</em><s style="bottom:40%"></s><em class="y" style="bottom:40%">40</em><s style="bottom:60%"></s><em class="y" style="bottom:60%">60</em><s style="bottom:80%"></s><em class="y" style="bottom:80%">80</em><s style="bottom:100%"></s><em class="y" style="bottom:100%">100</em><em class="x" style="left:6.03%">$0.01</em><em class="x" style="left:24.59%">$0.03</em><em class="x" style="left:44.94%">$0.10</em><em class="x" style="left:63.51%">$0.30</em><em class="x" style="left:83.85%">$1.00</em><i class="on l" style="left:70.64%;bottom:96.14%" title="GPT-6.3 Astra: 96.1, $0.46"><span>GPT-6.3 Astra</span></i><i class="l" style="left:93.80%;bottom:95.77%" title="Gemini 4 Carbon: 95.8, $1.80"><span>Gemini 4 Carbon</span></i><i style="left:73.66%;bottom:92.84%" title="Gemini 4 Neon: 92.8, $0.55"></i><i style="left:81.07%;bottom:89.40%" title="Claude Fable 5.2: 89.4, $0.85"><span>Fable 5.2</span></i><i style="left:62.76%;bottom:87.45%" title="Gemini 4 Hydrogen: 87.5, $0.29"></i><i style="left:70.48%;bottom:82.04%" title="Qwen4 Max: 82.0, $0.45"></i><u style="left:53.00%;bottom:80.00%;height:13.50%"></u><i class="ring" style="left:53.00%;bottom:93.50%" title="GPT-6.2 Sol: 80.0, 93.5 without the cap, $0.16"></i><i class="on" style="left:53.00%;bottom:80.00%" title="GPT-6.2 Sol: 80.0, 93.5 without the cap, $0.16"><span>GPT-6.2 Sol</span></i><u style="left:70.47%;bottom:80.00%;height:7.15%"></u><i class="ring" style="left:70.47%;bottom:87.15%" title="Gemini 4 Argon: 80.0, 87.1 without the cap, $0.45"></i><i style="left:70.47%;bottom:80.00%" title="Gemini 4 Argon: 80.0, 87.1 without the cap, $0.45"></i><u style="left:38.90%;bottom:80.00%;height:3.91%"></u><i class="ring" style="left:38.90%;bottom:83.91%" title="GPT-6.1 Terra: 80.0, 83.9 without the cap, $0.070"></i><i class="on l" style="left:38.90%;bottom:80.00%" title="GPT-6.1 Terra: 80.0, 83.9 without the cap, $0.070"><span>GPT-6.1 Terra</span></i><i style="left:71.90%;bottom:77.82%" title="Claude Opus 5.5: 77.8, $0.49"><span>Opus 5.5</span></i><i style="left:62.05%;bottom:71.94%" title="MiniMax M4: 71.9, $0.28"></i><i class="on b" style="left:36.76%;bottom:71.05%" title="DeepSeek V4.1 Flash 1214: 71.1, $0.062"><span>DeepSeek V4.1 Flash</span></i><i style="left:43.12%;bottom:70.80%" title="Inkling 2 Small: 70.8, $0.090"></i><i class="on l" style="left:25.58%;bottom:68.03%" title="Claude Haiku 5.5: 68.0, $0.032"><span>Haiku 5.5</span></i><i style="left:68.87%;bottom:58.27%" title="Hy4: 58.3, $0.41"></i><i style="left:69.84%;bottom:57.81%" title="Kimi K3.1 Pro: 57.8, $0.44"></i><i style="left:61.79%;bottom:56.01%" title="GLM 5.4: 56.0, $0.27"></i><i style="left:49.53%;bottom:54.47%" title="Claude Sonnet 5.5: 54.5, $0.13"><span>Sonnet 5.5</span></i><i style="left:68.61%;bottom:52.75%" title="Muse Wonder: 52.7, $0.41"><span>Muse Wonder</span></i><i style="left:60.48%;bottom:44.20%" title="Glimpse: 44.2, $0.25"></i><i style="left:28.89%;bottom:40.96%" title="Qwen3.8 Flash Next: 41.0, $0.039"></i><i class="on" style="left:3.44%;bottom:40.87%" title="GPT-6 Luna: 40.9, $0.009"><span>GPT-6 Luna</span></i><i style="left:64.19%;bottom:38.84%" title="Mistral Large 4: 38.8, $0.31"></i><i style="left:12.03%;bottom:35.90%" title="Muse Ember: 35.9, $0.014"></i><i style="left:14.86%;bottom:34.87%" title="Gemma 4 31B: 34.9, $0.017"></i><i style="left:43.50%;bottom:32.84%" title="GLM 5.3 Flash: 32.8, $0.092"></i><i style="left:53.03%;bottom:30.21%" title="Muse Spark 1.3: 30.2, $0.16"></i><i style="left:39.86%;bottom:27.08%" title="Nemotron 3.5 Super VL: 27.1, $0.074"><span>Nemotron 3.5 Super VL</span></i></div></div><figcaption>Score against cost per plan, on a logarithmic cost scale. Better is up and to the left. Blue: no cheaper model read the plan better. A ring is the score without the cap. Hover over a dot for its name.</figcaption></figure>

## Six models with no plan

They score 0, for different reasons:

- **Grok 4.7** said three times that it was about to measure the picture, and stopped there.
- **Command A+** said it couldn't see the picture.
- **Ling 3.2 Air** used up its whole answer on reasoning, three times.
- **Qwen4 35B A3B, Step 5 and Nova 2 Lite** wrote plans that still had errors after three rounds.

Seed 2.1 Turbo and MiMo-V2.6-Pro have no score, because they didn't finish within the 30 minutes we allowed.

## Every model's plan

Best score first. The rooms, walls, doors and furniture are the model's; PlanDL only draws them.

**Red is what PlanDL's checker finds wrong in the plan itself.** It hasn't seen the picture, so it can't mark a missing window or a room in the wrong place. For those, compare with the right plan above. We left out the kinds of warning that the right plan gets too, such as tight clearances. Click a plan to see it larger; the [list of every numbered issue](https://github.com/plandl/plandl-bench/blob/main/results/plans.md) is on GitHub.

<div class="vm-plans">
  <figure><a href="gpt-6.3-astra.svg"><img src="gpt-6.3-astra.svg" alt="GPT-6.3 Astra's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GPT-6.3 Astra · 96</b><br>Every room, door and window is in its place. It took the sauna for a storage room, and two wardrobes are too shallow (1, 2).</figcaption></figure>
  <figure><a href="gemini-4-carbon.svg"><img src="gemini-4-carbon.svg" alt="Gemini 4 Carbon's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Gemini 4 Carbon · 96</b><br>The best at furniture, down to the bench in the sauna. One open door gets in the way of another (1).</figcaption></figure>
  <figure><a href="gemini-4-neon.svg"><img src="gemini-4-neon.svg" alt="Gemini 4 Neon's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Gemini 4 Neon · 93</b><br>Every room and door, and all but one window. Two doors get in each other's way here too (1).</figcaption></figure>
  <figure><a href="claude-fable-5.2.svg"><img src="claude-fable-5.2.svg" alt="Claude Fable 5.2's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Claude Fable 5.2 · 89</b><br>Every room, but no front porch, some windows are on the wrong wall, and the hob is under a window (2).</figcaption></figure>
  <figure><a href="gemini-4-hydrogen.svg"><img src="gemini-4-hydrogen.svg" alt="Gemini 4 Hydrogen's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Gemini 4 Hydrogen · 87</b><br>Nothing in red and every door is right. The dining table is turned, and some windows are missing.</figcaption></figure>
  <figure><a href="qwen4-max.svg"><img src="qwen4-max.svg" alt="Qwen4 Max's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Qwen4 Max · 82</b><br>The terrace became a room, which leaves the living room with no daylight (1).</figcaption></figure>
  <figure><a href="gpt-6.2-sol.svg"><img src="gpt-6.2-sol.svg" alt="GPT-6.2 Sol's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GPT-6.2 Sol · 80</b> (94 without the cap)<br>Almost everything is right, but a cabinet and a wardrobe stand at a bathroom door (2, 3).</figcaption></figure>
  <figure><a href="gemini-4-argon.svg"><img src="gemini-4-argon.svg" alt="Gemini 4 Argon's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Gemini 4 Argon · 80</b> (87 without the cap)<br>The TV stand is in the swing of a door (1), and the front porch is missing.</figcaption></figure>
  <figure><a href="gpt-6.1-terra.svg"><img src="gpt-6.1-terra.svg" alt="GPT-6.1 Terra's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GPT-6.1 Terra · 80</b> (84 without the cap)<br>The first bedroom has no door (1), another has no window (2), and a bathtub is in the swing of a door (3).</figcaption></figure>
  <figure><a href="claude-opus-5.5.svg"><img src="claude-opus-5.5.svg" alt="Claude Opus 5.5's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Claude Opus 5.5 · 78</b><br>Every room, but no sofa, no kitchen island and nothing on the terrace.</figcaption></figure>
  <figure><a href="minimax-m4.svg"><img src="minimax-m4.svg" alt="MiniMax M4's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>MiniMax M4 · 72</b><br>The terrace became a dining room, with windows between it and the living room (4, 5). A bedroom has no door (1).</figcaption></figure>
  <figure><a href="deepseek-v4.1-flash-1214.svg"><img src="deepseek-v4.1-flash-1214.svg" alt="DeepSeek V4.1 Flash 1214's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>DeepSeek V4.1 Flash 1214 · 71</b><br>Nothing in red, but the kitchen is on the wrong wall, and there are 8 windows instead of 13.</figcaption></figure>
  <figure><a href="inkling-2-small.svg"><img src="inkling-2-small.svg" alt="Inkling 2 Small's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Inkling 2 Small · 71</b><br>The terrace became a room. An oven blocks one door (3), and a toilet is in the swing of another (4).</figcaption></figure>
  <figure><a href="claude-haiku-5.5.svg"><img src="claude-haiku-5.5.svg" alt="Claude Haiku 5.5's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Claude Haiku 5.5 · 68</b><br>The terrace became a room, and the living room has a kitchen and nothing else.</figcaption></figure>
  <figure><a href="hy4.svg"><img src="hy4.svg" alt="Hy4's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Hy4 · 58</b><br>Three rooms too many, and 21 windows instead of 13.</figcaption></figure>
  <figure><a href="kimi-k3.1-pro.svg"><img src="kimi-k3.1-pro.svg" alt="Kimi K3.1 Pro's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Kimi K3.1 Pro · 58</b><br>The terrace became a room with no window (2). A room marked 5.6 m² in the picture came out at 11.4.</figcaption></figure>
  <figure><a href="glm-5.4.svg"><img src="glm-5.4.svg" alt="GLM 5.4's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GLM 5.4 · 56</b><br>The terrace became a room. A bathroom marked 7 m² in the picture came out at 15.6.</figcaption></figure>
  <figure><a href="claude-sonnet-5.5.svg"><img src="claude-sonnet-5.5.svg" alt="Claude Sonnet 5.5's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Claude Sonnet 5.5 · 54</b><br>No furniture at all, 5 windows instead of 13, and two rooms with no door (2, 3).</figcaption></figure>
  <figure><a href="muse-wonder.svg"><img src="muse-wonder.svg" alt="Muse Wonder's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Muse Wonder · 53</b><br>The terrace became a room, and a bathtub stands in front of a door (4).</figcaption></figure>
  <figure><a href="glimpse.svg"><img src="glimpse.svg" alt="Glimpse's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Glimpse · 44</b><br>A bedroom can only be entered through a bathroom (1), and a wardrobe overlaps a bed (3).</figcaption></figure>
  <figure><a href="qwen3.8-flash-next.svg"><img src="qwen3.8-flash-next.svg" alt="Qwen3.8 Flash Next's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Qwen3.8 Flash Next · 41</b><br>The living room and the terrace became one big room. A bathtub blocks a door (3).</figcaption></figure>
  <figure><a href="gpt-6-luna.svg"><img src="gpt-6-luna.svg" alt="GPT-6 Luna's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GPT-6 Luna · 41</b><br>Three bedrooms can only be entered through other bedrooms or bathrooms (1, 2, 4), and two windows are in inner walls (6, 7).</figcaption></figure>
  <figure><a href="mistral-large-4-0.svg"><img src="mistral-large-4-0.svg" alt="Mistral Large 4's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Mistral Large 4 · 39</b><br>A sealed hole in the middle of the house (1, 2), two rooms with no door (4, 5) and ten misplaced pieces of furniture.</figcaption></figure>
  <figure><a href="muse-ember.svg"><img src="muse-ember.svg" alt="Muse Ember's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Muse Ember · 36</b><br>The living room and the terrace became one, with a closed-off gap beside them (1).</figcaption></figure>
  <figure><a href="gemma-4-31b-it.svg"><img src="gemma-4-31b-it.svg" alt="Gemma 4 31B's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Gemma 4 31B · 35</b><br>From the front door you can't get to 10 of the 13 rooms.</figcaption></figure>
  <figure><a href="glm-5.3-flash.svg"><img src="glm-5.3-flash.svg" alt="GLM 5.3 Flash's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>GLM 5.3 Flash · 33</b><br>Upside down: the terrace is at the bottom and the front door at the top.</figcaption></figure>
  <figure><a href="muse-spark-1.3.svg"><img src="muse-spark-1.3.svg" alt="Muse Spark 1.3's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Muse Spark 1.3 · 30</b><br>The sofa stands on the dining table (2), and a bedroom can only be entered through a store room or a bathroom (1).</figcaption></figure>
  <figure><a href="nemotron-3.5-super-vl.svg"><img src="nemotron-3.5-super-vl.svg" alt="Nemotron 3.5 Super VL's plan of the house, with its issues in red" loading="lazy"></a><figcaption><b>Nemotron 3.5 Super VL · 27</b><br>Four rooms can't be reached (1, 3, 4, 5), and no door joins the right two rooms.</figcaption></figure>
</div>

## What goes wrong

**The terrace.** It is cut into the top of the house, with a single column at its open side. Sixteen models closed it off as a dining room or joined it to the living room. Among the ten best, only Qwen4 Max did. Often that also leaves the living room without a window.

**Furniture in the way.** Twelve of the 28 plans have at least one misplaced piece. The checker tells the model about these once, and the model may still leave them. This is what holds GPT-6.2 Sol, Gemini 4 Argon and GPT-6.1 Terra at 80.

**A clean plan can still be wrong.** DeepSeek V4.1 Flash has nothing in red, and it put the kitchen on the wrong wall and left out five windows. The checker knows how homes work. Only a comparison with the picture shows whether this is the right home.

**A higher price doesn't always help.** Claude Haiku 5.5 beat Claude Sonnet 5.5 for a quarter of the cost, mostly because Sonnet drew no furniture at all.

## How far to trust this

- **One house, drawn in one style.** Another drawing could change the order.
- **One run each.** It shows what a model can do, not how often.
- **The instructions were written with GPT and Claude models**, and improved on three houses, this one among them. That may favour both.
- **One of the contestants helped.** Claude Opus 5.5 was the coding agent that wrote the benchmark, transcribed the house and drafted this post. It came tenth.

This page replaces an earlier comparison of 15 models. That one used other instructions and more pictures, so its scores can't be compared with these.

## Run it yourself

Everything is in [plandl/plandl-bench](https://github.com/plandl/plandl-bench) on GitHub:

- [how to run it](https://github.com/plandl/plandl-bench#running-it), with twelve pictures that anyone can use
- [the method and the scoring](https://github.com/plandl/plandl-bench/blob/main/METHOD.md)
- [every answer of every model](https://github.com/plandl/plandl-bench/blob/main/results/runs.jsonl)

To try one picture without any setup, use Import in the editor on [plandl.com](https://plandl.com/). It runs on GPT-6.2 Sol. Then [check the plan](../../docs/check-ai-floor-plans/) before you rely on it.
