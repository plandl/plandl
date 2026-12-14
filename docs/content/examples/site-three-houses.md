---
title: Three houses on a plot
seoTitle: "Site plan: three houses placed by their hash"
description: "A PlanDL site plan that places three house plans by their hash, one as written, one turned and one mirrored and turned, between a shared path and garden."
weight: 17
images: ["/og/examples/site-three-houses.png"]
imageAlt: "PlanDL plan: a 42 by 22 metre plot with a shared path along the bottom and a shared garden along the top, and three houses between them: a small house with a carport, a two-storey house turned a quarter, and a house mirrored and turned"
---

{{< plandl-view name="site-three-houses" alt="A 42 by 22 metre plot with a shared path along the bottom and a shared garden along the top, and three houses between them: a small house with a carport, a two-storey house turned a quarter, and a house mirrored and turned" source=true >}}

Each house is a plan of its own, in `examples/site-three-houses/`, and passes `plandl check --strict` on its own. The site does not copy them. A `PLAN` line names each house by its hash, which `plandl hash` prints:

```sh
plandl hash examples/site-three-houses/*.plandl
```

The hash is the house's plandl.com id, base58 of the SHA-256 of its bytes, so it names exactly one text. Any edit to a house, even a comment, gives it a new hash, and the site goes on naming the old text until you write the new hash on its `PLAN` line.

`X` and `Y` give the grid intersection where the house's outer bottom-left corner stands, on the outside face of its walls. The site's grid has a line where each house starts. A house reaches as far as it is wide, and its far side doesn't have to be on a grid line. `ROTATE=90` turns the porch house a quarter turn clockwise, so its porch is on the left. `MIRROR=TRUE ROTATE=270` flips the corner house left to right and then turns it three quarters. The houses are turned the way `plandl orient` turns a plan, so every wall still runs along X or Y.

The grid's outer lines are the edge of the plot, drawn dash-dot. Around the houses the site has its own lines: a shared path and a shared garden, as terraces, with loungers and a table in the garden. `plandl check` reports a house that runs past the plot's edge or overlaps a terrace or another house, with the size of the overlap. It also reports a hash that matches no plan, and a house that has errors or warnings of its own, so `--strict` on the site holds the houses to it too. The porch house has two storeys; the site's drawing shows its ground floor. In 3D every house stands with all its storeys, and the **▾** beside **Top** cuts them away at the ground floor or shows the first floor too. **Walk** lists the three houses, and the porch house's two storeys, to walk into. **Top** takes the roofs off all three houses at once, and **Outside** puts them back.

The [language reference](../../docs/language/#placing-plans) describes `PLAN` and how `plandl` finds a plan by its hash.
