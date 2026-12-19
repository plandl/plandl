---
title: Changing a plan
seoTitle: "Changeset example: a floor plan before and after"
description: "A PlanDL changeset next to the plan it changes: swap a sofa for armchairs, widen a door, add a window and a terrace on a named grid line."
weight: 18
images: ["/og/examples/changeset.png"]
imageAlt: "PlanDL plan: a small flat with a bedroom, a hall, a bath, a living room with a sofa and a kitchen, before a changeset changes it"
---

A plan once written is changed with a changeset: the change alone, in a few lines of PlanDL, which pick the plan's lines by what they say. An agent writes one instead of the whole plan again, and a reader sees at a glance what it does. This is the plan before:

{{< plandl-view name="changeset" alt="A small flat with a bedroom, a hall, a bath, a living room with a sofa and a kitchen" source=true >}}

And this is the changeset, `examples/changeset/changes.txt`:

```plandl
# Two armchairs in place of the sofa.
# Each goes after the last line about the room it names.
DELETE SOFA IN=Living
ARMCHAIR WALL=Living_LEFT OFFSET=200mm WIDTH=800mm
ARMCHAIR WALL=Living_LEFT OFFSET=1.2m WIDTH=800mm
# A terrace behind the living room, out to a grid line 2.5m past the last one.
# The line is named, so no index in the plan changes. It goes after the grid's lines.
GRIDLINE NAME=Garden Y=+2.5m FROM=2
TERRACE NAME=Terrace X=[0,2] Y=[2,Garden]
DOOR BETWEEN=[Living,Terrace] WIDTH=900mm GLASS=TRUE
# A wider door to the bathroom, in the old one's place.
# REPLACE takes the lines after it, up to the next change.
REPLACE DOOR BETWEEN=[Hall,Bath]
DOOR BETWEEN=[Hall,Bath] WIDTH=900mm
# A window in the bathroom, after the bathroom's last line.
APPEND IN=Bath
WINDOW WALL=Bath_BOTTOM OFFSET=600mm WIDTH=600mm
```

`plandl apply` makes the changed plan of the two:

```sh
plandl apply examples/changeset.plandl examples/changeset/changes.txt
```

{{< plandl-view name="changeset/after" alt="The same flat after the changeset: two armchairs in place of the sofa, a wider bathroom door, a bathroom window, and a terrace behind the living room with a glass door to it" source=true >}}

Every line of the plan that the changeset does not name stays as it was written, comments and all. These are the lines it changed, `-` the plan's and `+` the changed plan's:

{{< plandl-file file="changeset/after.diff" lang="diff" >}}

**Picking a line.** `DELETE SOFA IN=Living` picks the one `SOFA` line about the living room. `IN=` keeps to the lines about a room or a storey, and any other parameter must have the value written, so `DELETE WINDOW WALL=Bedroom_BOTTOM` would do as well as copying the whole line. A selector must pick out exactly one line: if it picks several, the error lists them with a parameter that tells them apart.

**Where added lines go.** A plan line with no `REPLACE` or `APPEND` above it finds its own place: the armchairs go after the living room's last line, the glass door with the room it opens from, and the terrace, which names no room, at the end of the plan. `REPLACE` puts the lines after it in the place of the line it picks, and `APPEND IN=Bath` after the bathroom's last line. Both take every plan line after them up to the next `DELETE`, `REPLACE` or `APPEND`, so the changeset gives the terrace before them: after `APPEND IN=Bath`, the terrace would have gone with the bathroom.

**A new grid line.** The terrace needs a grid line beyond the last one. Written into `LINES_Y`, it would take a `REPLACE` of the whole `GRID` line, and anywhere but at the end it would renumber every index after it, in every room. `GRIDLINE NAME=Garden Y=+2.5m FROM=2` is a line of its own instead, a [named line](../../docs/language/#named-grid-lines), 2.5 m past line 2, which renumbers nothing: the terrace writes `Y=[2,Garden]`, and no other line of the plan changes. A changeset's `GRIDLINE` goes after the grid's lines.

**Checking a change first.** `--changes` reads a plan with a changeset applied and leaves the file as it is, on `check`, `png` and every other command that reads a plan. The changes apply all together or not at all, and the changed plan is checked as any plan is, with each diagnostic at the line it came from, in the plan or in the changeset:

```sh
plandl check examples/changeset.plandl --changes examples/changeset/changes.txt --strict
plandl apply examples/changeset.plandl examples/changeset/changes.txt --write
```

In the [playground](../../#try-plandl), pasting a changeset into the editor applies it to the whole plan, and undo takes it back. [Changing a plan](../../docs/changes/) has every rule and error.
