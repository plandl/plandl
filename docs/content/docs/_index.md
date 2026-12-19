---
title: "PlanDL: a floor plan DSL"
linkTitle: Introduction
seoTitle: "PlanDL: a floor plan DSL for LLM agents"
description: "PlanDL is a floor plan DSL: a small, strict language for grid-based floor plans that people and LLM agents write, check for mistakes, and render to SVG."
weight: 1
---

{{< callout type="info" >}}
This documentation describes **PlanDL 1.0 (work in progress)**. Version 1.0 is a draft: features are still being added before it is released. Plans declare it on their first line with [`VERSION 1.0`](language/#version). The language is also in plain text. The main specification has all that an ordinary home needs, in two files: [spec.txt](../spec.txt), the language, and [guide.txt](../guide.txt), what `plandl check` expects of a plan; `plandl spec --main` prints both. The [add-ons](language/#add-ons) are a third file, [addons.txt](../addons.txt). An agent can start with the 15 KB core that `plandl spec` prints, and [read the rest a section at a time](ai-agents/#reading-the-specification).
{{< /callout >}}

PlanDL is a domain-specific language (DSL) for floor plans. A plan is plain text, one command per line, on a rectangular grid. It is designed for straightforward generation, parsing, validation, and repair by people and language models. The grid and wall-relative placement keep geometry simple enough that a model rarely gets it wrong, and the checker catches what geometry cannot: rooms nobody can enter, furniture in the way of doors, rooms without windows or fixtures.

```plandl
VERSION 1.0
GRID LINES_X=[+5m,+3m] LINES_Y=[5m]
ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]
ROOM NAME=Kitchen TYPE=KITCHEN X=[1,2] Y=[0,1]
DOOR BETWEEN=[OUTSIDE,Living] WIDTH=900mm AT=END
DOOR BETWEEN=[Living,Kitchen] WIDTH=800mm
WINDOW WALL=Living_TOP OFFSET=3000mm WIDTH=1500mm
WINDOW WALL=Kitchen_RIGHT OFFSET=2500mm WIDTH=1200mm
OVEN WALL=Kitchen_TOP OFFSET=1300mm WIDTH=600mm DEPTH=650mm
SINK WALL=Kitchen_TOP OFFSET=1900mm WIDTH=1000mm DEPTH=650mm
FRIDGE WALL=Kitchen_RIGHT OFFSET=500mm WIDTH=700mm
```

That is a complete plan: a living room and a kitchen, two doors, two windows and the kitchen's fixtures. `plandl check` finds nothing wrong with it, and `plandl compile` draws it.

## Why a DSL and not a drawing format

A drawing format such as SVG or DXF stores lines and shapes. It can show a wall, but it does not know that the wall belongs to the kitchen, that a door in it leads to the hall, or that a bed stands in front of it, so no program can tell whether the drawing works as a home. PlanDL states those things directly, and three parts of it depend on that.

- **A strict grammar.** PlanDL has a fixed set of commands and parameters, rooms are named, and everything else refers to them by name: `DOOR BETWEEN=[Hall,Bedroom]`, `BED WALL=Bedroom_TOP`. The parser rejects anything it does not know and gives the line and column, for example `plan.plandl:4:1: error UNKNOWN_COMMAND Unknown command WALL.`
- **A checker.** `plandl check` resolves the plan and tests how its parts relate: whether every room can be reached, whether furniture blocks a door or stands in another item's clearance, and whether rooms have the windows and fixtures their type needs. Each diagnostic gives the numbers to change. [Checks](checks/) lists them all.
- **Deterministic output.** The same text always compiles to the same normalized JSON and the same SVG, byte for byte, so a plan can be diffed, reviewed and regenerated like code.

This is what lets a language model work on a plan: it writes text, the checker says what is wrong, and the model fixes it. [How to get ChatGPT or Claude to draw a floor plan that works](chatgpt-claude-floor-plans/) walks through that loop in a chat, [How to check a floor plan an AI made](check-ai-floor-plans/) starts from a plan you already have, and [AI agents](ai-agents/) sets it up for a coding agent.

## Core ideas

- One command per line, with space-separated `KEY=value` parameters, after a first line that names the language version: `VERSION 1.0`.
- A leading rectangular grid defines all legal wall coordinates.
- Rooms and terraces select rectangles using grid-line indices. A line added later is a named `GRIDLINE`, so no index changes.
- Compound rooms merge rectangles and suppress their shared walls.
- Inner and bearing walls are centered; outer walls use an asymmetric thickness rule.
- The compiler infers grid dimensions, room dimensions, and areas.
- Rooms can have a type, which tells the checker what the room is for.
- Doors connect two named spaces with `DOOR BETWEEN=[Hall,Bedroom]`; the compiler finds the wall.
- Furniture and windows attach to named walls: a room's `TOP`, `BOTTOM`, `LEFT`, or `RIGHT` side as drawn.
- `plandl check` reports errors and planning warnings, with numbers, and `plandl infer` writes computed facts back into the source.
- A [changeset](changes/) of `DELETE`, `REPLACE` and `APPEND` lines changes a plan without writing it again.
- A plan can offer [options](language/#options), such as a porch or none, that a reader picks.
- Deterministic normalized JSON, diagnostics, and SVG output.

## Scope

PlanDL is intentionally not a general scripting language, a BIM exchange format, an automatic layout engine, or a replacement for IFC. Its small grammar and strict geometric rules are features. [PlanDL and ArchLang](comparison/) compares it with a broader floor-plan language.

Start with [Getting started](getting-started/), then read the [language reference](language/).
