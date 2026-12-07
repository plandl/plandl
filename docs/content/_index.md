---
title: PlanDL
---

<section class="pd-hero">
<div class="pd-hero-text">

<h1><span class="pd-hero-name">PlanDL<span class="pd-sr-only">: </span></span> Floor plans on a grid.</h1>

<p class="pd-lead">PlanDL is a small, strict, LLM-friendly language for floor plans.</p>

<p class="pd-actions"><a class="pd-key pd-key--primary" href="docs/">Read the documentation</a> <a class="pd-key" href="examples/">See the examples</a></p>

<p class="pd-version">PlanDL 1.0 is a work in progress: features are still being added before it is released. <a href="blog/plandl-1-0/">About 1.0</a></p>

<p class="pd-aside"><a href="https://github.com/plandl/plandl">View on GitHub</a></p>

</div>
<div class="pd-hero-plan">

{{< plandl-view name="headline-house" alt="A furnished two-bedroom house with a bathroom, a utility room, a hall, a living room with a dining table, and a kitchen with an island open to it" >}}

</div>
</section>

<section class="pd-statement">

Rooms select grid rectangles, doors connect named rooms, and furniture attaches to named walls. The compiler infers dimensions, areas, and access, checks that the plan makes sense as a home (every room reachable, nothing blocking a door, windows and fixtures where they belong), and renders SVG.

</section>

<section class="pd-small">

## Deliberately small

PlanDL aims only to provide a compact grid language, normalized JSON, validation, and SVG rendering. **We are not trying to boil the ocean.** For curved walls, CAD output and dimensioned drawings, see [how PlanDL compares with ArchLang](docs/comparison/).

</section>

<section class="pd-try">
<div class="pd-try-head">

## Try PlanDL

Edit the [three-bedroom house](examples/three-bedroom-house/) and watch the real parser, validator, and SVG renderer update the plan in your browser.

</div>

{{< plandl-playground >}}

</section>
