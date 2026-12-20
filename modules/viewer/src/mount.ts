import { resolvePlan } from "@plandl/core/internal";
import { applyPatch, highlightPlandl, orientPlan, parsePlan, placementOptions } from "@plandl/core/internal";
import type { Diagnostic, FoundPlan, PlanChange, PlanFinder } from "@plandl/core/internal";
import type { PlanDocument, ResolvedPlan, Units } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import type { GridLabels } from "@plandl/svg";
import { connectUnitsButtons, planControls, showUnits } from "./controls.js";
import type { PlanControls } from "./controls.js";
import { createControls } from "./controls-template.js";
import type { ControlsChoice } from "./controls-template.js";
import { gridPreference, setGridPreference } from "./grid-preference.js";
import { figureStage, setThreeSource } from "./stage.js";
import type { PlanStage, ThreeSource } from "./stage.js";
import { useStorage } from "./storage.js";
import type { ViewerStorage } from "./storage.js";
import { diagnosticText } from "./diagnostic-text.js";
import { connectOptionsMenu, isDefaultSelection, selectionFor, toggledSelection } from "./option-picker.js";
import { syncStoreyPicker } from "./storey-picker.js";
import { onUnitsChange, unitsPreference } from "./units-preference.js";
import type { PlanViewHandle, PlanViewState } from "./view-state.js";

// One plan viewer: a PlanDL plan drawn in an element, with the controls under it (controls-template.ts, controls.ts):
// one bar with the views (2D, 3D, Outside, Walk), Sun, Storey and full screen (stage.ts), Grid, Labels and Clearances,
// and More, with Rotate and Mirror, units, shading, walking and Open in editor; Source (on plandl.org's examples) under
// it. Rotate (a quarter turn clockwise) and Mirror (left to right) turn the plan's JSON (orientPlan), not the picture, so
// the wall named top is always the one drawn at the top; under a tutorial step the Source tab shows the turned JSON too.
// The Grid, Labels and Clearances toggles and the m / ft switch act on every viewer on the page, as one reader's
// choice; grid and units are remembered (storage.ts), and the units are shared with the playground.
// The grid's lines are labelled with the distances between them, in the chosen units, unless `gridLabels` is
// "numbers": each line's index, as plandl.org shows them to readers learning the language.
// The element gets `plandlView` (view-state.ts): its whole view as JSON, a way to show a view, for links to it, and a
// way to walk in at a spot.

/** The buildings a plot spec's sockets take, by hash: their text, and where they were found (for messages). */
export type PlacedPlans = Record<string, FoundPlan>;

export interface ViewerOptions {
  /** The plan's JSON, as text; else the element's data-source. */
  source?: string;
  /** The buildings a plot spec's spots take, by hash; else the element's data-placed (JSON). */
  placed?: PlacedPlans;
  /** A view to open on (view-state.ts, or parseViewQuery in "@plandl/viewer/link"); else the drawing. */
  state?: Partial<PlanViewState>;
  /** Which controls show (controls-template.ts): all of them unless set to false. */
  controls?: ControlsChoice;
  /** How the grid's lines are labelled: "dimensions" (distances between them, the default) or "numbers". */
  gridLabels?: GridLabels;
  /** Names the plan, so that its north is remembered for it on this site; without one, north is not remembered. */
  planKey?: string;
  /** The drawing's description for screen readers. "PlanDL floor plan" unless given. */
  alt?: string;
  /** Whether the drawing and the model offer full screen; true unless false (a frame that refuses it). */
  fullscreen?: boolean;
  /** Where the page's viewers remember the reader's choices: localStorage unless given (storage.ts). Page-wide. */
  storage?: ViewerStorage | "memory";
  /** Where the 3D view comes from: an import() of "@plandl/3d/viewer", or plandl-3d.js's address. Page-wide. */
  three?: ThreeSource;
  /**
   * Called with the view, once the reader stops changing it for a moment (turning, walking, the Sun panel, a toggle),
   * and only when it differs from the last one told. An MCP app tells the model what the user sees from here.
   */
  onViewChange?: (state: PlanViewState) => void;
}

/** A mounted viewer: its view, and a way to show another view or another plan. */
export interface ViewerHandle extends PlanViewHandle {
  /** The element the viewer is in. */
  readonly element: HTMLElement;
  /** Shows another plan (and the plans it places) in the same viewer, keeping the view where it can. */
  setSource(source: string, placed?: PlacedPlans): void;
  /**
   * Changes the plan shown by a JSON Merge Patch (RFC 7386: the part of the plan that changes, null to delete) and shows
   * the changed plan; the result says what changed, object by object. When the plan or the patch is not JSON, the plan
   * stays as it is and the result has no source.
   */
  applyPatch(patch: string): { source?: string; changes: PlanChange[]; diagnostics: Diagnostic[] };
  /** Takes the viewer off the element and out of the page's shared toggles, and lets the 3D view go. */
  destroy(): void;
}

