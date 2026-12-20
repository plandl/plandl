# @plandl/viewer

A [PlanDL](https://plandl.org) floor plan in a web page, as plandl.org and plandl.com show it: the 2D drawing and the 3D model, walking through it, the sun on its floor for a place and a day, storeys, rotate and mirror, metric or U.S. units, and full screen. No framework.

```sh
npm install @plandl/viewer three
```

```js
import { mountViewer } from "@plandl/viewer";
import "@plandl/viewer/style.css";

const viewer = mountViewer(document.querySelector("#plan"), {
  source: planJson, // the plan's JSON, as text: {"version":"1.0","building:House":{...}}
  onViewChange: (state) => console.log(state.mode, state.camera)
});
viewer.apply({ mode: "3d", look: "outside" });
```

three.js and the 3D view load the first time a reader turns 3D on: a bundler splits `@plandl/3d/viewer` into a chunk of its own.

## Options

`source` · `placed` (the buildings a plot spec's spots take, by hash) · `state` (a view to open on) · `controls` (`{ sun, rotate, units, shading, walking, drawing: false }` to leave one out; `source` and `editorLink` to add them) · `gridLabels` · `planKey` (a name to remember the plan's north under) · `alt` · `fullscreen: false` · `storage` (`"memory"` where `localStorage` is not allowed) · `three` (another way to load the 3D view: a function, or the address of `plandl-3d.js`) · `onViewChange`.

The handle: `state()`, `apply(state)`, `setSource(json, placed?)`, `applyPatch(patch)` (a [JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7386) to the plan shown, which returns the changed plan's text and what changed), `destroy()`. Several viewers on one page share Grid, Labels, Clearances and units, as one reader's choice.

## Without a bundler

```html
<link rel="stylesheet" href="https://unpkg.com/@plandl/viewer/dist/viewer.css">
<figure class="plandl-view" data-source='{"version":"1.0","building:House":{"grid":{"lines_x":["9m"],"lines_y":["6m"]},"room:Living":{"type":"living","x":[0,1],"y":[0,1]}}}'></figure>
<script defer src="https://unpkg.com/@plandl/viewer/dist/plandl-viewer.js"
        data-plandl-3d="https://unpkg.com/@plandl/viewer/dist/plandl-3d.js"></script>
```

`plandl-viewer.js` shows every `figure.plandl-view[data-source]` on the page (`data-placed`, `data-plan`, `data-alt`, `data-grid-labels`, `data-editor-link`, `data-clearances`, and `data-view`: `outside`, or a view link's query such as `3d` or `2d&amp;rot=90&amp;ft`). In a page that may not load anything, such as an MCP app, inline `plandl-3d.js` first: it sets `PlanDL3D`, which the viewer uses.

## The element

```js
import "@plandl/viewer/element";
```

```html
<plandl-viewer view="3d&roof" hide="sun fullscreen">
  <script type="application/json">{"version":"1.0","building:House":{…}}</script>
</plandl-viewer>
```

It fires `plandl-viewchange` with the view, and its `viewer` property is the handle.

## Links to a view

`@plandl/viewer/link` reads and writes plandl.com's view links, `https://plandl.com/view#<id>?3d&rot=90&sun=…`, with no DOM: `viewLink(id, state)`, `parseViewLink(url)`, `viewQuery(state)`, `parseViewQuery(query)`.

## The walker

Press **Walk** over the drawing, then a floor, and a small person seen from above stands there. A page that draws its own plan can show the same one: `@plandl/viewer/walker` (also part of `@plandl/viewer`) has no DOM and gives the figure's SVG, its pointer, its words and the distance a drag needs before it turns.

```js
import { WALK_CURSOR, WALK_HINT, walkerFigure, walkTurns } from "@plandl/viewer/walker";

// A group in sheet millimetres: plan point (x, y) is drawn at (x + frame.x, frame.y - y). scale is CSS px per millimetre.
overlay.innerHTML = walkerFigure({ point: { x: 4200, y: 3100 }, heading: Math.PI / 2, frame: { x: 0, y: 9000 }, scale: 0.08 });
```

`heading` is in radians anticlockwise from the drawing's +X, as `WalkWorld.viewFrom` in `@plandl/3d` gives it.

## Styling

The styles read `--plandl-*` custom properties, each falling back to the page's token of the same name (`--plandl-color-ink` reads `--color-ink`), then to a light default. Set either on `:root` or on the viewer.

How to put a plan on a page, every way: [Embed a plan](https://plandl.org/docs/embed/).

MIT. Released with [`@plandl/core`](https://www.npmjs.com/package/@plandl/core), with the same version.
