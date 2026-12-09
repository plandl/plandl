import type { ResolvedPlan } from "@plandl/core";
import type { WalkWorld } from "@plandl/renderer-3d";
import { figureTransform, nearestPanel, sheetHeading, siteGround, sheetToPlan } from "./drawing-point.js";
import type { PlanPoint, SheetFrame } from "./drawing-point.js";

// Walking in from the 2D drawing (stage.ts). A press on a floor someone could stand on, a room's, a terrace's, a
// plot's lawn and walkways, a site's open ground, the ground round a house with no plot (out to WalkWorld's yard), or
// a stair's step (WalkWorld.standAt), puts a small person there, seen from above, with a wedge showing which way they
// look: at first the way that is clear the furthest, or up the stair (WalkWorld.viewFrom). Dragging turns them to face
// the pointer. Letting go walks in there in 3D, facing that way. Esc, or a press the browser takes back, puts the person
// away. A press on a wall, on furniture, off the plot or the yard or on the compass does nothing here (the compass
// keeps its own drag).
// With a mouse or a pen the person shows at once, and over such a floor the pointer turns into a small person and the
// drawing's tooltip says what a press does (WALK_HINT; elsewhere it keeps its own title, showTip). Keys do nothing here.
// On a touch screen a finger on the drawing scrolls the page, so a touch alone cannot both scroll and turn a person.
// The way in there is the person button in the drawing's corner (stage.ts), shown on touch screens: it arms walk-in
// (arm), the drawing stops scrolling the page (touch-action: none) and the next touch on such a floor puts the person
// down at once, to drag and let go as with a mouse. A touch elsewhere, the button again, or Esc disarms it, and it lasts
// for one walk-in. Unarmed, a finger that rests still for LONG_PRESS ms puts the person down too: a swipe still scrolls
// the page and a tap does nothing. That depends on the browser letting the page hold still once the finger moves, which
// it may not (a touchmove it will not let us cancel): then the person is put away, and the button is the sure way.

/** How long a finger rests still before the person shows, ms, and how far it may wander meanwhile, CSS px. */
const LONG_PRESS = 400;
const TOUCH_SLOP = 10;
/** How far the pointer moves from the person, CSS px, before they turn to face it. */
const TURN_AFTER = 6;
/** Half the angle of the view wedge: about the walking camera's, radians. */
const HALF_VIEW = (35 * Math.PI) / 180;
const FIGURE_COLOUR = "#2f5fd0";
const SVG_NS = "http://www.w3.org/2000/svg";
/** The tooltip over a floor you can walk in on. */
export const WALK_HINT = "Click to walk in here; drag to face a way";

/** The pointer over a floor you can walk in on: a small person, standing on the point. */
const CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="${SVG_NS}" width="32" height="32" viewBox="0 0 24 24"><g fill="${FIGURE_COLOUR}" stroke="white" stroke-width="1.4" stroke-linejoin="round"><circle cx="12" cy="5" r="3.2"/><path d="M8 9.6h8l-1.2 6.4h-1.6l-.6 6.4h-1.2l-.6-6.4H9.2z"/></g></svg>`
)}") 16 29, crosshair`;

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
  armed?(on: boolean): void;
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
  /** The person, over the drawing. */
  overlay: SVGSVGElement;
}

/** What the stage can ask of the presses on its drawing: the zoom (pan-zoom.ts) needs the first two. */
export interface WalkPress {
  /** Whether a person is down, and the pointer turns them. */
  readonly pressing: boolean;
  /** Puts the person away, or stops waiting for a finger to rest: nothing walks in. */
  cancel(): void;
  /** Whether the next touch on a floor puts the person down at once (the corner's person button). */
  readonly armed: boolean;
  /** Arms walk-in, or disarms it; the host hears of each change (WalkPressHost.armed). */
  arm(on: boolean): void;
}

/** What a press does first: a touch waits for the finger to rest, unless walk-in is armed; anything else begins. */
export function pressStart(pointerType: string, armed: boolean): "begin" | "wait" {
  return pointerType === "touch" && !armed ? "wait" : "begin";
}

/**
 * Whether the device has a touch screen, so the person button shows: any pointer that is coarse (a finger), or any
 * touch points at all (a tablet with a trackpad reports a fine pointer, but a finger can still touch the drawing).
 */
