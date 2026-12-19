import { parseUnits } from "@plandl/core/internal";
import type { Units } from "@plandl/core/internal";
import { deviceWantsOcclusion, parseShading, parseWalking } from "@plandl/3d";
import type { Shading, Walking } from "@plandl/3d";
import { setShadingPreference, shadingPreference } from "./shading-preference.js";
import { setWalkingPreference, walkingPreference } from "./walking-preference.js";
import { placeMenu } from "./menu.js";
import { setUnitsPreference, unitsPreference } from "./units-preference.js";

// The controls under a plan (controls-template.ts builds them), shared by the plan viewers and the playground. stage.ts
// drives the views, Sun, Storey's menu, Zoom, Shading, Walking and full screen; the hosts drive the rest.

export interface PlanControls {
  /** The whole block: its data-mode is "2d" or "3d", and its data-layout "line", "rows" or "rail" (stage.ts). */
  root: HTMLElement;
  /** The bar; the Sun strip opens under it, or over it in full screen. */
  viewBar: HTMLElement;
  /** The right half of the bar's end, where full screen goes last. */
  tools: HTMLElement;
  /** The More menu. */
  more: HTMLDetailsElement;
  mode2d: HTMLButtonElement;
  mode3d: HTMLButtonElement;
  outside: HTMLButtonElement;
  walk: HTMLButtonElement;
  /** Opens the menu of storeys, its name the one shown. */
  storey: HTMLButtonElement;
  storeyMenu: HTMLElement;
  /** Opens the menu of the plan's options; shown only for a plan with options (option-picker.ts). */
  options?: HTMLButtonElement;
  optionsMenu?: HTMLElement;
  /** The choice of storey, which the menu sets; never shown itself. */
  storeySelect?: HTMLSelectElement;
  /** Hidden where there is no storey to choose (storey-picker.ts). */
  storeyLabel?: HTMLElement;
  /** Zoom in More, for a touch screen: "in" and "out". */
  zoom: HTMLButtonElement[];
  rotate?: HTMLButtonElement;
  mirror?: HTMLButtonElement;
  sun: HTMLButtonElement;
  grid: HTMLInputElement;
  clearances: HTMLInputElement;
  labels: HTMLInputElement;
  /** Marks the warnings on the drawing; only in the playground. */
  issues?: HTMLInputElement;
  units: HTMLButtonElement[];
  /** The Auto / On / Off switch for the 3D view's ambient occlusion. */
  shading: HTMLButtonElement[];
  /** The Free / Solid switch for walking in 3D. */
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
  const tools = find<HTMLElement>(root, ".plandl-tools");
  const more = find<HTMLDetailsElement>(root, ".plandl-more");
  const mode2d = find<HTMLButtonElement>(root, ".plandl-mode-2d");
  const mode3d = find<HTMLButtonElement>(root, ".plandl-mode-3d");
  const outside = find<HTMLButtonElement>(root, ".plandl-mode-outside");
  const walk = find<HTMLButtonElement>(root, ".plandl-mode-walk");
  const sun = find<HTMLButtonElement>(root, ".plandl-sun-toggle");
  const storey = find<HTMLButtonElement>(root, ".plandl-storey-button");
  const storeyMenu = find<HTMLElement>(root, ".plandl-storey-menu");
  const grid = find<HTMLInputElement>(root, ".plandl-grid-toggle");
  const clearances = find<HTMLInputElement>(root, ".plandl-clearance-toggle");
  const labels = find<HTMLInputElement>(root, ".plandl-label-toggle");
  if (!viewBar || !tools || !more || !mode2d || !mode3d || !outside || !walk || !sun || !storey || !storeyMenu || !grid || !clearances || !labels) return undefined;
  const storeySelect = find<HTMLSelectElement>(root, ".plandl-storey-select");
  root.hidden = false;
  connectMore(more, viewBar);
  return {
    root,
    viewBar,
    tools,
    more,
    mode2d,
    mode3d,
    outside,
    walk,
    storey,
    storeyMenu,
    options: find<HTMLButtonElement>(root, ".plandl-options-button"),
    optionsMenu: find<HTMLElement>(root, ".plandl-options-menu"),
    zoom: [...root.querySelectorAll<HTMLButtonElement>("[data-zoom]")],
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
    source: find<HTMLButtonElement>(root, ".plandl-source-toggle"),
    editorLink: find<HTMLAnchorElement>(root, ".plandl-editor-link")
  };
}

/** More opens where there is room for it (menu.ts), and closes on Escape, on a press outside it, and after its link. */
function connectMore(more: HTMLDetailsElement, bar: HTMLElement): void {
  const menu = more.querySelector<HTMLElement>(".plandl-more-menu");
  const summary = more.querySelector<HTMLElement>("summary");
  // Unseen until it is in its place: "toggle" comes after the menu shows.
  if (menu) menu.style.visibility = "hidden";
  more.addEventListener("toggle", () => {
    if (!menu || !summary) return;
    if (more.open) placeMenu(menu, summary, bar, true);
    menu.style.visibility = more.open ? "" : "hidden";
  });
  document.addEventListener("pointerdown", (event) => {
    if (more.open && event.target instanceof Node && !more.contains(event.target)) more.open = false;
  });
  more.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !more.open) return;
    event.preventDefault();
    more.open = false;
    summary?.focus();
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
