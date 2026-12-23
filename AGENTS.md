# AGENTS.md

PlanDL is an LLM-first language for floor plans: small, strict and on a grid, designed for language models to write, check and repair. A plan is JSON, a `.plandl.json` file: `{"version":"1.0","plan:House":{"grid":{...},"room:Living":{...}}}`, or a plot whose buildings are built to the plans in the same file. This repository holds the language, its compiler and checker, the `plandl` CLI and npm package, the agent skill, and the plandl.org documentation site. It is MIT-licensed.

## Repository structure

- `modules/core` (`@plandl/core`): reading a plan's JSON (`src/json/`: a reader that keeps positions and reports duplicate keys, the schema, JSON Merge Patch, formatting, and lowering the JSON to the compiler's internal lines, whose diagnostics are given back at the JSON's line, column and pointer), the internal line parser (`src/parser/`), the JSON highlighter shared by the playground and the site's ```plandl blocks (`src/parser/highlight.ts`), defaults, the grid and room resolver, inference, the normalized model, validation and the relational checks (`src/analyze.ts`). The specification is a main one, the list of checks and the add-ons. `src/spec.ts` holds the main specification, complete on its own for an ordinary home, in two parts: the language, published as spec.txt, and the guide, published as guide.txt (workflow, commands, defaults, room-type rules, clearances, and what `check` reports). `plandl spec --main` prints both, and that text is all a benchmarked model is given, so it names no add-on command, type, parameter or warning, and no warning or advice code at all: it states each rule, and every diagnostic says what to change. It stays under 80,000 bytes. `src/spec.ts` also holds `PLANDL_CHECKS`, every error and every warning and advice code but the add-ons' own, generated from `WARNINGS` in `src/analyze.ts`: it is the section `checks` (`plandl spec checks`, published as spec/checks.txt), after the guide's block on `check`. A new warning gets its text in `WARNINGS` and its rule, without the code, in the guide. `src/addons.ts` holds the add-ons (roofs, covered terraces, cars and garages, pools, plots and gardens, sites, options), published as addons.txt: one entry each, with its lines, rules, types and sources. A new feature an ordinary home does without is an add-on: give it an entry there, its warnings (and what it adds to shared ones) its id in `WARNINGS` in `src/analyze.ts`, and a section. `plandl spec --all` prints everything: the main specification, the checks, the add-ons. All parts are written as blocks, one per heading, and `SPEC_SECTIONS` shares those blocks out into sections with stable ids. `plandl spec <section>` prints a section, and plandl.com's MCP tool `get_plandl_spec` is to serve them by `section`. `plandl spec` prints `PLANDL_CORE`, a core of just under 15 KB with a budget of 15,000 bytes (so trim it before adding to it), which ends with the index of sections. A new heading's block goes into a section. Section ids are never renamed. Tests are in `modules/core/test`.
- `modules/renderer` (`@plandl/svg`): the deterministic SVG renderer and furniture symbols, and PNGs with resvg (`src/png.ts`, `fonts/`).
- `modules/renderer-3d` (`@plandl/3d`): the 3D model, the sun and walking, and the three.js viewer.
- `modules/viewer` (`@plandl/viewer`): the plan viewer with its controls, used by the site's figures (`src/auto.ts`), the playground, and plandl.com. Its styles are in `style/`.
- `modules/cli`: the `plandl` commands (`check`/`lint`, `infer`, `apply`, `orient`, `compile`, `png`, `publish`, `describe`, `hash`, `defaults`, `spec`, `version`), and finding the plans a plot's buildings name by their hash.
- `modules/playground`: the live editor on the plandl.org front page, on `@plandl/viewer/internal`.
- `packages/plandl`: the `plandl` npm package, the CLI bundled by `npm run package:build`.

`@plandl/core`, `@plandl/svg`, `@plandl/3d`, `@plandl/viewer` and `plandl` are published to npm together, all with the same version. Each package's `.` entry is its stable API; `/internal` entries are for the other `@plandl` packages and change in any release. `npm run packages:check` packs, installs, bundles and typechecks the five; `npm run release <version>` sets the version everywhere, runs the checks and packs the tarballs for a maintainer to publish.
- `skills/plandl`: the agent skill installed with `npx skills add plandl/plandl`. The repository root is also a plugin for Claude Code, Cursor, Codex and Gemini CLI: `npm run gen:manifests` writes `.claude-plugin/`, `.cursor-plugin/plugin.json`, `plugin.json`, `mcp.json` and `gemini-extension.json` from `PLUGIN` in `scripts/gen-manifests.mjs`, the skills and the `plandl` package's version. Never edit those files by hand; `npm test` fails when they differ.
- `examples`: example plans. The site builds every one with `--strict`, so each must check with no warnings. `examples/step-by-step` is the tutorial, whose steps may have warnings. `examples/as-read` holds plans as AI models read them from pictures, and `examples/as-written` plans AI agents wrote from a brief, both shown in the blog as they were written, warnings and all. `examples/chats` holds plans exactly as a chat model answered, for the page on Claude and ChatGPT: the site draws them, and they are never edited. They are `.plandl.json` files, but for `as-read` and `as-written`, which keep the line syntax PlanDL had before 1.0 and are shown as text only. `examples/site-three-houses/` holds the houses `site-three-houses.plandl.json` builds by hash: editing one changes its hash, so update the plot's `"hash"` too. `examples/changeset/patch.json` is a JSON Merge Patch the site applies to `examples/changeset.plandl.json` with `plandl apply` to draw the plan after it; `docs/content/examples/changeset.md` must quote it as it is, or the site build stops.
- `docs`: the Hugo/Hextra site published at plandl.org. The language reference is `docs/content/docs/language.md`, patches are `docs/content/docs/changes.md`, and the checks are listed in `docs/content/docs/checks.md`. The size of the specification and the number of furniture kinds are never typed into a page: `{{< spec-figure … >}}` fills them in from `docs/data/spec-figures.json`, which the site build writes. Blog posts dated before `plandl-1-0-is-json` get a notice that their PlanDL is in the old syntax from `docs/layouts/_partials/custom/content-begin.html`; a post that says so itself sets `ownJsonNotice: true`. A plan gets an "Open in editor" link once `npm run site:plans` has stored it on plandl.com, for good and in public.
- `scripts`: example generation, site build and preview, and storing the site's plans on plandl.com. `capture-home-clips.mjs` (`npm run site:clips`, with `npm run site:serve` running) records the front page's clips from the site in headless Chrome into `docs/static/home/` as MP4s with WebP posters; it needs ffmpeg and cwebp. Re-record them when the playground or the viewers change how they look.
- `tools/raster-to-plandl`: converts a raster floor plan into PlanDL.

## Working on it

Node.js 26.13.0 (`.nvmrc`) and, for the site, Hugo Extended 0.156.

```sh
npm install
npm run build
npm test
for f in examples/*.plandl.json; do node modules/cli/dist/cli.js check "$f" --strict --quiet; done
npm run site:build
npm run package:build
```

`npm run site:build` ends with `scripts/check-meta.mjs`, which fails the build if a page's `<title>` is over 60 characters or its meta description over 160: shorten `seoTitle` or `description` in its front matter.

Give `check` the file before its flags. A language change usually touches the parser, core, renderer, `modules/core/src/spec.ts`, the docs and the README, and often an example. Every diagnostic says what to change, with numbers. Keep output deterministic.

## Contributing

- Report bugs and propose language changes as [GitHub issues](https://github.com/plandl/plandl/issues). Open an issue before a large or language-level change, so the design can be agreed first.
- Send changes as pull requests against `main`. Include tests for checker changes, update the specification and docs for language changes, and keep every example passing `--strict`.
- Contributions are accepted under the [MIT License](LICENSE).

## Deployment

Deployment is not part of this repository. Maintainers: the deployment instructions for plandl.org are in the plandl.com repository. Do not add deployment configuration, account or resource ids, or credentials here.
