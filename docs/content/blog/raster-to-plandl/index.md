---
title: Raster to PlanDL
seoTitle: "Raster to PlanDL: converting floor-plan images"
description: "Converting floor-plan images to PlanDL: computer vision measures the walls, a model names the rooms. Results on three plans against direct transcription."
linkTitle: Raster to PlanDL
date: 2026-11-29
topic: Tool
plate: plan-a.svg
teaser: "A converter from floor-plan images to PlanDL. On three test plans it passed `check` with no warnings."
sidebar:
  hide: true
aliases:
  - /history/raster-to-plandl/
images: ["/og/blog/raster-to-plandl.png"]
imageAlt: "Plan A converted from a raster image into PlanDL: ten rooms around a central living room"
---

{{< review-style >}}

Most floor plans exist only as pictures. This study built a converter that turns a floor-plan image into a `.plandl` file that passes `plandl check`. It then compared that converter with the obvious alternative: a vision model reading the image and writing PlanDL itself.

The converter lives in [`tools/raster-to-plandl`](https://github.com/plandl/plandl/tree/main/tools/raster-to-plandl). It is Python with OpenCV and Tesseract, plus the PlanDL CLI.

## The verdict

**Let computer vision measure and let a model name.** The hybrid converter measures every wall, door and window from the pixels. A vision model, or the agent driving the tool, only says what each room is and where the fixtures are. On three residential test plans it produced plans that pass `check` with no errors or warnings. The outer dimensions were exact, and every room, room type, door link and door swing was right.

A model writing PlanDL directly, with `check` in the loop, also got the layout and connections right on plans this simple. Its walls fit the drawing less well. It used one wall thickness everywhere, missed the thick bearing walls, and moved walls to make room areas match the printed labels.

<div class="review-stats">
  <div class="review-stat"><b>0 / 0</b><span><code>check</code> errors and warnings on all three converted plans</span></div>
  <div class="review-stat"><b>0.0%</b><span>outer-dimension error against the dimension labels</span></div>
  <div class="review-stat"><b>0.89–0.95</b><span>wall overlap (IoU) with the drawing; a direct model scored 0.79–0.90</span></div>
  <div class="review-stat"><b>20 / 20</b><span>rooms, room types and door links right, plus 16 of 16 door swings</span></div>
</div>

## How the converter works

The pipeline has eight steps. Each one is a deterministic pass over the image except the semantic step, which is the only place a model is involved:

1. **Walls.** Dark ink is opened with a square kernel about a sixth of the thickest stroke, which is the outer wall. That keeps filled walls and drops furniture, text and hatching. Heavy furniture outlines that survive are removed by shape. These are free bars standing parallel within 450 mm of a wall (sofa backs, TV units), outlines that are not a single straight bar, and bars that stop just short of a wall.
2. **Envelope and scale.** The footprint is an orthogonal hull of the walls, which cannot leak through window gaps the way a flood fill does. Tesseract reads the overall dimensions and the room areas word by word, at three glyph sizes, and the most common answer wins. X and Y scale are measured separately.
3. **Grid.** Wall bars are clustered into grid lines in millimetres and sorted into outer, inner and bearing thicknesses. A line whose walls are mostly thick becomes `BEARING`. Outer lines sit half an inner wall outside the measured inner face, as PlanDL defines them, and are pinned so `OUTER_DIMENSIONS` equals the labels.
4. **Doors and windows.** Every gap along a grid line is scored for a quarter-circle swing. The score is the share of points on the arc that hit ink, minus the share on two control rings inside and outside it. That tells a drawn arc from hatching, and it gives the swing side and hinge. Two short jamb stubs with an arc between them add a wall line on their own. Interior gaps without an arc are openings; gaps in outer walls are windows.
5. **Rooms.** Grid cells merge across edges with less than 20% wall coverage, but never so that two area labels end up in one room. Slivers join a neighbour, grid lines that separate nothing are pruned, and L-shaped rooms become `MERGE` compounds.
6. **Semantics.** A model gets the plan and a copy with the detected rooms tinted and numbered. It returns JSON with a type and name per room and a pixel box per fixture. The boxes only need to be roughly right: the converter tightens each one to the ink inside it and attaches it to a wall. This step can also be a JSON file written by a person or by the agent running the tool.
7. **Writing.** `OFFSET` runs along the compiler's usable wall pieces laid end to end. The converter reproduces that layout exactly, so items land where they were measured. Overlaps the drawing allows are resolved by priority: a hob drawn on a counter splits the counter, and a bedside table touching a bed is trimmed. Doors become `DOOR BETWEEN=[a,b]` wherever that form lands in the same place.
8. **Verification.** `raster-to-plandl verify` scores any `.plandl` against an image, including one written by hand or by a model. It reports `check`, outer dimensions against the labels, wall IoU, the area of the room under each area label, and optional ground truth for types, links and swings.

## Round trip on the three-bedroom house

The first check uses a plan whose truth is known exactly: the [three-bedroom house](../../examples/three-bedroom-house/). It was rendered with `plandl compile`, rasterised at 900 × 900 pixels, and converted back with no model and no labels except the outer size. Its drawing style is unlike the test plans: rendered window frames, room names instead of area figures, and no door arcs, because the rasteriser drops them.

{{< review-sheet src="three-bedroom-house.svg" alt="The three-bedroom house as rendered from its source" label="source plan" src2="roundtrip.svg" alt2="The three-bedroom house converted back from a raster image" label2="converted back from 900 × 900 px" caption="round trip · geometry only, no model" >}}
- All 10 rooms come back. Their areas are within 0.7% of the source on average and within 1.8% at worst.
- The outer dimensions are exact. The grid lines land within 25 mm of the source (2525 mm against 2500 mm, for example), because the outer wall is measured at 390 mm instead of 400 mm.
- `BEARING X=[2]` is recovered from wall thickness alone.
- The nine interior doors and openings come back in place, but as openings without swings, since the raster had no arcs. The front door looks like a window gap, so `check` warns that the plan has no entrance.
- Without a model, rooms keep neutral names such as Room1, and only the living room gets a type.
{{< /review-sheet >}}

{{< review-sheet src="roundtrip-walls.png" alt="Walls measured on the raster against the walls of the converted plan" caption="wall overlap · IoU 0.88" >}}
Grey is wall in both the raster and the converted plan, red is wall only in the raster, and blue is wall only in the plan.

The thin red and blue edges along the walls are the 25 mm grid offset. Each wall is drawn one or two pixels to the side of where the raster has it. No wall is missing or added.
{{< /review-sheet >}}

## Results on three test plans

The test set was three single-storey residential plans of 4, 6 and 10 rooms, drawn with filled walls, area labels in each room and overall dimensions on two sides. Ground truth for room types, door links and swings was written by hand.

The semantic step ran as a separate model agent that saw only the numbered rooms and the prompt in `semantics.py`. The baseline was another agent that read the PlanDL spec and wrote each plan directly, running `check` until it was clean. Neither saw the other's output.

| | Converter | Converter, no model | Direct model |
|---|---|---|---|
| `check` errors / warnings | 0 / 0 on all three | 0 / 0 | 0 / 0 |
| Outer dimensions against labels | exact | exact | exact |
| Wall IoU, plans A / B / C | **0.905 / 0.893 / 0.948** | same | 0.786 / 0.856 / 0.898 |
| Wall recall, plans A / B / C | **0.979 / 0.946 / 0.982** | same | 0.828 / 0.885 / 0.940 |
| Labelled rooms present | 20 / 20 | 20 / 20 | 20 / 20 |
| Room types right | 20 / 20 | 7 / 20 | 20 / 20 |
| Door and opening links right | 20 / 20, none extra | 20 / 20 | 20 / 20 |
| Door swings right | 16 / 16 | 16 / 16 | 16 / 16 |
| Room areas within 5% of the label | 18 / 20 | 18 / 20 | 18 / 20 |

Wall IoU compares each plan's walls, with openings cut out, to the walls measured on the image, after aligning the two by their outer envelope only. Without a model the converter has the same geometry but no fixtures, so it leaves most rooms untyped rather than guess.

<style>
  .r2p-plans { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 1.5rem 0; }
  @media (max-width: 760px) { .r2p-plans { grid-template-columns: minmax(0, 1fr); } }
  .r2p-plans figure { margin: 0; display: flex; flex-direction: column; gap: 6px; }
  .r2p-plans .r2p-sheet { background: #ffffff; border: 1px solid rgba(127, 127, 127, 0.3); border-radius: 6px; padding: 8px; }
  .r2p-plans img { width: 100%; height: auto; margin: 0 !important; display: block; }
  .r2p-plans figcaption { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 0.72rem; opacity: 0.75; }
</style>

The three plans as the converter wrote them, rendered by `plandl compile`. These are PlanDL drawings, not the source images: the rooms, doors, windows and fixtures are the converter's output.

<div class="r2p-plans">
  <figure><div class="r2p-sheet"><img src="plan-a.svg" width="1200" height="1079" alt="Plan A as converted: ten rooms around a central living room" loading="lazy"></div><figcaption>plan A · 10 rooms · 11 875 × 10 000 mm</figcaption></figure>
  <figure><div class="r2p-sheet"><img src="plan-b.svg" width="1200" height="1269" alt="Plan B as converted: two bedrooms, an open kitchen-living room, bathroom, hall and utility room" loading="lazy"></div><figcaption>plan B · 6 rooms · 8 750 × 8 750 mm</figcaption></figure>
  <figure><div class="r2p-sheet"><img src="plan-c.svg" width="1200" height="992" alt="Plan C as converted: a bedroom, an open kitchen-living room, bathroom and store" loading="lazy"></div><figcaption>plan C · 4 rooms · 8 125 × 6 000 mm</figcaption></figure>
</div>

Each plan's walls are compared below with the walls measured on its source image, first the converter's and then the direct model's. Grey is wall in both, red is wall only in the image, and blue is wall only in the plan.

{{< review-sheet src="plan-a-walls.png" alt="Plan A: measured walls against the converter's walls" label="converter · IoU 0.905" src2="plan-a-direct-walls.png" alt2="Plan A: measured walls against the direct model's walls" label2="direct model · IoU 0.786" caption="plan A · walls" >}}
The converter's walls sit on the drawn ones almost everywhere. It found the two thick bearing walls either side of the living room and marked their grid lines `BEARING`.

The direct model drew every inner wall at 100 mm, so the bearing walls show as red strips beside its thinner ones. A few walls are also shifted. Together they bring its wall recall down to 0.83.
{{< /review-sheet >}}

{{< review-sheet src="plan-b-walls.png" alt="Plan B: measured walls against the converter's walls" label="converter · IoU 0.893" src2="plan-b-direct-walls.png" alt2="Plan B: measured walls against the direct model's walls" label2="direct model · IoU 0.856" caption="plan B · walls" >}}
The red block in the middle is a partial wall behind the kitchen counter, which stops inside the open kitchen-living room. PlanDL has walls only between rooms, so neither plan can draw it. The thin red line above it is a TV unit that the wall filter kept in the measured walls. It counts against both plans equally.

The direct model also drew the thick wall between the bedrooms and the living room at 100 mm, which leaves a red edge along it.
{{< /review-sheet >}}

{{< review-sheet src="plan-c-walls.png" alt="Plan C: measured walls against the converter's walls" label="converter · IoU 0.948" src2="plan-c-direct-walls.png" alt2="Plan C: measured walls against the direct model's walls" label2="direct model · IoU 0.898" caption="plan C · walls" >}}
The red bar along the bottom right is a TV cabinet drawn against the outer wall, measured as wall in both comparisons.

The direct model drew the thick wall between the bedroom and the living room at inner-wall thickness and slightly off its line, which shows as a red and blue seam.
{{< /review-sheet >}}

**Area labels are a weak yardstick.** Both of the converter's misses were rooms whose drawn walls, measured by hand, enclose a different area from the label (8% less and 6% more). The converter reports what is drawn. The direct model hit some labels more closely by moving walls away from where they are drawn, which shows up in its lower wall recall.

## What fails

- **OCR on small labels.** Under heavy JPEG compression or at 160% resolution, an area label can be misread (5,2 read as 9,2) or missed. That can let two rooms joined by an opening merge. Across nine rescaled or compressed copies of the test plans, `check` stayed clean in all nine, and wall IoU held between 0.87 and 0.95. Area agreement dropped to 3 of 5 on the worst copy.
- **Heavy furniture outlines.** Sofas and TV units drawn with thick strokes survive the wall filter at some resolutions. The shape rules remove them now. Before that they were the main source of false grid lines.
- **Doors without a wall.** A door between two short jamb stubs, with no wall long enough to count, was missed until jamb pairs with an arc could add a wall line.
- **Things PlanDL cannot say.** A wall stub that stops inside a room is lost, as is a porch drawn outside the walls. A dining table straddling two merged members of one room has to move.
- **Drawing style.** The converter assumes filled walls, an axis-aligned plan and quarter-circle door swings. Hatched or outline-only walls, diagonal walls, and sliding or double doors are not handled. A courtyard or U-shaped footprint would be filled in.

## What would make it more reliable

- **A larger test set.** Three plans from one drawing style tune thresholds; they do not prove them. A labelled set of 30 to 50 plans in several styles, with `verify` as the regression suite, would.
- **Better digit reading.** A recogniser trained on plan labels, or a second OCR engine to vote with, would address misread labels, which are now the main failure.
- **A learned wall segmenter** for hatched and outline-only walls.
- **Asking the model about doubtful geometry.** The model could confirm what the vision steps are unsure of, such as weak door arcs or unlabelled rooms, rather than only naming things.
- **Partial walls in PlanDL**, so kitchen stubs survive conversion.

## Run it

```bash
cd tools/raster-to-plandl
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python raster-to-plandl convert plan.png -o out/plan.plandl
.venv/bin/python raster-to-plandl verify plan.png any.plandl
.venv/bin/python tests/roundtrip.py
```

The `convert` command takes a `--semantics` option. `heuristic` uses no model. A JSON file name takes the types and fixtures from that file. `claude` runs `claude -p`, which needs a logged-in Claude Code CLI. The [README](https://github.com/plandl/plandl/tree/main/tools/raster-to-plandl#readme) covers the options, the semantics format and the limits.
