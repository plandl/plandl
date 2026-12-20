---
title: House and studio in one file
seoTitle: "A plot spec with its buildings' plans in one file"
description: "A PlanDL plot that holds its buildings: a house and a garden studio written in the plot's own file, each a building placed on a spot by name."
weight: 17
images: ["/og/examples/house-and-shed.png"]
imageAlt: "PlanDL plot spec: a one-bedroom house near the road and a garden studio with a shower room behind it, a path from the gate to the house and on to the studio, a tree, a table, flowers and a bush"
---

{{< plandl-view name="house-and-shed" alt="A one-bedroom house near the road and a garden studio with a shower room behind it, a path from the gate to the house and on to the studio, a tree, a table, flowers and a bush" source=true >}}

A [plot spec](../../docs/language/#plot-specs) can hold its buildings' plans. The plot comes first, under `"plot:Garden"`: the land, its fence and gate, the paths, the plants and the spots the buildings stand on. After it, `"building:House"` is the house's plan: its `grid`, rooms, doors, windows and furniture, as a building's own file holds them. `"building:Studio"` is the studio's.

`"spot:House":{"building":"House","at":["1.5m","4m"]}` places the house's plan. It needs no `size`: the plan gives the building its size and its front door, where the path from the gate ends. The studio's spot is placed `"from":"House.top_right"`, 5 m behind the house, so a deeper house pushes it back.

One file is the whole site. Nothing is looked up by its hash, so the file opens the same anywhere, and a [patch](../../docs/changes/) changes any part of it: a sofa goes in `"room:Living"` of `"building:House"`, a tree in `"plot:Garden"`. `plandl check` reports each building's errors and warnings at its own objects, with their JSON Pointers, and `plandl infer` writes the rooms' areas in them. A plan kept in a file of its own is placed by a spot's `"hash"` instead, as in [three houses on a plot](../site-three-houses/).
