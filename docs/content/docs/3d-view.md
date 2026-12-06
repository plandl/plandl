---
title: 3D view
seoTitle: "3D view of a PlanDL floor plan"
description: "Turn any PlanDL plan on plandl.org into a 3D model: walls at their real thicknesses, doors and windows cut through them, storeys stacked with their stairs, furniture as blocks. Orbit, pan, zoom, and cut away the upper storeys."
weight: 8
---

Every plan on plandl.org, in the examples, the tutorial and the playground, has a **2D | 3D** switch at the start of the row under it. **3D** swaps the drawing for a model of the same plan that you can turn around and look into. The Grid, Clearances and Labels toggles and m / ft only change the drawing, so they are dimmed while the model is shown. Try it on the two-storey example:

{{< plandl-view name="two-storey" alt="A two-storey house with a porch, a half-turn stair and two bedrooms upstairs" >}}

## Moving around

| Do this | To |
|---|---|
| Drag | Turn the model round its middle |
| Right-drag, or drag with two fingers | Move it |
| Click it, then scroll; or pinch | Zoom. Until you click the model, scrolling scrolls the page |
| **Top**, in the model's corner | Look straight down, the top of the drawing up |
| **Reset view**, beside it | Go back to the first view, from the front left and above |

The **Storey** menu cuts the model away above the storey you pick, so you can look into it from above. **All storeys** shows the whole building. **Roof**, which takes the place of Rotate and Mirror in 3D, puts the roof, or the ceiling slab, back over the highest storey shown. Storeys you have cut away still cast their shadows when the [sun](../sunlight/) is on. With the sun on, a compass in the model's bottom-left corner shows where north is and turns with the camera; drag it to turn north.

## Walking through

**Walk**, in the model's corner beside **Top** and **Reset view**, puts you inside the house, at eye height (1.6m), in the biggest room of the storey chosen in the **Storey** menu. The whole house stands round you with its roof on, and the doors stand open. A line along the top of the view says how to move, and with the sun on the compass turns as you do, its needle straight up when you face north.

| Do this | To |
|---|---|
| Drag | Look round, and up and down |
| <kbd>W</kbd> <kbd>S</kbd> or <kbd>↑</kbd> <kbd>↓</kbd> | Walk forward and back; hold <kbd>Shift</kbd> to run |
| <kbd>A</kbd> <kbd>D</kbd> | Step sideways |
| <kbd>←</kbd> <kbd>→</kbd> | Turn |
| Click or tap a floor | Walk there |
| <kbd>Esc</kbd>, **Walk** again, **Top** or **Reset view** | Stop walking and look from outside again |

Walls, furniture and the pool stop you, and you slide along a wall you walk into. You step up a stair's risers and a door's threshold, so you can walk up the stairs to the next storey and out through a door to the garden, but not off a balcony or down a stairwell. Choose another storey in the menu to go straight there.

## What the model shows

The model is built from the plan the checker resolves, the same one the drawing comes from, not from the drawing itself:

- **Walls** stand on the grid lines at their real thicknesses: inner, bearing and outer walls are placed exactly as in the drawing, including the outer wall's inner part. A half room's diagonal wall runs along its diagonal, mitred where it meets the others. Their tops are dark, like the walls of the drawing.
- **Windows** are cut through their wall from the sill to the head and glazed. **Doors** are cut from the floor to the head and shown closed, with a jamb on each side; a garage door is one shut panel across its opening. **Openings** are cut from the floor to their head.
- **Floors** are slabs under every room and stair, cut along the diagonal under a half room. Each storey stands at its elevation, `HEIGHT` apart, and its floor slab is the ceiling of the storey below. A stairwell and a `VOID` leave a hole in the floor. Where a lower storey has nothing above it, a roof slab covers it.
- **Stairs** are solid steps, one riser up from the last, with the risers, goings, landings and winders that `plandl check` worked out. The last riser is the step onto the floor above.
- **Furniture** is a block at its standard height. A bed's nightstands and a corner sofa's end are blocks too, and a shower is a tray with a glass enclosure.
- **Terraces** are paved. A `POOL` is water a little below the deck, in a hole in the terrace or floor; it casts no shadow. A terrace above the first storey, a balcony, gets a 1m guard on its open edges.
- **Carports** stand on their posts, with a flat roof over the carport.
- **Plots** are lawn round the house, with their walkways paved, fenced by a 1.2m board fence on posts. A side with `FENCE=OPEN` has a see-through fence instead, which casts no shadow. Gates stand shut, and you walk through them.

It is a preview, not a model for construction. Roofs are flat, doors are closed except while you walk, and walls have no lintels, sills or skirting. Stairs have no handrails, and table chairs are not shown.

## Heights

A plan states one height: each storey's floor-to-floor `HEIGHT`, which is 3m by default. The model uses fixed values for the rest, listed on the [defaults page](../defaults/#heights). Doors and windows go up to 2.1m, sills are at 0.9m, and the floor structure is 250mm deep. They are not part of the language: no line changes them, and `plandl check` does not use them.

## In the repository

The model lives in `modules/renderer-3d`. `buildScene(plan)` turns a resolved plan into plain data: storeys, and solids that are floor polygons raised between two heights. Every solid is named after the plan line it comes from, for example `window@12` or `furniture@31`, and the scene lists every height it assumed. `PlanViewer3D` draws a scene with [three.js](https://threejs.org/). The site loads three.js only when someone first turns 3D on: it is about 145KB gzipped. The tests in `modules/renderer-3d/test` build models from small plans and from every example.

The design borrows two ideas from [`@chanmeng666/archlang-3d`](https://www.npmjs.com/package/@chanmeng666/archlang-3d), the MIT-licensed 3D preview for [ArchLang](https://github.com/ChanMeng666/archlang). The first is a plain scene description between the plan and the meshes, with each solid named for its plan element and every assumed value listed. The second is a cut-away view that hides the storeys above the one you look at. No code is copied from it.
