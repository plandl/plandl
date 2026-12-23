---
title: "Changing a plan in a few lines: changesets, named grid lines and options"
seoTitle: "Before JSON: DELETE, REPLACE and APPEND lines"
description: "How PlanDL changed plans with DELETE, REPLACE and APPEND lines before 1.0 became JSON. Today a change to a plan is a JSON Merge Patch."
linkTitle: Changing a plan in a few lines
date: 2026-12-19T16:00:00+05:00
topic: Language
plate: plate.svg
teaser: "`DELETE`, `REPLACE` and `APPEND` lines that change a plan without rewriting it, grid lines added by name without renumbering, and one plan with several ways to build it."
ownJsonNotice: true
sidebar:
  hide: true
images: ["/og/blog/changing-a-plan-in-a-few-lines.png"]
imageAlt: "A PlanDL plan after a changeset: a bedroom, hall and bath across the front, a living room and kitchen behind them, and a new pantry beyond the kitchen on a named grid line"
---

{{< review-style >}}

{{< callout type="info" >}}
This is a record of PlanDL as it stood on 19 December 2026. Since 20 December PlanDL 1.0 is JSON, and a change to a plan is a JSON Merge Patch, not `DELETE`, `REPLACE` and `APPEND` lines. See [PlanDL 1.0 is JSON](../plandl-1-0-is-json/).
{{< /callout >}}

PlanDL is written by language models. Writing a plan is only the first step. Most of the work after that is changing one that already exists. "Move the fridge." "Add a pantry behind the kitchen." "Show me the second bedroom furnished for a child." Until now, each of those requests meant writing the whole plan out again.

Three changes, merged together this week, fix that. A model can now change a plan by writing only the lines that change. A grid line can be added without moving any other line. And one plan can hold all the ways a house might be built or furnished.

## The verdict

**A change to a plan is now as long as the change itself.** A model writes a few PlanDL lines, a script applies them, and `check` says what to fix next.

<div class="review-stats">
  <div class="review-stat"><b>3</b><span>new commands, <code>DELETE</code>, <code>REPLACE</code> and <code>APPEND</code>, that find lines by what they say</span></div>
  <div class="review-stat"><b>0</b><span>lines renumbered when a <code>GRIDLINE</code> adds a line to the grid</span></div>
  <div class="review-stat"><b>1</b><span>plan holds every option, where there used to be one copy per variant</span></div>
</div>

## Why a plan needs its own way to change

A plan for a real house runs to hundreds of lines. To move one fridge, the model has had three ways to do it, and each costs something:

- **Write the whole plan out again.** It is slow and costly. Every line it copies is a line it might quietly copy wrong.
- **Use the editing tools of a coding assistant.** These point at lines by number or by exact text, and not every place that runs a model has them. A plan should be changeable by any model that can write text.
- **Send a diff with line numbers.** "Delete line 100" says nothing about what is deleted. Nobody reading it, person or model, can tell whether it was the right line.

PlanDL is built so that a model can write it correctly. A change to a plan should be written the same way: in PlanDL lines, saying what changes in the same words the plan uses. The agents that change plans do not call tools for this. They write the lines, and a script applies them.

## Changesets

A changeset is PlanDL with three more commands:

```plandl
DELETE SOFA IN=Living
REPLACE DOOR BETWEEN=[Hall,Bath]
DOOR BETWEEN=[Hall,Bath] WIDTH=900mm
APPEND IN=Upper
WINDOW WALL=Study_TOP OFFSET=1m WIDTH=1m
```

- **`DELETE`** names the line to remove by its command and any of its parameters. `DELETE SOFA IN=Living` reads as "delete the sofa in the living room", and that is what it does.
- **`REPLACE`** is a delete and an append in one. The plan lines after it take the old line's place.
- **`APPEND`** says where new lines go: at the end of a storey, or after the lines about a room. A plain plan line with nothing above it goes after the lines about the room it names.

The order of lines in a plan doesn't matter, so this is all a model needs to say where a change goes.

