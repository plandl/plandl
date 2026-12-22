---
title: "PlanDL 1.0 is JSON"
seoTitle: "PlanDL 1.0 is JSON: why we dropped our own syntax"
description: "We set out to invent a syntax language models write well. JSON does it better: PlanDL 1.0 plans are JSON, checked by the same compiler, changed by Merge Patch."
linkTitle: PlanDL 1.0 is JSON
date: 2026-12-20T12:00:00+05:00
topic: Release
teaser: "We set out to invent a syntax that language models write well. We now think JSON does that better, so PlanDL 1.0 is JSON."
sidebar:
  hide: true
---

{{< review-style >}}

PlanDL began with an ambition: a syntax made for language models. We wanted a plan format with one command per line, no nesting, no brackets to balance, and words a model would not get wrong. We spent seven weeks on it: a grid, typed rooms, doors `BETWEEN` named spaces, then changesets that `REPLACE` lines by what they say.

The syntax worked. Models wrote valid plans in it, and our [benchmarks](../agent-review-0-2/) showed it. But as we built tools around it, one thing kept nagging us: **every tool we wrote, JSON already had.** We wrote a parser that reports line and column, a highlighter, a format for edits and a checker of parameter names. JSON comes with a parser in every language, a schema, a patch format, editors that fold and validate it, and models that write it all day.

So we tried it. We converted every example to JSON, checked it with PlanDL's own compiler, and measured the result. This post is about what we found, and what we decided: **PlanDL 1.0, which was never released, is JSON.** The line syntax is gone.

## The admission

We thought a custom syntax would beat a general one for language models. We were wrong, or at least not right enough to justify the cost.

A custom syntax is fewer tokens and easy to read. A model can learn one from a spec in its context, and the spec has to keep teaching it, plan after plan. JSON is a format every model has seen billions of times, in every API, config file and tool call. A model does not learn how to quote a string or nest an object from our spec. It already knows. Our spec then only has to say what the keys mean.

And the tools around JSON are better than anything a two-month-old language can build. A JSON Schema lets an editor complete and check a plan before PlanDL ever sees it. Structured outputs in model APIs can hold a model to that schema. JSON Merge Patch is a standard for changing a document by writing only what changes, so we don't need our own. `jq`, every programming language and every database read it as it is.

We now think a language built on JSON has the edge over anything custom, for anything a model writes and a program reads. The interesting part of PlanDL was never its syntax. It was the grid, the rooms between grid lines, and the checks that say what is wrong with a home and what to write instead. All of that stays.

## What we measured

<div class="review-stats">
  <div class="review-stat"><b>61/61</b><span>examples resolve from JSON to the same plans, with the same warnings, as from the line syntax</span></div>
  <div class="review-stat"><b>1.18×</b><span>the tokens of the line syntax, in the layout we chose</span></div>
  <div class="review-stat"><b>1.72×</b><span>the tokens, if the same JSON is pretty-printed with spaces</span></div>
</div>

**The same plans.** Every example this site had in the line syntax, converted to JSON and checked, gives the same rooms, areas, doors, furniture and buildings on plots, and the same errors and warnings, as before. So do the 92 small plans in the compiler's tests that bring out its warnings.

**The cost is in the spaces.** We counted tokens over the same 61 examples with a common tokenizer, and counted them again on 22 December, in the format as it is now:

| Layout | Tokens | Against the line syntax |
|---|---|---|
| The line syntax | 53,223 | 1 |
| JSON minified | 54,039 | 1.02 |
| **JSON with no spaces, short objects on one line** | 62,936 | **1.18** |
| The same, with a space after `,` and `:` | 76,266 | 1.43 |
| JSON pretty-printed with 2 spaces | 91,803 | 1.72 |

Lengths are plain numbers of millimetres, `900`. With lengths as strings with their units, `"900mm"`, as our first JSON had them, the same plans come to 67,047 tokens in the layout we chose, 1.26 times the line syntax. Numbers take 6% off.

The quotes and braces cost less than we feared: minified JSON is only 2% more tokens, and was 10% more with lengths as strings. A space after every `,` and `:` costs far more, 13,330 tokens. So PlanDL files are written with no space after `,` or `:`, a short object is written on one line, as a PlanDL line was, and anything longer is indented. A plan in that layout is 18% more tokens and reads like the old one, one thing per line.

