---
title: Embed a plan
seoTitle: "Embed a PlanDL floor plan in a web page, 2D and 3D"
description: "Put a PlanDL floor plan on any web page with @plandl/viewer, in 2D and 3D: from a script tag, an ES module, npm, or a plan saved on plandl.com."
weight: 11
---

The viewer under every plan on this site is the npm package [`@plandl/viewer`](https://www.npmjs.com/package/@plandl/viewer). It has the 2D drawing, the 3D model, **Outside**, **Walk**, the **Sun** panel, storeys and full screen. plandl.com's viewer and its app in Claude and ChatGPT use the same package. It runs in the reader's browser, with no server and no framework: give it a plan's JSON and it draws it. Here it is with a one-bedroom flat; try **3D**, **Outside** and **Walk**:

{{< plandl-view name="chat-flat" alt="A one-bedroom flat: a hall, a bathroom, a bedroom, and a living room open to the kitchen" >}}

## Choose a way

| Way | Build step | Use it for |
|---|---|---|
| [A script tag](#with-a-script-tag) | None | Any page: a blog, a CMS, plain HTML |
| [An ES module](#as-an-es-module) | None | A page whose own script sets the plan or reads the view |
| [npm and a bundler](#with-npm) | Yes | An app |
| [The `<plandl-viewer>` element](#as-an-element) | Either | Markup, with the plan inside the element |
| [A plan saved on plandl.com](#a-plan-saved-on-plandlcom) | None | Showing or linking to a plan by its id |
| [An SVG or PNG image](#as-an-image) | None | Email, documents, pages without JavaScript: 2D only |

Every way except the image gives the whole viewer, 2D and 3D. The 3D view and three.js are a separate file, loaded the first time a reader turns 3D on, so a reader who stays in 2D never downloads them.

## With a script tag

Load the stylesheet and `plandl-viewer.js`, and put the plan's JSON in a figure's `data-source`, in single quotes, so the JSON's double quotes need no escaping:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plandl/viewer@0.11/dist/viewer.css">

<figure class="plandl-view" data-alt="A flat with a living room and a bedroom" data-source='{
  "version":"1.0",
  "building:House":{
    "grid":{"lines_x":["5.5m","9m"],"lines_y":["6m"]},
    "room:Living":{
      "type":"living",
      "x":[0,1],
      "y":[0,1],
      "window:1":{"wall":"bottom","offset":"1m","width":"1.5m"}
    },
    "room:Bedroom":{
      "type":"bedroom",
      "x":[1,2],
      "y":[0,1],
      "window:1":{"wall":"right","offset":"2m","width":"1.2m"},
      "bed:1":{"wall":"top","offset":"0.95m","width":"1.6m"}
    },
    "door:outside-Living":{"between":["outside","Living"],"side":"bottom","width":"900mm"},
    "door:Living-Bedroom":{"between":["Living","Bedroom"],"width":"800mm"}
  }
}'></figure>

<script defer src="https://cdn.jsdelivr.net/npm/@plandl/viewer@0.11/dist/plandl-viewer.js"
        data-plandl-3d="https://cdn.jsdelivr.net/npm/@plandl/viewer@0.11/dist/plandl-3d.js"></script>
```

Every `figure.plandl-view` with a `data-source` on the page becomes a viewer. `data-plandl-3d` says where `plandl-3d.js`, the 3D view, comes from. In the attribute, write `&` as `&amp;` and `'` as `&#39;`. unpkg serves the same files at `https://unpkg.com/@plandl/viewer@0.11/dist/…`. `@0.11` takes the latest 0.11 release, the first to read JSON plans; for a page that must never change, pin one, such as `@0.11.0`, or copy the three files to your own server.

A figure can also carry:

| Attribute | What it does |
|---|---|
| `data-alt` | The drawing's description for screen readers. |
| `data-view` | A view to open on: `outside`, the 3D model from outside with its roofs, or a [view link's query](#the-view-in-a-link), such as `data-view="3d"` or `data-view="2d&amp;rot=90&amp;ft"`. Releases up to 0.9.9 take only `outside`. |
| `data-plan` | A name for the plan: the Sun panel remembers its north under it. |
| `data-grid-labels="numbers"` | Numbers the grid lines, as this site does, instead of giving the distances between them. |
| `data-clearances="on"` | Opens the page with **Clearances** on, as this site's furniture pages do. |
| `data-placed` | For a plot whose spots name stored plans by `"hash"`, those plans, as JSON: `{ "<hash>": { "source": "...", "origin": "..." } }`. A plot that holds its buildings in its own file needs none. |
| `data-editor-link` | An address for the **⋯** menu's **Open in editor**. |

**Grid**, **Labels**, **Clearances** and the units are one choice for every viewer on a page, as they are for a reader on this site.

## As an ES module

Without a build step, a module script can import the package from [esm.sh](https://esm.sh/), which serves npm packages as ES modules:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plandl/viewer@0.11/dist/viewer.css">
<div id="plan"></div>

<script type="module">
  import { mountViewer } from "https://esm.sh/@plandl/viewer@0.11";

  const viewer = mountViewer(document.querySelector("#plan"), {
    source: `{
  "version":"1.0",
  "building:House":{
    "grid":{"lines_x":["9m"],"lines_y":["6m"]},
    "room:Living":{"type":"living","x":[0,1],"y":[0,1]},
    "door:outside-Living":{"between":["outside","Living"],"side":"bottom","width":"900mm"}
  }
}`,
    three: "https://cdn.jsdelivr.net/npm/@plandl/viewer@0.11/dist/plandl-3d.js",
    state: { mode: "3d", look: "outside" }
  });
</script>
```

`three` loads the 3D view from `plandl-3d.js`, one file. Without it, esm.sh loads three.js through its own imports, which works too, in more requests. The [options](#options) and the [handle](#the-handle) are those of the npm package.

## With npm

```sh
npm install @plandl/viewer three
```

```js
import { mountViewer } from "@plandl/viewer";
import "@plandl/viewer/style.css";

const viewer = mountViewer(document.querySelector("#plan"), {
  source: planJson,
  controls: { sun: false },
  onViewChange: (state) => save(state)
});

viewer.apply({ mode: "3d", look: "outside" });
viewer.setSource(editedJson);
```

The package is ESM, with TypeScript types. A bundler such as Vite or esbuild puts the 3D view and three.js in a chunk of their own, loaded the first time 3D is turned on. three.js is a peer dependency, so the page and the viewer share one copy.

### Options

| Option | What it does |
|---|---|
| `source` | The plan's JSON, as text. |
| `state` | A view to open on: `{ mode: "3d", look: "outside" }`, `{ rotate: 90, units: "us" }`, or the `state` of a [view link](#the-view-in-a-link) read with `parseViewLink`. |
| `controls` | `{ sun, rotate, units, shading, walking, drawing }`: set one to `false` to leave it out of the bar. `drawing: false` leaves out Grid, Labels and Clearances. |
| `gridLabels` | `"numbers"` to number the grid lines; else the distances between them. |
| `planKey` | A name to remember the plan's north under. |
| `alt` | The drawing's description for screen readers. |
| `placed` | For a plot whose spots name stored plans by `"hash"`, those plans, by hash. |
| `fullscreen` | `false` where full screen is refused, as in some frames. |
| `storage` | `"memory"` where `localStorage` is not allowed, as in a sandboxed frame. Otherwise the reader's units, grid, shading and walking are remembered on your site. |
| `three` | Where the 3D view comes from: a function that imports it, or the address of `plandl-3d.js`. |
| `onViewChange` | Called with the view once the reader stops moving, and only when it has changed. |

### The handle

`mountViewer` returns a handle. `state()` gives the whole view as JSON: 2D or 3D, the turn, the storey, the options picked, the toggles, the units, the sun, the camera or the walker, and the doors. `apply(state)` shows a view and resolves once the model stands as asked. `setSource(json)` shows another plan in the same viewer, keeping the view where it can. `applyPatch(patch)` applies a [JSON Merge Patch](../changes/) to the plan shown and shows the changed plan; it returns the changed plan as `source` and what it added, changed and removed, object by object, as `changes`, or, when the plan or the patch is not JSON, leaves the plan as it is and returns the problem as `diagnostics`. `destroy()` takes the viewer off the page.

The bar of controls lays itself out for the width it has: one line from about 640 px, two rows below that. The drawing keeps the plan's proportions, so give the element a width and let its height follow.

## As an element

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plandl/viewer@0.11/dist/viewer.css">
<script type="module" src="https://esm.sh/@plandl/viewer@0.11/element"></script>

<plandl-viewer view="3d&roof" hide="sun">
  <script type="text/plain">{
  "version":"1.0",
  "building:House":{
    "grid":{"lines_x":["9m"],"lines_y":["6m"]},
    "room:Living":{"type":"living","x":[0,1],"y":[0,1]},
    "door:outside-Living":{"between":["outside","Living"],"side":"bottom","width":"900mm"}
  }
}</script>
</plandl-viewer>
```

With npm, `import "@plandl/viewer/element"` defines the element. `view` takes a [view link's query](#the-view-in-a-link). `hide` takes the controls to leave out, separated by spaces: `sun`, `rotate`, `units`, `shading`, `walking`, `drawing` and `fullscreen`. `grid-labels="numbers"` and `plan-key` are as above, and a `source` attribute can hold the plan in place of the script. The element fires `plandl-viewchange` with the view, and its `viewer` property is the handle.

## A plan saved on plandl.com

A plan saved on [plandl.com](https://plandl.com/), with its **Share** button, [`plandl publish`](../tooling/), or an agent's `save_plan`, has an id, and it never changes: an edited plan gets a new id. Anyone with the id can read it.

### Linking to it

`https://plandl.com/view#<id>` opens the plan in plandl.com's viewer, and `https://plandl.com/edit#<id>` in its editor. A link is the simplest way to send a reader to a plan.

plandl.com cannot be put in an iframe on another site: it sends `X-Frame-Options: SAMEORIGIN`, so the frame stays blank. To show the plan on your page, load it into the viewer.

### Showing it on your page

`https://plandl.com/p/<id>` is the plan's file, as it was saved. Any page can fetch it, and it is cached for good:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plandl/viewer@0.11/dist/viewer.css">
<div id="plan"></div>

<script type="module">
  import { mountViewer, parseViewLink } from "https://esm.sh/@plandl/viewer@0.11";

  const { id, state } = parseViewLink("https://plandl.com/view#2237YLrALV9Wxg4ty3P8C9j5LvH3wh5v2S2jUjoFn3H8?3d&roof");
  const source = await fetch(`https://plandl.com/p/${id}`).then((response) => response.text());

  mountViewer(document.querySelector("#plan"), {
    source,
    state,
    three: "https://cdn.jsdelivr.net/npm/@plandl/viewer@0.11/dist/plandl-3d.js"
  });
</script>
```

### The view in a link

After the id, a view link can say how to show the plan, as plandl.com's **Share** button and `render_svg` write it: `https://plandl.com/view#<id>?3d&roof`. The same words go in `data-view`, the element's `view`, and `parseViewQuery`.

| Word | What it shows |
|---|---|
| `2d`, `3d` | The drawing, or the model from the top with the roofs off. |
| `roof` | In 3D, the model from outside with its roofs: **Outside**. |
| `rot=90`, `rot=180`, `rot=270`, `mirror` | The plan turned clockwise, and flipped left to right. |
| `storey=<name>` | One storey. |
| `opt=<option>,…` | In a plan with [options](../language/#options), the options picked. Without it, the plan's defaults. |
| `grid=0`, `labels=0`, `clear=1`, `ft` | No grid, no labels, the clearances, and U.S. units. |
| `sun=<lat>,<lon>,<MM-DD>,<HH:MM>,<north>` | The [Sun panel](../sunlight/) open: the place, the day, the time and north, in degrees clockwise from the top of the drawing. |
| `cam=<x>,<y>,<z>,<tx>,<ty>,<tz>,<fov>` | The camera, the point it looks at, in plan millimetres, and its field of view. |
| `walk=<storey>,<x>,<y>,<heading>,<pitch>` | Walking: the storey's index, lowest first, where the reader stands, which way they face and how far they look up. |
| `open=…`, `shut=…` | Doors opened or shut. |

`@plandl/viewer/link` reads and writes these links with no DOM: `viewLink(id, state)`, `parseViewLink(url)`, `viewQuery(state)` and `parseViewQuery(query)`.

## As an image

Where there is no JavaScript, or no need to turn the plan, draw it once with the [CLI](../tooling/) and put the image on the page:

```sh
npx plandl compile plan.plandl.json -o plan.svg --grid
npx plandl png plan.plandl.json -o plan.png --width 1200
```

```html
<img src="plan.svg" alt="Floor plan of a flat with a living room and a bedroom" width="600">
```

The SVG is the same drawing as the viewer's 2D, and the same plan always gives the same bytes. `compile` takes `--storey`, `--rotate`, `--units us`, `--clearances` and `--no-labels`, and `png` takes them too. In JavaScript, [`@plandl/svg`](https://www.npmjs.com/package/@plandl/svg) draws the SVG in the browser or on a server:

```js
import { resolveSource } from "@plandl/core";
import { renderSvg } from "@plandl/svg";

const { plan } = resolveSource(planJson);
const svg = renderSvg(plan, { grid: true });
```

## Colours and type

The viewer's styles read `--plandl-*` custom properties: `--plandl-color-ink`, `--plandl-color-accent`, `--plandl-font-sans`, `--plandl-radius-card` and the rest. Each falls back to the page's own property without the `plandl-` (`--color-ink`), then to a light default, so a page with those tokens styles the viewer as it styles itself.

The viewer's own styles are scoped to its classes and leave the rest of the page alone. Pages styled with Bootstrap or Tailwind show it as it is here. Classless stylesheets, such as Pico CSS, that style every `button`, `label`, `input` and `[role="group"]` on the page restyle its controls too. Keep such a stylesheet off the viewer's element; Pico, for one, has a version that styles only what is inside a `.pico` class.

## Sizes and browsers

| File | Size | Gzipped | Loaded |
|---|---|---|---|
| `plandl-viewer.js` | 557 KB | 200 KB | With the page: the compiler, the 2D drawing and the controls |
| `plandl-3d.js` | 746 KB | 196 KB | The first time a reader turns 3D on: three.js and the 3D view |
| `viewer.css` | 35 KB | 8 KB | With the page |

A bundled app is about the same: Vite makes a main chunk of about 200 KB gzipped and a 3D chunk of about 185 KB.

The viewer is ES2022 and its styles use `color-mix()` and `:has()`, so it needs Chrome, Edge, Firefox or Safari from 2024 or later. 3D needs WebGL 2. Where a browser has none, 3D says so and 2D still shows the plan. The reader's choices are kept in `localStorage`, or in memory with `storage: "memory"`. Full screen uses the browser's Fullscreen API, and the button is left out where a page turns it off with `fullscreen: false`.

## Licence

`@plandl/viewer` and the other PlanDL packages are MIT-licensed, as is three.js: use them on any site, commercial or not, and keep the licence notice in the files. The plans you write are yours. A plan saved on plandl.com can be read by anyone with its id.

## The walker

A page that draws its own plan can show the person who walks in from the drawing, as the viewer does:

```js
import { WALK_CURSOR, walkerFigure } from "@plandl/viewer/walker";

overlay.innerHTML = walkerFigure({ point: { x: 4200, y: 3100 }, heading: Math.PI / 2, frame: { x: 0, y: 9000 }, scale: 0.08 });
```

It returns the markup of an SVG group in millimetres, and needs no browser. `point` is where the person stands on the plan, `heading` is in radians anticlockwise from the right of the drawing, a plan point `(x, y)` is drawn at `(x + frame.x, frame.y - y)`, and `scale` is how many pixels a millimetre takes on screen. The same module has the mouse pointers, the hints, and the distance a drag needs before it turns the person.
