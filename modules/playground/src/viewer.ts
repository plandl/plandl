import { resolvePlan } from "@plandl/core";
import { highlightPlandl, orientSource, parsePlan, placementOptions } from "@plandl/parser";
import type { FoundPlan, PlanFinder } from "@plandl/parser";
import { parseGridLabels, renderSvg } from "@plandl/renderer";
import { connectUnitsButtons, planControls, showUnits } from "./controls.js";
import { gridPreference, setGridPreference } from "./grid-preference.js";
import { figureStage } from "./stage.js";
import { syncStoreyPicker } from "./storey-picker.js";
import { onUnitsChange, unitsPreference } from "./units-preference.js";
import type { PlanViewHandle, PlanViewState } from "./view-state.js";

// Renders every <figure class="plandl-view" data-source="..."> on the page in the browser, with the controls of
// _partials/plandl-controls.html (controls.ts) under it, in one line.
// Most act on their own figure: "2D" / "3D" and "Sun" (stage.ts) show the plan as a 3D model and the sunlight on its
// floor; the storey select picks a storey of a plan with storeys in 2D, and in 3D, hidden, keeps the storey (or a
// site's level) Top's menu chose (stage.ts); "Rotate" (a quarter turn clockwise) and "Mirror" (left to right), in the
// ⋯ menu, turn a plan to suit a site. They turn the source (orientSource), not the picture, so the
// wall named _TOP is always the one drawn at the top. Under a tutorial step the Source tab shows the turned source too.
// The Grid, Labels and Clearances icons and the menu's m / ft switch stay in sync across the page; the grid and units
// choices are remembered, and the units are shared with the playground.
// The grid's lines are labelled with the distances between them, in the chosen units, unless the figure asks for
// data-grid-labels="numbers": each line's index, as plandl.org's pages show them to readers learning the language.
// An example with a "Source" button has no Rotate or Mirror: the button opens and closes the panel of Source, Inferred
// and Check tabs under its figure, which describe the plan as written.
// "Open in editor" (only on plans stored on plandl.com) always opens the plan as written; its title says so while turned.
// Each figure carries `plandlView` (view-state.ts): its whole view as JSON, a way to show a view, for links to it, and a way to walk in at a spot.

const views = [...document.querySelectorAll<HTMLElement>(".plandl-view[data-source]")];
const controls = views.map((view) => planControls(view));
const present = controls.filter((control) => control !== undefined);

let showGrid = gridPreference();
let showClearances = false;
// Room names and areas: on unless the reader turns them off; like Clearances, the choice applies to every plan on the page.
let showLabels = true;
const orientations = views.map(() => ({ rotate: 0, mirror: false }));
// Metric (m, m²) or U.S. (feet and inches, ft²) for the numbers in the drawings: remembered across the site.
let units = unitsPreference();

// North is remembered for each plan (sun-panel.ts): by its name under static/examples, so a house shown on several pages
// keeps one north, or else by the page and the figure's place on it.
const stages = views.map((view, index) =>
  figureStage(view, controls[index], () => render(view, index, showGrid), view.dataset.plan || `${location.pathname}#${index}`)
);

function render(view: HTMLElement, index: number, grid: boolean): void {
  const canvas = view.querySelector<HTMLElement>(".plandl-view-canvas");
  if (!canvas) return;
  const stage = stages[index];
  const { rotate, mirror } = orientations[index]!;
  let source: string;
  try {
    source = orientSource(view.dataset.source ?? "", rotate / 90, mirror);
  } catch (error) {
    // A site, which places plans, cannot be turned as a whole.
    const message = document.createElement("p");
    message.className = "plandl-view-error";
    message.textContent = error instanceof Error ? error.message : String(error);
    canvas.replaceChildren(message);
    return;
  }
  showTurnedSource(view, source, rotate !== 0 || mirror);
  const editorLink = controls[index]?.editorLink;
  if (editorLink) {
    editorLink.dataset.title ??= editorLink.title;
    editorLink.title =
      rotate !== 0 || mirror ? "Opens the plan as written, not rotated or mirrored, in the plandl.com editor, in a new tab" : editorLink.dataset.title;
  }
  const parsed = parsePlan(source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics, placedFinder(view));
  const errors = plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  if (errors.length > 0) {
    const message = document.createElement("p");
    message.className = "plandl-view-error";
    message.textContent = errors
      .map((diagnostic) => `${diagnostic.location ? `${diagnostic.location.line}:${diagnostic.location.column} ` : ""}${diagnostic.code} ${diagnostic.message}`)
      .join("\n");
    if (stage) stage.showError(message);
    else canvas.replaceChildren(message);
    return;
  }
  const { storeySelect, storeyLabel } = controls[index] ?? {};
  const storey = storeySelect && storeyLabel ? syncStoreyPicker(storeySelect, storeyLabel, plan, stage?.threeD) : undefined;
  (stage?.drawing ?? canvas).innerHTML = renderSvg(plan, { grid, gridLabels: parseGridLabels(view.dataset.gridLabels) ?? "dimensions", clearances: showClearances, labels: showLabels, storey, keepGridSpace: true, units, ...stage?.svgOptions(plan) });
  stage?.show(plan, storey);
  // Several plans share a page: give each SVG title a unique id and the figure's description.
  const svg = (stage?.drawing ?? canvas).querySelector("svg");
  const title = svg?.querySelector("title");
  if (svg && title) {
    title.id = `plandl-view-title-${index}`;
    title.textContent = view.dataset.alt || "PlanDL floor plan";
    svg.setAttribute("aria-labelledby", title.id);
  }
}

