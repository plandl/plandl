// "@plandl/viewer/auto", and plandl-viewer.js: shows every <figure class="plandl-view" data-source="..."> on the page
// as a plan viewer (mount.ts) when it runs, as plandl.org's pages and plandl.com's /view do. Each figure says the rest
// in data attributes:
//   data-source        the plan's PlanDL text
//   data-placed        the plans a site places, as JSON { hash: { source, origin } }
//   data-plan          a name for the plan, under which its north is remembered on the site
//   data-alt           the drawing's description
//   data-grid-labels   "numbers" to number the grid lines, as plandl.org does; else the distances between them
//   data-source-panel  the id of a <details> Source panel after the figure, which a Source button opens; with it the
//                      plan stays as written, so there is no Rotate or Mirror
//   data-editor-link   an address for the ⋯ menu's "Open in editor"
//   data-clearances    "on" to open the page with Clearances on, as plandl.org's furniture pages do; it is a page-wide
//                      choice, like the reader's own, and not remembered
//   data-view          "outside" to open the figure in 3D, seen from outside with its roofs, as plandl.org's roofs page
//                      does; the reader's 2D / 3D choice is not remembered either way
// A figure may carry its own .plandl-controls; otherwise they are built. three.js comes from plandl-3d.js, at the
// data-plandl-3d attribute of the script tag that loads this one, when a reader first turns 3D on.
import { mountViewer } from "./mount.js";

const figures = [...document.querySelectorAll<HTMLElement>(".plandl-view[data-source]")];
figures.forEach((figure, index) => {
  const sourcePanel = figure.dataset.sourcePanel;
  const viewer = mountViewer(figure, {
    controls: {
      rotate: !sourcePanel,
      ...(sourcePanel ? { source: sourcePanel } : {}),
      ...(figure.dataset.editorLink ? { editorLink: figure.dataset.editorLink } : {})
    },
    // North is remembered for each plan: by its name, so a house shown on several pages keeps one north, or else by
    // the page and the figure's place on it.
    planKey: figure.dataset.plan || `${location.pathname}#${index}`
  });
  if (figure.dataset.clearances === "on") void viewer.apply({ clearances: true });
  if (figure.dataset.view === "outside") void viewer.apply({ mode: "3d", look: "outside" });
});
