# The PlanDL specification

| File | What it holds | Command | Online |
|---|---|---|---|
| [core.txt](core.txt) | What to read first: enough to write a simple home, and an index of the sections that hold the rest | `plandl spec` | [plandl.org/spec/core.txt](https://plandl.org/spec/core.txt) |
| [spec.txt](spec.txt) | The language: every object an ordinary home needs, and what it means | | [plandl.org/spec.txt](https://plandl.org/spec.txt) |
| [guide.txt](guide.txt) | What `check` expects of a plan: the workflow, the commands, the defaults, the rules of each room type and the clearances | `plandl guide --all` | [plandl.org/guide.txt](https://plandl.org/guide.txt) |
| [checks.txt](checks.txt) | Every error, warning and advice, by its code | `plandl spec checks` | [plandl.org/spec/checks.txt](https://plandl.org/spec/checks.txt) |
| [addons.txt](addons.txt) | What an ordinary home does without: roofs, gardens, garages, pools, sites, options and more | `plandl spec --addons --all` | [plandl.org/addons.txt](https://plandl.org/addons.txt) |

`spec.txt` and `guide.txt` together are the main specification, which `plandl spec --main` prints. These files are the specification as it is on this branch; plandl.org has the last released one.

The specification is written in one place, and these files are generated from it: [`modules/core/src/spec.ts`](../modules/core/src/spec.ts) and [`addons.ts`](../modules/core/src/addons.ts), where its sizes and lists come from the tables the checker uses. The `plandl` command, plandl.org and plandl.com print the same text from the `@plandl/core` package. To change it, edit it there and run `npm run gen:spec`; `npm test` fails when a file here differs.