A selector has to pick out exactly one line. Lengths match in any unit, so `650mm` is `0.65m`, and `BETWEEN` matches in either order. When a selector picks out several lines, nothing is applied. The error lists each match and says how to tell them apart:

```text
error CHANGE_AMBIGUOUS DELETE BED picks out 3 lines: line 29 (BED WALL=Bedroom_LEFT OFFSET=900mm WIDTH=1.6m
NIGHTSTANDS=BOTH OPTION=Couple GROUP=Bedroom), line 31 (…), line 33 (…). Add parameters that pick out one, such as
DELETE BED OPTION=Couple for line 29, or copy its whole line after DELETE.
```

A changeset applies whole or not at all. The lines it leaves alone, comments included, are kept as they were.

### Two rounds of a change

Here is a pantry added behind the kitchen of the [options example](../../examples/options/), in a changeset of eight lines:

```plandl
# A pantry beyond the kitchen: one named grid line, no index renumbered
GRIDLINE NAME=Pantry_end X=1.8m FROM=3
ROOM NAME=Pantry TYPE=STORAGE X=[3,Pantry_end] Y=[2,3]
DOOR BETWEEN=[Kitchen,Pantry] WIDTH=800mm
# The kitchen's window now looks into the pantry: move it to the pantry's outer wall
REPLACE WINDOW WALL=Kitchen_RIGHT
WINDOW WALL=Pantry_RIGHT OFFSET=1m WIDTH=600mm
DELETE TV_STAND IN=Bedroom
```

It applies, and `check` finds what the change broke:

```text
warning NO_WINDOW Kitchen has no window. Add one in an outer wall (top), for example
WINDOW WALL=Kitchen_TOP OFFSET=500mm WIDTH=1200mm.
warning CLEARANCE_BLOCKED The fridge in Kitchen stands in front of the door between Pantry and Kitchen.
Keep 800mm free there to walk through. Move it: OFFSET=850mm.
```

Each warning says what to write, so the second round is three lines:

```plandl
REPLACE FRIDGE IN=Kitchen
FRIDGE WALL=Kitchen_RIGHT OFFSET=850mm WIDTH=600mm
WINDOW WALL=Kitchen_TOP OFFSET=500mm WIDTH=1200mm
```

The plan now passes `check --strict`, with every option picked in turn. The model wrote eleven lines. The plan it changed is 43 lines long and gained three of them.

{{< review-sheet src="before.svg" alt="The options example as it was: a bedroom, hall and bath across the front, a living room and a kitchen behind them" label="before" src2="after.svg" alt2="The same plan after the two changesets: a pantry beyond the kitchen with its own window, the fridge moved clear of the pantry door, and a new kitchen window in the back wall" label2="after" caption="two changesets · 11 lines" >}}
- **Grid:** a pantry beyond the kitchen, on a grid line added by name.
- **Kitchen:** its old window now opens into the pantry, so it moves to the pantry's outer wall. A new one goes in the back wall.
- **Fridge:** moved 850 mm along the wall, out of the pantry door's way.
{{< /review-sheet >}}

To apply a changeset, run `plandl apply` (`-` reads it from standard input). Every command that reads a plan also takes `--changes`, so you can check or draw a change before you keep it:

```sh
plandl check house.plandl --changes pantry.changes
plandl apply house.plandl pantry.changes --write
```

In the playground on the front page, pasting a changeset applies it to the plan as one edit, which one undo takes back.

## Named grid lines

Changesets alone weren't enough, because of the grid. Every room, terrace, stair and column in a plan stands on grid lines, which it names by their index: `X=[0,2]`. Add a line to `GRID` between lines 1 and 2, and every line after it moves up one index. Every room, door, column and bearing wall that named those lines now points at the wrong one and has to be rewritten. A one-line idea, "split this room", turns into changes across the whole plan. That is exactly what a changeset is meant to avoid.

A `GRIDLINE` adds a line by name, and the lines `GRID` wrote keep their indices:

```plandl
GRID LINES_X=[4.1m,5.4m,7.2m] LINES_Y=[2m,5.5m,9m,11.5m]
GRIDLINE NAME=Pantry_end X=1.8m FROM=3
ROOM NAME=Pantry TYPE=STORAGE X=[3,Pantry_end] Y=[2,3]
```

