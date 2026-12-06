import { resolvePlan } from "@plandl/core";
import { orientSource, parsePlan, placementOptions } from "@plandl/parser";
import type { FoundPlan, PlanFinder } from "@plandl/parser";
import { renderSvg } from "@plandl/renderer";
import { gridPreference, setGridPreference } from "./grid-preference.js";
import { figureStage } from "./stage.js";
import { syncStoreyPicker } from "./storey-picker.js";
import { connectUnitsSelect, onUnitsChange, unitsPreference } from "./units-preference.js";

// Renders every <figure class="plandl-view" data-source="..."> on the page in the browser,
// with "Grid lines", "Clearances" and "Labels" checkboxes and a Units select (metric or U.S.). Each stays in sync across
// the page; the grid and units choices are remembered, and the units are shared with the playground.
// "Rotate" (a quarter turn clockwise) and "Mirror" (left to right) turn a plan to suit a site; like the storey select of
// a plan with storeys, they apply to their own figure only. They turn the source (orientSource), not the picture, so the
// wall named _TOP is always the one drawn at the top. Under a tutorial step the Source tab shows the turned source too.
// An example with a "Source" button has no Rotate or Mirror: the button opens and closes the panel of Source, Inferred
// and Check tabs under its figure, which describe the plan as written.
// "Open in editor" (only on plans stored on plandl.com) always opens the plan as written; its title says so while turned.
// "3D" and "Sun" (stage.ts) show the plan as a 3D model and the sunlight on its floor, for each figure on its own.

const views = [...document.querySelectorAll<HTMLElement>(".plandl-view[data-source]")];
const toggles = views
  .map((view) => view.querySelector<HTMLInputElement>(".plandl-grid-toggle"))
  .filter((toggle): toggle is HTMLInputElement => toggle !== null);

const clearanceToggles = views
  .map((view) => view.querySelector<HTMLInputElement>(".plandl-clearance-toggle"))
  .filter((toggle): toggle is HTMLInputElement => toggle !== null);

let showGrid = gridPreference();
let showClearances = false;
// Room names and areas: on unless the reader turns them off; like Clearances, the choice applies to every plan on the page.
let showLabels = true;
const labelToggles = views
  .map((view) => view.querySelector<HTMLInputElement>(".plandl-label-toggle"))
  .filter((toggle): toggle is HTMLInputElement => toggle !== null);
const orientations = views.map(() => ({ rotate: 0, mirror: false }));
// Metric (m, m²) or U.S. (feet and inches, ft²) for the numbers in the drawings: remembered across the site.
let units = unitsPreference();
const unitsSelects = views
  .map((view) => view.querySelector<HTMLSelectElement>(".plandl-units-select"))
  .filter((select): select is HTMLSelectElement => select !== null);

const stages = views.map((view, index) => figureStage(view, () => render(view, index, showGrid)));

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
  const editorLink = view.querySelector<HTMLAnchorElement>(".plandl-editor-link");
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
  const select = view.querySelector<HTMLSelectElement>(".plandl-storey-select");
  const control = select?.closest<HTMLElement>(".plandl-storey-label");
  const storey = select && control ? syncStoreyPicker(select, control, plan) : undefined;
  (stage?.drawing ?? canvas).innerHTML = renderSvg(plan, { grid, clearances: showClearances, labels: showLabels, storey, keepGridSpace: true, units, ...stage?.svgOptions(plan) });
  stage?.show(plan, storey);
  // Several plans share a page: give each SVG title a unique id and the figure's description.
  const svg = canvas.querySelector("svg");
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

/**
 * While the plan is turned, the Source tab after its figure shows the turned source, and a note says the other tabs
 * still describe the plan as written.
 */
function showTurnedSource(view: HTMLElement, source: string, turned: boolean): void {
  const tabs = tabsAfter(view);
  if (!tabs) return;
  const buttons = [...tabs.querySelectorAll<HTMLElement>("[role=tab]")];
  const button = buttons.find((tab) => tab.textContent?.trim() === "Source");
  const panelId = button?.getAttribute("aria-controls");
  const code = panelId ? document.getElementById(panelId)?.querySelector<HTMLElement>("pre code") : undefined;
  if (code) {
    code.dataset.written ??= code.textContent ?? "";
    code.textContent = turned ? source : code.dataset.written;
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
function connectSourcePanel(view: HTMLElement): void {
  const button = view.querySelector<HTMLButtonElement>(".plandl-source-toggle");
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
  for (const toggle of toggles) toggle.checked = grid;
}

for (const toggle of toggles) {
  toggle.closest<HTMLElement>(".plandl-view-controls")?.removeAttribute("hidden");
  toggle.addEventListener("change", () => {
    setGridPreference(toggle.checked);
    renderAll(toggle.checked);
  });
}

for (const toggle of clearanceToggles) {
  toggle.addEventListener("change", () => {
    showClearances = toggle.checked;
    for (const other of clearanceToggles) other.checked = showClearances;
    renderAll(showGrid);
  });
}

for (const toggle of labelToggles) {
  toggle.addEventListener("change", () => {
    showLabels = toggle.checked;
    for (const other of labelToggles) other.checked = showLabels;
    renderAll(showGrid);
  });
}

for (const select of unitsSelects) connectUnitsSelect(select);
onUnitsChange((chosen) => {
  units = chosen;
  for (const select of unitsSelects) select.value = units;
  renderAll(showGrid);
});

views.forEach((view, index) => {
  connectSourcePanel(view);
  view.querySelector<HTMLSelectElement>(".plandl-storey-select")?.addEventListener("change", () => render(view, index, showGrid));
  const orientation = orientations[index]!;
  const rotateButton = view.querySelector<HTMLButtonElement>(".plandl-rotate");
  rotateButton?.addEventListener("click", () => {
    orientation.rotate = (orientation.rotate + 90) % 360;
    rotateButton.title = orientation.rotate === 0 ? "Rotate 90° clockwise" : `Turned ${orientation.rotate}° clockwise; rotate another 90°`;
    render(view, index, showGrid);
  });
  const mirrorButton = view.querySelector<HTMLButtonElement>(".plandl-mirror");
  mirrorButton?.addEventListener("click", () => {
    orientation.mirror = !orientation.mirror;
    mirrorButton.setAttribute("aria-pressed", String(orientation.mirror));
    render(view, index, showGrid);
  });
});

renderAll(showGrid);