/** How long the view must stay still before onViewChange hears of it, ms. */
const QUIET_MS = 900;

interface Mounted {
  element: HTMLElement;
  controls: PlanControls;
  stage?: PlanStage;
  orientation: { rotate: number; mirror: boolean };
  options: ViewerOptions;
  render(): void;
}

// The page's viewers, and the choices they share.
const mounted = new Set<Mounted>();
let page: { grid: boolean; labels: boolean; clearances: boolean; units: Units } | undefined;
let pageIndex = 0;

function shared(): NonNullable<typeof page> {
  if (!page) {
    page = { grid: gridPreference(), labels: true, clearances: false, units: unitsPreference() };
    onUnitsChange((chosen) => {
      page!.units = chosen;
      renderAll();
    });
  }
  return page;
}

function renderAll(): void {
  const { grid, labels, clearances, units } = shared();
  for (const viewer of mounted) {
    viewer.controls.grid.checked = grid;
    viewer.controls.labels.checked = labels;
    viewer.controls.clearances.checked = clearances;
    showUnits(viewer.controls.units, units);
    viewer.render();
  }
}

/** The canvas and the controls in an element: plandl.org's figure markup, or built here. */
function parts(element: HTMLElement, options: ViewerOptions): { controls: PlanControls; canvas: HTMLElement } | undefined {
  element.classList.add("plandl-view");
  let canvas = element.querySelector<HTMLElement>(".plandl-view-canvas");
  if (!canvas) {
    canvas = document.createElement("div");
    canvas.className = "plandl-view-canvas";
    element.prepend(canvas);
  }
  // Built here, also in place of a copy that a page written for an older viewer carries, without the four views.
  const carried = element.querySelector<HTMLElement>(".plandl-controls");
  if (carried && !carried.querySelector(".plandl-mode-walk")) (carried.closest(".plandl-view-caption") ?? carried).remove();
  if (!element.querySelector(".plandl-controls")) {
    const caption = document.createElement(element.tagName === "FIGURE" ? "figcaption" : "div");
    caption.className = "plandl-view-caption";
    caption.append(createControls(options.controls, (options.gridLabels ?? element.dataset.gridLabels) === "numbers" ? "numbers" : "dimensions"));
    canvas.after(caption);
  }
  const controls = planControls(element);
  return controls ? { controls, canvas } : undefined;
}

