// Zooming and panning the 2D drawing in full screen (stage.ts). The drawing fills its box there at the largest size that
// fits, and the wheel, a pinch, + and − zoom it about the pointer (or the middle), up to MAX_SCALE times; a drag on
// what a press cannot walk into, or one finger moved on a touch screen, pans it; a double-click on such a spot, or 0,
// fits it again. A press on a floor still walks in (walk-press.ts) and the compass keeps its own drag: a mouse press
// either of them takes is never a pan, and a pan or a second finger puts a waiting person away first. Once a person is
// down, armed from the corner's Walk on a touch screen or after a long press, their finger turns them and is never a
// pan, and a second finger then neither pans nor pinches.
// The view is a scale and a shift of the SVG element, from its top-left corner, in CSS px; the arithmetic is here, free
// of the DOM, so that it can be tested (modules/playground/test/pan-zoom.test.mjs).

/** The most the drawing is enlarged, times its fitted size. */
export const MAX_SCALE = 8;
/** How far a touch moves, CSS px, before it pans rather than waits to walk in (walk-press.ts uses the same). */
const TOUCH_SLOP = 10;
/** How much one press of + or − zooms. */
const KEY_STEP = 1.25;

export interface View {
  /** Times the fitted size, from 1 up to MAX_SCALE. */
  scale: number;
  /** The shift of the SVG element's top-left corner, CSS px. */
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Where the drawing lies inside its element, unshifted: the viewBox fitted in, centred (preserveAspectRatio meet). */
export interface ContentBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const FITTED: View = { scale: 1, x: 0, y: 0 };

/** The drawing of `sheet` proportions fitted, centred, into an element of `element` size. */
export function fitContent(sheet: Size, element: Size): ContentBox {
  if (!(sheet.width > 0 && sheet.height > 0 && element.width > 0 && element.height > 0)) {
    return { left: 0, top: 0, width: Math.max(0, element.width), height: Math.max(0, element.height) };
  }
  const ratio = Math.min(element.width / sheet.width, element.height / sheet.height);
  const width = sheet.width * ratio;
  const height = sheet.height * ratio;
  return { left: (element.width - width) / 2, top: (element.height - height) / 2, width, height };
}

/**
 * Keeps the view in bounds: the scale between 1 and MAX_SCALE, nothing shifted at 1, and the drawing never pushed so
 * far that its edge passes the middle of the element, so some of it always stays in view.
 */
export function clampView(view: View, content: ContentBox, element: Size): View {
  const scale = Math.min(MAX_SCALE, Math.max(1, Number.isFinite(view.scale) ? view.scale : 1));
  if (scale <= 1 + 1e-6) return { ...FITTED };
  const axis = (shift: number, start: number, length: number, size: number): number => {
    // The drawing's edges, shifted: start' = shift + scale * start, end' = start' + scale * length.
    const lowest = size / 2 - scale * (start + length);
    const highest = size / 2 - scale * start;
    return Math.min(highest, Math.max(lowest, Number.isFinite(shift) ? shift : 0));
  };
  return { scale, x: axis(view.x, content.left, content.width, element.width), y: axis(view.y, content.top, content.height, element.height) };
}

/** Zooms by `factor` keeping the point `at` (element px, unshifted frame) where it is on screen, then clamps. */
export function zoomAt(view: View, factor: number, at: { x: number; y: number }, content: ContentBox, element: Size): View {
  const scale = Math.min(MAX_SCALE, Math.max(1, view.scale * factor));
  // The element point under `at`: (at - shift) / scale; it stays under `at` at the new scale.
  const x = at.x - ((at.x - view.x) / view.scale) * scale;
  const y = at.y - ((at.y - view.y) / view.scale) * scale;
  return clampView({ scale, x, y }, content, element);
}

/** Pans by (dx, dy) CSS px, then clamps. */
export function panBy(view: View, dx: number, dy: number, content: ContentBox, element: Size): View {
  return clampView({ scale: view.scale, x: view.x + dx, y: view.y + dy }, content, element);
}

/** The zoom a wheel turn asks for: down zooms out, up zooms in, by about a sixth for a mouse wheel's notch (100 px). */
export function wheelFactor(deltaY: number, deltaMode = 0): number {
  const pixels = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  return Math.exp(-Math.max(-300, Math.min(300, pixels)) * 0.0015);
}

/** The CSS transform for a view, or "" when it is fitted. */
export function viewTransform(view: View): string {
  if (view.scale === 1 && view.x === 0 && view.y === 0) return "";
  return `translate(${round(view.x)}px, ${round(view.y)}px) scale(${round(view.scale, 4)})`;
}

function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor || 0;
}

