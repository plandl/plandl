---
title: Changing a plan
seoTitle: "Change a floor plan with a JSON Merge Patch"
description: "A PlanDL plan is changed with a JSON Merge Patch (RFC 7386): only the part that changes, null to delete, so an agent never writes a long plan again."
weight: 5
---

A plan of a whole house runs to a hundred lines or more. To move a sofa or widen a door, an agent should not have to write all of them again, and a person reading the change should see what it does. A patch is the change alone: a [JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7386) (RFC 7386), a JSON object that holds only the part of the plan that changes. It is plain JSON, so a model writes it as it writes a plan, with no tool calls, and `plandl apply` turns the plan into the changed one.

```json
{
  "plan:House":{
    "room:Living":{
      "sofa":null,
      "armchair:1":{"wall":"left","offset":200,"width":800},
      "armchair:2":{"wall":"left","offset":1200,"width":800}
    },
    "door:Hall-Bath":{"width":900},
    "room:Bath":{
      "window":{"wall":"bottom","offset":600,"width":600}
    }
  }
}
```

Applied to a plan with a living room, a hall and a bathroom, such as the [changeset example's](../../examples/changeset/), it removes the sofa and adds the two armchairs to the living room, makes the bathroom door 900 mm wide and leaves the rest of it as it was, and adds a window to the bathroom. Every other object of the plan stays as it was written, notes and all. The [changeset example](../../examples/changeset/) shows its own patch next to the plan it changes, and the plan it makes.

## How a patch merges

A patch is laid over the plan key by key, from the top:

- An object in the patch merges into the plan's object with the same key: its keys are laid over the plan's in turn. `"door:Hall-Bath":{"width":900}` changes the door's width and keeps its `between`, `side` and the rest.
- A key the plan does not have is added, with all of it, at the end of its object: a new room, a new window in a room, a new `gridline`. So write a new object whole, as it would be written in the plan.
- A value that is not an object (a string, a number, `true`, a list) replaces the plan's. A list is replaced whole: `"chairs":["front"]` is the new list of chairs, not one to add to the old one, and a grid's `lines_x` is written out in full.
- `null` deletes the key, with everything in it: `"sofa":null` removes the sofa, `"room:Study":null` the study with its windows and furniture, `"note":null` an object's note. Deleting a key the plan does not have changes nothing.

Objects are found by their keys, never by their place in the file: "the sofa in the living room", `/plan:House/room:Living/sofa`, not "line 18", so a patch reads the same to anyone and still applies after other edits have moved the lines. Write the path down to the object from the top of the file: the plan, then its storey, if it has storeys, then the space, then the object. A key in the patch must be spelled as the plan spells it, its options too (`"bed:1:Bedroom:Kid"`): a misspelt key is not an error of the patch but a new object, which `check` then finds incomplete, as `"room:Livng"` with no `x` or `y`.

A key is a name, so to rename an object, delete its key and write it under the new one. So is a [bare key](../language/#lexical-rules), a room's one `"bed"`: to add a second bed, remove it with `"bed":null` and write both, `"bed:1"` and `"bed:2"`, so the two are named alike. A `"bed:2"` beside `"bed"` is valid too, just another bed. Deleting a room deletes what stands in it, its windows and its furniture, but not what names it from elsewhere: a door `between` it and the hall, a `merge` that lists it, a roof's `gables`. `check` reports each of those, so delete or change them in the same patch. A patch cannot set a value to `null`; no plan needs one.

## Plots

A [plot](../language/#plot-specs) is changed the same way: its buildings, paths, gates and plants are keys of the plot, and the plans of its file are keys of the file, beside it. One patch can move a building half a metre to the right, plant a bush beside it and change the plan it is built to. Applied to the [house and studio example](../../examples/house-and-shed/):

```json
{
  "plot:Garden":{
    "building:House":{"at":[2000,4000]},
    "bush:2":{"wall":"House.left","offset":1000,"padding":500,"width":1000,"type":"evergreen"}
  },
  "plan:House":{
    "room:Living":{"sofa":{"width":2400}}
  }
}
```

Paths and gates without `offset` follow the building they lead to, so moving a building needs nothing else. A building that names a stored plan by its `hash` is changed only on the plot: its plan is changed in its own file, which gives it a new hash for the building. `--changes` goes with `--building`, so a changed plot can be checked with a house that is not yet stored: `plandl check plot.plandl.json --changes move.json --building House=house.plandl.json`.

## Errors and checking

A patch applies all together or not at all. The patch is read first: a patch that is not JSON is `JSON_SYNTAX`, given at its own line and column with `In the patch:`, and one that is not a JSON object, such as a list, is `NOT_A_PATCH`. Nothing else can go wrong in merging it.

Then the changed plan is checked as every plan is, and every diagnostic names the object it is about by its JSON Pointer, `at /plan:House/room:Living/armchair:1`, the same path the patch wrote. An object the patch added and left incomplete is reported like any other:

```text
house.plandl.json:30:7: error MISSING_PARAMETER at /plan:House/room:Living/armchair:1: "armchair:…" requires "width".
```

## Applying a patch

```text
plandl apply <file> <patch> [--write | -o file] [--force]
plandl check <file> --changes <patch>
```

`apply` prints the changed plan, or writes it back with `--write`, or to another file with `-o`, and lists on standard error, one a line in the plan's order, what the patch added, changed and removed, by its JSON Pointer, with the parameters it changed. For the patch at the top of this page:

```text
added /plan:House/room:Bath/window
removed /plan:House/room:Living/sofa
added /plan:House/room:Living/armchair:1
added /plan:House/room:Living/armchair:2
changed /plan:House/door:Hall-Bath (width)
```

A patch that changes nothing says so. `apply` does not write a changed plan with errors unless `--force` is given. `--changes` on `check`, `png`, `compile`, `infer`, `orient`, `publish` and `describe` applies a patch to the plan first and leaves the file as it is, so an agent can check and draw a change before it keeps it. For either, `-` reads the patch from standard input:

```sh
echo '{"plan:House":{"room:Living":{"sofa":null}}}' | npx plandl check house.plandl.json --changes -
```

`plandl apply` writes the plan as PlanDL writes every plan: two spaces an indent, and an object with no parts on one line. A patch keeps the plan's keys in their order and adds new ones at the end of their object.

In code, `applyPatch(plan, patch)` from [`@plandl/core`](https://www.npmjs.com/package/@plandl/core) returns the changed text and what changed, or the patch's errors and no text, and `mergePatch` merges two JSON values as RFC 7386 does. A mounted viewer's `applyPatch(patch)` from [`@plandl/viewer`](../embed/) changes the plan it shows. The section [changes](../../spec/changes.txt) of the specification is the same for agents.
