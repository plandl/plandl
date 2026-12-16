---
title: Bathroom furniture
seoTitle: "Bathroom furniture: toilets, bidet, bath and sauna"
description: "PlanDL bathrooms: rectangular and corner baths, seated and squat toilets, floor-standing and wall-hung bidets, basins, mirrors, a shower, and a sauna."
weight: 22
images: ["/og/examples/bathroom-furniture.png"]
imageAlt: "PlanDL plan of a hall with a bathroom with a toilet and a bidet, a WC with a squat toilet, a shower room, a sauna and two bathrooms with corner baths off it"
---

{{< plandl-view name="bathroom-furniture" alt="PlanDL plan of a hall with a bathroom with a toilet and a bidet, a WC with a squat toilet, a shower room, a sauna and two bathrooms with corner baths off it" source=true clearances=true >}}

A family bathroom, a WC, a shower room, a sauna and two bathrooms with corner baths off one hall, with **Clearances** on. A `BATHROOM` needs a `SINK` and a `SHOWER` or a `BATHTUB`, a `WC` needs a `TOILET`, and a toilet, bidet, shower or bath may stand only in one of the two.

| Piece | Standard depth | Typical width | Keeps clear |
|---|---|---|---|
| `TOILET` | 700 mm | 400–600 mm | 600 mm in front, 800 mm wide, centred on it |
| `TOILET TYPE=SQUAT` | 700 mm | 400–450 mm | 500 mm in front, and 800 mm wide right back to the wall |
| `BIDET` | 570 mm, 540 mm with `TYPE=WALL_HUNG`, 690 mm with `BOXED=TRUE` too | 350–370 mm | 600 mm in front, and 800 mm wide, centred on it, right back to the wall |
| `SINK` (a basin) | 600 mm, often 400–500 | 500–1000 mm | 700 mm in front in a bathroom, WC or utility room |
| `BATHTUB` | 800 mm | 1500–1800 mm | 700 mm along its front |
| `BATHTUB QUADRANT` or `PENTAGON` | as `WIDTH` | 1200–1500 mm | a 700 mm square in front of its front |
| `SHOWER` | 900 mm | 800–1000 mm | 700 mm in front of its door |
| `MIRROR` | 25 mm | about the basin's | nothing: it hangs 1150–1950 mm up |
| `WASHER` | 600 mm | 600 mm | 900 mm in front |
| `BENCH` | 600 mm; 1050 mm in a sauna, in two tiers | 600 mm a person | 600 mm in front |
| `HEATER` | 450 mm | 400–500 mm | 500 mm in front: its safety distance |

**The bathroom** has a bath along the top wall, then a bidet and a seated toilet side by side, a basin with a mirror over it, and a washing machine. The `BIDET` stands on its own foot. It and the toilet each keep an activity space 800 mm wide, and the two may overlap, as they do here; the bidet's runs back to the wall on both sides, so the bath and the toilet stand at least 220 mm from it. **The WC** has a squat toilet, `TYPE=SQUAT`: a pan set in the floor with a footrest on each side and the cistern high on the wall. It keeps its 800 mm width beside the pan right back to the wall, so at 450 mm wide it stands at least 175 mm from a side wall. **The shower room** has a plain tray with its door along the front; the [shower shapes](../shower-shapes/) page has quadrant, pentagon, corner and walk-in enclosures. A `MIRROR` takes no floor, so it hangs over a basin, a cabinet or a desk; `TALL=TRUE` makes a full-length one, on the [bedroom](../bedroom-furniture/) and [hall](../hall-furniture/) pages.

**The corner baths** stand in a corner of their room, and the end they name is the one in it. `QUADRANT=START` is a symmetric bath with a curved front, 1.4 m along each wall, since `DEPTH` is `WIDTH` unless you write it. `PENTAGON=END` has a straight front across the corner, and with `DEPTH=1m` it is an offset bath, longer along one wall. `plandl check` says which `OFFSET` puts a bath in its corner if it is not (`BATH_NOT_IN_CORNER`). Beside the curved one are a toilet and a second bidet, `TYPE=WALL_HUNG`. `BOXED=TRUE` hangs it on a box 150 mm deep, like the one that holds a wall-hung toilet's cistern, so that the two line up. It keeps the same floor clear in front and beside it. Turn on **3D** to see it hang 100 mm clear of the floor.

**The sauna** is `ROOM ... TYPE=SAUNA` with a `BENCH` and a `HEATER`, and no window. Its door opens outward, `DOOR BETWEEN=[Sauna,ShowerRoom]`, into a room with the shower a sauna needs next to it. Its `BENCH` has two tiers, as a sauna's benches do: an upper bench against the wall, 1 m up, and a lower one in front of it, 550 mm up, where bathers on the upper bench put their feet. `TIERS=3` adds a footstep, `TIERS=1` makes a single bench. The heater keeps its safety distance free of both tiers.

The [language reference](../../docs/language/#toilets) has toilets, [bidets](../../docs/language/#bidets), [corner baths](../../docs/language/#corner-baths) and [saunas](../../docs/language/#saunas).
