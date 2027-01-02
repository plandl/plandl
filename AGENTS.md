# AGENTS.md

PlanDL is an LLM-first language for floor plans: small, strict and on a grid, designed for language models to write, check and repair. A plan is JSON, a `.plandl.json` file: `{"version":"1.0","plan:House":{"grid":{...},"room:Living":{...}}}`, or a plot whose buildings are built to the plans in the same file. This repository holds the language: its specification, its compiler and checker, the `plandl` CLI and npm package, and the agent skill. It is MIT-licensed.

Its commit history is the language's: a change to how plans are drawn belongs in [plandl-render](https://github.com/plandl/plandl-render) (`@plandl/svg`, `@plandl/3d`, `@plandl/viewer`), and one to the documentation, the examples, the blog or the playground in plandl/plandl.org, the repository of the site, which is private. Commits from before December 2026 were cut out of one repository of everything, plandl/plandl-archive, which is private: their `Original-commit` line names the commit there, and `Was:` the first line it had.

## Repository structure

- `spec`: the specification as text files, byte for byte what plandl.org serves: `core.txt`, `spec.txt`, `guide.txt`, `checks.txt` and `addons.txt`. `npm run gen:spec` builds, then writes them from `modules/core/src`, the one place the specification is written: other repositories take it from `@plandl/core` and keep no copy. Never edit them by hand; `npm test` fails when they differ, so a change to the language commits them too.
- `modules/core` (`@plandl/core`): reading a plan's JSON (`src/json/`: a reader that keeps positions and reports duplicate keys, the schema, JSON Merge Patch, formatting, and lowering the JSON to the compiler's internal lines, whose diagnostics are given back at the JSON's line, column and pointer), the internal line parser (`src/parser/`), the JSON highlighter plandl.org uses (`src/parser/highlight.ts`), defaults, the grid and room resolver, inference, the normalized model, validation and the relational checks (`src/analyze.ts`). The specification is a main one, the list of checks and the add-ons. `src/spec.ts` holds the main specification, complete on its own for an ordinary home, in two parts: the language, published as spec.txt, and the guide, published as guide.txt (workflow, commands, defaults, room-type rules, clearances, and what `check` reports). `plandl spec --main` prints both, and that text is all a benchmarked model is given, so it names no add-on command, type, parameter or warning, and no warning or advice code at all: it states each rule, and every diagnostic says what to change. It stays under 80,000 bytes. `src/spec.ts` also holds `PLANDL_CHECKS`, every error and every warning and advice code but the add-ons' own, generated from `WARNINGS` in `src/analyze.ts`: it is the section `checks` (`plandl spec checks`, published as spec/checks.txt), after the guide's block on `check`. A new warning gets its text in `WARNINGS` and its rule, without the code, in the guide. `src/addons.ts` holds the add-ons (roofs, covered terraces, apartments, cars and garages, pools, plots and gardens, sites, options), published as addons.txt: one entry each, with its lines, rules, types and sources. A new feature an ordinary home does without is an add-on: give it an entry there, its warnings (and what it adds to shared ones) its id in `WARNINGS` in `src/analyze.ts`, and a section. `plandl spec --all` prints everything: the main specification, the checks, the add-ons. All parts are written as blocks, one per heading, and `SPEC_SECTIONS` shares those blocks out into sections with stable ids. `plandl spec <section>` prints a section, and plandl.com's MCP tool `get_plandl_spec` serves them by `section`. `plandl spec` prints `PLANDL_CORE`, a core of just under 15 KB with a budget of 15,000 bytes (so trim it before adding to it), which ends with the index of sections. A new heading's block goes into a section. Section ids are never renamed. Tests are in `modules/core/test`. The plans the tests read are in `modules/core/test/plans`, copies that need not follow plandl.org's examples.
- `modules/cli`: the `plandl` commands (`check`/`lint`, `infer`, `apply`, `orient`, `compile`, `png`, `publish`, `describe`, `hash`, `schema`, `defaults`, `spec`, `guide`, `version`), and finding the plans a plot's buildings name by their hash. `src/node.ts` is `plandl/node`, its functions for Node scripts.
- `packages/plandl`: the `plandl` npm package, the CLI and `plandl/node` bundled by `npm run package:build`.
- `skills/plandl`: the agent skill installed with `npx skills add plandl/plandl`. `skills/trace-floor-plan` is the second skill, installed with it: it traces a picture of a floor plan into PlanDL. Its scripts are Node alone, and take everything else (reading the picture, drawing, the compiler) from the released `plandl` package, so an agent installs nothing. `scripts/lib/measure.mjs` finds the walls, gaps and rooms in pixels, `draft.mjs` writes a first trace, `build.mjs` turns a trace into a plan, and `compare.mjs` lays it over the picture. The limits its `SKILL.md` states are measured: after a change there, run `node scripts/trace-score.mjs ../plandl.org/examples` (add `--trip` to go on to the plan, `--variant` and `--part` for a share of it), which draws plans in several styles, spoils the pictures and compares, and correct them. The repository root is also a plugin for Claude Code, Cursor, Codex and Gemini CLI: `npm run gen:manifests` writes `.claude-plugin/`, `.cursor-plugin/plugin.json`, `plugin.json`, `mcp.json` and `gemini-extension.json` from `PLUGIN` in `scripts/gen-manifests.mjs`, the skills and the `plandl` package's version. Never edit those files by hand; `npm test` fails when they differ.

