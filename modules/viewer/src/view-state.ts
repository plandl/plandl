import type { Units } from "@plandl/core/internal";
import type { CameraView, WalkView } from "@plandl/3d/viewer";

// The state of a plan viewer figure, as plain JSON: enough to open the plan again the way a reader left it, from a link
// (plandl.com/view keeps it in the address) or a script. viewer.js puts { state, apply } on each figure it renders as
// `plandlView`; the playground has none.

export type { CameraView, ModelPoint, WalkView } from "@plandl/3d/viewer";

/**
 * How the 3D model is seen from outside: "top", straight down with the roofs off, where 3D opens, or "outside", from
 * the front left and above with the roofs on. While walking, the one the reader goes back to.
 */
export type Look = "top" | "outside";

/** The Sun panel: the place, the day (1 to 365) and the clock time (minutes after midnight, the place's standard time), and north (degrees clockwise from the top of the drawing). */
export interface SunView {
  latitude: number;
  longitude: number;
  dayOfYear: number;
  minutes: number;
  north: number;
}

export interface PlanViewState {
  mode: "2d" | "3d";
  /** A quarter turn clockwise at a time (0, 90, 180 or 270), and left to right: the plan's JSON is turned (orientPlan). */
  rotate: number;
  mirror: boolean;
  /** The storey chosen, by name; absent for all of them or a plan without storeys. */
  storey?: string;
  /** In a plan with options, the options picked, by name; absent for the ones the plan picks by default. */
  options?: string[];
  grid: boolean;
  labels: boolean;
  clearances: boolean;
  units: Units;
  /**
   * In 3D: from the top ("3D" in the controls) or Outside, or while walking the one Esc goes back to. The look
   * decides the roofs: off from the top, on from Outside and while walking.
   */
  look?: Look;
  /**
   * From links made before the mode decided the roofs, when the model had a Roof switch: no longer written. Read only
   * when `look` is absent, as the look it stands for: roofs on is Outside, off is from the top.
   */
  roof?: boolean;
  /** Present while the Sun panel is open. */
  sun?: SunView;
  /** In 3D: the camera outside the model, or the walker inside it. */
  camera?: CameraView;
  walk?: WalkView;
  /**
   * In 3D: the doors the reader opened (true) or shut (false), by key ("<storey>:<x>:<y>", the middle of the door in
   * plan millimetres, as doorKey in @plandl/renderer-3d makes it); the others stand as the view has them.
   */
  doors?: Record<string, boolean>;
}

/** What viewer.js puts on a figure as `plandlView`. */
export interface PlanViewHandle {
  /** The figure's view now. */
  state(): PlanViewState;
  /**
   * Shows the figure as `state` says: what it leaves out stays as it is, except the Sun panel, which closes without
   * `sun`, and the camera and doors, which a state without them leaves alone. Resolves once the 3D model, if shown,
   * stands as asked. Grid and units are not remembered for the site, and the Sun panel's place and north not for the
   * plan: a link shows them without changing the reader's own choices.
   */
  apply(state: Partial<PlanViewState>): Promise<void>;
  /**
   * Walks in at a spot as a press on the drawing does: the model opens from the top and the camera flies down into a walk
   * there, facing `heading` (straight there with reduced motion); already walking, it flies over. As in a walk view,
   * `storey` is an index, lowest first, and `heading` is in degrees anticlockwise from the drawing's +X; on a site, `house` names the placed plan. For a page that picks the spot itself,
   * such as an editor handing its plan to the viewer. Resolves once the walk has begun.
   */
  walkIn(spot: { storey: number; x: number; y: number; heading: number; house?: string }): Promise<void>;
}