## What a plan looks like

A plan of the [tutorial](../../examples/step-by-step/), before:

```plandl
VERSION 1.0
GRID LINES_X=[5.5m,9m] LINES_Y=[6m]
ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]
ROOM NAME=Bedroom TYPE=BEDROOM X=[1,2] Y=[0,1]
DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm
WINDOW WALL=Living_TOP OFFSET=2000mm WIDTH=1800mm
WINDOW WALL=Living_LEFT OFFSET=2000mm WIDTH=1800mm
WINDOW WALL=Living_BOTTOM OFFSET=3000mm WIDTH=1500mm
```

And now:

```json
{
  "version":"1.0",
  "plan:House":{
    "grid":{"lines_x":[5500,9000],"lines_y":[6000]},
    "room:Living":{
      "type":"living",
      "x":[0,1],
      "y":[0,1],
      "window:1":{"wall":"top","offset":2000,"width":1800},
      "window:2":{"wall":"left","offset":2000,"width":1800},
      "window:3":{"wall":"bottom","offset":3000,"width":1500}
    },
    "room:Bedroom":{"type":"bedroom","x":[1,2],"y":[0,1]},
    "door:outside-Living":{"between":["outside","Living"],"side":"bottom","width":900}
  }
}
```

The grid and rooms are the same. What changed:

- **Every key is `kind:name`.** A room, a group, a gate or a plot's building is keyed by its name, and a door by the spaces it joins. Anything else, such as a window or a bed, takes any name you like, often a number: `window:1`, `window:2`. The only one of its kind in a room needs no name at all: `"bed"`. A plan has its `grid` once and so needs no name.
- **What is on a room's wall is in the room.** A window says only `"wall":"top"`, since the room is the one it is in. A door between two rooms belongs to the plan, where both rooms can find it. `check` refuses one written inside a room, so every door is written once, in one place.
- **Words are lowercase, and values are JSON.** A length is a number of millimetres, `900`, never a string with a unit. A point is a pair, `[7000,3000]`, a yes is `true`, and the side of a named room is `"Living.top"`. The base grid's lines are where each lies from line 0, `"lines_x":[4000,7500]`; a line measured from another is a `"gridline:…"` of its own, `{"x":-1100,"from":3}`.
- **Options are in the key.** `"bed:2:Bedroom:Kid"` is in the plan only when the Bedroom group's Kid option is picked. A group, `"group:Bedroom":{"label":"Second bedroom"}`, picks one of its options, or any of them with `"pick":"any"`.
- **A note on anything.** `"note"` is allowed on any object, where a comment used to be. Notes stay with their object when a tool rewrites the file, which comments in the line syntax never did reliably.
- **Inferred facts have their own key.** `plandl infer` writes an `"inferred"` object into each room and door, with its size, area and access, and `check` holds the plan to it.

## A plot and its plans, in one file

A plot used to be a file of its own, naming each house by the hash of another file. Now a plot and its plans are in one file. The plot has **buildings**, each built to a plan it names, and a plan knows nothing of where it stands. Two buildings may be built to the same plan. This is the [carport example](../../examples/carport/)'s plot, less its garage option:

```json
"plot:Lot":{
  "points":[[0,0],[18000,0],[18000,16000],[0,16000]],
  "beyond":"neighbour",
  "fence:1":{"edge":3,"type":"open","beyond":"road"},
  "building:House":{"plan":"House","at":[7000,3000],"surround":600},
  "carport:Carport":{"size":[3500,6000],"from":"House.top_left","anchor":"top_right","at":[-1000,0],"entrance":"top"},
  "gate:Drive":{"edge":3,"width":3500},
  "gate:Front":{"edge":3,"width":1000},
  "path:Driveway":{"from":"Drive","to":"Carport","width":3000},
  "path:Walk":{"from":"Front","to":"House"},
  "tree":{"at":[16200,3500],"width":3000,"type":"fruit"}
},
"plan:House":{
  "grid":{"lines_x":[2200,7200],"lines_y":[2600,6500]},
  ...
}
```

