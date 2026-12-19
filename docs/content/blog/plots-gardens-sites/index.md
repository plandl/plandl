---
title: Plots, gardens and sites
seoTitle: "Plots, gardens and site plans placed by hash"
description: "PlanDL plans now reach past the walls: a fenced PLOT with gates and walkways, trees, bushes and flowers, and site plans that place whole houses by their hash."
linkTitle: Plots, gardens and sites
date: 2026-12-06T17:00:00+05:00
topic: Language
plate: site-three-houses.svg
teaser: "A fenced `PLOT` with gates, walkways and plants, and site plans that place whole houses by the hash of their text."
sidebar:
  hide: true
images: ["/og/blog/plots-gardens-sites.png"]
imageAlt: "A PlanDL site plan: three houses placed by their hash between a shared path and a shared garden"
---

{{< review-style >}}

{{< callout type="info" >}}
This is a record of PlanDL as it stood on 6 December 2026. Since [plandl 0.10.0](../changing-a-plan-in-a-few-lines/) the land is a plot spec, a file of its own that starts with `PLOT POINTS=[...]`, and its `BUILDING` lines name the houses by hash. The `PLOT`, `WALKWAY` and `PLAN` lines below, inside a building's plan, are now errors that say what to write instead. See [Plot, fences and gates](../../examples/plot-and-garden/) and [Three houses on a plot](../../examples/site-three-houses/) for the current way.
{{< /callout >}}

Until this week a plan stopped at the house's outer walls and its terraces. Since 5 December it can say what lies around them: the plot the house stands on, its fence and gates, the paths to the door, and what grows in the garden. A plan can also be a site, which places other plans, whole houses, on its grid. All of it is in [plandl 0.2.0](https://www.npmjs.com/package/plandl) on npm, published on 6 December.

## The plot

```plandl
VERSION 1.0
GRID LINES_X=[3m,9m,12m] LINES_Y=[6m,10m,13m,20m]
PLOT NAME=Garden X=[0,3] Y=[0,4] FENCE_BOTTOM=OPEN
ROOM NAME=House TYPE=LIVING X=[1,2] Y=[1,2]
TERRACE NAME=Patio X=[1,2] Y=[2,3]
DOOR BETWEEN=[OUTSIDE,House] SIDE=BOTTOM WIDTH=900mm AT=END
DOOR BETWEEN=[House,Patio] WIDTH=900mm
WINDOW WALL=House_LEFT OFFSET=1m WIDTH=1.5m
WALKWAY NAME=Path X=[1,2] Y=[0,1]
GATE WALL=Garden_BOTTOM OFFSET=7.5m WIDTH=1m
TREE WALL=Garden_TOP OFFSET=1m PADDING=1m WIDTH=4m
BUSH WALL=Garden_RIGHT OFFSET=15m PADDING=300mm WIDTH=1m
FLOWERS WALL=Garden_TOP OFFSET=6m PADDING=300mm WIDTH=4m DEPTH=1m
BARBECUE WALL=Patio_BOTTOM OFFSET=1m PADDING=950mm WIDTH=1.4m
```

A `PLOT` is a rectangle of grid cells, like a room, and every space of the first storey must stand inside it (`OUTSIDE_PLOT` gives the ranges to write if one does not). It is not a space. It has no walls and adds nothing to the floor area, and the grid's inferred outer size, area and perimeter still measure only the building.

Its edge is a fence. The sides are named like a room's walls, `Garden_TOP`, `Garden_BOTTOM` and so on, so a `GATE` is placed on a side as a window is placed on a wall, with an `OFFSET` from its low end and a `WIDTH`. Where a house wall is built on the plot's edge, that wall is the boundary and no fence is drawn. `FENCE=SOLID`, the default, is a close-boarded fence: a thick line on the drawing, and a 1.2 m board fence on posts in [3D](../plandl-in-3d/). `FENCE=OPEN` is rails and pickets: a thin line with pickets on the drawing, and a see-through panel between posts in 3D that casts no shadow. `FENCE` sets every side, and `FENCE_TOP`, `FENCE_BOTTOM`, `FENCE_LEFT` and `FENCE_RIGHT` set one, so the plot above has an open fence to the street and board fences round the back.

