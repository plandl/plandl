// Builds the prebuilt files of @plandl/viewer into modules/viewer/dist, after tsc (npm run build runs both):
//   plandl-viewer.js  the viewer for a script tag: shows every <figure class="plandl-view" data-source> on the page
//                     (src/auto.ts), with the PlanDL compiler and the SVG renderer in it; three.js is not
//   plandl-3d.js      the 3D view with three.js, which plandl-viewer.js loads, from the address in its script tag's
//                     data-plandl-3d, the first time a reader turns 3D on; it sets the global PlanDL3D
//   viewer.css        the viewer's styles (style/view.css and style/controls.css), "@plandl/viewer/style.css"
// plandl.org's site builds the same entries (scripts/generate-site.mjs). A page that may not load anything, such as an
// MCP app in a chat, inlines plandl-3d.js before plandl-viewer.js, so PlanDL3D is there when 3D turns on.
import { readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const dist = "modules/viewer/dist";
export const browserBundle = { bundle: true, format: "iife", platform: "browser", target: "es2022", minify: true, logLevel: "warning" };

/** viewer.css: the two stylesheets, the drawing's and the controls'. */
export function viewerCss() {
  return ["modules/viewer/style/view.css", "modules/viewer/style/controls.css"].map((file) => readFileSync(file, "utf8")).join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const viewer = await build({ ...browserBundle, entryPoints: ["modules/viewer/src/auto.ts"], outfile: `${dist}/plandl-viewer.js`, metafile: true });
  // A page that stays in 2D does not download three.js: only plandl-3d.js has it.
  const three = Object.keys(viewer.metafile.inputs).filter((path) => path.includes("node_modules/three/"));
  if (three.length > 0) {
    throw new Error(`plandl-viewer.js would include three.js (${three.join(", ")}). Only modules that @plandl/3d/viewer alone loads may import "three", not what @plandl/3d's index.ts reaches.`);
  }
  await build({ ...browserBundle, entryPoints: ["modules/renderer-3d/src/browser.ts"], outfile: `${dist}/plandl-3d.js`, globalName: "PlanDL3D", legalComments: "eof" });
  writeFileSync(`${dist}/viewer.css`, viewerCss());
}
