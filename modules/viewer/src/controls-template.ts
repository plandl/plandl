// The line of controls under a plan, built here for every viewer (mountViewer) and the playground, so a page carries no
// copy of it. One line, by how often each control is used:
// - Always shown, with their names: the 2D / 3D switch and Sun, then, in 2D only, the Storey select for plans with
//   storeys (storey-picker.ts). In 3D it hides, and a ▾ beside Top, in the model's corner (stage.ts), opens a menu of
//   the same storeys, or of a site's levels. The select keeps the choice for both.
// - Toggled often, so shown as icons at the right: Grid, Labels and Clearances in 2D, and Issues in the playground.
//   Their names are in their titles and for screen readers.
// - Source, on plandl.org's examples, beside them (inside the menu on a phone).
// - Seldom needed, so in the ⋯ menu at the end: Rotate and Mirror (where `rotate` is on, and only in 2D), m / ft
//   (dimmed in 3D), Shading (the 3D view's ambient occlusion: Auto, On or Off; dimmed in 2D), Walking (Free or Solid;
//   dimmed in 2D), and Open in editor. Units, Shading and Walking are remembered on the site (storage.ts).
// Nothing left of the icons moves when the mode changes. The Sun panel opens under the line. Full screen is not in the
// line but in the drawing's and the model's corners (stage.ts). Styles: style/controls.css. Hidden until connected
// (controls.ts), so a page without the script shows none of it.

/** Which controls show; every one does unless set to false. */
export interface ControlsChoice {
  /** The Sun button and its panel. */
  sun?: boolean;
  /** Rotate and Mirror in the ⋯ menu, which turn the plan's text (orientSource). */
  rotate?: boolean;
  /** The m / ft switch in the ⋯ menu. */
  units?: boolean;
  /** The Shading switch in the ⋯ menu. */
  shading?: boolean;
  /** The Walking switch in the ⋯ menu. */
  walking?: boolean;
  /** The Grid, Labels and Clearances icons. */
  drawing?: boolean;
  /** The id of a Source panel (a <details>) the Source button opens and closes; no button without one. */
  source?: string;
  /** An address the ⋯ menu's "Open in editor" goes to, in a new tab; no item without one. */
  editorLink?: string;
}

/** The controls of the playground, which also marks the plan's warnings. The viewers have no such control. */
export interface PlaygroundChoice extends ControlsChoice {
  /** The Issues icon, which marks the warnings on the drawing; only shown when set to true. */
  issues?: boolean;
}

const escape = (text: string): string => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const hidden = (shown: boolean | undefined): string => (shown === false ? " hidden" : "");