/** A site's placed plans, from the figure's data-placed ({ hash: { source, origin } }, written by generate-site.mjs). */
function placedFinder(view: HTMLElement): ReturnType<typeof placementOptions> {
  if (!view.dataset.placed) return {};
  const placed = JSON.parse(view.dataset.placed) as Record<string, FoundPlan>;
  const find: PlanFinder = (hash) => placed[hash] ?? { missing: "among the plans this page carries" };
  return placementOptions(find);
}

/**
 * The tabs after a figure: a tutorial step's (plandl-step), or an example's Source panel (a <details> after the figure).
 */
function tabsAfter(view: HTMLElement): HTMLElement | undefined {
  const next = view.nextElementSibling;
  if (next?.classList.contains("plandl-step-views")) return next as HTMLElement;
  if (next?.classList.contains("plandl-source-panel")) return next.querySelector<HTMLElement>(".plandl-source-views") ?? undefined;
  return undefined;
}

/** The Source tab's code as the page has it, the plan as written and highlighted at build time, to put back. */
const writtenSource = new WeakMap<HTMLElement, string>();

/**
 * While the plan is turned, the Source tab after its figure shows the turned source, highlighted as the page
 * highlights it (highlight.ts), and a note says the other tabs still describe the plan as written.
 */
function showTurnedSource(view: HTMLElement, source: string, turned: boolean): void {
  const tabs = tabsAfter(view);
  if (!tabs) return;
  const buttons = [...tabs.querySelectorAll<HTMLElement>("[role=tab]")];
  const button = buttons.find((tab) => tab.textContent?.trim() === "Source");
  const panelId = button?.getAttribute("aria-controls");
  const code = panelId ? document.getElementById(panelId)?.querySelector<HTMLElement>("pre code") : undefined;
  if (code) {
    if (!writtenSource.has(code)) writtenSource.set(code, code.innerHTML);
    code.innerHTML = turned ? highlightPlandl(source) : writtenSource.get(code)!;
  }
  let note = tabs.querySelector<HTMLElement>(".plandl-turned-note");
  if (turned && !note) {
    const others = buttons.map((tab) => tab.textContent?.trim() ?? "").filter((name) => name !== "Source");
    const list = others.length > 1 ? `${others.slice(0, -1).join(", ")} and ${others.at(-1)}` : others.join("");
    note = document.createElement("p");
    note.className = "plandl-turned-note";
    note.textContent = `The plan is turned: Source shows it turned; ${list} show it as written.`;
    tabs.prepend(note);
  }
  if (!turned) note?.remove();
}

/**
 * An example's "Source" button opens and closes the Source panel under its figure. The panel is a <details>, so it
 * opens on its own summary without JavaScript; with it, the button in the controls takes the summary's place.
 */
function connectSourcePanel(button: HTMLButtonElement | undefined): void {
  const panelId = button?.getAttribute("aria-controls");
  const panel = panelId ? document.getElementById(panelId) : null;
  if (!button || !(panel instanceof HTMLDetailsElement)) return;
  const summary = panel.querySelector<HTMLElement>(":scope > summary");
  if (summary) summary.hidden = true;
  const sync = () => button.setAttribute("aria-expanded", String(panel.open));
  button.addEventListener("click", () => {
    panel.open = !panel.open;
    sync();
  });
  panel.addEventListener("toggle", sync);
  sync();
}

function renderAll(grid: boolean): void {
  showGrid = grid;
  views.forEach((view, index) => render(view, index, grid));
  for (const control of present) control.grid.checked = grid;
}

