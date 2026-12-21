---
title: Three houses on a plot
seoTitle: "Plot spec: three houses plugged in by their hash"
description: "A PlanDL plot spec with three houses placed by their hash, one as written, one turned and one mirrored and turned, with a carport and paths."
weight: 17
images: ["/og/examples/site-three-houses.png"]
imageAlt: "PlanDL plot spec: a 42 by 22 metre plot with a road along the bottom and a shared garden along the top, and three houses: a small house with a carport, a two-storey house turned a quarter, and a house mirrored and turned"
---

{{< plandl-view name="site-three-houses" alt="A 42 by 22 metre plot with a road along the bottom and a shared garden along the top, and three houses: a small house with a carport, a two-storey house turned a quarter, and a house mirrored and turned, with paths from the gates to their doors" source=true >}}

Each house is a plan of its own, in `examples/site-three-houses/`, and passes `plandl check --strict` on its own. The plot spec does not copy them. A building names each house's plan by its `"hash"`, which `plandl hash` prints:

```sh
plandl hash examples/site-three-houses/*.plandl.json
```

The hash is the house's plandl.com id, base58 of the SHA-256 of its bytes, so it names exactly one text. Any edit to a house, even to a note, gives it a new hash, and the plot spec goes on naming the old text until you write the new hash in its building. To try another house on the plot first, `plandl check site-three-houses.plandl.json --building CornerHouse=other.plandl.json` builds CornerHouse to that file's plan instead. A plot can also hold its plans in its own file, as in [house and studio](../house-and-shed/).

`at` gives the point, in millimetres from the plot's bottom left, where the house's bottom-left corner stands; the building takes the house's size, to the outside faces of its walls. `"rotate":90` turns the porch house a quarter turn clockwise, so its porch is on the left. `"mirror":true,"rotate":270` flips the corner house left to right and then turns it three quarters. The houses are turned the way `plandl orient` turns a plan, so every wall still runs along x or y.

The carport is placed `"from":"CarportHouse.top_left"`, so it stays beside its house whatever house is plugged in. Paths from the two gates in the road fence are routed to each house's front door, and the gates stand where the paths meet the fence. A table and loungers stand in the shared garden along the top. `plandl check` reports a house that runs past the fence or overlaps another, with how far to move it. It also reports a hash that matches no plan, and a house that has errors or warnings of its own, so `--strict` on the plot spec holds the houses to it too. The porch house has two storeys; the drawing shows its ground floor. In 3D every house stands with all its storeys, and the **▾** beside **Top** cuts them away at the ground floor or shows the first floor too. **Walk** lists the three houses, and the porch house's two storeys, to walk into. **Top** takes the roofs off all three houses at once, and **Outside** puts them back.

The [language reference](../../docs/language/#buildings-on-a-plot) describes buildings and how `plandl` [finds a plan by its hash](../../docs/language/#finding-a-building-by-its-hash).
