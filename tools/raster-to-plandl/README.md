# raster-to-plandl

Converts a raster floor plan (PNG, JPEG, WebP) into a PlanDL 1.0 plan (a `.plandl.json` file) that passes
`plandl check`, and scores the result against the image it came from.

The approach is a hybrid. Computer vision measures everything geometric: walls, grid,
rooms, doors, swings and windows. A vision model, or a person, only says what things
are: room types and which symbols are beds, sinks and so on. The PlanDL compiler is
used as an oracle while writing the file, and a verifier closes the loop.

```
image ─► walls & footprint ─► scale (OCR of 11875 / 10000) ─► wall bars ─► grid lines (mm)
      ─► cells + wall coverage ─► gaps: door arcs / openings / windows
      ─► rooms (union of cells, one area label per room) ─► prune grid, cover rooms with rectangles
      ─► semantics (types, fixture boxes) ─► PlanDL (offsets computed like the compiler does)
      ─► overlap fixes ─► plandl check ─► verify: envelope, wall IoU, label areas, truth
```

## Install

Needs Python 3.10+, Node (for the PlanDL CLI in this repo) and Tesseract.

```bash
brew install tesseract
cd tools/raster-to-plandl
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
(cd ../.. && npm install && npm run build)  # builds modules/cli/dist/cli.js
```

Tested with OpenCV 5.1 (`opencv-python-headless`), NumPy 2.5 and Tesseract 5.5 on macOS.

## Run

```bash
.venv/bin/python raster-to-plandl convert plan.png -o out/plan.plandl.json
```

This writes `plan.plandl.json` and, beside it, the following files:

- `plan.rooms.png`: the plan with each detected room tinted and tagged R0, R1, ...
- `plan.report.json`: check results, envelope, wall IoU, area per label, and notes on anything clipped or dropped.
- `plan.overlay.png`: measured walls against the plan's walls. Grey means both, red means only in the image, blue means only in the plan.

Options:

| Option | Meaning |
| --- | --- |
| `--semantics heuristic` (default) | No model. Types come from size and shape only (largest room `living`, narrow multi-door rooms `circulation`); no fixtures. Geometry is complete. |
| `--semantics FILE.json` | Room types, names and fixture boxes from a file. `--write-template FILE.json` writes one to fill in. An agent can look at `plan.rooms.png` and the plan and write it. |
| `--semantics claude` | Runs `claude -p` with the prompt in `r2p/semantics.py`. Needs a logged-in Claude Code CLI with credit. |
| `--truth truth.json` | Also scores room types, door/opening links and door swings against hand-made ground truth (format in `r2p/verify.py`). |
| `--width-mm`, `--height-mm` | Overall outer dimensions when the image has no dimension labels. |
| `--no-between` | Keep every door and opening on its room's wall (`"wall"` and `"offset"`) instead of rewriting it as `"between":[a,b]` where that lands in the same place. |

To score any `.plandl.json` plan against an image, including one written by hand or by a model, use:

```bash
.venv/bin/python raster-to-plandl verify plan.png plan.plandl.json [--truth truth.json]
```

To run the round-trip test, which needs no third-party plans, run this. It renders
`tests/fixtures/roundtrip-house.plandl.json` (a hand-written ten-room house) to a PNG with `plandl png`, converts it back and checks the result.

```bash
.venv/bin/python tests/roundtrip.py
```

## Semantics JSON

```json
{"rooms": {"R0": {"type": "bedroom", "name": "Bedroom"}, "R1": {"type": "living", "name": "Living"}},
 "fixtures": [{"room": "R0", "type": "bed", "box": [92, 205, 213, 276], "wall": "left"},
              {"room": "R1", "type": "table", "box": [330, 290, 455, 395], "wall": null}]}
```

Types and walls are PlanDL's words. `box` is in pixels of the original image. It only has to be roughly right: the converter
tightens it to the ink inside, finds the room it falls in, and attaches it to the named
wall (or the nearest one) with `"offset"`, `"padding"`, `"width"` and `"depth"`. Overlaps the drawing
allows but PlanDL warns about are resolved by priority. A hob drawn on a counter splits
the counter around it, and a bedside table touching a bed gets trimmed. Required
fixtures always win over cabinets.

## How each stage works

The conventions behind each stage:

