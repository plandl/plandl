---
title: "A patch, before and after"
seoTitle: "Floor plan patch example: before and after"
description: "A JSON Merge Patch next to the PlanDL plan it changes: swap a sofa for armchairs, widen a door, add a window and a terrace on a named grid line."
weight: 18
images: ["/og/examples/changeset.png"]
imageAlt: "PlanDL plan: a small flat with a bedroom, a hall, a bath, a living room with a sofa and a kitchen, before a patch changes it"
---

A plan once written is changed with a patch: the change alone, as a [JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7386) (RFC 7386), the part of the plan that changes, keyed as the plan is. An agent writes one instead of the whole plan again, and a reader sees at a glance what it does. This is the plan before:

{{< plandl-view name="changeset" alt="A small flat with a bedroom, a hall, a bath, a living room with a sofa and a kitchen" source=true >}}

And this is the patch, `examples/changeset/patch.json`:

<!-- nocheck: a patch, not a whole plan -->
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

`plandl apply` makes the changed plan of the two. It prints the changed plan, and lists on stderr each object the patch added, changed or removed, by its JSON Pointer:

```sh
plandl apply examples/changeset.plandl.json examples/changeset/patch.json
```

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

{{< plandl-view name="changeset/after" alt="The same flat after the patch: two armchairs in place of the sofa, a wider bathroom door, a bathroom window, and a terrace behind the living room with a glass door to it" source=true >}}

Everything in the plan that the patch does not name stays as it was written, notes and all. These are the lines it changed, `-` the plan's and `+` the changed plan's:

{{< plandl-file file="changeset/after.diff" lang="diff" >}}

**Picking what changes.** A patch names each object by its key, in the object that holds it, as the plan does. `"sofa":null` in `"room:Living"` removes the sofa: `null` deletes. A key the object does not have yet adds it, so `"armchair:1"` and `"armchair:2"` are new pieces of furniture in the living room, `"window"` a window in the bathroom, and `"terrace:Terrace"` and `"door:Living-Terrace"` new parts of the plan. A key it has already changes that object: `"door:Hall-Bath":{"width":900}` widens the bathroom door and keeps its `between` and everything else it says. An object's lists, such as `x` or `between`, are replaced whole.

**Where added objects go.** A new object goes at the end of the object that holds it: the armchairs after the living room's other furniture, the window after the bathroom's toilet, and the terrace and its door at the end of the plan. Their order in a container does not change the plan.

**A new grid line.** The terrace needs a grid line beyond the last one. Written into `lines_y`, it would have to replace the whole list, and anywhere but at the end it would renumber every index after it, in every room. `"gridline:Garden":{"y":2500,"from":2}` is a line of its own instead, a [named line](../../docs/language/#named-grid-lines), 2.5 m past line 2, which renumbers nothing: the terrace writes `"y":[2,"Garden"]`, and nothing else in the plan changes.

**Checking a change first.** `--changes` reads a plan with a patch applied and leaves the file as it is, on `check`, `png` and every other command that reads a plan. The changed plan is checked as any plan is, and `apply` writes it only when it has no errors, unless `--force`:

```sh
plandl check examples/changeset.plandl.json --changes examples/changeset/patch.json --strict
plandl apply examples/changeset.plandl.json examples/changeset/patch.json --write
```

[Changing a plan](../../docs/changes/) has every rule and error.
