import { parseWalking } from "@plandl/3d";
import type { Walking } from "@plandl/3d";
import { viewerStorage } from "./storage.js";

// How the 3D view's Walk mode meets walls and furniture: Free (the default), through furniture, inner walls and shut
// doors, with only the house's outer walls, windows, railings and a plot's fence in the way; or Solid, stopped by them
// all. From the ⋯ menu's Walking switch, shared by the plan viewers and the playground, remembered between visits, and
// kept in step across bundles on one page and across open tabs, as the shading is (shading-preference.ts). Free is not
// stored: no entry means Free.

const STORAGE_KEY = "plandl-walking";
const EVENT = "plandl-walking-change";

export function walkingPreference(): Walking {
  try {
    return parseWalking(viewerStorage().getItem(STORAGE_KEY)) ?? "free";
  } catch {
    return "free";
  }
}

/** Remembers the choice and tells every 3D view on the page, the other bundle's included. */
export function setWalkingPreference(walking: Walking): void {
  try {
    if (walking === "free") viewerStorage().removeItem(STORAGE_KEY);
    else viewerStorage().setItem(STORAGE_KEY, walking);
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); the switch still works for this page.
  }
  window.dispatchEvent(new CustomEvent<Walking>(EVENT, { detail: walking }));
}

/** Calls back with the new way of walking when it changes on this page or in another tab. */
export function onWalkingChange(callback: (walking: Walking) => void): void {
  window.addEventListener(EVENT, (event) => callback((event as CustomEvent<Walking>).detail));
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY || event.key === null) callback(parseWalking(event.newValue) ?? "free");
  });
}
