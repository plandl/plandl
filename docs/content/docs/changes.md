---
title: Changing a plan
seoTitle: "Changesets: change a floor plan in a few lines"
description: "A PlanDL changeset changes a plan with DELETE, REPLACE and APPEND lines that pick lines by what they say, so an agent never writes a long plan again."
weight: 5
---

A plan of a whole house runs to a hundred lines or more. To move a sofa or widen a door, an agent should not have to write all of them again, and a person reading the change should see what it does. A changeset is the change alone: a few lines of PlanDL that delete, replace and add plan lines. It is plain text, so a model writes it as it writes a plan, with no tool calls, and `plandl apply` turns the plan into the changed one.

```plandl
# Two armchairs for the sofa, a wider bathroom door and a window in the bathroom.
DELETE SOFA IN=Living
ARMCHAIR WALL=Living_LEFT OFFSET=200mm WIDTH=800mm
ARMCHAIR WALL=Living_LEFT OFFSET=1.2m WIDTH=800mm
REPLACE DOOR BETWEEN=[Hall,Bath]
DOOR BETWEEN=[Hall,Bath] WIDTH=900mm
APPEND IN=Bath
WINDOW WALL=Bath_BOTTOM OFFSET=600mm WIDTH=600mm
```

Applied to the [example of the core specification](../../spec/core.txt), it removes the sofa and puts the two armchairs after the living room's last line, swaps the door's line for the wider one where it stood, and adds the window after the bathroom's last line. Every other line of the plan stays as it was written, comments and all. The [changeset example](../../examples/changeset/) shows another next to the plan it changes, and the plan it makes.

## Picking a line

Lines are picked by what they say, never by their number: "the sofa in the living room", not "line 18", so the change reads the same to anyone and still applies after other edits have moved the lines.

`DELETE <command> [IN=name] [KEY=value ...]` picks the one line with that command whose parameters have the values written:

- `IN=` keeps to the lines of a storey (`IN=Upper`), or to those about a room or a terrace: the room's own line, the lines that name it or one of its walls (`WALL=Living_LEFT`, `BETWEEN=[Hall,Living]`, `MERGE=[Living]`), and those of the rooms it [merges](../language/#compound-rooms).
- Any other parameter must have the value written. Lengths match in any unit, so `OFFSET=650mm`, `OFFSET=65cm` and `OFFSET=0.65m` pick the same line, and `BETWEEN` matches in either order.
- Parameters the line has but the `DELETE` leaves out do not matter: `DELETE STAIR` is enough in a plan with one stair, and copying the whole line after `DELETE` always works.

