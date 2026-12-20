---
title: Terrace under the house's roof
seoTitle: "A terrace under the house's roof in PlanDL"
description: "A PlanDL cottage with a terrace between its two wings, under the house's own hip roof, which covers it, with a column in the middle of the open edge."
weight: 13
images: ["/og/examples/terrace-under-roof.png"]
imageAlt: "PlanDL plan: a cottage with a bedroom, bathroom, living room and kitchen, and a terrace with a table and a column between its two wings"
---

{{< plandl-view name="terrace-under-roof" alt="A cottage with a bedroom, bathroom, living room and kitchen, and a terrace with a table and a column between its two wings" source=true >}}

The terrace lies in a notch of the house: the bedroom on its left, the kitchen on its right, the living room behind it. Without a word about it, the house's roof would follow the rooms and leave the notch open to the sky. `"roof:1":{"covers":["Terrace"]}` carries the roof on over it, so one hip roof covers the whole rectangle, at one height and with one line of eaves. Press **3D**, then **Outside**, to see it.

`covers` is a parameter of the house's own [`roof`](../../docs/language/#roofs), and its `type`, `pitch`, `overhang`, and `gables` are those of the whole roof. Here it has none of them, so the roof is hipped at 35° with eaves 400 mm out.

The walls of the two wings carry the roof at the terrace's ends. Between them the open edge is 5.3 m long, and a `column` stands in the middle of it, where y line 0, a bearing line, crosses x line 2. Its outer face lines up with the outer walls of the wings. With a column on an open edge no post is added there; without it the roof would get a post, as a [veranda](../veranda/) does, since no span between posts is longer than 4.5 m.

The terrace is still outdoors. Its 13.78 m² is not in the 76.34 m² net area, the glass doors from the living room are doors to the outside, and the drawing shades the covered ground and dashes the open edge. The [language reference](../../docs/language/#under-the-houses-roof) has the rules, and says when to give a terrace a roof of its own instead.