A `WALKWAY` is a paved path or drive. It covers grid cells on the plot, off the house and its terraces, so a narrow path needs grid lines of its own.

`plandl check` follows the way in from the street. It warns when the fence has no gate (`PLOT_NO_GATE`), when no walkway, or chain of walkways and terraces, leads from a gate to an entrance door (`PLOT_NO_WALKWAY`), when a walkway is narrower than 900 mm (`WALKWAY_TOO_NARROW`, the clear width that the UK's Approved Document M and the US ADA ask of an approach), and when something stands on one (`WALKWAY_BLOCKED`). A garage door or a carport's open edge needs a gate in line with it at least 3 m wide (`PLOT_NO_DRIVEWAY`). Each warning gives the line to write. Take the path out of the [sauna, pool and garage example](../../examples/sauna-pool-garage/):

```text
sauna-pool-garage.plandl:7:1: warning PLOT_NO_WALKWAY No walkway leads from a gate of PLOT Garden to a door
  of the house, so visitors walk over the garden. Add WALKWAY X=[2,3] Y=[0,1] from the door on Hall_BOTTOM to
  the fence, with a gate where it meets the fence.
```

Or make its drive gate 2 m wide instead of 3 m:

```text
sauna-pool-garage.plandl:24:1: warning PLOT_NO_DRIVEWAY The SECTIONAL garage door on Garage_BOTTOM (OFFSET
  400mm-2900mm) has no gate in the fence in line with it, so no car can drive in. Add GATE WALL=Garden_BOTTOM
  OFFSET=3200mm WIDTH=3000mm.
```

The sectional door is new too. A garage is a `ROOM TYPE=GARAGE`, and its door to the drive is a `DOOR` with `TYPE=SECTIONAL`, `ROLLER` or `TILT`: it opens overhead, so it has no leaf, no hinge and no swing to check, and it must be at least 2.4 m wide for one car.

## The garden

`TREE`, `BUSH` and `FLOWERS` grow on the plot, and they are placed from its fence as furniture is placed from a wall: `WALL=Garden_TOP` says which side, `OFFSET` how far along it, and `PADDING` how far out from it. That reuses a rule every plan already follows, so a plant needs no coordinates of its own.

A tree or a bush is round, and its `WIDTH` is how far it spreads. Only a tree's 400 mm trunk stands on the ground, so a lounger or a table may stand under its crown but not on its trunk. A plant grows in open ground or on a walkway; on the house it is `FURNITURE_OUTSIDE_ROOM`, which gives the `PADDING` that keeps it clear, and on a terrace or in a room it is `MISPLACED_FIXTURE`. Besides plants, only furniture made for the outdoors stands on the plot: a `BARBECUE`, a `LOUNGER`, a `POOL`, a `TABLE` or a `BENCH`.

A `BARBECUE` keeps 600 mm from anything that burns, on every side, as grill manuals ask. The house wall counts, including its outer part, so a barbecue backed onto the house needs `PADDING=950mm` with the default walls, as on the patio above. Move the barbecue of the sauna, pool and garage example indoors, onto `Kitchen_RIGHT`, and the first of four warnings is:

```text
sauna-pool-garage.plandl:61:1: warning MISPLACED_FIXTURE BARBECUE on Kitchen_RIGHT stands in Kitchen (KITCHEN),
  indoors. A barbecue's smoke and carbon monoxide need the open air: put it on an open TERRACE or on the plot,
  away from the house wall.
```

The [sauna, pool and garage example](../../examples/sauna-pool-garage/) puts all of this on one plot: an open fence to the street with a 3 m drive gate and a 1 m path gate, two trees, two bushes and three flower beds, a terrace with a pool, two loungers and a barbecue, and a sauna that opens outward into a washroom with a shower.

{{< review-sheet src="sauna-pool-garage.svg" alt="A fenced plot: an open fence along the street with two gates, a paved drive to the garage and a path to the front door; the house with a garage, hall, washroom, sauna, living room and kitchen; a terrace behind with a pool, loungers and a barbecue; two trees, two bushes and three flower beds on the lawn" caption="sauna-pool-garage.plandl · plandl compile" >}}
- **The street fence is open,** `FENCE_BOTTOM=OPEN`: a thin line with pickets. The other three sides are board fence.
- **The drive gate is 3 m wide,** in line with the 2.5 m sectional garage door; the path gate is 1 m, in line with the front door.
- **The trees are drawn last,** their crowns over whatever stands beneath them.
- **The pool keeps a 1.2 m deck** clear on its front and at both ends, and its `PADDING` gives it one behind as well.
{{< /review-sheet >}}

## Sites: plans that place plans

A site is a plan with `PLAN` lines. Each one places a whole house, a plan of its own, on the site's grid:

```plandl
VERSION 1.0
GRID LINES_X=[2m,16m,30m,42m] LINES_Y=[3m,16m,22m]
TERRACE NAME=Path LABEL="Shared path" X=[0,4] Y=[0,1]
TERRACE NAME=Green LABEL="Shared garden" X=[0,4] Y=[2,3]
PLAN NAME=CarportHouse LABEL="Carport house" HASH=2AhYb6bjWSN5ernsmX7oAu1MxZbiiJBHSumT8v2gE5A5 X=1 Y=1
PLAN NAME=TwoStorey LABEL="Porch house" HASH=2ucWvGknYkWfvnKWCc8W96gTY4yKdyyVdcLWCr3Nq1wC X=2 Y=1 ROTATE=90
PLAN NAME=CornerHouse LABEL="Corner house" HASH=EbkuEYGHZ87oeZNYFhBvFUMBRPWUNACQuHQvzRzfkme9 X=3 Y=1 ROTATE=270 MIRROR=TRUE
```

That is the [three houses example](../../examples/site-three-houses/), less its table and loungers. The house's outer bottom-left corner, the outside face of its walls, stands on the grid intersection `X`, `Y`. `MIRROR=TRUE` flips it left to right and `ROTATE` then turns it clockwise, exactly as `plandl orient` turns a plan, so its walls still run along X and Y. Placed houses are sealed: a door in the site cannot name their rooms. A site has no storeys, though the houses it places may, and it draws each one's first storey. A placed house may not place houses itself (`PLAN_NESTED`). `check` lists the placed plans after the site's own rooms:

```text
PLAN                          FILE                                       AT       TURN            OUTER SIZE    AREA       STOREYS
Carport house (CarportHouse)  site-three-houses/carport-house.plandl     X=1 Y=1  -               11.7 x 7.2 m  44.1 m²    1
Porch house (TwoStorey)       site-three-houses/two-storey-house.plandl  X=2 Y=1  90°             11.5 x 10 m   155.08 m²  2
Corner house (CornerHouse)    site-three-houses/corner-house.plandl      X=3 Y=1  mirrored, 270°  9.4 x 9.13 m  66.02 m²   1
3 placed plans, net area 265.2 m².
```

### Why a hash, not a file name

A file name names whatever the file holds today. If a site named `carport-house.plandl`, any edit to that house would change the site without a line of the site changing, and the site's own text would no longer say what it shows. A hash names one text and nothing else. `HASH` is base58 of the SHA-256 of the house's bytes, which is also its id on [plandl.com](https://plandl.com), and `plandl hash` prints it:

```sh
plandl hash examples/site-three-houses/carport-house.plandl
```

Any edit to the house, even a comment or `plandl infer`, gives it a new hash, and the site goes on naming the old text until someone writes the new hash on its `PLAN` line. That makes the change visible where it matters, in the site. It also rules out cycles: a plan's hash covers its own `PLAN` lines, so two plans cannot place each other.

`plandl` looks for each hash in the `.plandl` files in the site's folder and below it, then in a local cache, then on plandl.com, and checks every text against its hash wherever it came from. So what a site draws depends only on its own bytes. `--offline` skips plandl.com.

To see it at work, put a copy of the carport house in a folder as `house.plandl`, with this `site.plandl` beside it:

```plandl
VERSION 1.0
GRID LINES_X=[2m,16m] LINES_Y=[3m,12m]
TERRACE NAME=Path X=[0,2] Y=[0,1]
PLAN NAME=House HASH=2AhYb6bjWSN5ernsmX7oAu1MxZbiiJBHSumT8v2gE5A5 X=1 Y=1
```

It checks clean. Now edit the house, here by deleting its `TOILET` line, and forget the site. `check --offline` says so:

```text
site.plandl:4:1: error PLAN_NOT_FOUND PLAN House: no plan has HASH=2AhYb6bjWSN5ernsmX7oAu1MxZbiiJBHSumT8v2gE5A5.
  Looked in the 1 .plandl file in this folder and the folders below it, and in the plan cache; plandl.com was not
  asked (--offline). A plan's hash changes with every edit to it: run plandl hash on the placed plan's file and
  write what it prints in HASH.
```

### `check --strict` holds the houses too

A site is only as good as its houses, so `check` reports their problems on the site's `PLAN` line. A house with errors is one `PLAN_INVALID` error, and a house with warnings one `PLAN_WARNINGS` warning, each quoting the first with its line in the house's own file. Write the edited house's new hash in the site, and check it again:

```text
site.plandl: valid, 1 warning
site.plandl:4:1: warning PLAN_WARNINGS PLAN House: House (house.plandl) has 1 warning. The first is line 7:
  MISSING_FIXTURE WC (WC) needs TOILET. Standard depths: TOILET 700mm. Run plandl check on it to see them all;
  the fixed plan has a new hash, so update HASH.
```

With `--strict` that warning fails the command, so a site passes `--strict` only when every house it places does. The site also checks the placement itself: a house that runs past the plot's edge is `PLAN_OUTSIDE_GRID`, with the lowest index that fits, and a house that overlaps another, or a space of the site, is `PLAN_OVERLAP`, with the overlap. Touching is fine.

{{< review-sheet src="site-three-houses.svg" alt="A 42 by 22 metre site: a shared path along the bottom, a shared garden with loungers and a table along the top, and three houses between them, the middle one turned a quarter and the right one mirrored and turned" caption="site-three-houses.plandl · plandl compile" >}}
- **Three houses, three plans.** Each is in `examples/site-three-houses/`, and the site names each by its hash.
- **The porch house is turned 90°,** and the corner house mirrored and turned 270°, with `ROTATE` and `MIRROR`.
- **The porch house has two storeys.** The site draws its ground floor and labels it with its number of storeys.
- **The dash-dot line** round the outside is the grid's outer lines, the edge of the site's plot.
{{< /review-sheet >}}

## Two ideas of a plot

There are now two ways to say where a plot ends, and they are related but not yet one. In a site, the grid's outer lines are the edge of the plot: a dash-dot line, with no fence, no gates and no checks of its own beyond `PLAN_OUTSIDE_GRID`. In a house, a `PLOT` is a fenced rectangle with gates, walkways and the checks that follow the way in.

They can be combined, but they do not know about each other. A site may hold a `PLOT` of its own, and a placed house may bring its `PLOT` with it, fence and garden drawn. The way-in checks do not reach into a placed house, which is sealed: a site's `PLOT` without a gate gets `PLOT_NO_GATE`, but the warning cannot say where the house's front door is, and a site's `PLOT` with a gate and no walkway to any house gets no `PLOT_NO_WALKWAY` at all. Whether a site's edge should become a `PLOT`, and its checks follow the paths to each placed house's door, is still open.

## Limits

- **One plot per plan,** one rectangle, on the first storey (`PLOT_NOT_ON_FIRST_STOREY`). An L-shaped plot is not possible yet.
- **Walkways are grid rectangles,** so a narrow path needs grid lines of its own, and a curved path is not possible.
- **A site is one level deep.** A placed house cannot place houses, and a site cannot be turned with `plandl orient`, since its houses' corners would leave the grid lines; turn each house with `ROTATE` and `MIRROR`.
- **Plans are written in metric.** The [U.S. units](../../docs/language/#lexical-rules) switch, also new this week, changes only how sizes are shown: `plandl check --units us` gives the room table in feet and inches and square feet, so the example's garage is `10′ 10″ x 22′ 8″` and `245 ft²`.

The syntax is in the language reference, under [the plot, its fence, gates, and walkways](../../docs/language/#gardens-the-plot-its-fence-gates-and-walkways), [trees, bushes, flowers, and barbecues](../../docs/language/#gardens-trees-bushes-flowers-and-barbecues) and [placing plans](../../docs/language/#placing-plans), and every warning above is listed in [Checks](../../docs/checks/).