In a plan with [options](../language/#options), `OPTION=` tells an option's line from the others' (`DELETE BED IN=Bedroom OPTION=Kid`), `DELETE GROUP NAME=Outside` picks a group's line, and a line added with `OPTION=` goes after the other lines of its option.

It must pick out exactly one line. If it picks several, the error lists them and names a parameter that tells them apart:

```text
changes.txt:1:1: error CHANGE_AMBIGUOUS DELETE WINDOW IN=Bedroom picks out 2 lines: line 48 (WINDOW WALL=Bedroom_LEFT OFFSET=1.2m WIDTH=1.4m), line 49 (WINDOW WALL=Bedroom_TOP OFFSET=2.75m WIDTH=1.4m). Add parameters that pick out one, such as DELETE WINDOW IN=Bedroom WALL=Bedroom_LEFT for line 48, or copy its whole line after DELETE.
```

If it picks none, the error lists the lines of that command that come closest. `DELETE STOREY NAME=Upper` removes the storey with every line on it. Deleting a room deletes its line only: the doors, windows and furniture that name it stay, and `check` reports each of them, so delete or change them too.

## Replacing and adding

`REPLACE` picks a line as `DELETE` does and puts the plan lines after it in its place, up to the next `DELETE`, `REPLACE` or `APPEND`. To change one parameter, write the whole new line.

`APPEND IN=<name>` adds the plan lines after it at the end of a storey, or after the last line about a room or a terrace. `APPEND` alone, or no `APPEND` at all, lets each line find its own place. Since `REPLACE` and `APPEND IN=` take every plan line after them up to the next change, write the lines that are to find their own place before them, or after an `APPEND` alone. The order of a plan's lines makes no difference to the plan except for [storeys](../language/#storeys-stairs-and-voids), where every line after a `STOREY` belongs to it. So a line goes after the last line about the room it names, in `WALL`, `BETWEEN` or `MERGE`, on that room's storey, and a door to a room the changeset adds goes with that room. A line that names no room, such as a new `ROOM`, goes at the end of the plan; a [`GRIDLINE`](../language/#grid) goes after the grid's lines, and a `DEFAULT` or `BEARING` line above the first `STOREY`. `DELETE GRIDLINE NAME=Core` picks a named line, and an `X` or `Y` that names one matches by its name: `DELETE ROOM X=[Core,3]`. Where no room is named, on a plan with several storeys, a new room needs `APPEND IN=<storey>` above it, and the error says so.

Lines starting with `#` are comments, and a comment after an added line is kept with it.

## Plot specs

A [plot spec](../language/#plot-specs) is changed the same way. Its lines are picked by what they say, `NAME` first: `DELETE BUILDING NAME=Shed`, `REPLACE PATH NAME=Driveway`. A point matches in any unit, so `DELETE TREE AT=(4000mm,20m)` picks `TREE AT=(4m,20m)`. `IN=` names the plot, or a building, carport, pool, path or gate, and keeps to the lines about it: its own line, a `PATH` to or from it, a line placed `FROM` its corner, and a plant or a bench along its side (`WALL=House_LEFT`). A fence edge (`FENCE EDGE=3`, `WALL=EDGE3`) is the plot's. A line added without `APPEND` goes after the last line about what its `WALL`, `FROM` or `TO` names, and otherwise at the end; `APPEND IN=<the plot>` adds at the end too.

```plandl
# The house moves a metre to the right, and a bush goes by its left side.
REPLACE BUILDING NAME=House
BUILDING NAME=House SIZE=[10m,10m] AT=(10m,6m) HASH=CEE1omWfpnsVKFmYGsKWcSKJYc8xndmnLHWjvrY8L31W
APPEND IN=House
BUSH WALL=House_LEFT OFFSET=1m PADDING=500mm WIDTH=1m TYPE=EVERGREEN
```

Paths and gates without `OFFSET` follow the building they lead to, so moving a building needs no other line. `--changes` goes with `--building`, so a changed plot can be checked with a house that is not yet stored: `plandl check plot.plandl --changes move.txt --building House=house.plandl`. A building's plan is changed in its own file, which gives it a new hash.

## Errors and checking

The changes apply all together or not at all. Each error names the changeset's line and says what to write instead:

| Code | What it means |
|---|---|
| `CHANGE_NOT_FOUND` | A `DELETE` or `REPLACE` picks out no line, or `IN=` names no storey or room, or on a plot spec no plot, building, carport, pool, path or gate. Lists the closest lines. |
| `CHANGE_AMBIGUOUS` | A `DELETE` or `REPLACE` picks out several lines. Lists them, with a parameter that tells them apart. |
| `CHANGE_CONFLICT` | Two changes delete or replace the same line. |
| `CHANGE_EMPTY` | A `REPLACE` or `APPEND` with no lines after it, or a changeset that changes nothing. |
| `CHANGE_WHERE` | A line to add names no room, on a plan with several storeys: write `APPEND IN=<storey>` above it. |
| `CHANGE_SYNTAX` | A changeset line that is not `DELETE <command> ...`, `REPLACE <command> ...` or `APPEND [IN=name]`, or a `VERSION` line. |

A line to add is read as any plan line is, and its errors (`UNKNOWN_COMMAND`, `MISSING_PARAMETER` and the rest) are given at the changeset's line. Then the changed plan is checked as every plan is. Its diagnostics name the lines they came from: a line of the plan keeps its number in the plan's file, and a line the changeset added is named by its line in the changeset.

## Applying a changeset

```text
plandl apply <file> <changes> [--write | -o file] [--force]
plandl check <file> --changes <changes>
```

`apply` prints the changed plan, or writes it back with `--write`, or to another file with `-o`. It does not write a changed plan with errors unless `--force` is given. `--changes` on `check`, `png`, `compile`, `infer`, `orient`, `publish` and `describe` applies a changeset to the plan first and leaves the file as it is, so an agent can check and draw a change before it keeps it. For either, `-` reads the changeset from standard input:

```sh
printf 'DELETE SOFA IN=Living\n' | npx plandl check house.plandl --changes -
```

In the [playground](/) on the front page, pasting a changeset into the editor applies it to the whole plan instead of putting its lines where the cursor is. If it cannot be applied, the plan stays as it is and the status line says why; undo takes an applied changeset back.

In code, `applyChanges(plan, changes)` from [`@plandl/core`](https://www.npmjs.com/package/@plandl/core) returns the changed text, or the changeset's errors and no text, and `locateChanged` gives the changed plan's diagnostics at the lines they came from. A mounted viewer's `applyChanges(changes)` from [`@plandl/viewer`](../embed/) changes the plan it shows. The section [changes](../../spec/changes.txt) of the specification is the same for agents.
