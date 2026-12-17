---
title: "PlanDL 0.9.4: one roof over the house and its terrace"
seoTitle: "PlanDL 0.9.4: terrace roofs and coffee tables"
description: "In PlanDL 0.9.4 a house's roof can carry on over its terrace, your columns hold it up in place of added posts, and coffee tables are low."
linkTitle: PlanDL 0.9.4
date: 2026-12-16T23:00:00+05:00
topic: Release
plate: roof.png
teaser: "Our test house had a grey lean-to in the notch of its tiled roof, two posts nobody had drawn, and a coffee table as high as a dining table. It took two edits to put that right."
sidebar:
  hide: true
images: ["/og/blog/plandl-0-9-4.png"]
imageAlt: "A house in PlanDL's 3D view: one hipped tile roof over the rooms and the terrace between its two wings, with a column in the middle of the terrace's open side"
---

{{< review-style >}}

We keep one house for testing, the one that our [comparison of vision models](../vision-models/) first used. An architect drew it, and we copied it into PlanDL and laid the copy over the drawing to check it. The drawing doesn't show the roofs, so we had added those ourselves, and in 3D three things looked wrong. The terrace had a grey lean-to where the tiled roof should have carried on. Two posts stood beside the architect's column. And the coffee table was as high as the dining table.

PlanDL 0.9.4 fixes all three.

## The verdict

**A terrace between two wings belongs under the house's own roof, and now one line says so.** The roof then stands on the columns you drew. PlanDL adds posts only where you have none.

<div class="review-stats">
  <div class="review-stat"><b>2</b><span>lines changed in the test house: one for the roof, one for the coffee table</span></div>
  <div class="review-stat"><b>4</b><span>posts gone that the architect never drew</span></div>
  <div class="review-stat"><b>420 mm</b><span>the height of a coffee table, which used to be 750 mm</span></div>
</div>

## One roof

Until now a terrace could only have a roof of its own, with `ROOF OVER`. That suits a [veranda](../../examples/veranda/) built onto a house. Here the terrace lies in a notch between two bedrooms, and the house's roof had to bend round it.

```plandl
ROOF OVER=Terrace
```

Now the house's roof can take the terrace in:

```plandl
ROOF COVERS=[Terrace]
```

{{< review-sheet src="roof-before.jpg" alt="The test house in 3D: a tiled hip roof with a notch in it, a flat-looking grey metal roof over the terrace in the notch, and two dark posts on either side of a pale column" label="0.9.3 · ROOF OVER" src2="roof-after.jpg" alt2="The same house from the same place: one tiled hip roof over the rooms and the terrace, with one line of eaves, and only the pale column in the middle of the terrace's open side" label2="0.9.4 · ROOF COVERS" caption="the test house · 3D, Outside" >}}
- **Before:** a grey lean-to, tucked in under the eaves of the tiled roof.
- **After:** one hip roof with one line of eaves. The column reaches up to it.
{{< /review-sheet >}}

`COVERS` goes on the house's own `ROOF` line, so the pitch, the eaves and the gables you write there are for the whole roof. Without them you get the usual one: hipped, at 35°, with eaves 400 mm out.

The terrace is still outdoors. Its area stays out of the house's net area, a window onto it still counts as daylight, and a door from it is still a way in. We also tried writing the terrace as a room, which would have put it under the roof in 0.9.3. `check` then said that the living room behind it gets no daylight.

Here is a smaller house with the same notch. Press **3D**, then **Outside**, to see the roof:

{{< plandl-view name="terrace-under-roof" alt="A cottage with a bedroom, bathroom, living room and kitchen, and a terrace with a table and a column between its two wings" >}}

## Your columns hold it up

The two dark posts in the first picture were PlanDL's own. A roof over a terrace gets posts along its open sides, no more than 4.5 m apart, and it got them even where the plan already had columns. The porch on the other side of the house shows it best:

