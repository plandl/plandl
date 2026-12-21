---
title: House and studio in one file
seoTitle: "A plot spec with its buildings' plans in one file"
description: "A PlanDL plot that holds its buildings' plans: a house and a garden studio written in the plot's own file, each building built to its plan by name."
weight: 17
images: ["/og/examples/house-and-shed.png"]
imageAlt: "PlanDL plot spec: a one-bedroom house near the road and a garden studio with a shower room behind it, a path from the gate to the house and on to the studio, a tree, a table, flowers and a bush"
---

{{< plandl-view name="house-and-shed" alt="A one-bedroom house near the road and a garden studio with a shower room behind it, a path from the gate to the house and on to the studio, a tree, a table, flowers and a bush" source=true >}}

A [plot spec](../../docs/language/#plot-specs) can hold its buildings' plans. The plot comes first, under `"plot:Garden"`: the land, its fence and gate, the paths, the plants and the buildings that stand on it. After it, `"plan:House"` is the house's plan: its `grid`, rooms, doors, windows and furniture, as a plan's own file holds them. `"plan:Studio"` is the studio's.

`"building:House":{"plan":"House","at":[1500,4000]}` is the house, built to the house's plan. It needs no `size`: the plan gives the building its size and its front door, where the path from the gate ends. The studio is placed `"from":"House.top_right"`, 5 m behind the house, so a deeper house pushes it back.

One file is the whole site. Nothing is looked up by its hash, so the file opens the same anywhere, and a [patch](../../docs/changes/) changes any part of it: a sofa goes in `"room:Living"` of `"plan:House"`, a tree in `"plot:Garden"`. `plandl check` reports each plan's errors and warnings at its own objects, with their JSON Pointers, and `plandl infer` writes the rooms' areas in them. A plan kept in a file of its own is named by a building's `"hash"` instead, as in [three houses on a plot](../site-three-houses/).
