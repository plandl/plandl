// Whether the playground marks the warnings on the drawing, remembered between visits as the grid lines are
// (grid-preference.ts). They are marked unless the reader turned them off.
import { viewerStorage } from "./storage.js";

const STORAGE_KEY = "plandl-issues";

export function issuesPreference(): boolean {
  try {
    return viewerStorage().getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setIssuesPreference(marked: boolean): void {
  try {
    viewerStorage().setItem(STORAGE_KEY, marked ? "on" : "off");
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); the toggle still works for this page.
  }
}