`@plandl/core` and `plandl` are published to npm together, with the same version, the language's. `@plandl/core` has four stable entries: `.`, `/spec`, `/highlight` and `/geometry`, which is what plandl-render draws with. Within a major version a name of theirs is added, never changed or removed; `modules/core/test/geometry.test.mjs` holds the list of `/geometry`. `/internal` is for the CLI and may change in any release; plandl.org and plandl.com, which use it too, pin exact versions. `npm run packages:check` packs, installs, bundles and typechecks both packages; `npm run release <version>` sets the version, runs the checks and packs the tarballs for a maintainer to publish. The CLI draws with the released `@plandl/svg`.

## Working on it

Node.js 26.13.0 (`.nvmrc`).

```sh
npm install
npm run build
npm test
npm run check:plans -- ../plandl.org/examples
npm run package:build
```

`check:plans` checks every plan in a folder with `--strict`: before a release, run it on the examples of a plandl.org checkout. To see a language change drawn, run `npm run try -- ../plandl` in a plandl-render checkout.

Give `check` the file before its flags. A language change usually touches the parser, core and `modules/core/src/spec.ts` here, then the drawing in plandl-render and the docs and an example in plandl.org. Release them in that order. Every diagnostic says what to change, with numbers. Keep output deterministic. A plan names the oldest version that has all it uses, so what a later 1.x adds to a plan's keys goes in `modules/core/src/json/versions.ts` with its version: a plan that names an older one is then an error (VERSION_TOO_OLD) that says what to write. What 1.x promises is on plandl.org's `docs/content/docs/compatibility.md`: an accepted plan stays accepted and keeps its geometry, defaults that place or size anything are frozen, codes are never renamed, and the order of keys means nothing (`modules/core/test/drafts-and-order.test.mjs` tries every test plan; `PLANS=../plandl.org/examples` before it tries the site's examples).

`scripts/convert-drafts.mjs` turns a plan written before 1.0 was final into 1.0: storey levels, `"shape"`, `"width"` and `"depth"` on a plot, a group's `"default"`.

## After a release

A release of the language is not out until what reads plans has the new version. In order:

1. Tag the version commit `v<version>` on `main`.
2. plandl-render, if the drawing needs something new: its range of `@plandl/core`, the `plandl` its tests use, and a release of its own.
3. plandl.org: the packages in `package.json` **and** in `modules/playground/package.json`, the front page's live editor; then the pages and an example that show what is new.
4. plandl.com: the editor, and every backend that checks plans, the MCP server and the plan store included, or a plan with the new parts is refused when saved.
5. [SkyPlanDL](https://github.com/plandl/skyplandl): `package.json`.

`packages/plandl/package.json` pins the exact `@plandl/svg` the command draws with: raise it to the newest before a release. After a release of the drawing alone, `npx plandl png` keeps the old drawing until `plandl` is released again.

The maintainers' full checklist, with the deployments, is `AGENTS.md` in the private plandl.com repository.

## Contributing

- Report bugs and propose language changes as [GitHub issues](https://github.com/plandl/plandl/issues). Open an issue before a large or language-level change, so the design can be agreed first.
- Send changes as pull requests against `main`. Include tests for checker changes and update the specification for language changes.
- Contributions are accepted under the [MIT License](LICENSE).

Do not add deployment configuration, account or resource ids, or credentials here.
