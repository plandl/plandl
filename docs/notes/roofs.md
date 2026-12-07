# Pitched roofs for any footprint

Exploration note and prototype report. Not published on the site (Hugo builds only `docs/content`). Nothing here
changes the language yet: the syntax at the end is a proposal for the user to agree or change first.

**Status:** both steps of the recommendation are done. The user agreed to "viewer first", then to "implement it as
proposed": every plan's 3D model has a roof (see [In the viewer](#in-the-viewer)), and the `ROOF` line sets it
(see [The ROOF line](#the-roof-line)).

## Where roofs are today

- `scene.ts` builds one slab at each level. Where a room, stair or void of the storey below has nothing above it, the
  slab is a `roof` solid: flat, 200 mm thick, its top at the storey's top. Wall tops are covered by the same slab.
- The viewer hides those slabs unless **Roof** is on, so the rooms can be seen from above.
- A carport has its own flat roof on posts, 150 mm thick, at `CARPORT_HEIGHT`.
- There is no `ROOF` line in the language and nothing about roofs in the spec, apart from the carport.

## The footprints the roofs must handle

From `examples/` (all 13) and ten harder test houses added in `modules/renderer-3d/dev/plans/`:

| Case | Where | What makes it hard |
|---|---|---|
| Rectangle | most examples | Many events happen at once (both hip ends and the ridge). |
| L | `auto-extend`, `dev/l-house` | An inner corner gives a valley. |
| T, U, cross | `dev/t-house`, `dev/u-house`, `dev/plus-house` | Several inner corners. The cross has four of them meeting at one point at the same time. |
| Courtyard | `dev/courtyard-house` | The roof has a hole, and the courtyard's edges are eaves too. |
| Diagonal walls | `diagonal-walls`, `dev/octagon-house` | The edges are not on the grid's axes. |
| Several roofs on one storey | `shower-shapes` (two blocks either side of a deck) | Separate outlines. |
| Upper storey smaller than the lower | `stair-shapes`, `dev/wing-house`, `dev/wrap-house` | The lower roof leans on the upper storey's wall. In `wrap-house` that roof is a ring all round it. |
| Balcony over part of the lower storey | `dev/balcony-house` | The lower roof meets a terrace on its own level. |
| Notch narrower than two overhangs | `dev/notch-house` (a 1 m slot) | The eaves close the slot, so the eave outline has a different shape from the walls. |
| Placed plans | `site-three-houses` | Three houses, turned and mirrored, one of them with two storeys. |
| Terrace only | `terrace` | No roof at all. |

## Options

1. **Flat roof with a parapet.** Trivial and robust; any outline works, courtyards included. It is close to what the
   model has now, so it adds little realism. It belongs in the language as one type among the others.
2. **Mono-pitch (shed).** A single plane rising away from one side. It is easy for a rectangle. For an L it becomes
   steps or one very tall plane. It is the natural roof for a single-storey part leaning on a taller one.
3. **Gables, one per rectangle.** Split the footprint into rectangles (`cellRectangles` already does) and put a gable
   roof on each. It breaks at every junction: two crossing roofs need a 3D boolean union, or they show seams and
   holes. The result also depends on how the footprint was split, so it is not canonical. Diagonal walls are not
   covered.
4. **Straight skeleton (hipped), weighted for gables and lean-tos.** Move every edge inwards at the same speed as the
   roof rises; the faces the edges sweep are the roof planes. It works for any simple polygon, with holes, and gives
   one answer for one footprint. A weight per edge is the run per unit of rise:
   - `cot(pitch)` for a sloping face;
   - `0` for a vertical one. A vertical face is a **gable** over an eave, or the wall a **lean-to** stops against.
   Hip, gable, shed and lean-to are therefore all the same algorithm with different weights.

   This is how CGAL extrudes roofs, and how 3D map renderers build roofs for building outlines (OSM2World, Kendzi3D,
   streets.gl).

Option 4 is the only one that is deterministic and works for every shape. Options 1 and 2 come with it for free.

### Libraries

| Library | Licence | Notes |
|---|---|---|
| CGAL `Straight_skeleton_2` | GPL, like CGAL's other higher-level packages (commercial licence from GeometryFactory) | The reference implementation, with exact arithmetic and weighted skeletons since 5.6. Its weights must be positive, so no zero-weight gables. |
| npm `straight-skeleton` (StrandedKitty) | MIT wrapper around a CGAL WebAssembly build | Used by streets.gl. Bundling it brings in the CGAL code under the GPL and adds a WebAssembly download. Its old v1 branch is pure TypeScript, and its README calls that version less robust. |
| `@matthewjacobson/str8`, `vHawk/straight-skeleton` | MIT metadata, CGAL inside | Same licence problem as above. |
| `rianonehub/straight-skeleton` | Not verified | A TypeScript port of the C# StraightSkeletonNet, which comes from Kendzi3D's Java code. Unweighted, so no gables. |

PlanDL is MIT and bundles everything into one file, so a GPL dependency is out. None of the permissive options is
weighted. The prototype's own implementation is about 500 lines of TypeScript. For both roof files together it adds
**6.8 KB gzipped** (minified, three.js and core excluded), and it has no WebAssembly and no dependency.

## The algorithm (`modules/core/src/skeleton.ts`)

It is a wavefront simulation that relinks the whole wavefront at each event, instead of patching it case by case.

- **State.** Each ring of the wavefront is a list of original edge ids. A vertex is the meeting point of its two
  edges' moving lines. It is always recomputed from those lines, never moved by accumulated steps, so errors do not
  pile up. Two parallel neighbours that run the same way give a vertex that moves straight in.
- **Next event.** Check every pair, which is O(n²) per event:
  - an edge's length reaching 0 (an edge event);
  - a reflex vertex reaching the line of another edge, inside that edge's extent (a split event, which also covers a
    vertex meeting a vertex).
- **Advance.** Move to that time. Each wavefront edge sweeps one flat trapezoid, called a facet, in its own plane.
  Emit the facets.
- **Relink.** Take the wavefront as a soup of directed segments, inside on the left. Then:
  1. Merge points closer than 1 µm (`1e-3` mm).
  2. Cut each segment where another point lies on it.
  3. Cancel opposite overlapping pairs: the region between them has no width, as on a ridge.
  4. Drop zero-length pieces, which are edges that shrank away.
  5. At each point, pair every outgoing segment with the incoming one that closes the inside wedge on its left,
     going anticlockwise.
  6. Walk the rings, and join runs of one edge id.

  This one step handles every simultaneous event in the same way: a square's apex, a rectangle's ridge, a cross's four
  inner corners meeting, two wings closing on each other, and a notch closing.
- **Determinism.** Angles are pseudo-angles (divisions only, no `atan2`). Every loop runs in a fixed order and
  nothing is random. The tests build every plan twice and compare the JSON.
- **Cost.** For the examples, 0.1–4 ms for a whole plan in Node, with up to about 110 triangles per roof.

The same machinery provides:
- `offsetRings`: move each edge by its own distance, which makes the eaves. A notch narrower than two overhangs
  closes, and each new edge records which original edge it comes from.
- `unionOutline`: join grid cells and half-cell triangles into an outline with holes.

## From plan to roof (`modules/renderer-3d/src/roof.ts`)

1. **Region.** For each storey, start from its rooms, stairs and voids, cut away everything the storey above stands
   on, and join what is left into outlines. A site's placed plans are handled one by one, at their offsets.
2. **Edge kinds.** Each outline edge is split where the storey above changes along it. A piece is then:
   - `eave`: open air outside;
   - `abut`: a room, stair or void of the storey above;
   - `terrace`: a balcony or roof terrace of the storey above.
3. **Eaves and walls.** Offset each edge as follows, with the wall's real `outside` thickness, or the default 350 mm:
   - eave edges out to the wall's outer face, then on by the overhang;
   - abut edges in, to the upper wall's outer face;
   - terrace edges not at all.
4. **Roof.** Run the skeleton on the eave outline.
   - **Weights.** Eaves get `cot(pitch)`. Abut and terrace edges get 0, so the roof stops at that wall. Gables get 0.
   - **Shed.** Only the eaves on the `DOWN` side slope.
   - **Lean-tos.** A roof with any abut or terrace edge is made flatter until it rises no more than 750 mm above its
     storey's top. That is 150 mm below the upper windows' sills. A first run at 45° measures the deepest run.
5. **Gables.** Run as hips first. An eave whose face would be a triangle (it closes at a point, as a rectangle's short
   ends and an L's wing ends do) becomes a gable, under these rules:
   - shortest first;
   - upright (LEFT or RIGHT walls) before level ones on a tie;
   - never two neighbours.

   So a square gets two gables rather than four. A courtyard ring has no triangle faces, so it stays hipped.
6. **Surfaces.**
   - **Tiles.** The facets, raised by the thickness measured square to the slope (250 mm).
   - **Soffit.** The same facets, facing down.
   - **Fascia.** Along the eaves.
   - **Barge boards.** The band along each gable's sloping sides.
   - **Gable walls.** The vertical faces of a second run over the walls' outer faces.
   - **Flat top.** Wherever nothing slopes any more, for example a region whose edges are all abut.
   - **UVs.** Run along the eave and up the slope, so tile rows stay level on every face.
7. **Heights.** The eave line is at `storey top − overhang × tan(pitch)`, so the roof's underside meets each wall's
   outer face at the storey top, where the walls end today. The flat slab at the storey top stays as the attic
   floor or ceiling.

Defaults used by the prototype:
- pitch 35°: within the usual 30–45° for tiles, and at the low end it keeps the ridges modest;
- overhang 400 mm;
- build-up 250 mm;
- shed pitch 10°;
- flat roof: parapet 300 mm high and 200 mm wide.

## Prototype results

Dev page: `npm run build && node modules/renderer-3d/dev/build.mjs`, then open
`modules/renderer-3d/dev/out/roofs.html`. It lets you pick the plan, roof type, pitch, overhang and view, and show or
hide the roof as the Roof toggle does. It builds the scene with `buildScene(plan, { roof })` and shows it in the real
viewer. Query `?sun=<azimuth>,<altitude>` lights it by the sun, to see the roof's shadows.

Screenshots of every example and test house, hip and gable, plus back views and a few shed and flat ones, are in
`docs/notes/roofs/` and listed in [the screenshot index](roofs/README.md).

Tests (`modules/renderer-3d/test/roof.test.mjs`, 20):
- Every facet lies in its own edge's plane.
- Sloping facets face up.
- Seen from above, the roof covers the footprint exactly once: rectangle, square, L, T, U, cross, courtyard, diagonal.
- Gables stand upright and the ridge runs to them.
- Mixed pitches meet where their planes do.
- A height cap leaves a flat top.
- Offsets and notch closing.
- Cells and half cells join into one outline.
- Every example and test house gets a roof of all four types, with no failure and the same JSON every time.
- Hipped tiles cover the eave outline once.
- The wing house leans on the upper storey, under the sills.
- Gables are placed on a rectangle and on an L.
- A building standing in a courtyard gets a roof of its own, and the courtyard stays a hole in the ring's roof.
- The scene has one roof solid per region, on its storey, shown with the roof; its tiles carry their texture
  coordinates; the model's height takes in the ridge; `roof: false` leaves the flat roofs alone.
- A placed plan's roof moves onto the site with it.
- Walking, nobody stands on the roof.
- A surface's texture coordinates stay with their triangles when a sliver is dropped.

### In the viewer

- `scene.ts` calls `buildRoofs` for each plan's own storeys (`placed: false`; a placed plan's scene builds its own and
  is moved onto the site). Each roof region becomes one `Solid` of kind `roof`, `ceiling: true`, on the storey it
  stands on. Its block (footprint = the eaves' outline, bottom and top = the lowest and highest corner) is its extent;
  what is drawn is its new `surfaces` field: triangles in plan millimetres, one list a material, with `uvs` for the
  tiles, fascia and soffit.
- New materials `roof-tile` (a canvas texture of clay tile courses, 30 cm a course), `fascia` and `soffit`. Gables
  and parapets use `outer-wall`; a flat roof's top uses `roof`.
- `buildScene(plan, { roof })` takes the roof's options (type, pitch, overhang), or `false` for the flat slabs alone.
  The playground and the site call it with none, so they get the hipped roof at 35°. The model's assumptions list a
  `ROOF` entry.
- The viewer draws `surfaces` into its usual buckets (`material|storey|ceiling`), so the **Roof** toggle shows and
  hides the roof, and a hidden roof still casts its shadow, as the flat slab did. The sun's shadows in 3D come from
  the shadow map, so they now fall from the pitched roof and its eaves.
- Walk mode leaves roof solids out of what can be stood on or walked into.
- The flat slab stays under the pitched roof as the top storey's ceiling.
- Cost: `buildRoofs` takes 0.1–0.3 ms per example, against 1–3 ms for the rest of the scene (Node, M-series Mac).
  `roof.ts` and the skeleton are now in the playground bundle.

### Edge cases and known failures

See the screenshot index for what each picture shows. Seen in the screenshots:

- **Deep plans get tall roofs.** `three-bedroom-house` is a single storey about 13 m deep. At 35° its hipped roof rises
  about 4.5 m, with the ridge 7.2 m above the ground, which is more roof than house. Builders lower the pitch on deep
  plans. Either default to 30°, or cap the rise (for example at the storey height) by lowering the pitch the way
  lean-tos are lowered. This is a defaults question for the user.
- **Two roofs either side of a narrow open space nearly touch.** `shower-shapes` has two blocks either side of a 1.8 m
  deck, and their eaves come within 0.3 m of each other. That is correct for the defaults, but it looks like one roof
  with a slot. A rule could join eaves that come within, say, 0.5 m.
- **A lower roof in a notch of the upper storey.** In `stair-shapes`, the Bay sits between the two stair blocks. Its
  roof is a small lean-to that sits in the notch of the upper roof. It is drawn correctly, but from the default view
  it is hidden under the upper eaves.

Known limits:

- **Collinear edges of different kinds.** An eave that runs on in a straight line into an abut or terrace edge has two
  parallel edges with different weights. The prototype moves the vertex between them at the mean speed, which is
  slightly wrong. None of the plans here have this case, but a plan can.
- **Flat roofs with courtyards** (`shed-flat.jpg`, bottom right). The parapet top round a courtyard is triangulated
  wrongly, which shows as a diagonal strip from a corner to the courtyard. Only the outline's parapet is right.
- **A shed roof over a courtyard** (`shed-flat.jpg`, bottom left). The courtyard's far side also slopes, and its
  vertical side faces rise up through the roof, which leaves a slot from the courtyard to the high eave. A shed roof
  over a courtyard has no good answer. The language should reject that combination, or turn the courtyard's edges
  into hips.
- **Gable choice is a heuristic.** It suits rectangles and L, T, U and cross wings. On odd shapes it may pick a short
  diagonal edge; the octagon house gets gables on two of its cut corners. A plan should be able to name its gables,
  which is the `GABLES=` proposal below.
- **Lean-tos are made flat, not capped.** A deep single-storey part against a two-storey block gets a low pitch, 12–17°
  here. The alternative is a hip that is cut off flat (a mansard-like top), which the skeleton supports with
  `maxHeight` but the prototype does not use.
- **Sunlight in 2D.** The 3D view's shadows include the roof. The 2D sunlit patches (`insolation.ts`) never counted
  shade from the building itself (an overhang, a storey above, a carport roof), and still do not, so the eaves do not
  shorten the patches on the plan. This was wrongly listed as a small change before: it is a feature of its own.
- **Carports** keep their flat roof. Putting a mono-pitch roof on a carport would be easy, but is not done here.

## The ROOF line

Implemented as proposed below, with these decisions on the details:

- A `ROOF` belongs to the `STOREY` it is written under, like every other line; in a plan without storeys it may be
  anywhere. Before the first `STOREY` it is `DEFINITION_BEFORE_STOREY`.
- Parser (`modules/parser/src/parser.ts`): `TYPE`, `PITCH` (a unitless number), `OVERHANG` (a length), `DOWN`,
  `GABLES` (an array of wall names). Parameters that do not fit the type are `CONFLICTING_PARAMETERS`: `FLAT` takes no
  `PITCH`, `OVERHANG`, `DOWN` or `GABLES`; `SHED` no `GABLES`; `HIP` and `GABLE` no `DOWN`.
- Resolver (`modules/core/src/resolve.ts`): `DUPLICATE_ROOF`, `ROOF_PITCH_RANGE` (5–60), `ROOF_OVERHANG_RANGE`
  (0–1 m), `UNKNOWN_ROOF_WALL` and `WRONG_STOREY` for `GABLES`. The result is `plan.roofs`, each with its storey and
  every default filled in (`ResolvedRoof`), so `plandl describe` prints it.
- Checks (`modules/core/src/roofs.ts`): `ROOF_GABLE_NOT_EAVE` (error; lists the walls along the eaves),
  `ROOF_GABLES_ADJACENT` (error), `ROOF_NOTHING_TO_COVER` (warning, a `ROOF` on a storey covered by the one above).
  They need the roof's outline, so the outline and the skeleton moved into core (`roofs.ts`, `skeleton.ts`, and the
  plane geometry as `polygons.ts`), and the 3D roof builds on the same outline. A gable wall matches an outline edge
  when one of its room's (or compound's) outline edges on that side lies along it, facing the same way.