export function touchCapable(coarsePointer: boolean, maxTouchPoints: number): boolean {
  return coarsePointer || maxTouchPoints > 0;
}

/** Listens on `drawing` (the element holding the SVG) for presses that walk in, as described above. */
export function connectWalkPress(drawing: HTMLElement, host: WalkPressHost): WalkPress {
  let pressing: Pressing | undefined;
  let waiting: { pointer: number; x: number; y: number; timer: ReturnType<typeof setTimeout> } | undefined;
  let hover = 0;
  let armed = false;

  const arm = (on: boolean): void => {
    if (armed === on) return;
    armed = on;
    host.armed?.(on);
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
    pressing = { pointer, at, start, heading, overlay };
    drawPerson();
    if (!drawing.hasPointerCapture(pointer)) {
      try {
        drawing.setPointerCapture(pointer);
      } catch {
        // The pointer has gone already: pointerup or pointercancel ends this.
      }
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
    // Life size, but never smaller on screen than a finger can see round: sheet units are millimetres.
    const perPixel = 1 / Math.max(1e-9, Math.abs(at.svg.getScreenCTM()?.a ?? 1));
    const body = Math.max(300, 11 * perPixel);
    const reach = Math.max(3000, 84 * perPixel);
    const wedge = `M0 0L${reach * Math.cos(HALF_VIEW)} ${-reach * Math.sin(HALF_VIEW)}A${reach} ${reach} 0 0 1 ${reach * Math.cos(HALF_VIEW)} ${reach * Math.sin(HALF_VIEW)}Z`;
    const id = `plandl-walk-view-${pressing.pointer}`;
    const stroke = body * 0.16;
    const shift = at.group === at.svg ? "" : at.group.getAttribute("transform") ?? "";
    overlay.innerHTML = [
      `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${reach}"><stop offset="0" stop-color="${FIGURE_COLOUR}" stop-opacity="0.4"/><stop offset="1" stop-color="${FIGURE_COLOUR}" stop-opacity="0.14"/></radialGradient></defs>`,
      `<g transform="${shift}"><g transform="${figureTransform(at.point, at.frame, heading)}">`,
      `<path d="${wedge}" fill="url(#${id})" stroke="${FIGURE_COLOUR}" stroke-opacity="0.55" stroke-width="${stroke * 0.6}"/>`,
      `<ellipse rx="${body * 0.55}" ry="${body}" fill="${FIGURE_COLOUR}" stroke="white" stroke-width="${stroke}"/>`,
      `<circle cx="${body * 0.12}" r="${body * 0.5}" fill="#1c3f8f" stroke="white" stroke-width="${stroke}"/>`,
      `<path d="M${body * 0.55} ${-body * 0.22}L${body * 0.95} 0L${body * 0.55} ${body * 0.22}Z" fill="white"/>`,
      "</g></g>"
    ].join("");
  };

  const putAway = (): void => {
    if (waiting) clearTimeout(waiting.timer);
    waiting = undefined;
    if (!pressing) return;
    const { pointer, overlay } = pressing;
    pressing = undefined;
    overlay.remove();
    if (drawing.hasPointerCapture(pointer)) drawing.releasePointerCapture(pointer);
  };

  drawing.addEventListener("pointerdown", (event) => {
    if (pressing || waiting || !event.isPrimary || event.button !== 0) return;
    if (!host.enabled()) {
      arm(false);
      return;
    }
    // The compass keeps its own drag, armed or not.
    if (event.target instanceof Element && event.target.closest(".plandl-compass")) return;
    const at = locate(event.clientX, event.clientY);
    if (!at) {
      // Armed, a touch off the floors disarms: the reader meant something else.
      if (event.pointerType === "touch") arm(false);
      return;
    }
    const start = { x: event.clientX, y: event.clientY };
    if (pressStart(event.pointerType, armed) === "wait") {
      // Wait for the finger to rest: a swipe scrolls the page as ever (pointercancel or moving away ends the wait).
      waiting = {
        pointer: event.pointerId,
        ...start,
        timer: setTimeout(() => {
          waiting = undefined;
          begin(event.pointerId, at, start);
        }, LONG_PRESS)
      };
      return;
    }
    // A mouse, a pen or an armed touch: no text selection, and the focus stays where it is. The person shows at once,
    // before the zoom (pan-zoom.ts) sees the press, so that it leaves the finger to them.
    event.preventDefault();
    begin(event.pointerId, at, start);
  });

  drawing.addEventListener("pointermove", (event) => {
    if (waiting && event.pointerId === waiting.pointer) {
      if (Math.hypot(event.clientX - waiting.x, event.clientY - waiting.y) > TOUCH_SLOP) putAway();
      return;
    }
    if (pressing && event.pointerId === pressing.pointer) {
      const { at, start } = pressing;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < TURN_AFTER) return;
      const from = onSheet(at, start.x, start.y);
      const to = onSheet(at, event.clientX, event.clientY);
      const heading = from && to ? sheetHeading(from, to) : undefined;
      if (heading === undefined) return;
      pressing.heading = heading;
      drawPerson();
      return;
    }
    // A mouse over the drawing: the pointer shows where a press would walk in, once a frame.
    if (event.pointerType !== "mouse" || event.buttons !== 0 || hover) return;
    const { clientX, clientY, target } = event;
    hover = requestAnimationFrame(() => {
      hover = 0;
      const compass = target instanceof Element && target.closest(".plandl-compass") !== null;
      const walkable = !compass && host.enabled() && locate(clientX, clientY) !== undefined;
      drawing.style.cursor = walkable ? CURSOR : "";
      showTip(walkable);
    });
  });

  /**
   * The drawing's tooltip is its SVG's <title>, which also names it for screen readers. Over a floor you can walk in on
   * it says WALK_HINT instead; the name moves to aria-label the first time, so screen readers keep it whatever the
   * tooltip says.
   */
  const showTip = (walkable: boolean): void => {
    const svg = drawing.querySelector<SVGSVGElement>(":scope > svg");
    const title = svg?.querySelector(":scope > title");
    if (!svg || !title) return;
    if (svg.dataset.plandlTitle === undefined) {
      const name = title.textContent ?? "";
      svg.dataset.plandlTitle = name;
      svg.removeAttribute("aria-labelledby");
      svg.setAttribute("aria-label", name);
    }
    const text = walkable ? WALK_HINT : svg.dataset.plandlTitle;
    if (title.textContent !== text) title.textContent = text;
  };

  drawing.addEventListener("pointerleave", () => {
    showTip(false);
    if (!pressing) drawing.style.cursor = "";
  });

  drawing.addEventListener("pointerup", (event) => {
    if (waiting && event.pointerId === waiting.pointer) {
      putAway();
      return;
    }
    if (!pressing || event.pointerId !== pressing.pointer) return;
    const { at, heading } = pressing;
    putAway();
    arm(false);
    drawing.style.cursor = "";
    const house = host.world()?.planAt(at.point.x, at.point.y);
    host.walk({ x: at.point.x, y: at.point.y, storey: at.storey, heading, ...(house !== undefined ? { house } : {}), ...(at.ground ? { ground: at.ground } : {}) });
  });

  drawing.addEventListener("pointercancel", (event) => {
    if ((waiting && event.pointerId === waiting.pointer) || (pressing && event.pointerId === pressing.pointer)) putAway();
  });
  drawing.addEventListener("lostpointercapture", (event) => {
    if (pressing && event.pointerId === pressing.pointer) putAway();
  });

  // Once the person shows, the finger turns them rather than scrolling, and no menu or callout opens on the long press.
  // A touchmove that cannot be cancelled means the browser is scrolling the page already: the finger can no longer turn
  // the person, so they go away rather than walk in where the page took the finger.
  drawing.addEventListener("touchmove", (event) => {
    if (!pressing) return;
    if (event.cancelable) event.preventDefault();
    else putAway();
  }, { passive: false });
  drawing.addEventListener("contextmenu", (event) => {
    if (pressing || waiting) event.preventDefault();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || (!pressing && !waiting && !armed)) return;
    event.preventDefault();
    putAway();
    arm(false);
  });
  return {
    get pressing() {
      return pressing !== undefined;
    },
    cancel: () => {
      putAway();
      drawing.style.cursor = "";
    },
    get armed() {
      return armed;
    },
    arm: (on) => {
      if (!on) putAway();
      arm(on);
    }
  };
}
