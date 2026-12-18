import { parseViewQuery } from "./link.js";
import type { PlanViewState } from "./view-state.js";

// What a figure's data-view asks plandl-viewer.js (auto.ts) to open on: "outside", the 3D model from outside with its
// roofs, as plandl.org's roofs page has it, or a view link's query, as <plandl-viewer view="..."> takes it: "3d",
// "3d&roof", "2d&rot=90&ft", "3d&roof&sun=51.5,-0.13,06-21,15:00,0". Nothing for a figure without one.
// Grid, Labels, Clearances and units are one choice for every viewer on the page (mount.ts), so a figure's view sets
// them only where its query names them (grid=0, labels=0, clear=1, ft), and leaves the reader's choice alone otherwise.

/** The query words that set each of the page's shared toggles. */
const SHARED: [keyof PlanViewState, string][] = [["grid", "grid"], ["labels", "labels"], ["clearances", "clear"], ["units", "ft"]];

/** The view `data-view` names, or undefined when it names none. */
export function figureView(value: string | undefined): Partial<PlanViewState> | undefined {
  const text = value?.trim().replace(/^\?/, "");
  if (!text) return undefined;
  if (text === "outside") return { mode: "3d", look: "outside" };
  const named = new URLSearchParams(text);
  const view: Partial<PlanViewState> = parseViewQuery(text);
  for (const [key, word] of SHARED) if (!named.has(word)) delete view[key];
  return view;
}
