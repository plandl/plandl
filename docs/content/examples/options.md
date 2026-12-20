---
title: Options
seoTitle: "Options: one floor plan, several ways to build it"
description: "A PlanDL plan with options: a bedroom furnished for a couple, a child or a guest, and a porch, its roof and a back terrace to switch on or off."
weight: 17
images: ["/og/examples/options.png"]
imageAlt: "PlanDL plan: a small house with a bedroom, a hall, a bath, a living room and a kitchen, the bedroom furnished with a double bed and a wardrobe"
---

{{< plandl-view name="options" alt="A small house with a bedroom, a hall, a bath, a living room and a kitchen, the bedroom furnished with a double bed and a wardrobe" source=true >}}

Open **Options** under the drawing to pick how the house is built and furnished. An object whose key ends in a group and an option, as `"bed:1:Bedroom:Kid"`, is in the plan only when that option is picked; every other object is in it whatever is picked, and objects with the same option come and go together.

The keys `…:Bedroom:Couple`, `…:Bedroom:Kid` and `…:Bedroom:Guest` put the bedroom's three options in one group, and `"group:Bedroom":{"label":"The bedroom"}` describes it. A group picks exactly one of its options, like radio buttons, the first one until a reader picks another, so the bedroom has a couple's double bed and wardrobe, a child's single bed and desk, or a guest's bed and a TV. `"group:Outside":{"pick":"any"}` makes the porch and the back terrace checkboxes instead: either, both or neither.

The porch's roof is a checkbox of its own, in a group of its own, `"group:Porch_roof":{"pick":"any"}`. Its key names both options, `"roof:1:Outside:Porch:Porch_roof:Porch_roof"`, so the roof is there only when both are picked: a roof needs its porch. The grid has a line for the porch and one for the back terrace, used only when they are picked.

`plandl check` checks the plan as it opens, then once for each option, with the rest as by default, so every object is checked: this example passes `--strict` with every option. A problem only one option has says which, as in `With option Kid picked: ...`. `--option` checks or draws one selection:

```sh
plandl check examples/options.plandl.json --option Kid --option Porch
plandl png examples/options.plandl.json --option Guest --option Porch --option Porch_roof --option Back_terrace
```

The [language reference](../../docs/language/#options) has every rule.