- **`FROM`** is the line it is measured from: an index of `GRID`, or another named line. Without `FROM`, it is measured from line 0. The distance can be negative, so a named line can lie before line 0 or beyond the last line.
- **Where names go:** anywhere an index goes. That includes `X` and `Y` on rooms, terraces, stairs and voids, and on `BEARING` and `COLUMN`.
- **Where it is written:** before the first `STOREY`, since every storey shares the grid.
- **When two lines meet:** a named line that lands exactly on another line is an error.

Adding a grid line is now a single appended line, which is what makes a changeset that splits a room or extends the house short. Named grid lines are part of the changeset idea, and they were merged first.

## Options

A plan is often several plans. The second bedroom can be furnished for a couple, a child or a guest. A buyer might want a porch, a roof over it, or a terrace at the back. Until now each variant was a separate copy of the plan, and the copies drifted apart as soon as one of them was edited.

Now a line can end with `OPTION=`, and it is in the plan only when that option is picked:

```plandl
GROUP NAME=Bedroom LABEL="The bedroom"
BED WALL=Bedroom_LEFT OFFSET=900mm WIDTH=1.6m NIGHTSTANDS=BOTH OPTION=Couple GROUP=Bedroom
WARDROBE WALL=Bedroom_RIGHT OFFSET=0mm WIDTH=1.6m OPTION=Couple
BED WALL=Bedroom_LEFT OFFSET=200mm WIDTH=900mm OPTION=Kid GROUP=Bedroom
DESK WALL=Bedroom_RIGHT OFFSET=0mm WIDTH=1.2m OPTION=Kid

GROUP NAME=Outside LABEL="Outdoor spaces" PICK=ANY
TERRACE NAME=Porch X=[1,2] Y=[0,1] OPTION=Porch GROUP=Outside
ROOF OVER=Porch OPTION=[Porch,Porch_roof]
```

- **Options:** lines with the same option name come and go together.
- **Groups:** a `GROUP` says how its options are offered.
  - By default a group is radio buttons, and one option is picked. A bedroom is furnished one way or another, never both.
  - `PICK=ANY` makes the group checkboxes, so a porch and a back terrace can both be built.
  - A radio group starts on its first option, and checkboxes start off. `DEFAULT=` changes either.
- **Options that depend on another:** `OPTION=[Porch,Porch_roof]` puts the roof in only when both are picked, because a roof over the porch needs the porch.

Nothing after this step knows about options. A selection keeps the picked lines and drops the rest before the plan is resolved. Checking and drawing in 2D and 3D then see an ordinary plan, and every problem still points at its own line. `check` checks the defaults, then each option once with everything else at its default. So a desk that blocks a door in the child's room is found even though the couple's room is picked by default. A problem found that way starts with "With option Kid picked:".

In the viewer, an **Options** button next to Storey lists each group as radio buttons or checkboxes. Try it here:

{{< plandl-view name="options" alt="A small house whose bedroom can be furnished for a couple, a child or a guest, with an optional porch, porch roof and back terrace" >}}

A view link keeps the options you picked. On the command line, `--option Kid` and `--no-option Porch` choose them for `check`, `compile`, `png` and `describe`.

The three features work together. A changeset can add an option, and `--option` can pick an option the same changeset adds. A `DELETE` that picks out several lines suggests `OPTION=` first to tell them apart. A `GRIDLINE` takes no option, because every option shares one grid.

## Where to find it

All three are in the [language reference](../../docs/language/), and the [changing a plan](../../docs/changes/) page covers changesets. The [changeset example](../../examples/changeset/) shows a plan, a changeset and the plan it makes. `plandl spec changes` and `plandl spec options` print their sections of the specification. Named grid lines are in the main specification, since an ordinary home can use them. They will ship in the next release of the `plandl` package. plandl.com's editor and its MCP tools will follow later. Until then, plans that use these features open only on plandl.org and with the CLI built from the repository.
