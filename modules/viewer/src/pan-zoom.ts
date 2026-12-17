// Moving and zooming the 2D drawing (stage.ts), in the page and in full screen. A drag with a mouse or a pen moves it, at
// any zoom. A wheel and one finger belong to the page, which scrolls with them: there Ctrl or ⌘ with the wheel (a
// trackpad's pinch comes as that) and two fingers zoom, and two fingers move it too. In full screen there is no page to
// scroll, so the plain wheel zooms and one finger moves it, as it does while Walk is armed (walk-press.ts). A double-click
// fits it again. The − + and Fit buttons, and the keys in full screen, are the stage's (zoomBy, reset). A press Walk has
// taken for its person is never a move, and a press that has not moved yet is left alone, so a click still reaches what it
// is on, as a warning's mark in the playground.
// The view is a scale and a shift of the SVG element, from its top-left corner, in CSS px; the arithmetic is here, free
// of the DOM, so that it can be tested (modules/viewer/test/pan-zoom.test.mjs).

/** The most the drawing is enlarged, times its fitted size. */
export const MAX_SCALE = 8;
/** How far a finger, and a mouse, move, CSS px, before they move the drawing. */
const TOUCH_SLOP = 10;
const MOUSE_SLOP = 3;
/** How much one press of + or − zooms. */
export const ZOOM_STEP = 1.25;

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

/** Whether a view is the fitted one: neither enlarged nor moved. */
export function isFitted(view: View): boolean {
  return view.scale === 1 && view.x === 0 && view.y === 0;
}

/**
 * Keeps the view in bounds: the scale between 1 and MAX_SCALE, and the drawing never pushed so far that its edge passes
 * the middle of the element, so some of it always stays in view.
 */
export function clampView(view: View, content: ContentBox, element: Size): View {
  const scale = Math.min(MAX_SCALE, Math.max(1, Number.isFinite(view.scale) ? view.scale : 1));
  const axis = (shift: number, start: number, length: number, size: number): number => {
    // The drawing's edges, shifted: start' = shift + scale * start, end' = start' + scale * length.
    const lowest = size / 2 - scale * (start + length);
    const highest = size / 2 - scale * start;
    return Math.min(highest, Math.max(lowest, Number.isFinite(shift) ? shift : 0));
  };
  return { scale, x: axis(view.x, content.left, content.width, element.width), y: axis(view.y, content.top, content.height, element.height) };
}

/**
 * Zooms by `factor` keeping the point `at` (element px, unshifted frame) where it is on screen, then clamps. Zoomed out
 * all the way, the drawing is fitted again, in the middle.
 */
export function zoomAt(view: View, factor: number, at: { x: number; y: number }, content: ContentBox, element: Size): View {
  const scale = Math.min(MAX_SCALE, Math.max(1, view.scale * factor));
  if (scale <= 1 + 1e-6 && factor < 1) return { ...FITTED };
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
  if (isFitted(view)) return "";
  return `translate(${round(view.x)}px, ${round(view.y)}px) scale(${round(view.scale, 4)})`;
}

function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor || 0;
}

/**
 * The wheel's turn as a zoom, or undefined where it is the page's to scroll with: in the page only with Ctrl or ⌘ held.
 * A trackpad's pinch comes as a wheel with Ctrl held, in much finer steps than a mouse's notches.
 */
export function wheelZoom(event: { deltaY: number; deltaMode: number; ctrlKey: boolean; metaKey: boolean }, full: boolean): number | undefined {
  if (!full && !event.ctrlKey && !event.metaKey) return undefined;
  const pinch = event.ctrlKey && event.deltaMode === 0 && Math.abs(event.deltaY) < 50;
  return wheelFactor(pinch ? event.deltaY * 4 : event.deltaY, event.deltaMode);
}

/** What the stage tells the drawing's moves. */
export interface PanZoomHost {
  /** Whether the drawing is shown. */
  enabled: () => boolean;
  /** Whether the stage fills the screen, so that the wheel and one finger are the drawing's, not the page's. */
  full: () => boolean;
  /** Whether Walk is armed: one finger is the drawing's then too. */
  armed: () => boolean;
  /** Whether a press on the drawing has put a person down (walk-press.ts): then the pointer is theirs. */
  walking: () => boolean;
  /** The drawing moved, or fits again. */
  moved: () => void;
}

