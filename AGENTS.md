# AGENTS.md

PlanDL is a small, strict, LLM-friendly language for grid-based floor plans. This repository holds the language, its compiler and checker, the `plandl` CLI and npm package, the agent skill, and the plandl.org documentation site. It is MIT-licensed.

## Repository structure

- `modules/parser`: the line-oriented parser, and the PlanDL syntax highlighter (`src/highlight.ts`) shared by the playground and the site's ```plandl blocks.
- `modules/core`: defaults, the grid and room resolver, inference, the normalized model, validation and the relational checks (`src/analyze.ts`). `src/spec.ts` holds the specification in two parts: the language, published as spec.txt (it names no warning code), and the guide, published as guide.txt (workflow, commands, defaults, room-type rules, clearances and every check). `plandl spec --all` prints both. Both parts are written as blocks, one per heading, and `SPEC_SECTIONS` shares those blocks out into sections with stable ids. `plandl spec <section>` prints a section, and plandl.com's MCP tool `get_plandl_spec` is to serve them by `section`. `plandl spec` prints `PLANDL_CORE`, a core of about 14 KB with a 15 KB budget, which ends with the index of sections. A new heading's block goes into a section. Section ids are never renamed. Tests are in `modules/core/test`.
- `modules/renderer`: the deterministic SVG renderer and furniture symbols.
- `modules/cli`: the `plandl` commands (`check`/`lint`, `infer`, `orient`, `compile`, `png`, `publish`, `describe`, `hash`, `defaults`, `spec`, `version`), and finding the plans a site places by their hash.
- `modules/playground`: the live editor on the plandl.org front page.
- `packages/plandl`: the published npm package, bundled from the workspaces by `npm run package:build`. The `@plandl/*` workspaces are internal.
- `skills/plandl`: the agent skill installed with `npx skills add plandl/plandl`.
- `examples`: example plans. The site builds every one with `--strict`, so each must check with no warnings. `examples/step-by-step` is the tutorial, whose steps may have warnings. `examples/site-three-houses/` holds the houses `site-three-houses.plandl` places by hash: editing one changes its hash, so update the site's `HASH` too.
- `docs`: the Hugo/Hextra site published at plandl.org. The language reference is `docs/content/docs/language.md`, the checks are listed in `docs/content/docs/checks.md`.
- `scripts`: example generation, site build and preview, and storing the site's plans on plandl.com. `capture-home-clips.mjs` (`npm run site:clips`, with `npm run site:serve` running) records the front page's clips from the site in headless Chrome into `docs/static/home/` as MP4s with WebP posters; it needs ffmpeg and cwebp. Re-record them when the playground or the viewers change how they look.
- `tools/raster-to-plandl`: converts a raster floor plan into PlanDL.

## Working on it

Node.js 26.13.0 (`.nvmrc`) and, for the site, Hugo Extended 0.156.

```sh
npm install
npm run build
npm test
for f in examples/*.plandl; do node modules/cli/dist/cli.js check "$f" --strict --quiet; done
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