The carport stands `"from"` the house's top-left corner and the walk leads to the house's door, so a house built to another plan moves them with it.

A plot may also say where north is: `"north":160` puts it 160 degrees clockwise from the top of the drawing. The land is on the compass and a plan is not, so a plan has no north of its own. It turns with the building built to it, and the viewer's sun comes from where it would on that land.

A building can also name a plan from plandl.com by its `"hash"`, as the [three houses on a plot](../../examples/site-three-houses/) do.

{{< plandl-view name="sauna-pool-garage" alt="A house with a sauna, a pool and a garage on a fenced plot, all in one JSON file" >}}

The figure's Source tab shows the file as a tree. Open the plot, or a plan and then a room, to find what you are after without reading the whole file.

## Changes are JSON Merge Patch

Our `DELETE`, `REPLACE` and `APPEND` lines [from last week](../changing-a-plan-in-a-few-lines/) are gone. A change to a plan is now a [JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7386): a piece of the plan with only what changes. A key that is there is changed, a new key is added, and `null` removes one. This is the [changeset example](../../examples/changeset/), all of it:

```json
{
  "plan:House":{
    "gridline:Garden":{"y":2500,"from":2},
    "room:Living":{
      "sofa":null,
      "armchair:1":{"wall":"left","offset":200,"width":800},
      "armchair:2":{"wall":"left","offset":1200,"width":800}
    },
    "terrace:Terrace":{"x":[0,2],"y":[2,"Garden"]},
    "door:Living-Terrace":{"between":["Living","Terrace"],"width":900,"glass":true},
    "door:Hall-Bath":{"width":900},
    "room:Bath":{
      "window":{"wall":"bottom","offset":600,"width":600}
    }
  }
}
```

Merge Patch fits PlanDL because a plan has almost no lists. Every part has a key, so a patch can reach any of them. `plandl apply` prints the changed plan, and on stderr what the patch did, so a patch that writes a key the plan already has shows up as a change, not a new part:

```text
added /plan:House/room:Bath/window
removed /plan:House/room:Living/sofa
added /plan:House/room:Living/armchair:1
added /plan:House/room:Living/armchair:2
changed /plan:House/door:Hall-Bath (width)
added /plan:House/gridline:Garden
added /plan:House/terrace:Terrace
added /plan:House/door:Living-Terrace
```

## Messages in JSON

Every diagnostic now gives its line, its column and the JSON Pointer of what it is about. Where it says what to write, it says it in JSON:

```text
04-partition.plandl.json:13:5: warning UNREACHABLE_ROOM at /plan:House/room:Bedroom: Bedroom has no door or opening, so nobody can get in. Add one, for example "door:Living-Bedroom":{"between":["Living","Bedroom"],"width":800}.
```

The JSON is read by a parser of our own, which keeps the position of every key and reports a key written twice (`DUPLICATE_KEY`). `JSON.parse` silently keeps the last of them, which is how a model loses a window. `plandl schema` prints the JSON Schema. An editor can use it to complete keys and flag a wall side that is no side before PlanDL runs.

## What is gone

- **The line syntax.** `plandl` reads `.plandl.json` files. A `.plandl` file is refused with `NOT_JSON`, which says that PlanDL 1.0 plans are JSON.
- **Line changesets.** `DELETE`, `REPLACE` and `APPEND` are replaced by Merge Patch.
- **Plot specs in a file of their own**, with houses in other files. A plot holds the plans of its buildings, or names them by hash.

The plans models wrote in our earlier posts, such as the one [GPT-6.2 Sol read from a picture](../drafted-redraws-a-plan/) and [the house Claude designed](../plandl-vs-archlang/), stay on the site as they were written, in the old syntax, as a record. They are shown as text now, since the compiler no longer reads them.

## Where to find it

PlanDL 1.0 is still a draft, now in JSON. It ships as [plandl 0.11.0](https://www.npmjs.com/package/plandl) on npm:

```sh
npx plandl@0.11.0 check house.plandl.json
npx plandl@0.11.0 apply house.plandl.json patch.json
npx plandl@0.11.0 schema
```

The [language reference](../../docs/language/), the [examples](../../examples/) and the [agent skill](../../docs/ai-agents/) are in JSON. The editor at plandl.com follows.
