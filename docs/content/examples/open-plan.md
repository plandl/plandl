---
title: Open plan and inference
seoTitle: "Open plan: living room and kitchen floor plan"
description: "An open-plan living room and kitchen in PlanDL: a door placed by the compiler, room types, required kitchen fixtures, and values written by plandl infer."
weight: 18
aliases:
  - /open-plan/
images: ["/og/examples/open-plan.png"]
imageAlt: "PlanDL plan: open living room and kitchen"
---

{{< plandl-view name="open-plan" alt="Open living room and kitchen" source=true >}}

A living room and a kitchen on a two-column grid. The entrance is written as `DOOR BETWEEN=[OUTSIDE,Living]`, so the compiler finds the outer wall and places it; the door between the rooms is written on a named wall and generates its kitchen-side counterpart. Both rooms have a `TYPE`, so `plandl check` also confirms each has a window, the kitchen has its sink, oven, and fridge, and every room can be reached. The sofa is a corner sofa: `CORNER=START` turns its bottom end along the bottom wall, and `ARMCHAIR` adds a single seat beside the door. Over the kitchen worktop, `WALL_CABINET` hangs wall units either side of a 900 mm cooker `HOOD`, centred on the oven; they take no floor, so they are drawn dashed over the base units and keep out of their work aisle.

In the source (open **Source** under the drawing), the values after `INFER` were written by `plandl infer`: outer and inner dimensions, areas, which spaces each room opens onto, where the `BETWEEN` door went, and the standard depth of furniture written without `DEPTH`.

Compare the [inferred values](../../docs/language/#inference) with the source as written: open **Source**, then **Inferred**. `plandl check` compares every value after `INFER` with the one it computes and warns when they differ, so a plan that carries them stays honest. When writing a plan, leave them out and run `plandl infer --write` to add them.