for (const control of present) {
  control.grid.addEventListener("change", () => {
    setGridPreference(control.grid.checked);
    renderAll(control.grid.checked);
  });
  control.clearances.addEventListener("change", () => {
    showClearances = control.clearances.checked;
    for (const other of present) other.clearances.checked = showClearances;
    renderAll(showGrid);
  });
  control.labels.addEventListener("change", () => {
    showLabels = control.labels.checked;
    for (const other of present) other.labels.checked = showLabels;
    renderAll(showGrid);
  });
  connectUnitsButtons(control.units);
}

onUnitsChange((chosen) => {
  units = chosen;
  for (const control of present) showUnits(control.units, units);
  renderAll(showGrid);
});

views.forEach((view, index) => {
  const control = controls[index];
  if (!control) return;
  connectSourcePanel(control.source);
  control.storeySelect?.addEventListener("change", () => render(view, index, showGrid));
  const orientation = orientations[index]!;
  const { rotate: rotateButton, mirror: mirrorButton } = control;
  rotateButton?.addEventListener("click", () => {
    orientation.rotate = (orientation.rotate + 90) % 360;
    rotateButton.title = orientation.rotate === 0 ? "Rotate 90° clockwise" : `Turned ${orientation.rotate}° clockwise; rotate another 90°`;
    render(view, index, showGrid);
  });
  mirrorButton?.addEventListener("click", () => {
    orientation.mirror = !orientation.mirror;
    mirrorButton.setAttribute("aria-pressed", String(orientation.mirror));
    render(view, index, showGrid);
  });
});

views.forEach((view, index) => {
  const control = controls[index];
  const stage = stages[index];
  if (!control || !stage) return;
  const orientation = orientations[index]!;
  const handle: PlanViewHandle = {
    state(): PlanViewState {
      const { mode, look, sun, model } = stage.view();
      const state: PlanViewState = {
        mode,
        rotate: orientation.rotate,
        mirror: orientation.mirror,
        grid: showGrid,
        labels: showLabels,
        clearances: showClearances,
        units
      };
      const storey = control.storeySelect && control.storeyLabel && !control.storeyLabel.hidden ? control.storeySelect.value : "";
      if (storey) state.storey = storey;
      if (look) state.look = look;
      if (sun) state.sun = sun;
      if (model?.camera) state.camera = model.camera;
      if (model?.walk) state.walk = model.walk;
      if (model?.doors) state.doors = model.doors;
      return state;
    },
    async apply(state: Partial<PlanViewState>): Promise<void> {
      if (state.rotate !== undefined) {
        orientation.rotate = (((Math.round(state.rotate / 90) * 90) % 360) + 360) % 360;
        if (control.rotate) control.rotate.title = orientation.rotate === 0 ? "Rotate 90° clockwise" : `Turned ${orientation.rotate}° clockwise; rotate another 90°`;
      }
      if (state.mirror !== undefined) {
        orientation.mirror = state.mirror;
        control.mirror?.setAttribute("aria-pressed", String(orientation.mirror));
      }
      // Page-wide, as when the reader sets them, but not remembered for the site.
      if (state.grid !== undefined) showGrid = state.grid;
      if (state.labels !== undefined) showLabels = state.labels;
      if (state.clearances !== undefined) showClearances = state.clearances;
      if (state.units !== undefined) units = state.units;
      for (const other of present) {
        other.labels.checked = showLabels;
        other.clearances.checked = showClearances;
        showUnits(other.units, units);
      }
      if (state.storey !== undefined && control.storeySelect) control.storeySelect.value = state.storey;
      renderAll(showGrid);
      const model = {
        ...(state.camera ? { camera: state.camera } : {}),
        ...(state.walk ? { walk: state.walk } : {}),
        ...(state.doors ? { doors: state.doors } : {})
      };
      await stage.applyView({
        ...(state.mode ? { mode: state.mode } : {}),
        // An older link's Roof stands for the look: roofs on is Outside, off is Top.
        ...(state.look ? { look: state.look } : state.roof !== undefined ? { look: state.roof ? "outside" : "top" } : {}),
        ...("sun" in state ? { sun: state.sun } : {}),
        ...(Object.keys(model).length > 0 ? { model } : {})
      });
    },
    async walkIn(spot): Promise<void> {
      // Degrees, as in a walk view; the stage's spot, as the drawing's press makes it, has radians.
      await stage.walkIn({ ...spot, heading: (spot.heading * Math.PI) / 180 });
    }
  };
  (view as HTMLElement & { plandlView?: PlanViewHandle }).plandlView = handle;
});

renderAll(showGrid);
