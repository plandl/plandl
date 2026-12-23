---
title: Getting started
seoTitle: "Getting started: check and render a floor plan"
description: "Run the PlanDL command-line tools with npx, or build them from source, then check, render, and inspect your first floor plan as PNG, SVG and normalized JSON."
weight: 2
---

## Run it with npx

The [`plandl` package](https://www.npmjs.com/package/plandl) needs Node.js 18 or newer and nothing else:

```sh
npx plandl spec                         # the core: the format, every kind, essentials, workflow, index of sections
npx plandl spec storeys-stairs          # one section; spec --main prints the main specification, --all the checks and add-ons too
npx plandl check house.plandl.json
npx plandl png house.plandl.json       # writes house.png
npx plandl compile house.plandl.json -o house.svg
npx plandl schema > plandl.schema.json  # the JSON Schema, for an editor's completion
```

For a coding agent, install the [agent skill](../ai-agents/) instead: it teaches the agent this loop.

## Build from source

Developing PlanDL itself needs:

- Node.js 26.13.0 or newer.
- npm.
- Hugo Extended 0.146 or newer for documentation development. The project uses 0.156.0.

```sh
nvm use
npm install
npm run build
```

## Check and render a plan

```sh
node modules/cli/dist/cli.js check examples/open-plan.plandl.json
node modules/cli/dist/cli.js compile examples/open-plan.plandl.json -o open-plan.svg
node modules/cli/dist/cli.js png examples/open-plan.plandl.json -o open-plan.png
```

`check` returns a nonzero exit status when validation fails. Add `--json` for machine-readable diagnostics.

## Inspect the resolved model

```sh
node modules/cli/dist/cli.js describe examples/open-plan.plandl.json
node modules/cli/dist/cli.js defaults --json
node modules/cli/dist/cli.js spec
```

`describe` emits normalized JSON with resolved grid coordinates, room bounds, inferred dimensions and areas, wall geometry, furniture footprints, explicit and inferred openings, and diagnostics. Lengths use millimetres and areas use square millimetres.

## Build the documentation

```sh
npm run site:build
npm run site:serve
```

Site generation revalidates all examples before producing their SVGs. The production site is written to `docs/public/`.