- `plandl orient` turns `DOWN` and the sides in `GABLES`.
- The 3D roof: each storey's roof as its `ROOF` says. `buildScene(plan, { roof })` still overrides it (the dev page's
  type menu, whose first entry "as written" uses the plan's). The scene's `ROOF` assumption is listed only when a
  roofed storey has no `ROOF` line.
- `examples/two-storey.plandl` has `ROOF TYPE=GABLE PITCH=40 GABLES=[Bedroom2_LEFT,Bedroom3_RIGHT]`.
- Docs: the language reference has a Roofs section; the checks page, the 3D view page, the README, the specification
  and the agent skill mention it. Screenshots: `roofs/roof-line.jpg`.
- Not done: the ridge height in `describe` (it would need the skeleton in the resolved plan), and anything on the 2D
  drawing.

## Recommendation

**Ship the weighted straight skeleton as the one roof generator, with `HIP` as the default.**

1. **Viewer change, no language change.**
   **Done** (see [In the viewer](#in-the-viewer)):
   - a `roof` solid that carries triangles (a new `surfaces` field next to `parts`);
   - drawn in the roof buckets, so the **Roof** toggle shows and hides it as it does the slab;
   - `roof-tile`, `fascia` and `soffit` materials, with a tile texture in `textures.ts`;
   - every plan gets a deterministic hipped roof with no edits to its text;
   - the 3D sun's shadows fall from it.
2. **Then the language, after the user agrees** (**done**, see [The ROOF line](#the-roof-line)): a `ROOF` line, one per storey, which applies to the roofs over that
   storey. The proposal:

   ```
   ROOF TYPE=HIP|GABLE|SHED|FLAT [PITCH=35] [OVERHANG=400mm] [DOWN=TOP|BOTTOM|LEFT|RIGHT] [GABLES=[Room_SIDE,...]]
   ```

   - `TYPE` defaults to `HIP`. Without a `ROOF` line, the roof is a hip roof with the defaults.
   - `PITCH` is in degrees, a plain number like `PLAN ... ROTATE=90`, between 5 and 60. `SHED` defaults to 10.
   - `OVERHANG` is a length, 0 to 1 m.
   - `DOWN` is for `SHED`: the side the slope falls towards.
   - `GABLES` names the eaves that end in a gable, by the wall names the language already has (`Living_LEFT`). With
     `TYPE=GABLE` and no `GABLES`, the automatic choice above applies. Giving `GABLES` with `TYPE=HIP` is allowed: a
     hip roof with named gable ends.
   - New checks, each saying what to change:
     - `ROOF_GABLE_NOT_EAVE`: the named wall is not on the roof's edge to the open air;
     - `ROOF_GABLES_ADJACENT`: two gables meet at a corner;
     - `ROOF_PITCH_RANGE`: the pitch is outside 5–60.
   - The `describe` output and the spec gain a line on the roof and its height. The 2D renderer could draw ridges and
     hips dashed on a roof plan later; that is not needed now.
3. **Leave for later:**
   - per-wing types (one `ROOF` per storey is enough for the examples);
   - dormers and roof windows;
   - a cut-off mansard top for deep lean-tos;
   - mono-pitch carports.

## Files

- `modules/core/src/skeleton.ts` (was `renderer-3d/src/roof-skeleton.ts`): the weighted straight skeleton, offsets and
  outline union.
- `modules/core/src/roofs.ts`: the roof outlines per storey, gable matching and the `ROOF` checks.
- `modules/core/src/polygons.ts` (was `renderer-3d/src/geometry.ts`, which now re-exports it): plane geometry.
- `modules/core/test/roof.test.mjs`: 8 tests of the `ROOF` line.
- `modules/renderer-3d/src/roof.ts`: plan to roof regions and surfaces. Its types are exported from the package index.
- `modules/renderer-3d/src/scene.ts`, `viewer.ts`, `mesh.ts`, `textures.ts`, `walk.ts`: the roof in the model.
- `modules/renderer-3d/test/roof.test.mjs`: 22 tests.
- `modules/renderer-3d/dev/`: dev page, build script and test houses. Its `out/` folder is ignored by git.
- `docs/notes/roofs/`: screenshots.
