import type { ResolvedPlan } from "@plandl/core/internal";
import type { WalkWorld } from "@plandl/3d";
import { nearestPanel, sheetHeading, siteGround, sheetToPlan } from "./drawing-point.js";
import type { PlanPoint, SheetFrame } from "./drawing-point.js";
import { WALK_CURSOR, WALK_TURN_CURSOR, walkTurns, walkerFigure } from "./walker.js";

// Walking in from the 2D drawing (stage.ts), with a mouse, a pen or a finger alike. A press on the drawing moves it
// (pan-zoom.ts) and never walks in by itself: Walk, in the line of controls, arms walking in first (arm). Then a press on
// a floor someone could stand on, a room's, a terrace's, a plot's lawn and walkways, a site's open ground, the ground
// round a house with no plot (out to WalkWorld's yard), or a stair's step (WalkWorld.standAt), puts a person there, seen
// from above (walker.ts), facing the way that is clear the furthest, or up the stair (WalkWorld.viewFrom). Dragging turns
// them to face the pointer, and letting go walks in there in 3D, facing that way. A press anywhere else, a wall,
// furniture or off the plot, still moves the drawing and leaves Walk armed. Walk again, Esc, or 3D disarms it, and it
// lasts for one walk. While armed the pointer is a small person over such a floor and the drawing's open hand elsewhere.

const SVG_NS = "http://www.w3.org/2000/svg";

/** Where to walk in: a plan point on a storey (index, lowest first), facing `heading`, in a site's house if any. */
export interface WalkSpot {
  x: number;
  y: number;
  storey: number;
  heading: number;
  /** On a site, the placed plan the point is in (its PLAN line's NAME). */
  house?: string;
  /** On a site, its open ground (drawing-point.ts siteGround), where the model has no floor to find. */
  ground?: PlanPoint[];
}

export interface WalkPressHost {
  /** The plan drawn, or undefined while there is none (or it has errors). */
  plan(): ResolvedPlan | undefined;
  /** What can be stood on in it, built when first asked for. */
  world(): WalkWorld | undefined;
  /** The drawing's frame (drawing-point.ts), from its grid or from the same drawing with the grid on. */
  frame(svg: SVGSVGElement): SheetFrame | undefined;
  /** Whether presses count now: only while the drawing is shown. */
  enabled(): boolean;
  /** The reader let go: walk in there. */
  walk(spot: WalkSpot): void;
  /** Walk-in was armed or disarmed. */
  armed(on: boolean): void;
}

/** A press located on the drawing: the plan point, its storey's group, and the floor's height there. */
interface Located {
  point: PlanPoint;
  storey: number;
  floor: number;
  /** On a site, its open ground. */
  ground?: PlanPoint[];
  /** The group the storey is drawn in (or the SVG itself), whose transform the person shares. */
  group: SVGGraphicsElement;
  svg: SVGSVGElement;
  frame: SheetFrame;
}

interface Pressing {
  pointer: number;
  at: Located;
  /** Where the press was, CSS px. */
  start: { x: number; y: number };
  heading: number;
  /** Whether the pointer has moved far enough to turn the person. */
  turning: boolean;
  /** The person, over the drawing. */
  overlay: SVGSVGElement;
}

/** What the stage can ask of the presses on its drawing. */
export interface WalkPress {
  /** Whether a person is down, and the pointer turns them. */
  readonly pressing: boolean;
  /** Whether the next press on a floor puts the person down (Walk, in the controls). */
  readonly armed: boolean;
  /** Arms walk-in, or disarms it; the host hears of each change (WalkPressHost.armed). */
  arm(on: boolean): void;
}

