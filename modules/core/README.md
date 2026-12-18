# @plandl/core

The [PlanDL](https://plandl.org) floor-plan language: parse a plan, check it and resolve it into storeys, rooms, walls, doors, windows, furniture and roofs. No dependencies, no DOM, no Node APIs: it runs in Node 20+, browsers, workers and edge runtimes.

```sh
npm install @plandl/core
```

```js
import { resolveSource, summarizePlan, formatArea } from "@plandl/core";

const { plan } = resolveSource(`VERSION 1.0
GRID LINES_X=[5.5m,9m] LINES_Y=[6m]
ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]
ROOM NAME=Bedroom TYPE=BEDROOM X=[1,2] Y=[0,1]
DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm`);

for (const d of plan.diagnostics) console.log(d.severity, d.code, d.message);
console.log(formatArea(summarizePlan(plan).netArea, "metric"));
```

## Entries

| Import | What it has |
| --- | --- |
| `@plandl/core` | `parsePlan`, `resolvePlan`, `resolveSource` (both in one), `orientSource` (turn and mirror a plan's text), `summarizePlan`, the plan's types (`ResolvedPlan`, `Diagnostic`, `Units`, …), the language's vocabulary (`ROOM_TYPES`, `FURNITURE_TYPES`, …), `WARNING_CODES`, units and formatting (`formatArea`, `formatLength`, …), `roomTable` and `formatDiagnostic`, `planId` (a plan's base58 SHA-256, as plandl.com names plans), and `SPEC_VERSION` |
| `@plandl/core/spec` | The specification as text: `PLANDL_MAIN`, the main specification (`PLANDL_SPEC`, the language, then `PLANDL_GUIDE`), `PLANDL_CHECKS`, every error, warning and advice but the add-ons' own (the section `checks`), `PLANDL_ADDONS`, the add-ons, `PLANDL_CORE` (the 15 KB core an agent reads first), and `SPEC_SECTIONS` and `specSection(id)`, whose `parts` say whether a section holds `"language"`, `"guide"`, `"checks"` or `"addon"` text |
| `@plandl/core/highlight` | `highlightPlandl(text)`: PlanDL as HTML with a class per token, the highlighter plandl.org uses |
| `@plandl/core/internal` | Everything else, for the other `@plandl` packages, which pin this exact version. It changes in any release. |

A site's `PLAN` lines place other plans by their hash: pass `resolveSource` a finder, `(hash) => ({ source, origin }) | { missing }`.

## Related packages

[`@plandl/svg`](https://www.npmjs.com/package/@plandl/svg) draws a resolved plan, [`@plandl/3d`](https://www.npmjs.com/package/@plandl/3d) builds its 3D model, [`@plandl/viewer`](https://www.npmjs.com/package/@plandl/viewer) shows it in a page, and [`plandl`](https://www.npmjs.com/package/plandl) is the command line. All are released together, with the same version.

MIT. [Language reference](https://plandl.org/docs/language/) · [Issues](https://github.com/plandl/plandl/issues)