{{< review-sheet src="porch-before.svg" alt="The porch from above: two square columns at its outer corners, each with a small dark post touching it at the corner" label="0.9.3" src2="porch-after.svg" alt2="The same porch with the two square columns and no posts" label2="0.9.4" caption="the porch · the same source in both" >}}
- **Before:** a 120 mm post in each corner, right against a 400 mm column.
- **After:** the columns, and nothing else.
{{< /review-sheet >}}

Now an open side with a `COLUMN` on it rests on its columns. A post is added only at an end that has neither a column nor a house wall. You don't have to change anything for this, and carports follow the same rule.

## A coffee table you can reach over

A table without chairs already counted as a coffee table when `check` looked at the space round it. In 3D it was still as high as a dining table. `TYPE=COFFEE` makes it low:

```plandl
TABLE WALL=Living_LEFT OFFSET=1640mm PADDING=950mm WIDTH=1210mm DEPTH=610mm TYPE=COFFEE
```

{{< review-sheet src="table-before.jpg" alt="A living room in 3D: a wooden table in front of a sofa, its top well above the seat cushions" label="CHAIRS=[]" src2="table-after.jpg" alt2="The same room with a low table in front of the sofa, its top level with the seat cushions" label2="TYPE=COFFEE" caption="the living room · 3D" >}}
- **Before:** 750 mm high, like every table.
- **After:** 420 mm high, just under the sofa's seat at 430 mm.
{{< /review-sheet >}}

Furniture guides put a coffee table at 16 to 18 inches, 406 to 457 mm, and about level with the seat. The [sources are on the Defaults page](../../docs/defaults/#coffee-tables). It is 600 mm deep unless you write `DEPTH`, and `SHAPE=ROUND` and `SHAPE=OVAL` work too. Nobody sits at one, so naming a side in `CHAIRS` is an error.

Leave at least 300 mm between it and the sofa. `check` warns below that.

## Fewer warnings, in plain words

Two smaller releases came out on the same day, and 0.9.4 includes them. We went through every warning `check` gave on this house and asked whether it was right. Many were not. The same file got 25 warnings from 0.9.1, 11 from 0.9.2 and 4 from 0.9.3.

Among the false alarms were a shelf in the pantry that "blocked" a bed through the wall, and a coffee table in front of a sofa. The four that are left are fair: a sauna without a heater, a bathroom door that opens into the hall, a toilet too close to a shower, and a bed too close to a wardrobe.

The wording has changed as well. This is the toilet in 0.9.1:

```text
TOILET on Bathroom2_TOP (OFFSET 280mm, WIDTH 450mm) stands by 0.19 m² in the 700mm clearance in front of SHOWER on
Bathroom2Bay_RIGHT (OFFSET 770mm, WIDTH 885mm).
```

And now:

```text
The toilet in Bathroom2 is 430mm from the front of the shower. Keep 700mm free there to step out, over a width of at
least 700mm (now 185mm).
```

## If you have plans from before

- **Fewer posts.** A covered terrace or a carport with columns on an open side loses the posts between them. Everything else draws as it did.
- **Tables with `CHAIRS=[]`** stay 750 mm high, so that you can still draw a worktable or a console. Add `TYPE=COFFEE` to the ones that stand in front of a sofa.
- **Scripts that read warnings.** The codes are the same, but the messages are new. Match the code, not the text.

## Limits

- **PlanDL doesn't size beams.** One column is enough to stop the added posts along a whole side, however long it is. In a test, a 12.7 m side with a single column at one corner got one post at the far end, and no warning. Ask an engineer what the span needs.
- **A column has to stand on the edge's own grid line.** One that stands 300 mm further in holds nothing up, and the posts stay.
- **`COVERS` is for terraces that touch the house.** A pavilion in the garden still needs a `ROOF OVER` of its own.

Version 0.9.4 is [on npm](https://www.npmjs.com/package/plandl), and the [release notes](https://github.com/plandl/plandl/releases/tag/v0.9.4) list what changed. The rules are in the language reference, under [a terrace under the house's roof](../../docs/language/#under-the-houses-roof) and [covered terraces](../../docs/language/#covered-terraces).
