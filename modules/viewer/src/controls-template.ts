import { CARET_ICON, CLEARANCES_ICON, EDIT_ICON, GRID_ICON, ISSUES_ICON, MINUS_ICON, MIRROR_ICON, MORE_ICON, OPTIONS_ICON, OUTSIDE_ICON, PLUS_ICON, ROTATE_ICON, STOREY_ICON, SUN_ICON, WALK_ICON } from "./icons.js";

// The controls under a plan, built here for every viewer (mountViewer) and the playground, so a page carries no copy of
// them. One bar, the same in 2D, in 3D, from outside and while walking, in the page and in full screen:
//   [2D | 3D | Outside | Walk] [Sun] [Storey ▾] [Options ▾] ... [Grid] [Labels] [Clearances] ([Issues]) [More] [Full screen]
// - The four views are one switch, one press from any to any other.
// - A control that does nothing in a view is greyed there, never hidden and never moved, so a button is always where it
//   was: Grid, Labels, Clearances and Issues change the drawing only, and a plan of one storey has none to choose.
// - Storey opens a menu (stage.ts): the storeys to show, and while walking, where to walk. A hidden select beside it keeps
//   the choice for the hosts (storey-picker.ts).
// - Options opens a menu of the plan's options (OPTION= on its lines), each group as radio buttons or checkboxes
//   (option-picker.ts). It shows only for a plan with options: they are the plan's, not the view's.
// - More holds what is seldom needed, the same rows in every view: Zoom (on a touch screen, where there are no − + buttons
//   on the plan), Rotate and Mirror (where `rotate` is on), Units, Shading, Walking, and Open in editor. Units, Shading and
//   Walking are remembered on the site (storage.ts).
// Full screen is added at the end by stage.ts, where the page allows it. Source, on plandl.org's examples, has a line of
// its own under the bar, as it is about the page's source panel, not about the view.
// The bar is one line where there is room, two rows on a phone, and in full screen on a phone held sideways two columns at
// the right (stage.ts sets data-layout; style/controls.css). The Sun strip opens under it, or over it in full screen,
// where the bar is at the foot of the screen, so the bar stays put. Hidden until connected (controls.ts), so a page
// without the script shows none of it.

/** Which controls show; every one does unless set to false. */
export interface ControlsChoice {
  /** The Sun button and its panel. */
  sun?: boolean;
  /** Rotate and Mirror in More, which turn the plan's text (orientSource). */
  rotate?: boolean;
  /** The m / ft switch in More. */
  units?: boolean;
  /** The Shading switch in More. */
  shading?: boolean;
  /** The Walking switch in More. */
  walking?: boolean;
  /** The Grid, Labels and Clearances icons. */
  drawing?: boolean;
  /** The id of a Source panel (a <details>) the Source button opens and closes; no button without one. */
  source?: string;
  /** An address More's "Open in editor" goes to, in a new tab; no item without one. */
  editorLink?: string;
}

/** The controls of the playground, which also marks the plan's warnings. The viewers have no such control. */
export interface PlaygroundChoice extends ControlsChoice {
  /** The Issues icon, which marks the warnings and advice on the drawing; only shown when set to true. */
  issues?: boolean;
}

const escape = (text: string): string => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const hidden = (shown: boolean | undefined): string => (shown === false ? " hidden" : "");

/** Something shown on the drawing: a checkbox drawn as an icon, its name in its title and for screen readers. */
function chip(className: string, name: string, title: string, icon: string, checked: boolean): string {
  return `<label class="plandl-chip" title="${title}"><input type="checkbox" class="${className}"${checked ? " checked" : ""}><span>${icon}<span class="plandl-word">${name}</span></span></label>`;
}