/** The controls' markup: a `.plandl-controls` block, hidden until controls.ts connects it. */
export function controlsMarkup(choice: PlaygroundChoice = {}, gridLabels: "numbers" | "dimensions" = "dimensions"): string {
  const rotate = choice.rotate !== false;
  const source = choice.source ? escape(choice.source) : "";
  const editor = choice.editorLink ? escape(choice.editorLink) : "";
  const moreTitle = `More: ${rotate ? "rotate, mirror, " : ""}units, shading, walking${editor ? ", open in the editor" : ""}`;
  const gridTitle = gridLabels === "numbers" ? "Grid lines, numbered as X=[..] and Y=[..] count them" : "Grid lines, with the distances between them";
  return `<div class="plandl-controls" data-mode="2d" hidden>
  <div class="plandl-view-bar">
    <span class="plandl-segmented plandl-mode" role="group" aria-label="Drawing or 3D model"><button type="button" class="plandl-mode-2d" aria-pressed="true" title="Show the plan as a drawing">2D</button><button type="button" class="plandl-mode-3d" aria-pressed="false" title="Show the plan as a 3D model: drag to turn it, right-drag to move it, click it and scroll to zoom">3D</button></span>
    <button type="button" class="plandl-tool plandl-sun-toggle" aria-expanded="false" title="Show where the sun reaches the floor, for a place, a day and a time"${hidden(choice.sun)}><span aria-hidden="true">☀</span><span class="plandl-word"> Sun</span></button>
    <label class="plandl-storey-label" hidden><span class="plandl-word">Storey</span> <select class="plandl-storey-select" aria-label="Storey"></select></label>
    <span class="plandl-show" role="group" aria-label="Show on the drawing"${hidden(choice.drawing)}>
      <label class="plandl-chip plandl-2d-only" title="${gridTitle}; remembered on this site"><input type="checkbox" class="plandl-grid-toggle" checked><span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 1.5v13M10.5 1.5v13M1.5 5.5h13M1.5 10.5h13" stroke-dasharray="2.2 1.4"/></svg><span class="plandl-word">Grid</span></span></label>
      <label class="plandl-chip plandl-2d-only" title="Room names and areas"><input type="checkbox" class="plandl-label-toggle" checked><span><b aria-hidden="true">Aa</b><span class="plandl-word">Labels</span></span></label>
      <label class="plandl-chip plandl-2d-only" title="Clearances: the clear floor furniture, doors and windows need"><input type="checkbox" class="plandl-clearance-toggle"><span><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="1" stroke-dasharray="2.2 1.4"/><rect x="5" y="5" width="6" height="6" fill="currentColor" stroke="none"/></svg><span class="plandl-word">Clearances</span></span></label>${choice.issues ? `
      <label class="plandl-chip plandl-2d-only" title="Issues: where each warning is, with its number; remembered on this site"><input type="checkbox" class="plandl-issues-toggle" checked><span><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 4.6v4.2M8 11.3v.1" stroke-width="1.7"/></svg><span class="plandl-word">Issues</span></span></label>` : ""}
    </span>${source ? `
    <button type="button" class="plandl-tool plandl-source-toggle" aria-expanded="false" aria-controls="${source}" title="Show the source, the inferred values and the check"><span aria-hidden="true">&lt;/&gt;</span> Source</button>` : ""}
    <details class="plandl-more">
      <summary class="plandl-tool" title="${moreTitle}"><span aria-hidden="true">⋯</span><span class="plandl-word">More</span></summary>
      <div class="plandl-more-menu">${rotate ? `
        <button type="button" class="plandl-menu-item plandl-rotate plandl-2d-only" title="Rotate the plan 90° clockwise"><span aria-hidden="true">↻</span> Rotate 90°</button>
        <button type="button" class="plandl-menu-item plandl-mirror plandl-2d-only" aria-pressed="false" title="Mirror the plan left to right"><span aria-hidden="true">⇋</span> Mirror</button>` : ""}
        <div class="plandl-menu-row plandl-menu-units"${hidden(choice.units)}><span>Units</span><span class="plandl-segmented plandl-units" role="group" aria-label="Units"><button type="button" data-units="metric" aria-pressed="true" title="Metric: m and m²; remembered on this site">m</button><button type="button" data-units="us" aria-pressed="false" title="U.S. units: feet and inches, ft²; remembered on this site">ft</button></span></div>
        <div class="plandl-menu-row plandl-menu-shading"${hidden(choice.shading)}><span>Shading</span><span class="plandl-segmented plandl-shading" role="group" aria-label="Shading in 3D: ambient occlusion"><button type="button" data-shading="auto" aria-pressed="true" title="Auto: on with a wide screen and a mouse, off on a phone or a tablet; remembered on this site">Auto</button><button type="button" data-shading="on" aria-pressed="false" title="On: soft shade in corners and under furniture in 3D; slower on a phone; remembered on this site">On</button><button type="button" data-shading="off" aria-pressed="false" title="Off: no soft shade in 3D, for a faster view; remembered on this site">Off</button></span></div>
        <div class="plandl-menu-row plandl-menu-walking"${hidden(choice.walking)}><span>Walking</span><span class="plandl-segmented plandl-walking" role="group" aria-label="Walking in 3D: through walls and furniture, or stopped by them"><button type="button" data-walking="free" aria-pressed="true" title="Free: walk through furniture, inner walls and shut doors; the outer walls, windows, railings and a plot's fence still stop you; remembered on this site">Free</button><button type="button" data-walking="solid" aria-pressed="false" title="Solid: walls, furniture, the pool and shut doors stop you, and you slide along them; remembered on this site">Solid</button></span></div>${source ? `
        <button type="button" class="plandl-menu-item plandl-source-item" aria-controls="${source}"><span aria-hidden="true">&lt;/&gt;</span> Source</button>` : ""}${editor ? `
        <a class="plandl-menu-item plandl-editor-link" href="${editor}" target="_blank" rel="noopener" title="Open this plan in the plandl.com editor, in a new tab; it replaces the plan open there"><span aria-hidden="true">↗</span> Open in editor</a>` : ""}
      </div>
    </details>
  </div>
</div>`;
}

/** The controls as an element, to put under a plan. */
export function createControls(choice: PlaygroundChoice = {}, gridLabels: "numbers" | "dimensions" = "dimensions"): HTMLElement {
  const template = document.createElement("template");
  template.innerHTML = controlsMarkup(choice, gridLabels);
  return template.content.firstElementChild as HTMLElement;
}
