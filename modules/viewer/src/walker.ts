import { figureTransform } from "./drawing-point.js";
import type { PlanPoint, SheetFrame } from "./drawing-point.js";

// The person who walks into a plan from its drawing, as everyone shows them: this viewer (walk-press.ts) and plandl.com's
// editor, which draws its own sheet. One function makes the figure, so the two cannot drift apart, and the pointer, the
// words and the distance a drag needs before it turns the person are here with it. Nothing here touches the page: it
// returns text, so it can be tested without a browser (modules/viewer/test/walker.test.mjs), and it is part of the
// stable API of "@plandl/viewer", also on its own as "@plandl/viewer/walker".

/** How far a press moves, CSS px, before it is a drag: the person turns to face the pointer from there on. */
export const WALK_TURN_DISTANCE = 10;
/** Half the angle the person's wedge opens, degrees: about what the walking camera sees. */
export const WALK_HALF_VIEW = 35;

const COLOUR = "#2f5fd0";
const HEAD = "#1c3f8f";

/** The CSS cursor over a floor one can walk in on: a small person standing on the point. */
export const WALK_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><g fill="${COLOUR}" stroke="white" stroke-width="1.4" stroke-linejoin="round"><circle cx="12" cy="5" r="3.2"/><path d="M8 9.6h8l-1.2 6.4h-1.6l-.6 6.4h-1.2l-.6-6.4H9.2z"/></g></svg>`
)}") 16 29, pointer`;
/** The CSS cursor while a drag turns the person: no second person over the one on the floor. */
export const WALK_TURN_CURSOR = "crosshair";

/** What to do once Walk is pressed, for a mouse and for a finger. */
export const WALK_HINT = {
  mouse: "Click a floor to walk in. Drag to face a way. Esc cancels.",
  touch: "Tap a floor to walk in. Drag to face a way."
} as const;

/** Whether a press that began at `from` has moved far enough to turn the person (both in CSS px). */
export function walkTurns(from: { x: number; y: number }, to: { x: number; y: number }): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) >= WALK_TURN_DISTANCE;
}

export interface WalkerFigure {
  /** Where they stand, plan millimetres. */
  point: PlanPoint;
  /** Which way they face, radians anticlockwise from the drawing's +X, as WalkWorld.viewFrom and a walk have it. */
  heading: number;
  /** Where plan (0, 0) is on the sheet: a point (x, y) is drawn at (x + frame.x, frame.y - y). */
  frame: SheetFrame;
  /** How many CSS px a millimetre takes on screen now, so that the figure is never too small to see. */
  scale: number;
  /** Names the figure's gradient: different for two figures on one page. */
  id?: string;
}

/**
 * The person seen from above, as the markup of one SVG group in sheet millimetres: shoulders, a head with a nose, and a
 * wedge, fading with distance, of what they look at. Life size, but at least a fingertip wide on screen. The stroke
 * widths are in millimetres too, so a page must not give the group non-scaling strokes.
 */
export function walkerFigure({ point, heading, frame, scale, id = "plandl-walk-view" }: WalkerFigure): string {
  const perPixel = 1 / Math.max(1e-9, Math.abs(scale));
  const body = Math.max(300, 11 * perPixel);
  const reach = Math.max(3000, 84 * perPixel);
  const half = (WALK_HALF_VIEW * Math.PI) / 180;
  const n = (value: number): string => String(Math.round(value * 10) / 10 || 0);
  const x = n(reach * Math.cos(half));
  const y = n(reach * Math.sin(half));
  const stroke = body * 0.16;
  return [
    `<g class="plandl-walker" transform="${figureTransform(point, frame, heading)}">`,
    `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${n(reach)}"><stop offset="0" stop-color="${COLOUR}" stop-opacity="0.4"/><stop offset="1" stop-color="${COLOUR}" stop-opacity="0.14"/></radialGradient></defs>`,
    `<path d="M0 0L${x} -${y}A${n(reach)} ${n(reach)} 0 0 1 ${x} ${y}Z" fill="url(#${id})" stroke="${COLOUR}" stroke-opacity="0.55" stroke-width="${n(stroke * 0.6)}"/>`,
    `<ellipse rx="${n(body * 0.55)}" ry="${n(body)}" fill="${COLOUR}" stroke="white" stroke-width="${n(stroke)}"/>`,
    `<circle cx="${n(body * 0.12)}" r="${n(body * 0.5)}" fill="${HEAD}" stroke="white" stroke-width="${n(stroke)}"/>`,
    `<path d="M${n(body * 0.55)} ${n(body * -0.22)}L${n(body * 0.95)} 0L${n(body * 0.55)} ${n(body * 0.22)}Z" fill="white"/>`,
    "</g>"
  ].join("");
}
