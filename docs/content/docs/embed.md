---
title: Embed the viewer
seoTitle: "Embed a PlanDL floor plan viewer in a web page"
description: "Show a PlanDL floor plan in any web page with @plandl/viewer: the 2D drawing, the 3D model, walking and sunlight, from a script tag, a function or an element."
weight: 11
---

The viewer under every plan on this site, with its 2D drawing, its 3D model, walking, the Sun panel, storeys and full screen, is the npm package [`@plandl/viewer`](https://www.npmjs.com/package/@plandl/viewer). plandl.com's viewer and its app in Claude and ChatGPT use the same package. It needs no framework.

## With a script tag

Put the plan's text in a figure's `data-source`, and load the stylesheet and `plandl-viewer.js`:

```html
<link rel="stylesheet" href="https://unpkg.com/@plandl/viewer/dist/viewer.css">

<figure class="plandl-view" data-source="VERSION 1.0
GRID LINES_X=[5.5m,9m] LINES_Y=[6m]
ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]
ROOM NAME=Bedroom TYPE=BEDROOM X=[1,2] Y=[0,1]
DOOR BETWEEN=[OUTSIDE,Living] SIDE=BOTTOM WIDTH=900mm"></figure>

<script defer src="https://unpkg.com/@plandl/viewer/dist/plandl-viewer.js"
        data-plandl-3d="https://unpkg.com/@plandl/viewer/dist/plandl-3d.js"></script>
```

Every `figure.plandl-view` with a `data-source` becomes a viewer. `plandl-3d.js`, the 3D view with three.js, loads only when a reader first turns 3D on. A figure can also carry:

| Attribute | What it does |
|---|---|
| `data-alt` | The drawing's description for screen readers. |
| `data-plan` | A name for the plan: the Sun panel remembers its north under it. |
| `data-grid-labels="numbers"` | Numbers the grid lines, as this site does, instead of giving the distances between them. |
| `data-placed` | For a site, the plans its `PLAN` lines place, as JSON: `{ "<hash>": { "source": "...", "origin": "..." } }`. |
| `data-editor-link` | An address for the ⋯ menu's **Open in editor**. |
| `data-clearances="on"` | Opens the page with **Clearances** on, as this site's furniture pages do. Like the reader's own choice, it holds for every plan on the page. |

## From JavaScript

```sh
npm install @plandl/viewer three
```

```js
import { mountViewer } from "@plandl/viewer";
import "@plandl/viewer/style.css";

const viewer = mountViewer(document.querySelector("#plan"), {
  source: planText,
  controls: { sun: false },
  onViewChange: (state) => save(state)
});

viewer.apply({ mode: "3d", look: "outside" });
viewer.setSource(editedText);
```

A bundler puts the 3D view and three.js in a chunk of their own, loaded the first time 3D is turned on. `state()` gives the whole view as JSON: 2D or 3D, the turn, the storey, the toggles, the sun, the camera or the walker, and the doors. `apply(state)` shows a view, and `onViewChange` hears of each one once the reader stops moving. In a sandboxed frame without `localStorage`, pass `storage: "memory"`; where full screen is refused, `fullscreen: false`. The bar of controls lays itself out for the width it has: one line from about 640 px, two rows below that.

## As an element

```js
import "@plandl/viewer/element";
```

```html
<plandl-viewer view="3d&roof" hide="sun">
  <script type="text/plain">VERSION 1.0
GRID LINES_X=[9m] LINES_Y=[6m]
ROOM NAME=Living TYPE=LIVING X=[0,1] Y=[0,1]</script>
</plandl-viewer>
```

`view` takes the same words as a plandl.com view link after its `?`. The element fires `plandl-viewchange` with the view.

## Colours and type

The viewer's styles read `--plandl-*` custom properties: `--plandl-color-ink`, `--plandl-color-accent`, `--plandl-font-sans`, `--plandl-radius-card` and the rest. Each falls back to the page's own property without the `plandl-` (`--color-ink`), then to a light default, so a page with those tokens styles the viewer as it styles itself.

## Without the controls

For the drawing alone, [`@plandl/svg`](https://www.npmjs.com/package/@plandl/svg) renders an SVG string, in the browser or on a server; for the 3D model alone, [`@plandl/3d`](https://www.npmjs.com/package/@plandl/3d). See [Tooling](../tooling/#libraries).

## The walker

A page that draws its own plan can show the person who walks in from the drawing, as the viewer does:

```js
import { WALK_CURSOR, walkerFigure } from "@plandl/viewer/walker";

overlay.innerHTML = walkerFigure({ point: { x: 4200, y: 3100 }, heading: Math.PI / 2, frame: { x: 0, y: 9000 }, scale: 0.08 });
```

It returns the markup of an SVG group in millimetres, and needs no browser. `point` is where the person stands on the plan, `heading` is in radians anticlockwise from the right of the drawing, a plan point `(x, y)` is drawn at `(x + frame.x, frame.y - y)`, and `scale` is how many pixels a millimetre takes on screen. The same module has the mouse pointers, the hints, and the distance a drag needs before it turns the person.
