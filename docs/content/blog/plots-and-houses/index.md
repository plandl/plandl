---
title: "Plots and houses: the land in a file of its own, houses in sockets"
seoTitle: "PlanDL plot specs: houses plugged into sockets"
description: "A PlanDL plot is now a file of its own. Houses plug into its sockets by hash, and the carport, gates and paths move to fit whichever house is plugged in."
linkTitle: Plots and houses
date: 2026-12-19T18:30:00+05:00
topic: Language
plate: plate.svg
teaser: "The land round a house moved out of the house's plan into a plot spec, where houses plug into sockets and the carport, gates and paths fit themselves round them."
sidebar:
  hide: true
images: ["/og/blog/plots-and-houses.png"]
imageAlt: "A PlanDL plot spec: three houses plugged into sockets along a road, with a carport, a drive, paths from one gate to each front door, and a shared garden behind"
---

{{< review-style >}}

Two weeks ago a PlanDL plan learned to say [what lies around the house](../plots-gardens-sites/): a fenced plot, gates, paths and a garden. Those lines lived inside the house's plan, on the house's grid. Since [plandl 0.10.0](https://www.npmjs.com/package/plandl) the land is a file of its own, a **plot spec**. Houses are plugged into it by hash, and everything round them (a carport, the gates, the paths) fits itself to whichever house is plugged in.

## Why the land moved out

**The land is not on the house's grid.** A grid is the right tool for walls: every wall stands on a line, and rooms are cells between lines. A plot has nothing to do with those lines. Its fence runs where the deeds say, at any angle, and a path goes wherever it has to get round a tree. Putting the plot on the house's grid meant adding grid lines that no wall stood on, only to say where a fence or a path was. Each of those lines renumbered the rooms past it.

**One plot, many houses.** The question people actually ask is "which of these houses fits our plot, and how?" A builder tries several catalogue houses on one lot, and a buyer compares two. With the plot inside the house's plan, every house needed its own copy of the plot, and the copies drifted apart. With a plot spec, the plot is written once, and a house is one line in it.

**A house stays a house.** A house plan that holds its plot is no longer just a house: its hash changes whenever the garden does, and it cannot be placed on another plot. A plot spec names each house by its hash, so the house's plan stays untouched. The same file goes to the editor, to a site of three houses, or to a different plot.

**Agents edit one thing at a time.** "Move the tree" should not touch a plan full of rooms, and "add a bedroom" should not have to step round a fence. With two files, a [changeset](../changing-a-plan-in-a-few-lines/) for the garden names only garden lines.

## A plot spec

This is the [carport example](../../examples/carport/), less its garage option:

```plandl
VERSION 1.0
PLOT NAME=Lot POINTS=[(0m,0m),(18m,0m),(18m,16m),(0m,16m)] BEYOND=NEIGHBOUR
FENCE EDGE=3 TYPE=OPEN BEYOND=ROAD
SOCKET NAME=House SIZE=[7.9m,7.2m] AT=(7m,3m) SURROUND=600mm HASH=28qwfNWQWjKtdtcEuSqmzLnE9MBEB1ojFqkRBacqAcyr
CARPORT NAME=Carport SIZE=[3.5m,6m] FROM=House_TOP_LEFT ANCHOR=TOP_RIGHT AT=(-1m,0m) ENTRANCE=TOP
GATE NAME=Drive EDGE=3 WIDTH=3.5m
GATE NAME=Front EDGE=3 WIDTH=1m
PATH NAME=Driveway FROM=Drive TO=Carport WIDTH=3m
PATH NAME=Walk FROM=Front TO=House
TREE AT=(16.2m,3.5m) WIDTH=3m TYPE=FRUIT
```

There is no `GRID`. A plot spec is written in points, in metres from the plot's first corner.

- **`PLOT`** is the land, a polygon of any shape. Its edges are numbered from the first corner, so edge 3 runs along the top. `BEYOND` says what lies past the fence: a road, a footpath, a field, a forest or a neighbour.
- **`FENCE`** sets one edge's fence: here an open fence along the road.
- **`SOCKET`** is a place for a building. `SIZE` is the space it keeps free, `AT` is where its corner stands, and `SURROUND` is the clear strip kept round it. `HASH` names the house's plan, as [`plandl hash`](../../docs/tooling/) prints it.
- **`CARPORT`** (and `POOL`) is a socket the compiler fills itself: a roof on posts, with room for a car.
- **`PATH`** runs from a gate to a socket. Only its ends are written, and the compiler finds the way between them.
- **`GATE`** stands on an edge. Without an `OFFSET`, it stands where its path meets the fence.

`plandl check` finds the house by its hash among the plans in the plot spec's folder and the folders below it, plugs it in and checks the lot:

```text
SOCKET   TYPE     FILE                  AT           SIZE         ENTRANCE    AREA     STOREYS
House    SOCKET   carport/house.plandl  (7m,3m)      7.9 x 7.2 m  TOP (door)  44.1 m²  1
Carport  CARPORT  -                     (2.5m,4.2m)  3.5 x 6 m    TOP         -        -
Plot Lot: 288 m², garden 166.2 m², buildings' net area 44.1 m².
```

## Plug in another house

`--socket House=open-plan.plandl` plugs a different house into the same socket, without changing the plot spec:

```sh
plandl png carport.plandl --socket House=open-plan.plandl
```

{{< review-sheet src="before.svg" alt="The carport plot with its own house: the front door at the top, a short path from the front gate, and the carport beside the house's top-left corner" label="house.plandl" src2="after.svg" alt2="The same plot with the open-plan house plugged in: a shorter house with its door at the bottom, the carport lower down beside it, and the front gate moved right, with a path round the house to the door" label2="open-plan.plandl" caption="one plot spec · two houses" >}}
The open-plan house is wider and shallower, and its front door is on the bottom side, not the top.

- The **socket** takes the house's own size and front door. `SIZE` in the plot spec is only what the plot expects until a house is plugged in.
- The **carport** is placed `FROM=House_TOP_LEFT`, so it moves with the house's corner: down, beside the shorter house.
- The **front gate** has no `OFFSET`, so it moves to wherever the new path meets the fence. The path is routed round the house and the tree to the door on the far side.
{{< /review-sheet >}}

Nothing in the plot spec was changed for any of that. Sockets placed `FROM` another socket move with it, and paths and gates follow the doors.

## When it does not fit

A house too big for the plot is an error, and the error says what to change. The three-bedroom house in the same socket:

```text
carport.plandl:4:1: error SOCKET_OUTSIDE_PLOT SOCKET House (11875mm × 15080mm with its building), from (7m,3m)
  to (18875mm,18080mm), reaches outside PLOT Lot: its corners at (18875mm,3m), (18875mm,18080mm), (7m,18080mm) are
  past the fence. Move it with AT, or plug in a smaller building.
carport.plandl:4:1: error SOCKET_ON_TREE SOCKET House (11875mm × 15080mm, from (7m,3m)) covers the trunk of the
  tree at (16.2m,3.5m), line 10. A tree stands where it grows: move House 700mm up with AT, plug in a smaller
  building, or remove the tree.
```

The checks then look at how the lot works, not only whether it fits:

- whether a path leads from a gate to every socket, carport and pool;
- whether a gate opens onto the road or footpath at all;
- whether the drive to a carport starts at a gate on a road;
- whether a path is wide enough;
- whether a tree or a bench stands in a path's way.

Each one is in [Checks](../../docs/checks/), and like every PlanDL diagnostic it says what to change.

## Several houses on one plot

A plot spec may hold as many sockets as fit. The [three houses example](../../examples/site-three-houses/) is the site from two weeks ago, rewritten. Its three houses are three sockets, turned and mirrored with `ROTATE` and `MIRROR`. A path leads from one gate to each front door, and the carport house's carport stands beside it:

{{< plandl-view name="site-three-houses" alt="Three houses plugged into sockets along a road, with a carport, a drive, paths from one gate to each front door, and a shared garden behind" >}}

## With options, changesets and named grid lines

Plot specs shipped in the same release as [changesets, named grid lines and options](../changing-a-plan-in-a-few-lines/), and work with all three.

- **Options.** Any line of a plot spec but `PLOT` can carry `OPTION=`. The carport example offers a carport or a garage, and the garage is a building of its own in an optioned socket. The viewer's **Options** menu switches between them, and `plandl check` checks both.
- **Changesets.** A changeset picks a plot spec's lines by name, by `FROM` and `TO`, or by `OPTION`. `APPEND IN=House` adds lines after the last line about the socket.
- **Named grid lines** belong to buildings. A house plugged into a socket keeps its own, turned and mirrored with it.

## From the old lines to the new

A building's plan no longer takes the plot's lines. Each of them is now an error that says what to write instead (`PLOT_LINE_IN_BUILDING`):

| Before 0.10.0, in the house's plan | Now, in a plot spec |
|---|---|
| `PLOT NAME=Garden X=[0,3] Y=[0,4]` | `PLOT NAME=Garden POINTS=[(0m,0m),(12m,0m),(12m,20m),(0m,20m)]` |
| `FENCE_BOTTOM=OPEN` | `FENCE EDGE=1 TYPE=OPEN BEYOND=ROAD` |
| `WALKWAY NAME=Path X=[1,2] Y=[0,1]` | `PATH NAME=Path FROM=Front TO=House`, routed |
| `GATE WALL=Garden_BOTTOM OFFSET=7.5m WIDTH=1m` | `GATE NAME=Front EDGE=1 WIDTH=1m`, where its path meets the fence |
| `PLAN NAME=House HASH=… X=1 Y=1` | `SOCKET NAME=House SIZE=[8m,7m] AT=(6.5m,3m) HASH=…` |
| a carport or pool in the house | `CARPORT` and `POOL` on the plot, placed `FROM` a socket |

Trees, bushes, flowers and garden furniture keep their names. They stand `AT` a point, or along `WALL=EDGE3`, `WALL=Path_LEFT` or a socket's side.

## What is still missing

A socket has one entrance, its house's front door, so a path cannot yet lead to a second door, such as an attached garage's. A plot spec draws each house's first storey, labelled with its number of storeys; the 3D view shows them all.

The whole of it is in the language reference, under [Plot specs](../../docs/language/#plot-specs) and [Sockets](../../docs/language/#sockets), and in `plandl spec gardens` and `plandl spec sites`.