/** Shows a PlanDL plan in `element`, with its controls; see ViewerOptions. */
export function mountViewer(element: HTMLElement, options: ViewerOptions = {}): ViewerHandle {
  if (options.storage) useStorage(options.storage);
  if (options.three) setThreeSource(options.three);
  if (options.source !== undefined) element.dataset.source = options.source;
  if (options.placed) element.dataset.placed = JSON.stringify(options.placed);
  if (options.gridLabels) element.dataset.gridLabels = options.gridLabels;
  const found = parts(element, options);
  if (!found) throw new Error("mountViewer: the element's controls are incomplete");
  const { controls } = found;
  const index = pageIndex++;
  const view = shared();
  const orientation = { rotate: 0, mirror: false };
  const viewer: Mounted = { element, controls, orientation, options, render: () => render() };
  viewer.stage = figureStage(element, controls, () => render(), options.planKey ?? (element.dataset.plan || undefined), options.fullscreen);
  const stage = viewer.stage;
  // The options the reader picked, or undefined for the plan's defaults; and the plan as last drawn, for the menu.
  let wanted: string[] | undefined;
  let shown: { document: PlanDocument; plan: ResolvedPlan } | undefined;
  const optionsMenu = connectOptionsMenu(controls, () => shown?.plan, (option) => {
    if (!shown?.plan.options) return;
    wanted = toggledSelection(shown.document, shown.plan.options.picked, option);
    render();
  });

  function render(): void {
    const canvas = element.querySelector<HTMLElement>(".plandl-view-canvas");
    if (!canvas) return;
    const { rotate, mirror } = orientation;
    const written = element.dataset.source ?? "";
    let source: string;
    try {
      // A plan with errors cannot be turned: it is drawn as written, with its errors.
      source = rotate !== 0 || mirror ? (orientPlan(written, rotate / 90, mirror) ?? written) : written;
    } catch (error) {
      // A plot spec, whose sockets take buildings, cannot be turned as a whole.
      const message = document.createElement("p");
      message.className = "plandl-view-error";
      message.textContent = error instanceof Error ? error.message : String(error);
      canvas.replaceChildren(message);
      return;
    }
    showTurnedSource(element, source, source !== written);
    const editorLink = controls.editorLink;
    if (editorLink) {
      editorLink.dataset.title ??= editorLink.title;
      editorLink.title =
        rotate !== 0 || mirror ? "Opens the plan as written, not rotated or mirrored, in the plandl.com editor, in a new tab" : editorLink.dataset.title;
    }
    const parsed = parsePlan(source);
    // A plan with options is drawn, and checked, as the reader picked them, or as it picks them by default.
    const selection = selectionFor(parsed.document, wanted);
    const plan = resolvePlan(parsed.document, parsed.diagnostics, { ...placedFinder(element), ...(selection ? { selection } : {}) });
    shown = { document: parsed.document, plan };
    optionsMenu.sync();
    const errors = plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
    if (errors.length > 0) {
      const message = document.createElement("p");
      message.className = "plandl-view-error";
      message.textContent = errors.map(diagnosticText).join("\n");
      if (stage) stage.showError(message);
      else canvas.replaceChildren(message);
      return;
    }
    const { storeySelect, storeyLabel } = controls;
    const storey = storeySelect && storeyLabel ? syncStoreyPicker(storeySelect, storeyLabel, plan, stage?.threeD) : undefined;
    const { grid, labels, clearances, units } = shared();
    (stage?.drawing ?? canvas).innerHTML = renderSvg(plan, {
      grid,
      gridLabels: element.dataset.gridLabels === "numbers" ? "numbers" : "dimensions",
      clearances,
      labels,
      storey,
      keepGridSpace: true,
      units,
      ...stage?.svgOptions(plan)
    });
    stage?.show(plan, storey);
    // Several plans share a page: give each SVG title a unique id and the element's description.
    const svg = (stage?.drawing ?? canvas).querySelector("svg");
    const title = svg?.querySelector("title");
    if (svg && title) {
      title.id = `plandl-view-title-${index}`;
      title.textContent = options.alt ?? (element.dataset.alt || "PlanDL floor plan");
      svg.setAttribute("aria-labelledby", title.id);
    }
  }

  // The page's shared toggles.
  controls.grid.checked = view.grid;
  controls.labels.checked = view.labels;
  controls.clearances.checked = view.clearances;
  controls.grid.addEventListener("change", () => {
    shared().grid = controls.grid.checked;
    setGridPreference(controls.grid.checked);
    renderAll();
  });
  controls.clearances.addEventListener("change", () => {
    shared().clearances = controls.clearances.checked;
    renderAll();
  });
  controls.labels.addEventListener("change", () => {
    shared().labels = controls.labels.checked;
    renderAll();
  });
  connectUnitsButtons(controls.units);
  connectSourcePanel(controls.source);
  controls.storeySelect?.addEventListener("change", () => render());
  const { rotate: rotateButton, mirror: mirrorButton } = controls;
  const rotateTitle = (): void => {
    if (rotateButton) rotateButton.title = orientation.rotate === 0 ? "Rotate 90° clockwise" : `Turned ${orientation.rotate}° clockwise; rotate another 90°`;
  };
  rotateButton?.addEventListener("click", () => {
    orientation.rotate = (orientation.rotate + 90) % 360;
    rotateTitle();
    render();
  });
  mirrorButton?.addEventListener("click", () => {
    orientation.mirror = !orientation.mirror;
    mirrorButton.setAttribute("aria-pressed", String(orientation.mirror));
    render();
  });

  function state(): PlanViewState {
    const { grid, labels, clearances, units } = shared();
    const current: PlanViewState = { mode: "2d", rotate: orientation.rotate, mirror: orientation.mirror, grid, labels, clearances, units };
    const picked = shown?.plan.options?.picked;
    if (picked && !isDefaultSelection(shown!.document, picked)) current.options = picked;
    if (!stage) return current;
    const { mode, look, sun, model } = stage.view();
    current.mode = mode;
    const storey = controls.storeySelect && controls.storeyLabel && !controls.storeyLabel.hidden ? controls.storeySelect.value : "";
    if (storey) current.storey = storey;
    if (look) current.look = look;
    if (sun) current.sun = sun;
    if (model?.camera) current.camera = model.camera;
    if (model?.walk) current.walk = model.walk;
    if (model?.doors) current.doors = model.doors;
    return current;
  }

  async function apply(next: Partial<PlanViewState>): Promise<void> {
    if (next.rotate !== undefined) {
      orientation.rotate = (((Math.round(next.rotate / 90) * 90) % 360) + 360) % 360;
      rotateTitle();
    }
    if (next.mirror !== undefined) {
      orientation.mirror = next.mirror;
      mirrorButton?.setAttribute("aria-pressed", String(orientation.mirror));
    }
    // Page-wide, as when the reader sets them, but not remembered for the site.
    const choices = shared();
    if (next.grid !== undefined) choices.grid = next.grid;
    if (next.labels !== undefined) choices.labels = next.labels;
    if (next.clearances !== undefined) choices.clearances = next.clearances;
    if (next.units !== undefined) choices.units = next.units;
    if (next.storey !== undefined && controls.storeySelect) controls.storeySelect.value = next.storey;
    if (next.options !== undefined) wanted = next.options;
    renderAll();
    if (!stage) return;
    const model = {
      ...(next.camera ? { camera: next.camera } : {}),
      ...(next.walk ? { walk: next.walk } : {}),
      ...(next.doors ? { doors: next.doors } : {})
    };
    await stage.applyView({
      ...(next.mode ? { mode: next.mode } : {}),
      // An older link's Roof stands for the look: roofs on is Outside, off is from the top.
      ...(next.look ? { look: next.look } : next.roof !== undefined ? { look: next.roof ? "outside" : "top" } : {}),
      ...("sun" in next ? { sun: next.sun } : {}),
      ...(Object.keys(model).length > 0 ? { model } : {})
    });
  }

  // Telling the host what the reader sees, once they stop.
  let told = "";
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const listened = ["pointerup", "keyup", "wheel", "click", "change", "input", "touchend"];
  const changed = (): void => {
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      const now = state();
      const text = JSON.stringify(now);
      if (text === told) return;
      told = text;
      options.onViewChange?.(now);
    }, QUIET_MS);
  };
  if (options.onViewChange) for (const type of listened) element.addEventListener(type, changed, { passive: true });

  const handle: ViewerHandle = {
    element,
    state,
    async apply(next) {
      await apply(next);
      if (options.onViewChange) changed();
    },
    async walkIn(spot) {
      // Degrees, as in a walk view; the stage's spot, as the drawing's press makes it, has radians.
      await stage?.walkIn({ ...spot, heading: (spot.heading * Math.PI) / 180 });
      if (options.onViewChange) changed();
    },
    setSource(source, placed) {
      element.dataset.source = source;
      if (placed) element.dataset.placed = JSON.stringify(placed);
      else delete element.dataset.placed;
      render();
      if (options.onViewChange) changed();
    },
    applyPatch(patch) {
      const result = applyPatch(element.dataset.source ?? "", patch);
      if (result.source !== undefined) handle.setSource(result.source, element.dataset.placed ? JSON.parse(element.dataset.placed) as PlacedPlans : undefined);
      return result;
    },
    destroy() {
      clearTimeout(quiet);
      for (const type of listened) element.removeEventListener(type, changed);
      mounted.delete(viewer);
      stage?.dispose();
      element.replaceChildren();
      delete (element as HTMLElement & { plandlView?: PlanViewHandle }).plandlView;
    }
  };
  (element as HTMLElement & { plandlView?: PlanViewHandle }).plandlView = handle;
  mounted.add(viewer);
  render();
  if (options.state) {
    void handle.apply(options.state);
  } else if (options.onViewChange) {
    told = JSON.stringify(state());
  }
  return handle;
}

/** The buildings a plot's sockets take, from the element's data-placed ({ hash: { source, origin } }). */
function placedFinder(element: HTMLElement): ReturnType<typeof placementOptions> {
  if (!element.dataset.placed) return {};
  const placed = JSON.parse(element.dataset.placed) as PlacedPlans;
  const find: PlanFinder = (hash) => hash === undefined ? undefined : placed[hash] ?? { missing: "among the plans this page carries" };
  return placementOptions(find);
}

/** The tabs after a figure: a tutorial step's (plandl-step), or an example's Source panel (a <details> after the figure). */
function tabsAfter(element: HTMLElement): HTMLElement | undefined {
  const next = element.nextElementSibling;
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
function showTurnedSource(element: HTMLElement, source: string, turned: boolean): void {
  const tabs = tabsAfter(element);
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