/** Listens on `drawing` (the element holding the SVG) for presses that walk in, as described above. */
export function connectWalkPress(drawing: HTMLElement, host: WalkPressHost): WalkPress {
  let pressing: Pressing | undefined;
  let hover = 0;
  let armed = false;

  const arm = (on: boolean): void => {
    if (!on) {
      putAway();
      drawing.style.cursor = "";
    }
    if (armed === on) return;
    armed = on;
    host.armed(on);
  };

  const locate = (clientX: number, clientY: number): Located | undefined => {
    const plan = host.plan();
    const svg = drawing.querySelector<SVGSVGElement>(":scope > svg");
    if (!plan?.grid || !svg) return undefined;
    const frame = host.frame(svg);
    if (!frame) return undefined;
    const groups: SVGGraphicsElement[] = [...svg.querySelectorAll<SVGGElement>("g.plandl-storey")];
    if (groups.length === 0) groups.push(svg);
    const points = groups.map((group) => {
      const matrix = group.getScreenCTM();
      if (!matrix) return { x: NaN, y: NaN };
      return sheetToPlan(new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse()), frame);
    });
    const index = nearestPanel(points, plan.grid);
    const group = groups[index];
    const point = points[index];
    if (!group || !point || !Number.isFinite(point.x)) return undefined;
    const name = group.getAttribute("data-storey");
    const storey = name === null ? 0 : (plan.storeys ?? []).findIndex((candidate) => candidate.name === name);
    if (storey < 0) return undefined;
    const ground = (plan.plans?.length ?? 0) > 0 ? siteGround(plan.grid) : undefined;
    const floor = host.world()?.standAt(point.x, point.y, storey, ground);
    return floor === undefined ? undefined : { point, storey, floor, group, svg, frame, ...(ground ? { ground } : {}) };
  };

  /** The pointer, on the sheet of the person's group. */
  const onSheet = (at: Located, clientX: number, clientY: number): PlanPoint | undefined => {
    const matrix = at.group.getScreenCTM();
    return matrix ? new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse()) : undefined;
  };

  /** Puts the person down, facing the way that is clear the furthest. */
  const begin = (pointer: number, at: Located, start: { x: number; y: number }): void => {
    const heading = host.world()?.viewFrom(at.point.x, at.point.y, at.floor) ?? Math.PI / 2;
    const overlay = document.createElementNS(SVG_NS, "svg");
    overlay.setAttribute("class", "plandl-walk-figure");
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.cssText = "position:absolute;pointer-events:none;overflow:visible;";
    drawing.append(overlay);
    pressing = { pointer, at, start, heading, turning: false, overlay };
    drawPerson();
    try {
      drawing.setPointerCapture(pointer);
    } catch {
      // The pointer has gone already: pointerup or pointercancel ends this.
    }
  };

  /** Draws the person over the drawing: the same viewBox and place as the SVG, so they scale and sit with it. */
  const drawPerson = (): void => {
    if (!pressing) return;
    const { at, overlay, heading } = pressing;
    const box = at.svg.getBoundingClientRect();
    const own = drawing.getBoundingClientRect();
    overlay.style.left = `${box.left - own.left - drawing.clientLeft}px`;
    overlay.style.top = `${box.top - own.top - drawing.clientTop}px`;
    overlay.style.width = `${box.width}px`;
    overlay.style.height = `${box.height}px`;
    const viewBox = at.svg.getAttribute("viewBox");
    if (viewBox) overlay.setAttribute("viewBox", viewBox);
    const preserve = at.svg.getAttribute("preserveAspectRatio");
    if (preserve) overlay.setAttribute("preserveAspectRatio", preserve);
    const shift = at.group === at.svg ? "" : at.group.getAttribute("transform") ?? "";
    const figure = walkerFigure({ point: at.point, heading, frame: at.frame, scale: at.svg.getScreenCTM()?.a ?? 1, id: `plandl-walk-view-${pressing.pointer}` });
    overlay.innerHTML = `<g transform="${shift}">${figure}</g>`;
  };

  const putAway = (): void => {
    if (!pressing) return;
    const { pointer, overlay } = pressing;
    pressing = undefined;
    overlay.remove();
    if (drawing.hasPointerCapture(pointer)) drawing.releasePointerCapture(pointer);
  };

  drawing.addEventListener("pointerdown", (event) => {
    if (!armed || pressing || !event.isPrimary || event.button !== 0 || !host.enabled()) return;
    const at = locate(event.clientX, event.clientY);
    // Off the floors the press is the drawing's, to move it (pan-zoom.ts), and Walk stays armed.
    if (!at) return;
    // No text selection, and the focus stays where it is; pan-zoom.ts, which hears of it next, leaves it alone.
    event.preventDefault();
    begin(event.pointerId, at, { x: event.clientX, y: event.clientY });
  });

  drawing.addEventListener("pointermove", (event) => {
    if (pressing) {
      if (event.pointerId !== pressing.pointer) return;
      const { at, start } = pressing;
      const now = { x: event.clientX, y: event.clientY };
      if (!pressing.turning && !walkTurns(start, now)) return;
      const from = onSheet(at, start.x, start.y);
      const to = onSheet(at, now.x, now.y);
      const heading = from && to ? sheetHeading(from, to) : undefined;
      if (heading === undefined) return;
      pressing.turning = true;
      pressing.heading = heading;
      drawing.style.cursor = WALK_TURN_CURSOR;
      drawPerson();
      return;
    }
    // Armed, a mouse over the drawing: the pointer shows where a press would walk in, once a frame.
    if (!armed || event.pointerType !== "mouse" || event.buttons !== 0 || hover) return;
    const { clientX, clientY } = event;
    hover = requestAnimationFrame(() => {
      hover = 0;
      drawing.style.cursor = armed && !pressing && host.enabled() && locate(clientX, clientY) !== undefined ? WALK_CURSOR : "";
    });
  });

  drawing.addEventListener("pointerleave", () => {
    if (!pressing) drawing.style.cursor = "";
  });

  drawing.addEventListener("pointerup", (event) => {
    if (!pressing || event.pointerId !== pressing.pointer) return;
    const { at, heading } = pressing;
    arm(false);
    const house = host.world()?.planAt(at.point.x, at.point.y);
    host.walk({ x: at.point.x, y: at.point.y, storey: at.storey, heading, ...(house !== undefined ? { house } : {}), ...(at.ground ? { ground: at.ground } : {}) });
  });

  for (const gone of ["pointercancel", "lostpointercapture"] as const) {
    drawing.addEventListener(gone, (event) => {
      if (pressing && event.pointerId === pressing.pointer) putAway();
    });
  }

  // Once the person shows, the finger turns them rather than scrolling, and no menu or callout opens on a long press.
  drawing.addEventListener("touchmove", (event) => {
    if (pressing && event.cancelable) event.preventDefault();
  }, { passive: false });
  drawing.addEventListener("contextmenu", (event) => {
    if (pressing) event.preventDefault();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !armed || event.defaultPrevented) return;
    event.preventDefault();
    arm(false);
  });
  return {
    get pressing() {
      return pressing !== undefined;
    },
    get armed() {
      return armed;
    },
    arm
  };
}
