import { parseUnits } from "@plandl/core/internal";
import type { Units } from "@plandl/core/internal";
import { viewerStorage } from "./storage.js";

// Whether rendered plans show metric or U.S. units. Shared by the plan viewers and the playground, remembered between
// visits, and kept in step across bundles on one page (the front page has both) and across open tabs.

const STORAGE_KEY = "plandl-units";
const EVENT = "plandl-units-change";

export function unitsPreference(): Units {
  try {
    return parseUnits(viewerStorage().getItem(STORAGE_KEY)) ?? "metric";
  } catch {
    return "metric";
  }
}

/** Remembers the choice and tells every plan on the page, the other bundle's included, to redraw. */
export function setUnitsPreference(units: Units): void {
  try {
    viewerStorage().setItem(STORAGE_KEY, units);
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); the switch still works for this page.
  }
  window.dispatchEvent(new CustomEvent<Units>(EVENT, { detail: units }));
}

/** Calls back with the new units when they change on this page or in another tab. */
export function onUnitsChange(callback: (units: Units) => void): void {
  window.addEventListener(EVENT, (event) => callback((event as CustomEvent<Units>).detail));
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) callback(parseUnits(event.newValue) ?? "metric");
  });
}
