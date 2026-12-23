---
title: PlanDL and ArchLang
linkTitle: Comparison
seoTitle: "PlanDL vs ArchLang: floor plan languages compared"
description: "PlanDL and ArchLang compared: grid rooms against millimetre walls, plain JSON against scripting, what each checks and outputs, and when to use which."
weight: 12
---

[ArchLang](https://github.com/ChanMeng666/archlang) and PlanDL are both text formats for floor plans that compile to drawings, are released under the MIT License, and are written with AI agents in mind. ArchLang is the larger project, with a broader language and toolchain. PlanDL deliberately stays small: a grid, typed rooms, written as JSON, and checks that the plan works as a home.

This page compares ArchLang 1.74 and the PlanDL 1.0 draft as of December 2026. What it says about ArchLang comes from its [README](https://github.com/ChanMeng666/archlang), [overview](https://github.com/ChanMeng666/archlang/blob/main/docs/overview.md) and [specification](https://github.com/ChanMeng666/archlang/blob/main/spec.llm.md); check there for what has changed since. To see what an agent makes of each, read [one house, designed by Claude in both](../../blog/plandl-vs-archlang/), a test from before PlanDL moved to JSON.

## The same studio in both

ArchLang's quick start draws a 4 × 3 m studio with a door and a window:

```text
plan "Tiny" {
  units mm
  grid 50
  wall exterior thickness 200 { (0,0) (4000,0) (4000,3000) (0,3000) close }
  room id=r at (0,0) size 4000x3000 label "Studio"
  door at (2000,3000) width 900 wall exterior hinge left swing in
  window at (0,1500) width 1200 wall exterior
}
```

About the same studio in PlanDL:

```json
{
  "version":"1.0",
  "plan:House":{
    "grid":{"lines_x":[4000],"lines_y":[3000]},
    "default":{"bearing_thickness":200,"outer_thickness":200},
    "room:Studio":{
      "type":"living",
      "x":[0,1],
      "y":[0,1],
      "window":{"wall":"left","offset":900,"width":1200}
    },
    "door:outside-Studio":{"between":["outside","Studio"],"side":"top","at":"center","width":900}
  }
}
```

ArchLang draws the walls as a polyline of millimetre coordinates and places the room, door and window at points. PlanDL declares grid lines; the room selects grid cells and the compiler builds the walls around it. The door names the two spaces it connects, and the window, inside the room, is measured along one of its walls. ArchLang can place openings and furniture relative to named walls and rooms too, and its larger examples use no coordinates for them.

## At a glance

| | PlanDL | ArchLang |
|---|---|---|
| Geometry | Rooms select rectangles on one rectangular grid; walls follow from the rooms | Walls are polylines in integer millimetres; rooms, strips and polygons, with placement relative to named walls and rooms |
| Shapes | Rectangles, rooms merged from rectangles, and half a rectangle cut along its diagonal | Any polygon, with exact arcs and bowed bays |
| Structure | Bearing walls: whole grid lines marked `bearing`, with their own thickness, and a warning when a bearing wall upstairs has no wall or columns under it; [columns](../language/#columns) where a bearing line crosses another | No load-bearing walls: a wall has a free-form category such as `exterior` or `partition` and a material for its hatch, neither of which says whether it carries load; columns are drawn |
| Language | JSON: named objects with their parameters, things on a room's walls inside the room; no variables, loops or functions | Blocks, with `let`, `for`, `if`, `while`, functions and reusable components |
| Doors and openings | Hinged, double, [sliding and pocket](../language/#sliding-and-pocket-doors) doors, any of them [glass](../language/#glass-doors), garage doors and plain openings; fixed windows, down to the floor or up to the ceiling, with [doors set into them](../language/#doors-in-windows) | Hinged, sliding, pocket, glazed sliding and other door kinds; fixed, casement, tilt, tilt-and-turn and sliding windows, and windows round a corner |
| Furniture | {{< spec-figure furniture >}} kinds placed along a wall or a fence, each with a standard size and clearance, from beds and counters to coat hooks, a car, a pool and trees | About 200 symbol names across more than 100 families |
| Storeys | Storeys, straight, L, U and C stairs with landings or winders, and voids | Storeys with slab and clear heights, stairs with landings or winders, voids and stacked cores; section marks for section tools to read |
| Outside | Terraces and balconies; plot specs of any shape, apart from the buildings, with houses placed by their plans' hashes, carports, pools, gates, paths routed to the doors, and plants; hip, gable, shed and flat roofs in the 3D view; a compass in the viewer | Site, lot boundary, garden, fences, roof overhang, north arrow; surveyed terrain as triangles, retaining walls and access routes |
| Drawing extras | Grid lines with the distances between them and the house's overall size, clearances and labels | Dimension strings, title block, room schedule, legend, scale bar, paper sizes |
| Outputs | SVG, PNG, normalized JSON, and the plan with computed facts written back; the site's viewers add a [3D view](../3d-view/) with [sunlight](../sunlight/) | SVG, DXF, PDF, PNG and ASCII text, and quantity take-offs; a separate package gives a 3D preview, without pitched roofs |
| Checks | Errors for broken geometry; warnings for rooms nobody can reach, furniture in a door swing or a clearance, missing windows and fixtures, rooms below a minimum size | Errors and lint warnings for rooms reachable only through a bedroom, wet rooms not walled in, door swings hitting furniture, windowless bedrooms, unenterable rooms, narrow doors and missing fixtures, and kitchen rules after the NKBA guidelines; walk-route analysis, a check against a brief's rooms and areas, and an advisory layout score |
| Fixes | Every message says what to change; `plandl infer` writes computed facts back | `archlang fix`, `repair` and `finish` apply fixes and furnish rooms in the source; `impact --lock` shows what an edit moved |
| Editing | [Playground](../../#try-plandl) and the [plandl.com](https://plandl.com) visual editor | Browser playground and a VS Code extension with a language server and formatter |
| Agents | `plandl spec` prints a {{< spec-figure text="core" >}} core to read first and `plandl spec <section>` the rest, a topic at a time; an [agent skill](../ai-agents/), also packaged as a plugin for Claude Code, Cursor, Codex and Gemini CLI; a hosted [MCP server](https://plandl.com/mcp) that checks, renders and saves plans; a JSON Schema from `plandl schema`; `plandl publish` shares a plan | Agent skills, plugins for Claude Code, Cursor, Codex and Gemini CLI, a ChatGPT app, a local and a hosted MCP server, a GBNF grammar and a JSON schema |
| Extending | The normalized JSON for tools of your own | A plugin interface for new elements; community packages draw building sections and electrical and plumbing sheets |
| Packages | [`plandl`](https://www.npmjs.com/package/plandl), and `@plandl/core`, `@plandl/svg`, `@plandl/3d` and `@plandl/viewer` for apps | [`@chanmeng666/archlang`](https://www.npmjs.com/package/@chanmeng666/archlang), with packages for MCP, the 3D preview and a web component |

## Where they differ

**How much there is to learn.** Both put the language in plain text for an agent's prompt. ArchLang's, from `archlang spec`, is about 4,500 words, one dense line of grammar per element; its full agent context, `llms-full.txt`, adds the workflow and the CLI for about 30,000. PlanDL's, [spec.txt](../../spec.txt), is about {{< spec-figure text="language" unit="words" >}} words for a smaller language, each kind explained in prose with an example. A second file, the guide, [guide.txt](../../guide.txt), adds about {{< spec-figure text="guide" unit="words" >}}: the workflow and the CLI, the standard furniture sizes, each room type's rules and the clearances, written out so an agent can meet them on the first try. Every warning `check` gives says what to change; the codes are listed in a section of their own, [spec/checks.txt](../../spec/checks.txt). Roofs, gardens, garages, pools and sites are [add-ons](../language/#add-ons) in a file of their own, [addons.txt](../../addons.txt), another {{< spec-figure text="addons" unit="words" >}} words for the plans that need them. An agent need not read any of it whole: `plandl spec` prints a core of about {{< spec-figure text="core" unit="words" >}} words, and the details come in sections, a topic at a time. ArchLang covers far more: curved walls, remodels, schedules and its own scripting. An agent gets more to work with, and more to get wrong.

**Where walls come from.** In PlanDL there are no walls to write: rooms pick cells of the grid, and the compiler draws inner, bearing and outer walls with their thicknesses. Every wall is straight and runs along a grid line or across one rectangle's diagonal, which rules out most geometry mistakes, and rules out curved walls and walls at other angles. ArchLang draws what you write, on any line or curve.

**Which walls carry the building.** PlanDL knows which walls are bearing: a `bearing` marks whole grid lines, every wall on them takes the bearing thickness, and on a plan with storeys a bearing wall upstairs that has nothing under it is flagged. Where a room is open under a bearing line, a `column` stands on it. ArchLang has no load-bearing walls. A wall's category, such as `exterior` or `partition`, names it, and its material sets the hatch; neither says whether the wall carries load, and nothing warns when a remodel demolishes one that does.

**What the checks are for.** Both check more than syntax. PlanDL's warnings measure the plan as somewhere to live: what each room type needs, and the clear floor that doors, beds, tables, showers and kitchen units need, taken from standards such as BS 6465-2 and listed in [Checks](../checks/). ArchLang's lint covers circulation and wet rooms, analyses walking routes, and lets you lock elements and see what a change affects.

**What comes out.** PlanDL renders the plan for reading: SVG and PNG, plus JSON for tools, and a 3D view with hip, gable and shed roofs, the sun at any date and hour, and walking through the house. ArchLang aims at drawings: DXF for CAD, PDF, dimension strings, title blocks and schedules. Its 3D preview has no pitched roofs. Neither produces BIM, elevations or drawings for a building permit. ArchLang marks where sections are cut and records floor and slab heights, but draws no section itself; a community tool draws them from those facts.

## Which to use

Use **ArchLang** if you need curved walls or walls at any angle, DXF or PDF, drawing sheets with title blocks and schedules, remodel plans, a sloping site, or an editor with a language server.

Use **PlanDL** if your plans fit on a rectangular grid and you want an agent to write them in one pass from a specification that spells out what the checks expect, with checks that every room can be reached, used and furnished. To try it, see [Getting started](../getting-started/).
