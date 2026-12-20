---
title: Two-bedroom house
seoTitle: "Two-bedroom house floor plan from a raster image"
description: "A furnished two-bedroom PlanDL house converted from a raster floor plan: a bathroom, a utility room, a hall, a living room and an island kitchen."
weight: 34
images: ["/og/examples/headline-house.png"]
imageAlt: "PlanDL plan: a furnished two-bedroom house with a bathroom, a utility room, a hall, a living room with a dining table, and a kitchen with an island open to it"
---

{{< plandl-view name="headline-house" alt="A furnished two-bedroom house with a bathroom, a utility room, a hall, a living room with a dining table, and a kitchen with an island open to it" source=true >}}

The house on the front page. It began as a raster floor plan that [raster-to-plandl](../../blog/raster-to-plandl/) converted: computer vision measured the walls, grid lines, doors and windows, and a vision model labelled the rooms and fixtures. The converter read the heavy sofa outline as walls, so the living room's rectangles were regrouped by hand on the measured grid, and the sofa added as furniture.

It keeps the walls it was measured with: `"default":{"inner_thickness":"170mm","bearing_thickness":"340mm","outer_thickness":"400mm"}`, and a bearing wall down grid line 2 (`"bearing:1":{"x":[2]}`); see [wall thickness and bearing walls](../walls/). Two bedrooms, a bathroom, a utility room and a hall surround a living room with a dining table, open to a kitchen with an island. Every room has a `type`, and the plan passes `plandl check --strict` with no warnings.

Open **Source** under the drawing to read it, or edit it in the [front-page playground](../../#try-plandl).
