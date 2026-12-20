---
title: Plot, fences and gates
seoTitle: "Plot spec: the land, fences, gates and paths"
description: "A PlanDL plot spec: a plot of any shape, fences with what lies beyond, a spot for the house, gates and paths routed to its door, trees and plants."
weight: 16
images: ["/og/examples/plot-and-garden.png"]
imageAlt: "PlanDL plot spec: a four-sided plot with a slanting back fence, a small house, a path from a gate in the open street fence to the front door, a side gate, two trees, two bushes by the path and two flower borders"
---

{{< plandl-view name="plot-and-garden" alt="PlanDL plot spec: a four-sided plot with a slanting back fence, a small house, a path from a gate in the open street fence to the front door, a side gate, two trees, two bushes by the path and two flower borders" source=true >}}

A plot spec is the land: `"plot:Garden"`, with the house's plan beside it in the same file, `"building:House"`, which holds the building alone. A plot has no grid. Everything on it is placed in metres from the plot's bottom left, x to the right and y up.

**`"points":[["0m","0m"],["22m","0m"],["22m","20m"],["0m","23m"]]`** lists the plot's corners in order round it: any shape, here one with a slanting back fence. Its edges are numbered from the first corner, so edge 1 runs along the bottom and edge 3 is the slanting back.

**Fences.** The whole edge is a fence. A plot's `"fence":"solid"`, the default, is close-boarded; `"fence":"open"` is rails and pickets you can see through. `beyond` says what lies past it, `"road"`, `"footpath"`, `"field"`, `"forest"` or `"neighbour"`, drawn as a band outside the fence. `"fence:1":{"edge":1,"type":"open","beyond":"road"}` sets one edge: an open fence to the street.

**The house.** `"spot:House":{"building":"House","at":["5.5m","6m"],"surround":"600mm"}` is where the house goes: `at` places its bottom-left corner, and the spot takes the size and the front door of the building it names. `surround` paves a path round it.

**Gates and paths.** `"path:Walk":{"from":"Front","to":"House"}` has no shape of its own: the compiler routes it along x and y, round what stands in the way, to the house's front door. `"gate:Front":{"edge":1}` has no `offset`, so it stands where that path meets the fence. Plug in a house with its door elsewhere, and the path and the gate move with it. `"gate:Side":{"edge":2,"offset":"14m"}` is fixed, 14 m along edge 2.

**Plants.** A tree stands where it grows, `at` the middle of its trunk. Bushes and flowers stand `at` a point or along something, as furniture stands along a wall: `"wall":"Walk.right"` is a side of the path, `"wall":"edge3"` the fence of edge 3, `"wall":"House.left"` a side of the house, and each moves with what it stands along. Every kind of tree and bush is on the [garden plants](../garden-plants/) page.

The [language reference](../../docs/language/#plot-specs) has plot specs, spots, gates and paths.
