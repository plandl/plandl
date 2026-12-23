---
title: "Can Drafted read a floor plan?"
seoTitle: "Can Drafted read a floor plan? Tested with PlanDL"
description: "We gave Drafted the picture 36 vision models read into PlanDL. It drew a pretty copy in a minute, with plants in the way, and no plan to check or edit."
linkTitle: Drafted reads a plan
date: 2026-12-18T16:00:00+05:00
topic: Review
plate: plate.png
teaser: "We gave Drafted the picture 36 vision models read into PlanDL. It drew back a prettier copy, with plants in front of wardrobes and doors, the scale left off, and nothing underneath to check or edit."
sidebar:
  hide: true
images: ["/og/blog/drafted-redraws-a-plan.png"]
imageAlt: "Side by side: a one-storey house drawn in PlanDL's plain style, and Drafted's copy of it in warm colours, with plants, rugs, two people and a dog added"
---

{{< review-style >}}

<style>
  .dr-sheet { background: #ffffff; border: 1px solid rgba(127, 127, 127, 0.3); border-radius: 6px; padding: 12px; margin: 1.5rem 0; }
  .dr-sheet img { width: 100%; height: auto; margin: 0 !important; display: block; }
  .dr-sheet figcaption { font-size: 0.85rem; line-height: 1.45; color: #485466; margin-top: 0.6rem; }
</style>

Two days ago we [gave 36 vision models one picture of a house](../vision-models/) and asked each to write it in PlanDL. The best got nearly everything right. [Drafted](https://www.drafted.ai/) is an AI floor-plan generator that says you can "upload a floor plan, sketch, or photo", so we gave it the same picture and asked for the same house.

## The verdict

**Drafted copies a picture well, but it doesn't read it into a plan.** In under a minute it drew the house again in its own warm style, and the layout came back as it went in. But it added plants and armchairs that stand in front of wardrobes and doors or face a wall, and what came back is a picture. Nothing in it says how long a wall is or where a door stands, so it can't be checked, measured, edited by hand or walked through.

<div class="review-stats">
  <div class="review-stat"><b>16</b><span>rooms and outdoor spaces in the picture, all 16 back in place</span></div>
  <div class="review-stat"><b>15</b><span>of the 16 written areas copied exactly; 6.99 m² came back as 6.96 m²</span></div>
  <div class="review-stat"><b class="red">0</b><span>lengths: the overall 17.50 m × 11.88 m was left off</span></div>
  <div class="review-stat"><b class="red">6</b><span>things it added in the way, or facing the wrong way</span></div>
</div>

## What we gave it

<figure class="dr-sheet"><img src="picture.png" width="1600" height="1323" alt="The picture: a one-storey house 17.50 m by 11.88 m, with an office, three bedrooms, three bathrooms, a sauna and a row of small rooms round a living room with a kitchen, and a terrace cut into the top of the house. Each room's area is written on it, but no names."><figcaption>The picture, exactly as the 36 models saw it: the overall size, each room's area, and no names.</figcaption></figure>

On Drafted's front page we attached the picture, marked it as a floor plan, and wrote:

> Redraw this floor plan exactly as it is: the same rooms, room sizes, walls, doors, windows and furniture, in the same places. Change nothing.

Drafted answered that it would use the uploaded plan as the source, with no design changes, and asked us to generate. One generation later it showed this, and a picture of the house from outside.

## What came back

<figure class="dr-sheet"><img src="drafted.jpg" width="1356" height="1096" alt="Drafted's copy of the house: the same rooms, walls, doors and windows in a warm hand-drawn style, the same area labels, and added plants, rugs, armchairs, two people and a dog"><figcaption>Drafted's floor plan, 1376 × 1136 pixels, as it showed it in the browser.</figcaption></figure>

Side by side, it is the same house:

- **Every room is where it was**, the terrace and the porch too, with the same walls, doors and windows as far as we can see.
- **The areas are copied, not measured.** Fifteen of the sixteen labels match. The bathroom at the bottom left, 6.99 m², became 6.96 m².
- **The scale is gone.** The picture gave two lengths, 17.50 m across and 11.88 m deep. Drafted dropped both, so its copy says nothing about how big anything is.
- **The furniture stayed, and more came.** Drafted added about a dozen plants, rugs, an armchair in the living room and another in the office, two armchairs and a side table on the terrace, a mat at the front door, two people and a dog.

## What it added gets in the way

The extras make it look like a home someone lives in, but they were put where they look nice, not where they work:

<figure class="dr-sheet"><img src="drafted-marked.jpg" width="1356" height="1096" alt="Drafted's copy with six red marks: a plant in front of the office wardrobe, an armchair and a plant across the way in from the hall, a plant at the door of the small room by the kitchen, a plant in front of a bedroom wardrobe, and two terrace armchairs facing the house wall"><figcaption>What Drafted added that's in the way, circled in red.</figcaption></figure>

1. **A plant in front of the office wardrobe**, where its doors open.
2. **An armchair** and
3. **a plant** across the way in from the hall, so the living room is entered round them.
4. **A plant at the door** of the small room by the kitchen.
5. **A plant in front of the wardrobe** in the bottom-right bedroom.
6. **Two armchairs on the terrace that face the house wall**, with their backs to the garden.

None of these was in the picture we gave it. Furniture in front of a wardrobe or in the way of a door is what PlanDL's checker looks for in every plan. Which way a chair faces is written in a PlanDL plan too, where anyone can see it and turn it round. In a picture there is nothing to check, so you have to spot it yourself.

## Can you edit it?

Not by hand. Drafted's canvas has three tools: move around, fit to the screen, and **Annotate**, which marks the picture for the AI to change. Its FAQ answers "Can I edit or customize house layouts?" with "Request changes to your floor plan or exterior image in chat." Each change is another generation.

Nor can you walk through it. Drafted draws pictures of the house from outside, from the front, the sides or the back, and its Shape Builder shows the building's outline as a 3D block. There is no 3D model of the rooms to walk into.

It exports a PDF. Drafted's own [AutoCAD page](https://www.drafted.ai/learn/use-cases/drafted-for-autocad) puts it before drafting: the team reviews the PDF, then draws the plan in AutoCAD.

## What a reading in PlanDL gives you

The same picture, read by GPT-6.2 Sol for 16 cents. This is its plan as it wrote it. Switch to **3D**, step inside with **Walk**, or open **Source** to read the plan and what PlanDL's checker says about it:

{{< plandl-view name="as-read/gpt-6.2-sol" source=true alt="GPT-6.2 Sol's PlanDL plan of the same house, read from the picture: an office, three bedrooms, three bathrooms, a sauna and a row of small rooms round a living room with a kitchen, and the terrace" >}}

It's plainer, and it is a plan. Every wall has a length and every door a place, so:

- **It can be scored.** We compared it with the right plan line by line, and it scored 96.5 out of 100.
- **It can be checked.** PlanDL's checker lists what is wrong with it without seeing the picture, under **Source**, then **Check**: wardrobes a few centimetres too shallow, a cabinet in front of a doorway, doors hung on the wrong side. These are the same kinds of mistakes Drafted's plants make.
- **It can be edited.** Change a line of text, or drag a wall in the [editor](https://plandl.com/).
- **It can be walked through** in 3D, with the sun in its windows.

Drafted's copy has none of these to give. Its 6.96 m² looks as sure as the 15 labels it got right, and a plant in front of a wardrobe looks as good as one in a corner.

## Price and time

| | Drafted | PlanDL, read by GPT-6.2 Sol | PlanDL, read by Claude Fable 5.2 |
|---|---|---|---|
| What you get | A picture and a PDF | A plan in text | A plan in text |
| Time | under a minute | about 2 minutes | about 4 minutes |
| Price | 1 free a week, or about 40 cents on a paid plan | 16 cents | $1.49 |
| Areas | copied from the picture | measured from the plan | measured from the plan |
| Edit by hand | no, by chat | yes | yes |
| 3D | pictures of the outside | walk through, open doors, sun | walk through, open doors, sun |

Drafted's price is its cheapest paid plan, $7.99 for 20 generations a month. The PlanDL prices are what each model cost in [the vision-models test](../vision-models/).

## How far to trust this

- **This isn't what Drafted is for.** It designs new houses from a brief, and it uses an uploaded plan as a starting point. We asked it to change nothing, which isn't its usual job.
- **One run.** The free plan has one generation a week. Another run may differ.
- **The picture is ours.** PlanDL drew it, in its own plain style.
- **We counted by hand.** Drafted gives nothing a program can score, so we compared the two pictures by eye. Small changes to a door or a window could have slipped past us.
- **We make PlanDL.** Claude Opus 5.5, the agent that ran this test and drafted the post, also helps build it.

To read a picture of your own into PlanDL, use Import in the editor on [plandl.com](https://plandl.com/). Then [check the plan](../../docs/check-ai-floor-plans/) before you rely on it.
