---
title: Square three-bedroom house
seoTitle: "Square three-bedroom house: one-storey floor plan"
description: "A square single-storey PlanDL house converted from a raster floor plan: three bedrooms (one a study), two bathrooms and a living room with an island kitchen."
aliases:
  - /reference-house/
  - /examples/reference-house/
images: ["/og/examples/three-bedroom-house.png"]
imageAlt: "PlanDL plan of a square single-storey three-bedroom house"
---

{{< plandl-view name="three-bedroom-house" alt="PlanDL plan of a square single-storey three-bedroom house" source=true >}}

This single-storey house on an 11.875 m square envelope has three bedrooms, one of them furnished as a study, a bathroom, a shower room, a utility room, storage, a walk-in wardrobe, two halls, and a living room with an open kitchen, a round dining table, and a sofa and an armchair round a TV.

It was converted from a raster floor plan by [raster-to-plandl](../../blog/raster-to-plandl/). Computer vision measured the walls, grid lines, doors with their swings, and windows, and read the overall dimensions from the drawing; a vision model named the rooms and marked the fixtures. The outer dimensions match the drawing exactly, the walls overlap the drawing's walls by 0.85 (IoU), and seven of the eleven room areas are within 5% of the areas printed on the plan, and the rest are within 8%. Two items needed help: the sofa was pinned to the right wall in the labels, because the converter first attached it to the far wall of the open kitchen, and the dining table was moved onto one of the living room's two rectangles and sized by hand, because it straddled the seam between them. It is now a 1200 mm round table for five (`SHAPE=ROUND`), with a ring of clear floor round it.

Every room has a `TYPE`, and the plan passes `plandl check --strict`: every room can be reached, no furniture stands in a door swing or in another item's [clearance](../../docs/language/#clearances), and each room has its window and fixtures. Meeting the clearances took a few hand edits after conversion: the dining table moved out of the kitchen aisle into the living room, the beds lost the bedside tables the converter had measured into their width (they are back now as `NIGHTSTANDS=BOTH`), and two bathroom fixtures moved. Turn on Clearances under the drawing to see them. Open **Source** under the drawing to read the plan: its comments record the area printed on the drawing for each room.

After conversion the plan was simplified by hand. Grid lines that ran only 525 mm and 550 mm apart were merged, so the Y axis has five lines instead of seven and more walls line up across the house. That shrank the third bedroom to 8.6 m², so it became a study (`TYPE=OFFICE`) with a sofa in one corner and a desk under the window in another. The kitchen units keep their places: their offsets grew by the 550 mm their wall now starts lower. Both beds have a nightstand on each side, and the main bed moved a little to keep its nightstand out of the wardrobe's clearance. The room areas in the source comments are still the ones printed on the original drawing.

The living room was then furnished in three parts. The kitchen gained an `ISLAND` 1.8 m long, parallel to the counters on the left wall, with the 1 m work aisle on both of its long sides and clear of the aisle in front of the bottom run. Three counter stools stand on its living-room side (`STOOLS=FRONT`), where the worktop overhangs for knees and 1.1 m of floor stays clear behind them. The dining table moved right, away from the island and under the top window, with 1.1 m of floor on every side for its six chairs. The sitting area fills the space between the study door and the hall door: a `TV_STAND` on the right wall, a sofa facing it, and an armchair between them facing down into the group. The sofa is written on `Living_LEFT` with `PADDING=1355mm`, so its front points at the TV and it stands free in the room, 1.5 m from the stand and about 2.3 m from a seated viewer's eyes to the screen. The walk from the entrance to the hall door passes below the sitting area, and a 1.35 m path behind the sofa leads up to the kitchen.

Every wardrobe now runs to the wall at its ends. The walk-in wardrobe's two units fill their walls and meet in the corner, and the bedroom wardrobes run from beside the door to the far wall. In the third bedroom that brought the wardrobe's clearance over a nightstand, so the bed moved to the left wall. `plandl check` warns `WARDROBE_WALL_GAP` when a wardrobe stops less than 150 mm short of a wall.

Both bathrooms now use a corner shower. A `QUADRANT` shower stands in a room corner and is entered across it through a curved door, so it keeps only a 700 × 700 mm square of floor in front of that door, not a 700 mm strip along its whole front (see [shaped showers](../../docs/defaults/#shaped-showers)). In the 4.9 m² bathroom that was enough to keep every clearance, including the bath's, which used to be switched off with `CLEARANCE=0`. An 800 mm quadrant stands in the top left corner and the toilet in the top right. A compact 1.5 m bath, shorter than the 1.78 m the converter measured, runs along the right wall under the window, and the basin stands on the left wall beside the door. The shower room's 900 mm quadrant moved into its top right corner, the toilet below it now stands against the wall, and the top wall has room for a full-size basin instead of a 310 mm one.

The same definition is editable in the [front-page playground](../../#try-plandl).
