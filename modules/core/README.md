# @plandl/core

[PlanDL](https://plandl.org) is an LLM-first language for floor plans, written as JSON. This package is its compiler: parse a plan, check it and resolve it into storeys, rooms, walls, doors, windows, furniture and roofs. No dependencies, no DOM, no Node APIs: it runs in Node 20+, browsers, workers and edge runtimes.

```sh
npm install @plandl/core
```

```js
import { resolveSource, summarizePlan, formatArea } from "@plandl/core";

const { plan } = resolveSource(`{
  "version":"1.0",
  "plan:House":{
    "grid":{"lines_x":[5500,9000],"lines_y":[6000]},
    "room:Living":{"type":"living","x":[0,1],"y":[0,1]},
    "room:Bedroom":{"type":"bedroom","x":[1,2],"y":[0,1]},
    "door:outside-Living":{"between":["outside","Living"],"side":"bottom","width":900}
  }
}`);

for (const d of plan.diagnostics) console.log(d.severity, d.code, d.message);
console.log(formatArea(summarizePlan(plan).netArea, "metric"));
```

## Entries

| Import | What it has |
| --- | --- |
| `@plandl/core` | `parsePlan`, `resolvePlan`, `resolveSource` (both in one), `orientPlan` (turn and mirror a plan), `inferPlan`, `applyPatch` (a JSON Merge Patch), `formatPlan`, `planSchema` (the JSON Schema), `summarizePlan`, the plan's types (`ResolvedPlan`, `Diagnostic`, `Units`, …), the language's vocabulary (`ROOM_TYPES`, `FURNITURE_TYPES`, …), `WARNING_CODES`, units and formatting (`formatArea`, `formatLength`, …), `roomTable` and `formatDiagnostic`, `planId` (a plan's base58 SHA-256, as plandl.com names plans), and `SPEC_VERSION` |
| `@plandl/core/spec` | The specification as text: `PLANDL_MAIN`, the main specification (`PLANDL_SPEC`, the language, then `PLANDL_GUIDE`), `PLANDL_CHECKS`, every error, warning and advice but the add-ons' own (the section `checks`), `PLANDL_ADDONS`, the add-ons, `PLANDL_CORE` (the 15 KB core an agent reads first), and `SPEC_SECTIONS` and `specSection(id)`, whose `parts` say whether a section holds `"language"`, `"guide"`, `"checks"` or `"addon"` text |
| `@plandl/core/highlight` | `highlightPlandl(text)`: PlanDL as HTML with a class per token, the highlighter plandl.org uses |
| `@plandl/core/geometry` | What a drawing of a plan needs beyond that: outlines, leaves, railings, stairs, roofs, heights. Within a major version names are added, never changed or removed |
| `@plandl/core/internal` | Everything else, for the `plandl` command, which pins this exact version. It changes in any release. |

A plot's building can name its plan by `"hash"`: pass `resolveSource` a finder, `(hash) => ({ source, origin }) | { missing }`.

## Related packages

[`@plandl/svg`](https://www.npmjs.com/package/@plandl/svg) draws a resolved plan, [`@plandl/3d`](https://www.npmjs.com/package/@plandl/3d) builds its 3D model, [`@plandl/viewer`](https://www.npmjs.com/package/@plandl/viewer) shows it in a page, and [`plandl`](https://www.npmjs.com/package/plandl) is the command line. `plandl` is released with this package, with the same version; the drawing packages have their own, and take any release of this one of the same major version.

MIT. [Language reference](https://plandl.org/docs/language/) · [Issues](https://github.com/plandl/plandl/issues)
