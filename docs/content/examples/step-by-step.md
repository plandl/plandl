---
title: Step by step
seoTitle: "Step by step: build a house in seven checked steps"
description: "Build a small house in PlanDL in seven validated steps, with the real plandl check output after each one: rooms, doors, windows, and furniture."
weight: 2
aliases:
  - /step-by-step/
images: ["/og/examples/step-by-step.png"]
imageAlt: "PlanDL plan of the house the tutorial builds, its last step: rooms, doors, windows and furniture"
---

This page builds one small house in seven steps, the way an author (or an agent) would: add something, run `plandl check`, read what it reports, and fix that next. Each step is a complete plan. Under each drawing you can switch between the lines that changed, the full source, the source with everything the compiler infers written in each object's `"inferred"` (what `plandl infer` writes), and the real output of `plandl check` for that step. The documentation build runs every step through the compiler, so the page cannot drift from what the tools say.

The sources are in the repository at `examples/step-by-step/`. You can check any step yourself:

```sh
node modules/cli/dist/cli.js check examples/step-by-step/04-partition.plandl.json
```

## 1. One room

{{< plandl-step name="01-shell" alt="A single rectangular room enclosed by four exterior walls" >}}

A plan is a JSON object. `"version":"1.0"` names the version of PlanDL the plan is written in, and every plan has one; without it, `check` warns `MISSING_VERSION`. `"building:House"` is the building, named House.

`"grid"` lays down the grid lines. There is always a line at 0, so `"lines_x":["9m"]` gives vertical lines at 0 and 9 m, and `"lines_y":["6m"]` gives horizontal lines at 0 and 6 m. x runs to the right and y runs up the drawing.

`"room:Living"` is a room named Living. It selects a rectangle by grid-line index, not by length: `"x":[0,1],"y":[0,1]` is the whole 9 × 6 m grid. You don't write the walls yourself; the compiler puts an exterior wall on each side that has no neighbouring room. A default exterior wall is 400 mm thick, 50 mm inside the grid line and 350 mm outside, which leaves an 8.9 × 5.9 m interior.

`"type":"living"` tells the checker what the room is for. The plan is valid, but `check` already has two things to say: nobody can get in, and a living room needs daylight.

## 2. A front door

{{< plandl-step name="02-front-door" alt="The room with a hinged front door in the bottom wall" >}}

`"door:outside-Living":{"between":["outside","Living"]}` names the two spaces the door connects, and the compiler finds the wall between them. A door between two spaces belongs to the building, beside the rooms, not inside one of them. `outside` borders the room on all four sides, so `"side":"bottom"` picks the bottom wall. The door goes 100 mm from the corner at the start of that wall, is hinged on the corner side, and swings into the second space, the living room. The entrance warning is gone.

## 3. Windows

{{< plandl-step name="03-windows" alt="The room with windows on the top, left and bottom walls" >}}

Windows are placed inside their room, on one of its walls: `"window:1":{"wall":"top",...}` in `"room:Living"` is on the top side of Living, which elsewhere in the plan is `Living.top`. Sides are named as drawn, not by compass, so they still fit when the plan is turned to suit a site. `offset` runs along the inner face of the wall from its lowest x or y end, the inside corner, so on the top wall it counts from the left corner and on the left wall from the bottom corner. With a window in an outer wall, the room passes every check.

## 4. A second room

{{< plandl-step name="04-partition" alt="An internal wall on a new grid line splits the house into Living and Bedroom" >}}

`"lines_x":["5.5m","9m"]` adds a vertical grid line at 5.5 m and keeps the outer line at 9 m. `Living` keeps `"x":[0,1]`, so everything on its walls still fits. `"room:Bedroom"` takes `"x":[1,2]`, and the compiler puts a 100 mm internal wall on the shared grid line. Here the new line goes in before the last one, which only `Bedroom` uses yet. In a plan with more rooms, a line put into `lines_x` renumbers every index after it; add it as a [named line](../../docs/language/#named-grid-lines), a `gridline`, instead, and nothing else changes.

Because the bedroom has `"type":"bedroom"`, `check` lists what it is missing: a door, a window, and a bed. The next steps fix them in that order.

## 5. Bedroom door and windows

{{< plandl-step name="05-bedroom-openings" alt="A door in the internal wall and two bedroom windows" >}}

`"door:Living-Bedroom":{"between":["Living","Bedroom"]}` finds the wall the two rooms share. `"at":"end"` puts the door near the top end of that wall, and because the bedroom is listed second, the door swings into the bedroom. The compiler also records the door for the living-room side, so it is written only once. Only the bed is still missing.

## 6. Living room furniture

{{< plandl-step name="06-living-furniture" alt="A sofa, a kitchen run and a dining table against the top wall in the living room" >}}

Furniture goes inside its room, keyed by its kind: `"sofa:1"`, `"table:1"`. `width` runs along the wall, `padding` is the gap from the wall face, and `depth` runs into the room. Without `depth`, the kind's standard depth is used. The sofa has `"padding":"100mm"`, a small gap behind it. The dining table stands against the top wall, beside the kitchen run, so `"chairs":["front","end"]` puts chairs only on its open sides: two along the front and one at the right-hand end. Without `chairs`, a table has chairs all round, and `check` would ask for 1100 mm of floor behind the ones against the wall. Each side with chairs keeps 1100 mm clear, enough to pull a chair out and walk behind it; the end facing the kitchen run has no chair and keeps a 700 mm walkway. `check` would report any piece that overlapped another, stood in a door's swing or in another's clearance; here everything is clear, and only the bedroom's bed is still missing.

## 7. Bedroom furniture

{{< plandl-step name="07-bedroom-furniture" alt="A bed with two nightstands against the internal wall and a wardrobe on the right wall" >}}

The bed's headboard sits on the padding line, so this bed stands against the internal wall, clear of the door at the other end of it. `"nightstands":"both"` puts a nightstand on each side of the headboard; they are part of the bed, so `check` counts them too. The `wardrobe` stands on the right wall, and `"curtains":true` hangs curtains at the right-hand window, which take 150 mm of floor along the wall. `check` now reports no warnings: the house can be entered, every room can be reached, each has daylight, nothing blocks a door, and every piece of furniture keeps its [clearance](../../docs/language/#clearances): 600 mm round the double bed, 900 mm in front of the wardrobe. Turn on Clearances under the drawing to see them.

Run `plandl infer` on the last step to see the computed facts written into the source: each room's inner size, area, and the spaces it opens onto, and the wall and offset the compiler chose for each `between` door.

Each step here is the whole plan again, so you can read it on its own. Once a plan is written, an agent makes a step like these as a [patch](../changeset/), only the part that changes. Step 7 as a JSON Merge Patch adds the bed and the wardrobe to the bedroom, and gives the right-hand window its curtains, keeping everything else the window says; `plandl apply 06-living-furniture.plandl.json patch.json` makes step 7 of step 6:

<!-- nocheck: a patch, not a whole plan -->
```json
{
  "building:House":{
    "room:Bedroom":{
      "window:2":{"curtains":true},
      "bed:1":{"wall":"left","offset":"1000mm","padding":"50mm","width":"1600mm","nightstands":"both"},
      "wardrobe:1":{"wall":"right","offset":"4300mm","width":"1600mm"}
    }
  }
}
```
