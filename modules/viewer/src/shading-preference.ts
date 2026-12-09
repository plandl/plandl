import { parseShading } from "@plandl/3d";
import type { Shading } from "@plandl/3d";
import { viewerStorage } from "./storage.js";

// Whether the 3D view adds ambient occlusion: Auto (the device decides), On or Off, from the ⋯ menu's Shading switch.
// Shared by the plan viewers and the playground, remembered between visits, and kept in step across bundles on one page
// (the front page has both) and across open tabs, as the units are (units-preference.ts). Auto is not stored: no entry
// means Auto, so a reader who never chose keeps following the device.

const STORAGE_KEY = "plandl-shading";
const EVENT = "plandl-shading-change";

export function shadingPreference(): Shading {
  try {
    return parseShading(viewerStorage().getItem(STORAGE_KEY)) ?? "auto";
  } catch {
    return "auto";
  }
}

/** Remembers the choice and tells every 3D view on the page, the other bundle's included. */
export function setShadingPreference(shading: Shading): void {
  try {
    if (shading === "auto") viewerStorage().removeItem(STORAGE_KEY);
    else viewerStorage().setItem(STORAGE_KEY, shading);
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); the switch still works for this page.
  }
  window.dispatchEvent(new CustomEvent<Shading>(EVENT, { detail: shading }));
}

/** Calls back with the new shading when it changes on this page or in another tab. */
export function onShadingChange(callback: (shading: Shading) => void): void {
  window.addEventListener(EVENT, (event) => callback((event as CustomEvent<Shading>).detail));
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY || event.key === null) callback(parseShading(event.newValue) ?? "auto");
  });
}
