import { normalizeDegrees, screenBearing } from "@plandl/3d";
import { WALK_TURN_DISTANCE } from "./walker.js";

// Setting north by pulling an arrow out of the compass over the plan, as the person on the drawing is turned
// (walk-press.ts). A press alone changes nothing: 24 px from its centre, one pixel would be over two degrees. Once the
// pointer has moved WALK_TURN_DISTANCE, an arrow runs from the compass to it, as far as it is pulled, with the bearing
// beside its tip, and north follows live: the further out, the finer. Letting go keeps it; Esc puts the old north back.
// Whole degrees, held lightly at the four quarters. With the compass focused, the arrow keys turn it a degree, or 15
// with Shift. The arrow is drawn over everything, so it can be pulled off the plan.

/** How close to a quarter, degrees, north is held there. */
const HOLD = 2;
const KEY_TURN = 1;
const KEY_TURN_FAST = 15;
const ARROW = "#c53030";

/** North in whole degrees, 0 to 359, held at 0, 90, 180 and 270 from HOLD degrees either side. */
export function heldNorth(degrees: number): number {
  const whole = Math.round(normalizeDegrees(degrees)) % 360;
  const quarter = Math.round(whole / 90) * 90;
  return Math.abs(whole - quarter) <= HOLD ? quarter % 360 : whole;
}

/** North after an arrow key: clockwise for right and up; undefined for another key. */
export function keyedNorth(north: number, key: string, shift: boolean): number | undefined {
  const turn = key === "ArrowRight" || key === "ArrowUp" ? 1 : key === "ArrowLeft" || key === "ArrowDown" ? -1 : 0;
  if (turn === 0) return undefined;
  return Math.round(normalizeDegrees(north + turn * (shift ? KEY_TURN_FAST : KEY_TURN))) % 360;
}

export interface CompassHost {
  /** North now, degrees clockwise from the top of the drawing. */
  north(): number;
  /** The north that would lie at `bearing` on screen, degrees clockwise from straight up. */
  northAt(bearing: number): number;
  setNorth(north: number): void;
  /** Whether north is fixed, by the plot's "north": then the compass only shows it. */
  fixed?(): boolean;
  /** What the arrow is drawn in, over the whole window: the page's body, or the stage in full screen. */
  layer(): HTMLElement;
}

/** The arrow from the compass's edge to the pointer, and the bearing beside its tip, in window px. */
function arrowMarkup(centre: { x: number; y: number }, radius: number, tip: { x: number; y: number }): string {
  const length = Math.hypot(tip.x - centre.x, tip.y - centre.y);
  const ux = (tip.x - centre.x) / (length || 1);
  const uy = (tip.y - centre.y) / (length || 1);
  const at = (along: number, across: number): string => `${(centre.x + ux * along - uy * across).toFixed(1)},${(centre.y + uy * along + ux * across).toFixed(1)}`;
  const ring = `<circle cx="${centre.x.toFixed(1)}" cy="${centre.y.toFixed(1)}" r="${radius + 4}" fill="none" stroke="${ARROW}" stroke-opacity="0.35" stroke-width="4"/>`;
  const from = radius + 4;
  if (length < from + 16) return ring;
  const line = `M${at(from, 0)}L${at(length - 14, 0)}`;
  return `${ring}<path d="${line}" stroke="white" stroke-width="7" stroke-linecap="round"/><path d="${line}" stroke="${ARROW}" stroke-width="3.5"/><polygon points="${at(length, 0)} ${at(length - 18, 9)} ${at(length - 18, -9)}" fill="${ARROW}" stroke="white" stroke-width="1.5"/>`;
}

/** Connects a compass (an element standing in the middle of its own box) to north. */
export function connectCompass(compass: HTMLElement, host: CompassHost): void {
  let pull: { pointer: number; start: { x: number; y: number }; centre: { x: number; y: number }; radius: number; was: number; arrow?: HTMLDivElement } | undefined;

  const end = (): void => {
    if (!pull) return;
    const { pointer, arrow } = pull;
    pull = undefined;
    arrow?.remove();
    compass.classList.remove("plandl-north-pulled");
    document.removeEventListener("keydown", cancel, true);
    if (compass.hasPointerCapture(pointer)) compass.releasePointerCapture(pointer);
  };
  /** Esc, before anything else hears of it: the north from before, and no more pulling. */
  const cancel = (event: KeyboardEvent): void => {
    if (!pull || event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    const { was } = pull;
    end();
    host.setNorth(was);
  };

  compass.addEventListener("pointerdown", (event) => {
    if (pull || event.button !== 0 || !event.isPrimary || host.fixed?.()) return;
    const box = compass.getBoundingClientRect();
    pull = { pointer: event.pointerId, start: { x: event.clientX, y: event.clientY }, centre: { x: box.left + box.width / 2, y: box.top + box.height / 2 }, radius: box.width / 2, was: host.north() };
    event.preventDefault();
    compass.focus({ preventScroll: true });
    compass.setPointerCapture(event.pointerId);
    document.addEventListener("keydown", cancel, true);
  });
  compass.addEventListener("pointermove", (event) => {
    if (!pull || event.pointerId !== pull.pointer) return;
    const { start, centre, radius } = pull;
    const tip = { x: event.clientX, y: event.clientY };
    if (!pull.arrow) {
      if (Math.hypot(tip.x - start.x, tip.y - start.y) < WALK_TURN_DISTANCE) return;
      const arrow = document.createElement("div");
      arrow.className = "plandl-north-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.innerHTML = '<svg width="100%" height="100%" fill="none"></svg><span></span>';
      host.layer().append(arrow);
      compass.classList.add("plandl-north-pulled");
      pull.arrow = arrow;
    }
    if (tip.x === centre.x && tip.y === centre.y) return;
    host.setNorth(heldNorth(host.northAt(screenBearing(tip.x - centre.x, centre.y - tip.y))));
    const { arrow } = pull;
    arrow.querySelector("svg")!.innerHTML = arrowMarkup(centre, radius, tip);
    const label = arrow.querySelector("span")!;
    label.textContent = `North ${host.north()}°`;
    // Over the tip, inside the window; under it where there is no room above.
    const half = label.offsetWidth / 2 + 6;
    label.style.left = `${Math.max(half, Math.min(window.innerWidth - half, tip.x))}px`;
    label.style.top = `${tip.y - 22 - label.offsetHeight < 6 ? tip.y + 22 : tip.y - 22 - label.offsetHeight}px`;
  });
  compass.addEventListener("pointerup", end);
  compass.addEventListener("pointercancel", end);
  compass.addEventListener("lostpointercapture", end);
  compass.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || host.fixed?.()) return;
    const north = keyedNorth(host.north(), event.key, event.shiftKey);
    if (north === undefined) return;
    event.preventDefault();
    host.setNorth(north);
  });
}
