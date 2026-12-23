---
title: PlanDL 1.0, a work in progress
seoTitle: "PlanDL 1.0 draft: how plans declare a version"
description: "PlanDL 1.0 is a work in progress. This post of 3 December introduced the version line, in the syntax PlanDL had before it moved to JSON."
linkTitle: PlanDL 1.0
date: 2026-12-03
topic: Release
teaser: "Plans now start with `VERSION 1.0`, a draft that keeps growing until it is released."
ownJsonNotice: true
sidebar:
  hide: true
---

{{< callout type="info" >}}
Since 20 December PlanDL 1.0 is JSON: a plan is `{"version":"1.0", ...}`, and the line syntax below is gone. See [PlanDL 1.0 is JSON](../plandl-1-0-is-json/).
{{< /callout >}}

Every PlanDL plan now starts with one more line:

```plandl
VERSION 1.0
GRID LINES_X=[9m] LINES_Y=[6m]
ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]
```

`VERSION` names the version of the language a plan is written in. And the version it names is **1.0**: everything PlanDL does today is PlanDL 1.0. That is the grid, typed and merged rooms, doors `BETWEEN` named spaces, storeys and stairs, wall sides named `TOP`, `BOTTOM`, `LEFT` and `RIGHT`, furniture with its clearances, and shaped showers.

## Why now

The language changed fast in its first weeks. It went from 0.1 to 0.4 in under a month, and a lot more has landed since 0.4 without a new number: storeys and stairs, clearances, sides that are not compass directions, turning a plan by rewriting its source. Until now a plan had no way to say which of those languages it was written in. An old file that used `STEPS_X` or a compass side failed on that word, with a hint about what replaced it, and nothing in the file said it was old.

A plan that carries its version can be read correctly later, and a compiler can say plainly that a plan is newer than it is instead of failing on the first word it does not know. It matters most for agents. A model that writes `VERSION 1.0` has said which spec it read, and the compiler can hold it to that.

## Work in progress

1.0 is not finished. We are still adding to it, and we will for a while before we cut a release: more furniture, more checks, more of what real plans need. Until then 1.0 is a draft. New features go into 1.0 rather than into 1.1, and a rule may still change if a review shows it was wrong. When it does, `check` will say what to write instead, as it does today for the renamed sides.

When 1.0 is released, its rules are fixed: a plan that declares `VERSION 1.0` keeps meaning the same thing, and later changes get a new version number.

The site says so where it matters: the home page, the [documentation](../../docs/), and the [language reference](../../docs/language/#version).

## The rules

- `VERSION 1.0` is the first line. Comments and blank lines may come before it, and nothing else. It appears once.
- A plan without `VERSION` is still read, as 1.0, with a `MISSING_VERSION` warning. `check --strict` fails on it, so pipelines notice.
- A newer version, such as `VERSION 2.0`, is an error, `UNSUPPORTED_VERSION`, that names the versions this compiler supports. So is `VERSION 0.4`: the drafts before 1.0 were never declared in plans.
- A malformed version, such as `VERSION abc` or `VERSION 1`, is `INVALID_VERSION`.
- `plandl infer` and `plandl orient`, and the Rotate and Mirror buttons on this site, keep the line as written. `plandl describe` starts its JSON with `"version": "1.0"`, and `plandl version` prints the CLI version and the language version it reads.

Every example and tutorial step on this site now starts with `VERSION 1.0`, and so does every plan the [raster converter](../raster-to-plandl/) writes.
