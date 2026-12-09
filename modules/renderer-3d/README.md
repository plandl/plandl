# @plandl/3d

3D models of [PlanDL](https://plandl.org) floor plans, and the [three.js](https://threejs.org) viewer plandl.org and plandl.com use: walls with their openings, floors and stairs, roofs, furniture, the garden, the sun's position for a place and a time and the sunlit floor through the windows, lamps after dark, doors that open, and walking through the house.

```sh
npm install @plandl/3d three
```

## Entries

| Import | What it has | three.js |
| --- | --- | --- |
| `@plandl/3d` | `buildScene(plan)` (the model as plain solids, `Scene3D`), `sunPosition`, `daylight`, `sunPatches`, `seasonAt`, the walking world, door keys | the roof and mesh geometry use it |
| `@plandl/3d/viewer` | `PlanViewer3D`: the model in a `<canvas>`, with a camera to turn, the sky, shadows, walking and doors | yes |

```js
import { resolveSource } from "@plandl/core";
import { buildScene } from "@plandl/3d";
import { PlanViewer3D } from "@plandl/3d/viewer";

const { plan } = resolveSource(source);
const viewer = new PlanViewer3D(document.querySelector("#model"));
viewer.show(buildScene(plan));
```

`three` is a peer dependency (`^0.187.0`), so an app has one copy of it. For a viewer with its controls, the 2D drawing and the Sun panel, use [`@plandl/viewer`](https://www.npmjs.com/package/@plandl/viewer).

MIT. Released with [`@plandl/core`](https://www.npmjs.com/package/@plandl/core), with the same version.
