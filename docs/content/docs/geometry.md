---
title: Geometry and validation
description: "How PlanDL resolves grid lines, wall thickness, bearing walls, and the wall-relative placement of doors, windows, and furniture, and the errors it reports."
weight: 5
---

## Grid coordinates

The grid always has a line at 0. Each entry in `lines_x` or `lines_y` adds one more line, at its distance from line 0 in millimetres: `[3000,5000,8000]` produces X coordinates 0, 3 m, 5 m and 8 m. Lines that are not above 0 and strictly increasing are `GRID_LINE_ORDER`.

A [`gridline`](../language/#named-grid-lines) adds a named line among them, at a distance from line 0 or from the line its `from` names. The resolved grid holds every line in order of position, `grid`'s and the named ones together, and a plan refers to a named line by its `name`, never by an index: `grid`'s indices are the same with or without it. In the normalized JSON `plandl describe` writes, `grid.x` and `grid.y` list every line, and `grid.names` gives the `name` of each named line at its place in them; the `x` and `y` ranges of rooms and other spaces are indices into those lists.

Rooms select rectangles using grid-line indices, not lengths. `"x":[1,3]` in that grid selects the span from X=3m to X=8m. Rectangles must be nonempty and cannot overlap other declared rooms or terraces.

## Wall thickness

Inner and bearing walls are centered on their grid lines. Their default thicknesses are 100mm and 250mm respectively.

Outer walls use an asymmetric placement so an outer wall can continue into an internal partition without a step on the interior surface:

- On a non-bearing line, half of `inner_thickness` is inside the building. The default is 50mm.
- On a bearing line, half of `bearing_thickness` is inside. The default is 125mm.
- The remainder of `outer_thickness` is outside. The defaults therefore give 350mm outside on a non-bearing line and 275mm on a bearing line.

Grid outer dimensions include these exterior projections on both sides. An 8m × 4m grid with default non-bearing boundary lines consequently has 8.7m × 4.7m outer dimensions, a 40.89m² outer area, and a 26.8m perimeter.

A terrace has no walls of its own. A wall between a room and a terrace uses outer-wall placement on the room side, and the terrace's ground stops at its outer face. Where a terrace faces the open, its ground reaches past the grid line by the same exterior projection, 350mm or 275mm, so its edges line up with the outer faces: a free-standing 6m × 4m terrace is 6.7m × 4.7m. Beside another terrace or a half room it stays on the grid line (see [A terrace's ground](../language/#a-terraces-ground)).

## Compound spaces

Merging spaces suppresses walls between members of the same compound. A compound parent's inferred area is the aggregate of its members, including the strips opened by removing their shared walls. It has no single inner-dimensions pair.

Merges must connect spaces of the same kind: rooms with rooms, terraces with terraces. A child can have only one parent, and cycles are rejected.

## Half rooms and diagonal walls

A `room` with `half` is the right triangle of its rectangle with its right angle at the named corner. Its legs are walls on grid lines, generated cell by cell like any other wall; the grid lines inside the rectangle get none. The diagonal joins the rectangle's two other corners on the grid lines. It is an inner wall, centred on that line, when the opposite half is another room of a different space, and an outer wall when the other half is empty: then half of `inner_thickness` is inside, as on a non-bearing grid line, and the rest outside. A diagonal is never bearing. Two halves merged into one space have no wall between them.

A half room's floor is the triangle inside the inner faces of its three walls: each leg's face is moved in by half its wall's inside thickness, the diagonal's by half the inner thickness, and the corners are where those faces meet. A leg that opens onto the same space along its whole length is not moved in. Its inferred `inner_dimensions` are the two legs of that triangle, and its area is half their product. The diagonal's usable length, its `wallLengths.DIAGONAL` in JSON, is the triangle's hypotenuse.

`offset` on the diagonal, `"wall":"diagonal"` in the room or `Name.diagonal` elsewhere, runs along that inner face from the end with the lower X. The resolved `start` and `end` of an opening in a diagonal lie on its centerline, and the opening carries `normal`, the unit vector into its room. The door of an inner diagonal has a counterpart on the other half's face, like any inner door, with its offset measured from that face's own lower-X end.

Where a diagonal meets other walls, the renderer mitres the join: it fills the polygon through the corners of the wall ends and the points where their faces cross, so the angled faces meet cleanly. Joins with no diagonal are drawn as before.

Furniture may stand on a leg, not on the diagonal. Its footprint must lie on the triangle's floor, which `FURNITURE_OUTSIDE_ROOM` checks by area: it reports the depth that fits in front of the piece along its whole width.

## Furniture coordinates

Furniture uses a local wall coordinate system. Offset and width run along the inner wall face from its lowest X or Y coordinate; padding and depth run into the room. A bed's headboard is therefore at the padding line, regardless of which compass wall hosts it. In a compound room, padding and depth may carry a piece past its wall's member into the rest of the compound, as long as it stays on the compound's floor. Otherwise `FURNITURE_OUTSIDE_ROOM` says how deep the floor in front of the piece is, or how far the piece runs past its end, and the `padding`, `depth`, `width` or `offset` that fits. Where a compound's wall steps from one member to the next, the wall is several segments, and offsets count along them one after another; a piece too long for the segment its offset falls on runs on past that segment's end, across the step, under the same floor rule.

`rotate` turns a piece from there, clockwise as drawn, about the middle of its `width` × `depth` rectangle. The corners of the turned rectangle, rounded to 0.0001 mm, are the piece's footprint, and its clearances, chairs, nightstands, foot bench and symbol are laid out in that turned frame. A turned piece fits when all of it, not only its middle, is on the floor of its room or compound; overlaps, door swings and clearances are measured on the turned shapes themselves, not on boxes round them. `describe` gives `rotate` beside the turned `footprint`, whose points keep their order: near start, near end, far end, far start. `offset` and `padding` stay those of the piece before the turn.

## Openings

Windows, doors, and openings use the same inner wall coordinates as furniture. Their resolved `start` and `end` points lie on the grid centerline so the renderer can cut through the complete wall thickness.

An inner door has two resolved definitions: the explicit source definition and an inferred definition for the adjoining room. Both refer to the same physical span. The inferred hinge and swing account for viewing the wall from the opposite side, so both definitions render one consistent door leaf.

## Validation

Errors reject a plan. The resolver checks, among other rules:

- One `grid` in the plan, and grid lines each above 0 and above the one before.
- Lengths that are numbers of millimetres, not strings with a unit.
- Unitless, in-range grid indices and nonempty room ranges, and named grid lines that exist, on the right axis, each named once and in a place of its own.
- Duplicate names and overlapping spaces, where only the two opposite halves of one rectangle may share it, and a room the cells under a stair whose underside is at least 900mm up, or, on the storey above, over its first steps where 2m is left, as a terrace may there, and the next stair up the cells of the one that arrives, where 2m is left between the two.
- Unknown, mixed-type, repeated, and cyclic merges.
- Positive thicknesses, with `inner_thickness` ≤ `bearing_thickness` ≤ `outer_thickness`.
- Valid wall references, lengths, offsets, padding, and furniture sizes.
- Furniture extending beyond its selected wall segment or room, or standing on a diagonal.
- Openings extending beyond their selected wall or an adjoining room.
- `between` spaces that are unknown, merged together, share no wall, or share too little wall for the width.
- With storeys: a space, door, column, roof or piece of furniture outside every `storey`, a `bearing` or `gridline` inside one, names reused across storeys, references to a room on another storey, stairs on the top storey, and rooms in the cells of a stair arriving from below.

A plan that resolves is then checked for relational problems, such as rooms without access, furniture in door swings, or bedrooms without windows. These are warnings; see [Checks](../checks/).

Normalized JSON includes resolved grid coordinates, room bounds and types, aggregate areas, wall geometry, furniture footprints, openings, the connections between spaces, and structured diagnostics. A plan with storeys also has a `storeys` list (name, height, elevation, area) and `totalArea`, every space, wall, opening, furniture item and connection carries its `storey`, and `stairs` lists each stair twice: its flight (`part: "BOTTOM"`) with its shape and turn, the number of flights and winders, risers, riser height, going, flight width, turn depth and the floor inside an L, and its stairwell on the storey above (`part: "TOP"`). `voids` lists the voids.
