---
title: Courtyard house
seoTitle: "Courtyard house: rooms round a planted garden"
description: "A single-storey house in PlanDL round an enclosed courtyard: grass with a small fruit tree, bushes and flowers, a paved patio beside it, and glass onto both."
weight: 34
images: ["/og/examples/courtyard-house.png"]
imageAlt: "PlanDL plan of a square single-storey house round a courtyard, half of it grass with a small fruit tree, two bushes and a flower bed, half paved with a table and a bench"
---

{{< plandl-view name="courtyard-house" alt="PlanDL plan of a square single-storey house round a courtyard, half of it grass with a small fruit tree, two bushes and a flower bed, half paved with a table and a bench" source=true >}}

A three-bedroom house, just under 14 m square outside its walls, with its garden in the middle. The living room, the hall and the main bedroom have glass onto the courtyard, so the rooms deep in the plan get daylight from it.

**All four wings are 4.2 m deep**, between grid lines, round a courtyard of 4.8 × 4.8 m. A hipped roof rises to the middle of each wing at the same pitch, so wings of one depth have their ridges at one height, and the ridges meet at the corners in a clean ring. Wings of different depths would each have a ridge of their own height.

The courtyard is two terraces side by side, open to each other. The half by the living room is paved, as a terrace is unless it says otherwise. The other half is a garden, a `terrace` with `"type":"garden"`: grass, with plants in it.

```json
"terrace:Garden":{
  "type":"garden",
  "label":"Courtyard garden",
  "x":[2,5],
  "y":[2,3],
  "tree":{"wall":"left","offset":450,"padding":850,"width":1600,"type":"fruit"},
  "bush:1":{"wall":"right","offset":50,"padding":50,"width":800,"type":"evergreen"},
  "bush:2":{"wall":"right","offset":900,"padding":100,"width":700,"type":"flowering"},
  "flowers":{"wall":"bottom","offset":2000,"width":1100,"depth":400}
}
```

**The plants stand as furniture does**, on one of the garden's sides: `offset` along it, `padding` out from it. They have the same types as on a [plot](../garden-plants/). A tree or a bush is round, so it has a `width` and no `depth`, and a tree's whole crown stays inside the courtyard.

**An enclosed courtyard is outside, but no way in.** Its windows count as daylight and a door onto it as a door to the open air, but nobody reaches it except through the house. The entrance is the front door at the bottom of the plan, and without it `plandl check` would say that the house has none, however many doors open onto the courtyard.

The hall has coat hooks over a shoe bench by the front door, with a full-length mirror across from them. There are mirrors over the basins, potted plants in the rooms and [flowers on the tables](../indoor-plants/).

Turn on **3D** and walk into the courtyard through the hall's glass door, or open the **Sun** and pick a day: the fruit tree blossoms in spring, carries fruit in late summer and is bare in winter. The [language reference](../../docs/language/#a-terrace-that-is-a-garden) has the rules. The plan passes `plandl check --strict`.
