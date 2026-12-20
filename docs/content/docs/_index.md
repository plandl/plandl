---
title: "PlanDL: a floor plan DSL"
linkTitle: Introduction
seoTitle: "PlanDL: a floor plan DSL for LLM agents"
description: "PlanDL is a floor plan DSL: a small, strict language for grid-based floor plans that people and LLM agents write, check for mistakes, and render to SVG."
weight: 1
---

{{< callout type="info" >}}
This documentation describes **PlanDL 1.0 (work in progress)**. Version 1.0 is a draft: features are still being added before it is released. Plans declare it with [`"version":"1.0"`](language/#version). The language is also in plain text. The main specification has all that an ordinary home needs, in two files: [spec.txt](../spec.txt), the language, and [guide.txt](../guide.txt), what `plandl check` expects of a plan; `plandl spec --main` prints both. The [add-ons](language/#add-ons) are a third file, [addons.txt](../addons.txt). An agent can start with the 15 KB core that `plandl spec` prints, and [read the rest a section at a time](ai-agents/#reading-the-specification).
{{< /callout >}}

PlanDL is a domain-specific language (DSL) for floor plans. A plan is JSON, named objects on a rectangular grid, in a `.plandl.json` file. It is designed for straightforward generation, parsing, validation, and repair by people and language models. The grid and wall-relative placement keep geometry simple enough that a model rarely gets it wrong, and the checker catches what geometry cannot: rooms nobody can enter, furniture in the way of doors, rooms without windows or fixtures.

```json
{
  "version":"1.0",
  "building:House":{
    "grid":{"lines_x":["+5m","+3m"],"lines_y":["5m"]},
    "room:Living":{
      "type":"living",
      "x":[0,1],
      "y":[0,1],
      "window:1":{"wall":"top","offset":"3000mm","width":"1500mm"}
    },
    "room:Kitchen":{
      "type":"kitchen",
      "x":[1,2],
      "y":[0,1],
      "window:1":{"wall":"right","offset":"2500mm","width":"1200mm"},
      "oven:1":{"wall":"top","offset":"1300mm","width":"600mm","depth":"650mm"},
      "sink:1":{"wall":"top","offset":"1900mm","width":"1000mm","depth":"650mm"},
      "fridge:1":{"wall":"right","offset":"500mm","width":"700mm"}
    },
    "door:outside-Living":{"between":["outside","Living"],"width":"900mm","at":"end"},
    "door:Living-Kitchen":{"between":["Living","Kitchen"],"width":"800mm"}
  }
}
```

That is a complete plan: a living room and a kitchen, two doors, two windows and the kitchen's fixtures. The windows and fixtures are inside the room whose wall they stand on; the doors, between two spaces, belong to the building. `plandl check` finds nothing wrong with it, and `plandl compile` draws it.

## Why a DSL and not a drawing format

A drawing format such as SVG or DXF stores lines and shapes. It can show a wall, but it does not know that the wall belongs to the kitchen, that a door in it leads to the hall, or that a bed stands in front of it, so no program can tell whether the drawing works as a home. PlanDL states those things directly, and three parts of it depend on that.

- **A strict schema.** PlanDL has a fixed set of kinds and parameters, rooms are named, and everything else refers to them by name: `"door:Hall-Bedroom":{"between":["Hall","Bedroom"]}`, or a bed inside `"room:Bedroom"` with `"wall":"top"`. The compiler rejects anything it does not know and gives the line, the column and the JSON Pointer, for example `plan.plandl.json:7:5: error UNKNOWN_ROOM at /building:House/door:Hall-Bedroom: "door:…" "between" names unknown room Bedrom. Did you mean Bedroom?` `plandl schema` prints the JSON Schema.
- **A checker.** `plandl check` resolves the plan and tests how its parts relate: whether every room can be reached, whether furniture blocks a door or stands in another item's clearance, and whether rooms have the windows and fixtures their type needs. Each diagnostic gives the numbers to change. [Checks](checks/) lists them all.
- **Deterministic output.** The same plan always compiles to the same normalized JSON and the same SVG, byte for byte, so a plan can be diffed, reviewed and regenerated like code.

This is what lets a language model work on a plan: it writes JSON, the checker says what is wrong, and the model fixes it. [How to get ChatGPT or Claude to draw a floor plan that works](chatgpt-claude-floor-plans/) walks through that loop in a chat, [How to check a floor plan an AI made](check-ai-floor-plans/) starts from a plan you already have, and [AI agents](ai-agents/) sets it up for a coding agent.

## Core ideas

- A plan is a JSON object: `{"version":"1.0","building:House":{...}}`. Keys are `kind:name`, such as `"room:Living"`, and what is on a room's walls goes inside the room. Words and parameters are lowercase, lengths are strings such as `"900mm"`, and any object can carry a `"note"`.
- A leading rectangular grid defines all legal wall coordinates.
- Rooms and terraces select rectangles using grid-line indices. A line added later is a named `"gridline:Core"`, so no index changes.
- Compound rooms merge rectangles and suppress their shared walls.
- Inner and bearing walls are centered; outer walls use an asymmetric thickness rule.
- The compiler infers grid dimensions, room dimensions, and areas.
- Rooms can have a type, which tells the checker what the room is for.
- Doors connect two named spaces with `"door:Hall-Bedroom":{"between":["Hall","Bedroom"]}`; the compiler finds the wall.
- Furniture and windows go inside their room, on one of its walls: `"wall":"top"`, `"bottom"`, `"left"`, or `"right"`, the side as drawn.
- `plandl check` reports errors and planning warnings, with numbers, and `plandl infer` writes computed facts back into the plan, under each object's `"inferred"`.
- A [JSON Merge Patch](changes/), the part of the plan that changes with `null` for what goes, changes a plan without writing it again.
- A plan can offer [options](language/#options), such as a porch or none, that a reader picks.
- Deterministic normalized JSON, diagnostics, and SVG output.

## Scope

PlanDL is intentionally not a general scripting language, a BIM exchange format, an automatic layout engine, or a replacement for IFC. Its small schema and strict geometric rules are features. [PlanDL and ArchLang](comparison/) compares it with a broader floor-plan language.

Start with [Getting started](getting-started/), then read the [language reference](language/).
