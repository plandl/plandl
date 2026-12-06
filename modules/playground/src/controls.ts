import { parseUnits } from "@plandl/core";
import type { Units } from "@plandl/core";
import { setUnitsPreference, unitsPreference } from "./units-preference.js";

// The controls under a plan (docs/layouts/_partials/plandl-controls.html), shared by the plan viewers and the playground.
// Two rows: the view bar (2D / 3D, Storey, Rotate and Mirror or Roof, Sun) for this plan, and the display strip
// (Source, Open in editor; Grid, Clearances, Labels, m / ft) for how drawings look. stage.ts drives the 2D / 3D switch,
// Roof and Sun; the hosts drive the rest.

export interface PlanControls {
  /** The whole block: its data-mode is "2d" or "3d", and the CSS shows the slot of that mode. */
  root: HTMLElement;
  viewBar: HTMLElement;
  displayBar: HTMLElement;
  mode2d: HTMLButtonElement;
  mode3d: HTMLButtonElement;
  storeySelect?: HTMLSelectElement;
  storeyLabel?: HTMLElement;
  rotate?: HTMLButtonElement;
  mirror?: HTMLButtonElement;
  roof: HTMLInputElement;
  sun: HTMLButtonElement;
  grid: HTMLInputElement;
  clearances: HTMLInputElement;
  labels: HTMLInputElement;
  units: HTMLButtonElement[];
  source?: HTMLButtonElement;
  editorLink?: HTMLAnchorElement;
}

function find<T extends Element>(root: HTMLElement, selector: string): T | undefined {
  return root.querySelector<T>(selector) ?? undefined;
}

/** The controls inside `container`, shown, or undefined when it has none (or an older markup). */
export function planControls(container: ParentNode | null | undefined): PlanControls | undefined {
  const root = container?.querySelector<HTMLElement>(".plandl-controls");
  if (!root) return undefined;
  const viewBar = find<HTMLElement>(root, ".plandl-view-bar");
  const displayBar = find<HTMLElement>(root, ".plandl-display-bar");
  const mode2d = find<HTMLButtonElement>(root, ".plandl-mode-2d");
  const mode3d = find<HTMLButtonElement>(root, ".plandl-mode-3d");
  const roof = find<HTMLInputElement>(root, ".plandl-roof-toggle");
  const sun = find<HTMLButtonElement>(root, ".plandl-sun-toggle");
  const grid = find<HTMLInputElement>(root, ".plandl-grid-toggle");
  const clearances = find<HTMLInputElement>(root, ".plandl-clearance-toggle");
  const labels = find<HTMLInputElement>(root, ".plandl-label-toggle");
  if (!viewBar || !displayBar || !mode2d || !mode3d || !roof || !sun || !grid || !clearances || !labels) return undefined;
  const storeySelect = find<HTMLSelectElement>(root, ".plandl-storey-select");
  root.hidden = false;
  return {
    root,
    viewBar,
    displayBar,
    mode2d,
    mode3d,
    storeySelect,
    storeyLabel: storeySelect?.closest<HTMLElement>(".plandl-storey-label") ?? undefined,
    rotate: find<HTMLButtonElement>(root, ".plandl-rotate"),
    mirror: find<HTMLButtonElement>(root, ".plandl-mirror"),
    roof,
    sun,
    grid,
    clearances,
    labels,
    units: [...root.querySelectorAll<HTMLButtonElement>(".plandl-units [data-units]")],
    source: find<HTMLButtonElement>(root, ".plandl-source-toggle"),
    editorLink: find<HTMLAnchorElement>(root, ".plandl-editor-link")
  };
}

/** Shows `units` as the pressed button of an m / ft switch. */
export function showUnits(buttons: HTMLButtonElement[], units: Units): void {
  for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.units === units));
}

/** Sets an m / ft switch to the remembered choice and connects it: choosing remembers and redraws every plan. */
export function connectUnitsButtons(buttons: HTMLButtonElement[]): void {
  showUnits(buttons, unitsPreference());
  for (const button of buttons) {
    button.addEventListener("click", () => setUnitsPreference(parseUnits(button.dataset.units ?? null) ?? "metric"));
  }
}