export interface PanZoom {
  /** Whether the drawing is neither enlarged nor moved. */
  readonly fitted: boolean;
  /** Zooms about the middle. */
  zoomBy: (factor: number) => void;
  /** Fits the drawing again. */
  reset: () => void;
  /** Shows the view again, kept in bounds, on the SVG drawn since or in a box of another size. */
  apply: () => void;
}

/**
 * Connects moving and zooming to `drawing` (the element holding the SVG). Its listeners must be added after the walk
 * press's, so that a press it took (defaultPrevented) is left alone.
 */
export function connectPanZoom(drawing: HTMLElement, host: PanZoomHost): PanZoom {
  let view: View = { ...FITTED };
  const pointers = new Map<number, { x: number; y: number }>();
  /** A move or pinch under way, and the press that has not moved far enough yet to be one. */
  let panning = false;
  let pending: { id: number; x: number; y: number; slop: number } | undefined;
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
  /** A client point in the SVG element's unshifted frame: from the drawing's corner inside its padding, where it stands. */
  const local = (clientX: number, clientY: number): { x: number; y: number } => {
    const own = drawing.getBoundingClientRect();
    const style = getComputedStyle(drawing);
    return {
      x: clientX - own.left - drawing.clientLeft - (Number.parseFloat(style.paddingLeft) || 0),
      y: clientY - own.top - drawing.clientTop - (Number.parseFloat(style.paddingTop) || 0)
    };
  };
  const show = (): void => {
    const transform = viewTransform(view);
    const element = svg();
    if (element && element.style.transform !== transform) element.style.transform = transform;
    host.moved();
  };
  const set = (next: View): void => {
    view = next;
    show();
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
  const move = (on: boolean): void => {
    panning = on;
    drawing.classList.toggle("plandl-panning", on);
  };
  const reset = (): void => {
    pointers.clear();
    move(false);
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
    pending = undefined;
    move(false);
    pinch = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    for (const id of pointers.keys()) capture(id);
  };

  drawing.addEventListener("wheel", (event) => {
    if (!host.enabled()) return;
    const factor = wheelZoom(event, host.full());
    if (factor === undefined) return;
    event.preventDefault();
    zoom(factor, event.clientX, event.clientY);
  }, { passive: false });

  drawing.addEventListener("pointerdown", (event) => {
    if (!host.enabled() || host.walking() || event.defaultPrevented) return;
    const point = { x: event.clientX, y: event.clientY };
    if (event.pointerType !== "touch") {
      if (event.button !== 0 || !event.isPrimary) return;
      pointers.set(event.pointerId, point);
      pending = { id: event.pointerId, ...point, slop: MOUSE_SLOP };
      return;
    }
    pointers.set(event.pointerId, point);
    if (pointers.size === 2) startPinch();
    else if (pointers.size === 1 && (host.full() || host.armed())) pending = { id: event.pointerId, ...point, slop: TOUCH_SLOP };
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
      if (Math.hypot(event.clientX - pending.x, event.clientY - pending.y) < pending.slop) return;
      pending = undefined;
      move(true);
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
      // One finger stays: it goes on moving the drawing from where it is.
      pinch = undefined;
      move(pointers.size > 0);
      return;
    }
    if (pointers.size === 0) move(false);
  };
  // pointerup and pointercancel for a press that never moved, so was never captured, can come anywhere on the page.
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);

  // Two fingers are the drawing's: the page neither scrolls nor zooms with them.
  for (const type of ["touchstart", "touchmove"] as const) {
    drawing.addEventListener(type, (event) => {
      if (host.enabled() && event.touches.length > 1 && event.cancelable) event.preventDefault();
    }, { passive: false });
  }

  drawing.addEventListener("dblclick", (event) => {
    if (!host.enabled() || host.armed()) return;
    event.preventDefault();
    set({ ...FITTED });
  });

  return {
    get fitted() {
      return isFitted(view);
    },
    zoomBy: (factor) => zoom(factor),
    reset,
    apply: () => {
      const at = geometry();
      if (at && !isFitted(view) && at.element.width > 0) view = clampView(view, at.content, at.element);
      show();
    }
  };
}