/** The controls' markup: a `.plandl-controls` block, hidden until controls.ts connects it. */
export function controlsMarkup(choice: PlaygroundChoice = {}, gridLabels: "numbers" | "dimensions" = "dimensions"): string {
  const rotate = choice.rotate !== false;
  const source = choice.source ? escape(choice.source) : "";
  const editor = choice.editorLink ? escape(choice.editorLink) : "";
  const moreTitle = `More: ${rotate ? "rotate, mirror, " : ""}units, shading, walking${editor ? ", open in the editor" : ""}`;
  const gridTitle = gridLabels === "numbers" ? "Grid lines, numbered as X=[..] and Y=[..] count them" : "Grid lines, with the distances between them";
  return `<div class="plandl-controls" data-mode="2d" data-layout="line" hidden>
  <div class="plandl-view-bar">
    <div class="plandl-bar-views">
      <span class="plandl-segmented plandl-mode" role="group" aria-label="View"><button type="button" class="plandl-mode-2d" aria-pressed="true" title="The plan as a drawing">2D</button><button type="button" class="plandl-mode-3d" aria-pressed="false" title="The plan as a 3D model, from straight above with the roofs off: drag to turn it, right-drag to move it">3D</button><button type="button" class="plandl-mode-outside" aria-pressed="false" title="The model from outside, from the front left, with the roofs on">${OUTSIDE_ICON}<span>Outside</span></button><button type="button" class="plandl-mode-walk" aria-pressed="false">${WALK_ICON}<span>Walk</span></button></span>
      <button type="button" class="plandl-tool plandl-sun-toggle" aria-expanded="false" title="Show where the sun reaches the floor, for a place, a day and a time"${hidden(choice.sun)}>${SUN_ICON}<span>Sun</span></button>
    </div>
    <div class="plandl-bar-tools">
      <label class="plandl-storey-label" hidden>Storey <select class="plandl-storey-select" tabindex="-1"></select></label>
      <button type="button" class="plandl-tool plandl-storey-button" aria-haspopup="menu" aria-expanded="false" disabled>${STOREY_ICON}<span class="plandl-storey-name">One storey</span>${CARET_ICON}</button>
      <div class="plandl-menu plandl-storey-menu" role="menu" aria-label="Storey" hidden></div>
      <button type="button" class="plandl-tool plandl-options-button" aria-haspopup="menu" aria-expanded="false" title="Options: the alternatives this plan offers, such as a room's furniture or a porch" hidden>${OPTIONS_ICON}<span class="plandl-word">Options</span>${CARET_ICON}</button>
      <div class="plandl-menu plandl-options-menu" role="menu" aria-label="Options" hidden></div>
      <div class="plandl-tools">
        <span class="plandl-show" role="group" aria-label="Show on the drawing"${hidden(choice.drawing)}>
          ${chip("plandl-grid-toggle", "Grid", `${gridTitle}; remembered on this site`, GRID_ICON, true)}
          ${chip("plandl-label-toggle", "Labels", "Room names and areas", '<b aria-hidden="true">Aa</b>', true)}
          ${chip("plandl-clearance-toggle", "Clearances", "Clearances: the clear floor furniture, doors and windows need", CLEARANCES_ICON, false)}${choice.issues ? `
          ${chip("plandl-issues-toggle", "Issues", "Issues: where each warning and piece of advice is, with its number; remembered on this site", ISSUES_ICON, true)}` : ""}
        </span>
        <details class="plandl-more">
          <summary class="plandl-tool" title="${moreTitle}">${MORE_ICON}<span class="plandl-word">More</span></summary>
          <div class="plandl-menu plandl-more-menu">
            <div class="plandl-menu-row plandl-menu-zoom"><span>Zoom</span><span class="plandl-segmented plandl-zoom-row" role="group" aria-label="Zoom"><button type="button" data-zoom="out" aria-label="Zoom out">${MINUS_ICON}</button><button type="button" data-zoom="in" aria-label="Zoom in">${PLUS_ICON}</button></span></div>${rotate ? `
            <button type="button" class="plandl-menu-item plandl-rotate" title="Rotate the plan 90° clockwise">${ROTATE_ICON} Rotate 90°</button>
            <button type="button" class="plandl-menu-item plandl-mirror" aria-pressed="false" title="Mirror the plan left to right">${MIRROR_ICON} Mirror</button>` : ""}
            <div class="plandl-menu-row plandl-menu-units"${hidden(choice.units)}><span>Units</span><span class="plandl-segmented plandl-units" role="group" aria-label="Units"><button type="button" data-units="metric" aria-pressed="true" title="Metric: m and m²; remembered on this site">m</button><button type="button" data-units="us" aria-pressed="false" title="U.S. units: feet and inches, ft²; remembered on this site">ft</button></span></div>
            <div class="plandl-menu-row plandl-menu-shading"${hidden(choice.shading)}><span>Shading</span><span class="plandl-segmented plandl-shading" role="group" aria-label="Shading in 3D: ambient occlusion"><button type="button" data-shading="auto" aria-pressed="true" title="Auto: on with a wide screen and a mouse, off on a phone or a tablet; remembered on this site">Auto</button><button type="button" data-shading="on" aria-pressed="false" title="On: soft shade in corners and under furniture in 3D; slower on a phone; remembered on this site">On</button><button type="button" data-shading="off" aria-pressed="false" title="Off: no soft shade in 3D, for a faster view; remembered on this site">Off</button></span></div>
            <div class="plandl-menu-row plandl-menu-walking"${hidden(choice.walking)}><span>Walking</span><span class="plandl-segmented plandl-walking" role="group" aria-label="Walking in 3D: through walls and furniture, or stopped by them"><button type="button" data-walking="free" aria-pressed="true" title="Free: walk through furniture, inner walls and shut doors; the outer walls, windows, railings and a plot's fence still stop you; remembered on this site">Free</button><button type="button" data-walking="solid" aria-pressed="false" title="Solid: walls, furniture, the pool and shut doors stop you, and you slide along them; remembered on this site">Solid</button></span></div>${editor ? `
            <a class="plandl-menu-item plandl-editor-link" href="${editor}" target="_blank" rel="noopener" title="Open this plan in the plandl.com editor, in a new tab; it replaces the plan open there">${EDIT_ICON} Open in editor</a>` : ""}
          </div>
        </details>
      </div>
    </div>
  </div>${source ? `
  <div class="plandl-source-line"><button type="button" class="plandl-source-toggle" aria-expanded="false" aria-controls="${source}" title="Show the source, the inferred values and the check"><span aria-hidden="true">&lt;/&gt;</span> Source</button></div>` : ""}
</div>`;
}

/** The controls as an element, to put under a plan. */
export function createControls(choice: PlaygroundChoice = {}, gridLabels: "numbers" | "dimensions" = "dimensions"): HTMLElement {
  const template = document.createElement("template");
  template.innerHTML = controlsMarkup(choice, gridLabels);
  return template.content.firstElementChild as HTMLElement;
}
