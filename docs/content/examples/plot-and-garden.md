---
title: Plot, fences and gates
seoTitle: "Plot spec: the land, fences, gates and paths"
description: "A PlanDL plot spec: a plot of any shape, fences with what lies beyond, a socket the house plugs into, gates and paths routed to its door, trees and plants."
weight: 16
images: ["/og/examples/plot-and-garden.png"]
imageAlt: "PlanDL plot spec: a four-sided plot with a slanting back fence, a small house in its socket, a path from a gate in the open street fence to the front door, a side gate, two trees, two bushes by the path and two flower borders"
---

{{< plandl-view name="plot-and-garden" alt="PlanDL plot spec: a four-sided plot with a slanting back fence, a small house in its socket, a path from a gate in the open street fence to the front door, a side gate, two trees, two bushes by the path and two flower borders" source=true >}}

A plot spec is the land, in a file of its own: the house is a plan of its own, `plot-and-garden/house.plandl`, plugged into a socket by its hash. A plot spec has no grid. Everything on it is placed in metres from the plot's bottom left, x to the right and y up.

**`PLOT NAME=Garden POINTS=[(0m,0m),(22m,0m),(22m,20m),(0m,23m)]`** lists the plot's corners in order round it: any shape, here one with a slanting back fence. Its edges are numbered from the first corner, so edge 1 runs along the bottom and edge 3 is the slanting back.

**Fences.** The whole edge is a fence. `FENCE=SOLID`, the default, is close-boarded; `FENCE=OPEN` is rails and pickets you can see through. `BEYOND` says what lies past it, `ROAD`, `FOOTPATH`, `FIELD`, `FOREST` or `NEIGHBOUR`, drawn as a band outside the fence. `FENCE EDGE=1 TYPE=OPEN BEYOND=ROAD` sets one edge: an open fence to the street.

**The socket.** `SOCKET NAME=House SIZE=[10.7m,7.7m] AT=(5.5m,6m) SURROUND=600mm HASH=...` is where the house goes. `SIZE` stands in for it while nothing is plugged in; plugged in, it takes the house's size and its front door. `SURROUND` paves a path round it.

**Gates and paths.** `PATH NAME=Walk FROM=Front TO=House` has no shape of its own: the compiler routes it along X and Y, round what stands in the way, to the house's front door. `GATE NAME=Front EDGE=1` has no `OFFSET`, so it stands where that path meets the fence. Plug in a house with its door elsewhere, and the path and the gate move with it. `GATE NAME=Side EDGE=2 OFFSET=14m` is fixed, 14 m along edge 2.

**Plants.** A tree stands where it grows, `AT` the middle of its trunk. Bushes and flowers stand `AT` a point or along something, as furniture stands along a wall: `WALL=Walk_RIGHT` is a side of the path, `WALL=EDGE3` the fence of edge 3, `WALL=House_LEFT` a side of the socket, and each moves with what it stands along. Every kind of tree and bush is on the [garden plants](../garden-plants/) page.

The [language reference](../../docs/language/#plot-specs) has plot specs, sockets, gates and paths.
