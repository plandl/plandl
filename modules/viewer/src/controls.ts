import { parseUnits } from "@plandl/core/internal";
import type { Units } from "@plandl/core/internal";
import { deviceWantsOcclusion, parseShading, parseWalking } from "@plandl/3d";
import type { Shading, Walking } from "@plandl/3d";
import { setShadingPreference, shadingPreference } from "./shading-preference.js";
import { setWalkingPreference, walkingPreference } from "./walking-preference.js";
import { setUnitsPreference, unitsPreference } from "./units-preference.js";

// The controls under a plan (controls-template.ts builds them), shared by the plan viewers and the playground.
// One line: 2D / 3D and Sun, always shown by name; the Storey select (2D; in 3D, Top's ▾ in stage.ts); the Grid, Labels and Clearances toggles as icons;
// Source on the examples; and a ⋯ menu with what is seldom needed: Rotate, Mirror, m / ft, Shading (Auto / On / Off,
// 3D only), Walking (Free / Solid, 3D only) and Open in editor. stage.ts drives the 2D / 3D switch, Sun, Shading and
// Walking; the hosts drive the rest. The roofs
// of the 3D model follow its mode (stage.ts), so there is no Roof control; an older markup's Roof checkbox is ignored.

export interface PlanControls {
  /** The whole block: its data-mode is "2d" or "3d", and the CSS shows the controls of that mode. */
  root: HTMLElement;
  /** The line of controls; the Sun panel opens under it. */
  viewBar: HTMLElement;
  /** The ⋯ menu. */
  more: HTMLDetailsElement;
  mode2d: HTMLButtonElement;
  mode3d: HTMLButtonElement;
  storeySelect?: HTMLSelectElement;
  storeyLabel?: HTMLElement;
  rotate?: HTMLButtonElement;
  mirror?: HTMLButtonElement;
  sun: HTMLButtonElement;
  grid: HTMLInputElement;
  clearances: HTMLInputElement;
  labels: HTMLInputElement;
  /** Marks the warnings on the drawing; only in the playground. */
  issues?: HTMLInputElement;
  units: HTMLButtonElement[];
  /** The Auto / On / Off switch for the 3D view's ambient occlusion; empty in an older markup. */
  shading: HTMLButtonElement[];
  /** The Free / Solid switch for walking in 3D; empty in an older markup. */
  walking: HTMLButtonElement[];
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
  const more = find<HTMLDetailsElement>(root, ".plandl-more");
  const mode2d = find<HTMLButtonElement>(root, ".plandl-mode-2d");
  const mode3d = find<HTMLButtonElement>(root, ".plandl-mode-3d");
  const sun = find<HTMLButtonElement>(root, ".plandl-sun-toggle");
  const grid = find<HTMLInputElement>(root, ".plandl-grid-toggle");
  const clearances = find<HTMLInputElement>(root, ".plandl-clearance-toggle");
  const labels = find<HTMLInputElement>(root, ".plandl-label-toggle");
  if (!viewBar || !more || !mode2d || !mode3d || !sun || !grid || !clearances || !labels) return undefined;
  const storeySelect = find<HTMLSelectElement>(root, ".plandl-storey-select");
  root.hidden = false;
  connectMenu(more);
  const source = find<HTMLButtonElement>(root, ".plandl-source-toggle");
  // On a phone the Source button folds into the menu: its item there presses the button.
  find<HTMLButtonElement>(root, ".plandl-source-item")?.addEventListener("click", () => {
    more.open = false;
    source?.click();
  });
  return {
    root,
    viewBar,
    more,
    mode2d,
    mode3d,
    storeySelect,
    storeyLabel: storeySelect?.closest<HTMLElement>(".plandl-storey-label") ?? undefined,
    rotate: find<HTMLButtonElement>(root, ".plandl-rotate"),
    mirror: find<HTMLButtonElement>(root, ".plandl-mirror"),
    sun,
    grid,
    clearances,
    labels,
    issues: find<HTMLInputElement>(root, ".plandl-issues-toggle"),
    units: [...root.querySelectorAll<HTMLButtonElement>(".plandl-units [data-units]")],
    shading: [...root.querySelectorAll<HTMLButtonElement>(".plandl-shading [data-shading]")],
    walking: [...root.querySelectorAll<HTMLButtonElement>(".plandl-walking [data-walking]")],
    source,
    editorLink: find<HTMLAnchorElement>(root, ".plandl-editor-link")
  };
}

/** The ⋯ menu closes on Escape, on a click outside it, and after following its link. */
function connectMenu(more: HTMLDetailsElement): void {
  document.addEventListener("pointerdown", (event) => {
    if (more.open && event.target instanceof Node && !more.contains(event.target)) more.open = false;
  });
  more.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !more.open) return;
    more.open = false;
    more.querySelector<HTMLElement>("summary")?.focus();
  });
  more.querySelector(".plandl-editor-link")?.addEventListener("click", () => (more.open = false));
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

/** Shows `shading` as the pressed button of an Auto / On / Off switch. */
export function showShading(buttons: HTMLButtonElement[], shading: Shading): void {
  for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.shading === shading));
}

/**
 * Sets a Shading switch to the remembered choice and connects it: choosing remembers it and tells every 3D view. Auto's
 * title says what it means on this device.
 */
export function connectShadingButtons(buttons: HTMLButtonElement[]): void {
  showShading(buttons, shadingPreference());
  for (const button of buttons) {
    if (button.dataset.shading === "auto") {
      button.title = `Auto: ${deviceWantsOcclusion() ? "on here, a wide screen with a mouse" : "off here, a phone or a tablet"}; remembered on this site`;
    }
    button.addEventListener("click", () => setShadingPreference(parseShading(button.dataset.shading) ?? "auto"));
  }
}

/** Shows `walking` as the pressed button of a Free / Solid switch. */
export function showWalking(buttons: HTMLButtonElement[], walking: Walking): void {
  for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.walking === walking));
}

/** Sets a Walking switch to the remembered choice and connects it: choosing remembers it and tells every 3D view. */
export function connectWalkingButtons(buttons: HTMLButtonElement[]): void {
  showWalking(buttons, walkingPreference());
  for (const button of buttons) {
    button.addEventListener("click", () => setWalkingPreference(parseWalking(button.dataset.walking) ?? "free"));
  }
}
