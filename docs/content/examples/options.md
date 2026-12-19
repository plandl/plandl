---
title: Options
seoTitle: "Options: one floor plan, several ways to build it"
description: "A PlanDL plan with options: a bedroom furnished for a couple, a child or a guest, and a porch, its roof and a back terrace to switch on or off."
weight: 17
images: ["/og/examples/options.png"]
imageAlt: "PlanDL plan: a small house with a bedroom, a hall, a bath, a living room and a kitchen, the bedroom furnished with a double bed and a wardrobe"
---

{{< plandl-view name="options" alt="A small house with a bedroom, a hall, a bath, a living room and a kitchen, the bedroom furnished with a double bed and a wardrobe" source=true >}}

Open **Options** under the drawing to pick how the house is built and furnished. A line that ends with `OPTION=name` is in the plan only when that option is picked; every other line is in it whatever is picked, and lines with the same `OPTION` come and go together.

`GROUP=Bedroom` puts the bedroom's three options in one group, and the `GROUP` line above them names it. A group picks exactly one of its options, like radio buttons, the first one until a reader picks another, so the bedroom has a couple's double bed and wardrobe, a child's single bed and desk, or a guest's bed and a TV. `GROUP NAME=Outside PICK=ANY` makes the porch and the back terrace checkboxes instead: either, both or neither.

The porch's roof is a checkbox of its own, in no group. Its line says `OPTION=[Porch,Porch_roof]`, so the roof is there only when both are picked: a roof needs its porch. The grid has a line for the porch and one for the back terrace, used only when they are picked.

`plandl check` checks the plan as it opens, then once for each option, with the rest as by default, so every line is checked: this example passes `--strict` with every option. A problem only one option has says which, as in `With option Kid picked: ...`. `--option` checks or draws one selection:

```sh
plandl check examples/options.plandl --option Kid --option Porch
plandl png examples/options.plandl --option Guest --option Porch --option Porch_roof --option Back_terrace
```

The [language reference](../../docs/language/#options) has every rule.