/** What the stage tells the zoom: whether it is on, and the walk press, so that a pan can put a waiting person away. */
export interface PanZoomHost {
  /** True in full screen in 2D: otherwise nothing here acts, and the drawing is shown fitted. */
  enabled: () => boolean;
  /** Whether a press on the drawing has put a person down (walk-press.ts): then the pointer is theirs. */
  walking: () => boolean;
  /** Puts away a person a press has put down, or is waiting to. */
  cancelWalk: () => void;
  /** The drawing moved on screen (the stage keeps its full-screen button clear of the compass). */
  moved: () => void;
}

export interface PanZoom {
  /** Whether the drawing is zoomed in, in full screen. */
  readonly zoomed: boolean;
  /** Fits the drawing again (on leaving full screen, when its proportions change, or from Fit). */
  reset: () => void;
  /** Shows the view again, on the SVG drawn since (the host calls this after each redraw). */
  apply: () => void;
}

/**
 * Connects zooming and panning to `drawing` (the element holding the SVG). Its listeners must be added after the walk
 * press's and the compass's, so that a mouse press either took (defaultPrevented) is left alone.
 */
export function connectPanZoom(drawing: HTMLElement, host: PanZoomHost): PanZoom {
  let view: View = { ...FITTED };
  const pointers = new Map<number, { x: number; y: number; type: string }>();
  /** A pan or pinch under way: the pointers it follows, and the touch that has not yet moved far enough to pan. */
  let panning = false;
  let pending: { id: number; x: number; y: number } | undefined;
  let pinch: { distance: number; x: number; y: number } | undefined;

  const svg = (): SVGSVGElement | null => drawing.querySelector<SVGSVGElement>(":scope > svg");
  const geometry = (): { content: ContentBox; element: Size } | undefined => {
    const element = svg();
    if (!element) return undefined;
    const size = { width: element.clientWidth, height: element.clientHeight };
    const box = element.viewBox.baseVal;
    const sheet = box && box.width > 0 ? { width: box.width, height: box.height } : size;
    return { content: fitContent(sheet, size), element: size };
  };
  /**
   * A client point in the SVG element's unshifted frame. In full screen the SVG fills the drawing's box (CSS), so its
   * layout box, which the transform does not move, is the drawing's.
   */
  const local = (clientX: number, clientY: number): { x: number; y: number } => {
    const own = drawing.getBoundingClientRect();
    return { x: clientX - own.left - drawing.clientLeft, y: clientY - own.top - drawing.clientTop };
  };
  const apply = (): void => {
    const transform = host.enabled() ? viewTransform(view) : "";
    const element = svg();
    if (element && element.style.transform !== transform) element.style.transform = transform;
    drawing.classList.toggle("plandl-zoomed", host.enabled() && view.scale > 1);
    host.moved();
  };
  const set = (next: View): void => {
    view = next;
    apply();
  };
  const zoom = (factor: number, clientX?: number, clientY?: number): void => {
    const at = geometry();
    if (!at) return;
    const point = clientX === undefined || clientY === undefined ? { x: at.element.width / 2, y: at.element.height / 2 } : local(clientX, clientY);
    set(zoomAt(view, factor, point, at.content, at.element));
  };
  const pan = (dx: number, dy: number): void => {
    const at = geometry();
    if (at) set(panBy(view, dx, dy, at.content, at.element));
  };
  const reset = (): void => {
    pointers.clear();
    panning = false;
    pending = undefined;
    pinch = undefined;
    set({ ...FITTED });
  };
  const capture = (id: number): void => {
    try {
      drawing.setPointerCapture(id);
    } catch {
      // Gone already.
    }
  };
  const startPinch = (): void => {
    const [a, b] = [...pointers.values()];
    if (!a || !b) return;
    host.cancelWalk();
    pending = undefined;
    panning = false;
    pinch = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    for (const id of pointers.keys()) capture(id);
  };

  drawing.addEventListener("wheel", (event) => {
    if (!host.enabled()) return;
    event.preventDefault();
    // A trackpad's pinch comes as a wheel with Ctrl held, in finer steps.
    zoom(wheelFactor(event.ctrlKey ? event.deltaY * 4 : event.deltaY, event.deltaMode), event.clientX, event.clientY);
  }, { passive: false });

  drawing.addEventListener("pointerdown", (event) => {
    if (!host.enabled() || host.walking()) return;
    if (event.pointerType !== "touch") {
      // The walk press or the compass took it, or it is not the main button.
      if (event.defaultPrevented || event.button !== 0 || !event.isPrimary) return;
      if (view.scale <= 1) return;
      event.preventDefault();
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
      panning = true;
      capture(event.pointerId);
      drawing.classList.add("plandl-panning");
      return;
    }
    if (event.defaultPrevented) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: "touch" });
    if (pointers.size === 2) startPinch();
    else if (pointers.size === 1) pending = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });

  drawing.addEventListener("pointermove", (event) => {
    const last = pointers.get(event.pointerId);
    if (!last || !host.enabled()) return;
    if (pinch) {
      last.x = event.clientX;
      last.y = event.clientY;
      const [a, b] = [...pointers.values()];
      if (!a || !b) return;
      const distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      pan(x - pinch.x, y - pinch.y);
      zoom(distance / pinch.distance, x, y);
      pinch = { distance, x, y };
      return;
    }
    if (pending && pending.id === event.pointerId) {
      // A person has been put down meanwhile: the finger turns them.
      if (host.walking()) {
        pointers.delete(event.pointerId);
        pending = undefined;
        return;
      }
      if (Math.hypot(event.clientX - pending.x, event.clientY - pending.y) <= TOUCH_SLOP) return;
      pending = undefined;
      host.cancelWalk();
      if (view.scale <= 1) {
        pointers.delete(event.pointerId);
        return;
      }
      panning = true;
      capture(event.pointerId);
    }
    if (!panning) return;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    last.x = event.clientX;
    last.y = event.clientY;
    pan(dx, dy);
  });

  const end = (event: PointerEvent): void => {
    if (!pointers.delete(event.pointerId)) return;
    if (pending?.id === event.pointerId) pending = undefined;
    if (drawing.hasPointerCapture(event.pointerId)) drawing.releasePointerCapture(event.pointerId);
    if (pinch) {
      // One finger stays: it goes on panning from where it is.
      pinch = undefined;
      const rest = [...pointers.entries()][0];
      panning = rest !== undefined && view.scale > 1;
      return;
    }
    if (pointers.size === 0) {
      panning = false;
      drawing.classList.remove("plandl-panning");
    }
  };
  drawing.addEventListener("pointerup", end);
  drawing.addEventListener("pointercancel", end);
  drawing.addEventListener("lostpointercapture", (event) => {
    if (pinch || !panning) return;
    end(event);
  });

  // A double-click where a press does not walk in fits the drawing again.
  drawing.addEventListener("dblclick", (event) => {
    if (!host.enabled() || (event.target instanceof Element && event.target.closest(".plandl-compass"))) return;
    event.preventDefault();
    set({ ...FITTED });
  });

  // + and − zoom about the middle and 0 fits again, unless a field or a menu has the keys.
  document.addEventListener("keydown", (event) => {
    if (!host.enabled() || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, select, textarea, [role='menu'], details[open]"))) return;
    if (event.key === "+" || event.key === "=") zoom(KEY_STEP);
    else if (event.key === "-" || event.key === "_") zoom(1 / KEY_STEP);
    else if (event.key === "0") set({ ...FITTED });
    else return;
    event.preventDefault();
  });

  return {
    get zoomed() {
      return host.enabled() && view.scale > 1;
    },
    reset,
    apply
  };
}
