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

<section class="pd-tour">
<div class="pd-tour-head">

## From text to a house

<p>A dozen lines of text become a drawing, a check, a model you can walk through, and a day of sunlight. Every clip is recorded from this site.</p>

</div>
<div class="pd-tour-grid">

{{< home-clip name="write" title="Write it." link="docs/language/" linkText="The language" alt="PlanDL typed a line at a time in the playground; beside it the drawing gains a grid, two rooms, doors, windows, a sofa, a dining table, a bed and a wardrobe" >}}Rooms select grid rectangles, doors join named rooms, and furniture stands on named walls. The drawing follows as you type.{{< /home-clip >}}

{{< home-clip name="check" title="Check it." link="docs/checks/" linkText="The checks" alt="The playground with clearances shown: a warning that the dining table needs 1100mm beside its chairs but a wall is 600mm away; its OFFSET is changed from 2400mm to 1400mm and the warning goes" >}}A table too near a wall: the warning says how much room it needs and how much it has. Move it, and the warning goes.{{< /home-clip >}}

{{< home-clip name="turn" title="Turn it." link="docs/tooling/" linkText="plandl orient" alt="The plan rotated a quarter turn at a time and then mirrored in the playground, the source rewritten each time" >}}Rotate and Mirror rewrite the source, so the wall named `_TOP` is always the one drawn at the top.{{< /home-clip >}}

{{< home-clip name="model" title="See it in 3D." link="docs/3d-view/" linkText="The 3D view" alt="The three-bedroom house's drawing becomes a 3D model seen from above with the roofs off, then from outside with its hipped roof on, and the camera circles the house" >}}The same plan as a model: from above with the roofs off, then from outside, roofs on.{{< /home-clip >}}

{{< home-clip name="walk" title="Walk in." link="docs/3d-view/#walking-in-from-the-drawing" linkText="Walking in" alt="A press on the living room floor in the drawing puts a person there; a drag turns them to face the terrace, and letting go flies down into the room, which walks towards the terrace doors" >}}Press **Walk**, then a floor in the drawing, drag to face a way, and let go: you are standing there.{{< /home-clip >}}

{{< home-clip name="sun" title="Follow the sun." link="docs/sunlight/" linkText="Sunlight" alt="The house from behind on a midsummer day in London, from six in the morning to after sunset: the shadows swing round the garden, the light reddens, and the windows light up at dusk" >}}A midsummer day in London, from six in the morning: the shadows go round, and the lamps come on at dusk.{{< /home-clip >}}

</div>
</section>

<section class="pd-agents">

## Let an AI write it

<div class="pd-agents-ways">

Chat models draw plans that look right and don't work. Give one PlanDL, and `plandl check` tells it what is wrong, with the numbers to fix it.

<dl>
<dt>A coding agent</dt>
<dd><code>npx skills add plandl/plandl</code> Adds the PlanDL skill to Claude Code, Codex, Cursor and other agents. <a href="docs/ai-agents/">Set up an AI agent</a></dd>
<dt>An MCP server</dt>
<dd><code>https://plandl.com/mcp</code> Checks, draws and saves plans for any app that takes MCP servers, with no account. <a href="docs/ai-agents/#as-a-plugin">Add it as a plugin</a></dd>
<dt>A chat</dt>
<dd>Paste in the specification, then whatever the check reports. <a href="docs/chatgpt-claude-floor-plans/">Get a floor plan from ChatGPT or Claude</a></dd>
<dt>A link to a plan</dt>
<dd><code>https://plandl.com/p/&lt;id&gt;</code> The plan's text: the id is what follows the # in the link. <a href="https://plandl.com/llms.txt">Change it and save a new version</a></dd>
<dt>A plan to change</dt>
<dd><code>{"building:House":{"room:Living":{"sofa:1":null}}}</code> A model writes only the change, a JSON Merge Patch with what changes, and the CLI or the playground below applies it. <a href="docs/changes/">Change a plan with a patch</a></dd>
<dt>A plan you already have</dt>
<dd>Find the rooms nobody can reach and the doors that hit the bath. <a href="docs/check-ai-floor-plans/">Check a floor plan an AI made</a></dd>
<dt>Your own terminal</dt>
<dd><code>npx plandl check house.plandl.json</code> Needs Node.js and nothing else. <a href="docs/getting-started/">Getting started</a></dd>
</dl>

</div>

</section>

<section class="pd-small">

## Deliberately small

PlanDL aims only to provide a compact grid language, normalized JSON, validation, and SVG rendering. **We are not trying to boil the ocean.** For curved walls, CAD output and dimensioned drawings, see [how PlanDL compares with ArchLang](docs/comparison/).

</section>

<section class="pd-try">
<div class="pd-try-head">

## Try PlanDL

Edit the [three-bedroom house](examples/three-bedroom-house/) and watch the real parser, validator, and SVG renderer update the plan in your browser. Paste a [patch](docs/changes/) into it, such as `{"building:House":{"room:Living":{"sofa:1":null}}}`, and it changes the whole plan.

</div>

{{< plandl-playground >}}

</section>
