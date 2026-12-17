// @plandl/viewer: a PlanDL floor plan in a page, as plandl.org and plandl.com show it. The 2D drawing and the 3D model
// (three.js, loaded the first time 3D is turned on), walking through it, the sun on its floor, storeys, rotate and
// mirror, metric or U.S. units, and full screen. No framework: mountViewer(element, options), or the <plandl-viewer>
// element from "@plandl/viewer/element". Styles: "@plandl/viewer/style.css". Links to a view: "@plandl/viewer/link".
// The person who walks in from the drawing, for a page that draws its own: "@plandl/viewer/walker".
import { mountViewer as mount } from "./mount.js";
import type { ViewerHandle, ViewerOptions } from "./mount.js";
import type { Viewer3DModule } from "./stage.js";

export type { PlacedPlans, ViewerHandle, ViewerOptions } from "./mount.js";
export type { ControlsChoice } from "./controls-template.js";
export type { ThreeSource, Viewer3DModule } from "./stage.js";
export type { ViewerStorage } from "./storage.js";
export type { CameraView, Look, ModelPoint, PlanViewHandle, PlanViewState, SunView, WalkView } from "./view-state.js";
export { WALK_CURSOR, WALK_HALF_VIEW, WALK_HINT, WALK_TURN_CURSOR, WALK_TURN_DISTANCE, walkerFigure, walkTurns } from "./walker.js";
export type { WalkerFigure } from "./walker.js";
export { memoryStorage } from "./storage.js";
export { LINK_DEFAULTS, parseViewHash, parseViewLink, parseViewQuery, viewHash, viewLink, viewQuery } from "./link.js";

/**
 * Shows a PlanDL plan in `element`, with its controls. The 3D view is imported from "@plandl/3d/viewer" the first
 * time it is turned on (a bundler splits it, with three.js, into a chunk of its own), unless `three` says otherwise.
 */
export function mountViewer(element: HTMLElement, options: ViewerOptions = {}): ViewerHandle {
  return mount(element, { three: () => import("@plandl/3d/viewer") as Promise<Viewer3DModule>, ...options });
}