- **Walls.** Dark ink is opened with a square kernel about a sixth of the heaviest stroke (the outer wall). That keeps poché walls and drops furniture, text and hatching. Heavy furniture outlines that survive are removed as wall-mask pieces that are not part of the wall network. These are free bars standing parallel within 450 mm of a wall (TVs, sofa backs, counter edges), shapes that are not a single straight bar, and bars whose ends stop 60–450 mm short of a wall.
- **Footprint and scale.** The footprint is an orthogonal hull of the walls, which does not leak through windows the way a flood fill does. The scale comes from the overall dimension labels, read by Tesseract word by word at three glyph sizes with a vote. X and Y scales are measured separately.
- **Grid.** Wall bars are clustered by centre line within 0.8× inner thickness. Outer lines sit half an inner wall outside the measured inner face, as PlanDL defines them, and are pinned so the plan's outer dimensions equal the labels exactly. Inner lines snap to 25 mm (`--snap`). Thickness classes (outer, inner, bearing) come from the bars, and a line is bearing (listed in `"bearing"`) when its walls are mostly thick.
- **Doors.** Gaps along every grid line are scored for a quarter-circle swing: the share of points on the arc that hit thin ink, minus the share on rings inside and outside it. That tells a drawn arc from hatching, and it gives the swing side and hinge. A pair of short jamb stubs with an arc between them adds a wall line even where no long wall exists. Gaps without arcs are openings inside and windows in outer walls.
- **Rooms.** Grid cells are joined across edges with less than 20% wall coverage, but never so that two area labels end up in one room. Unlabelled cells then join the neighbour behind the weakest non-door boundary. Slivers under 0.7 m wide or 1.2 m² join a neighbour. Grid lines that separate nothing are pruned. Each room is covered by the fewest, largest rectangles, joined with `"merge"`. Rooms are named from the semantics or their type and numbered when several share a name (Bedroom1, Bedroom2). Compass words such as North or West are dropped from names, because a plan can be rotated.
- **Writing.** The plan is written as JSON. `"offset"` runs along the compiler's usable wall pieces laid end to end. `emit.wall_segments` mirrors `segmentsFor()` in `modules/core/src/resolve.ts`, so items land where they were measured. An item that straddles two pieces is clipped or dropped, with a note. Doors and openings are rewritten as `"between":[a,b]` with `"at"` when the compiler puts that form in the same place with the same hinge and swing.

## Results on three test plans

The test plans were three residential plans of 4 to 10 rooms (not in the repo). The
semantics came from a blind model run with the prompt in `semantics.py`. The direct
baseline was a model writing PlanDL from the image with `plandl check` in the loop.

| | hybrid (this tool) | geometry only | direct model |
| --- | --- | --- | --- |
| `check` errors / warnings | 0 / 0 on all three | 0 / 0 | 0 / 0 |
| envelope vs labels | exact | exact | exact |
| wall IoU | 0.905 / 0.893 / 0.948 | same | 0.786 / 0.856 / 0.898 |
| labelled rooms present | 20/20 | 20/20 | 20/20 |
| room types right | 20/20 | 7/20 | 20/20 |
| door and opening links | 20/20, none extra | 20/20 | 20/20 |
| door swings | 16/16 | 16/16 | 16/16 |
| label areas within 5% | 18/20 | 18/20 | 18/20 |

The two area misses (−8% and +6%) are rooms whose drawn walls, measured by hand, enclose
an area that differs from the printed label by the same amount. The converter reports the
drawing. The direct baseline nudges walls toward the labels, which is part of why its
walls fit the image less well.

The geometry stage is stable at 70% and 160% resolution and under heavy JPEG compression.
`check` was clean in all 9 such variants, and wall IoU stayed between 0.87 and 0.95. The failures there are OCR misreading a small
area label ("5,2" as "9,2"), which can merge two rooms.

## Limits

- **Drawing style.** It expects poché walls (filled dark walls), axis-aligned plans, and quarter-circle door swings. Hatched or outline-only walls, diagonal walls and curved walls are not handled. Sliding and double doors come back as openings.
- **Footprint shape.** The footprint must be orthogonally convex: rectangles, L, T and plus shapes work. Courtyards and U shapes would be filled in.
- **Wall stubs.** A wall stub that stops inside a room is lost, because PlanDL has walls only between rooms or between merged members. Partial kitchen walls are the usual case.
- **Labels and scale.** Rooms rely on one area label each. An unlabelled room is still found if walls or doors enclose it. A missed label can merge two rooms that are joined by an opening. Scale needs an overall dimension label or `--width-mm`. Chained dimension strings are not read.
- **Semantics.** Fixtures need the semantic step; the heuristic mode adds none, so typed rooms would warn about missing fixtures. That is why it leaves most rooms untyped.
- **Porches and terraces** drawn outside the walls are ignored.
- **Labels under symbols.** An area label drawn on top of furniture is often not read, and its room then merges with a neighbour. Rendering the current `examples/three-bedroom-house.plandl.json` and converting it back shows this: the walk-in wardrobe's label sits on its wardrobe symbol, so the wardrobe joins the entrance hall. The same round trip also misses that plan's outward-opening entrance door.
- **Speed.** A run takes 15–35 s, mostly door-arc scoring and calls to the PlanDL CLI.
