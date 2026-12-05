---
title: Versions
seoTitle: "PlanDL versions: what changed in each version of the language"
description: "Every version of the PlanDL language, from the first wall-by-wall draft to the 1.0 work in progress, with what changed in each."
weight: 12
---

What changed in each version of the language, newest first. The [blog](../../blog/) has the reviews and decisions behind the changes.

| Version | Date | What changed |
|---|---|---|
| 1.0 (work in progress) | from 3 December 2026 | Plans declare `VERSION 1.0`. Collects everything since 0.4: storeys with straight, L, U and C stairs, voids and overhangs; clearances and curtains; nightstands, corner sofas, `TABLE CHAIRS`, `TV_STAND` and shaped showers; doors drawn and checked as door sets, with a frame and a real leaf; wall sides `TOP`, `BOTTOM`, `LEFT` and `RIGHT` instead of compass directions; `plandl orient`. Features are still being added before release. |
| 0.4 | 27 November 2026 | `check` reports planning warnings with numbers and a room table, and `--strict` fails on them. Rooms take an optional `TYPE`. Doors connect two named spaces with `BETWEEN`. `plandl infer` writes computed facts back after `INFER`. Adds wardrobe, washer and dishwasher, and door swing arcs. |
| 0.3 | 27 November 2026 | `GRID` takes `LINES_X` and `LINES_Y`, with absolute or relative positions. |
| 0.2 | 23 November 2026 | Redesign around a rectangular grid. Rooms select grid rectangles, furniture and openings attach to named compass walls, and walls take one of three automatic thicknesses. |
| 0.1 | 29 October 2026 | The first language, written wall by wall. Each wall referenced earlier walls by direction and length, and walls could extend automatically. |
