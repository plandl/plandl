import { normalizeDegrees, screenBearing } from "@plandl/renderer-3d";

// Turning a compass by dragging it: the compass on the 2D drawing, the one over the 3D view, and the small one in the
// Sun panel. The pointer's bearing from the compass's centre is reported in whole degrees clockwise from straight up.

/**
 * Listens on `surface` for drags that start on a compass (`find` returns it from the element pressed, or null) and
 * calls `turned` with the pointer's bearing as it moves. The surface keeps the pointer while it is dragged, so the
 * compass may be drawn again underneath without ending the drag.
 */
export function dragCompass(surface: Element, find: (target: Element) => Element | null, turned: (bearing: number) => void): void {
  let centre: { x: number; y: number } | undefined;
  const bearing = (event: PointerEvent): number =>
    Math.round(normalizeDegrees(screenBearing(event.clientX - centre!.x, centre!.y - event.clientY))) % 360;
  surface.addEventListener("pointerdown", (event) => {
    const pointer = event as PointerEvent;
    const compass = pointer.target instanceof Element ? find(pointer.target) : null;
    if (!compass || pointer.button !== 0) return;
    const box = compass.getBoundingClientRect();
    centre = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    surface.setPointerCapture(pointer.pointerId);
    pointer.preventDefault();
    pointer.stopPropagation();
    turned(bearing(pointer));
  });
  surface.addEventListener("pointermove", (event) => {
    if (centre) turned(bearing(event as PointerEvent));
  });
  const end = (event: Event): void => {
    if (!centre) return;
    centre = undefined;
    const pointer = event as PointerEvent;
    if (surface.hasPointerCapture(pointer.pointerId)) surface.releasePointerCapture(pointer.pointerId);
  };
  surface.addEventListener("pointerup", end);
  surface.addEventListener("pointercancel", end);
}
