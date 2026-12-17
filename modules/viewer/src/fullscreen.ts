import { ENTER_FULL_ICON, EXIT_FULL_ICON } from "./icons.js";

// Full screen for a plan's stage (stage.ts): the box that holds both the 2D drawing and the 3D model, so that switching
// between them, or walking in from the drawing, stays full screen. The last button of the controls shows it filling the
// screen and brings it back; stage.ts brings the controls into it, under the view or, on a phone held sideways, beside it.
// It uses the Fullscreen API on the box, or its webkit-prefixed form in Safari. Where an element cannot go full screen
// at all (Safari on iPhone), the box is laid over the page instead, fixed to the whole window, and Esc or the button
// puts it back. Either way the box changes size, so the 3D viewer's ResizeObserver fits the renderer to it, and the
// drawing fits itself by CSS.

type WebkitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};
/** How long a request to go full screen may go unanswered before the box is laid over the page instead, ms. */
const REQUEST_TIMEOUT_MS = 1000;

type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

/** The element shown full screen now, with either form of the API. */
function fullscreenElement(): Element | null {
  const doc = document as WebkitDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

/** Whether this browser lets an element go full screen (not Safari on iPhone, nor most embedded frames). */
function canGoFullscreen(element: HTMLElement): boolean {
  const doc = document as WebkitDocument;
  if (doc.fullscreenEnabled === true && typeof element.requestFullscreen === "function") return true;
  return doc.webkitFullscreenEnabled === true && typeof (element as WebkitElement).webkitRequestFullscreen === "function";
}

export class FullscreenToggle {
  /** The button that shows the box full screen and brings it back, once made (button). */
  private element?: HTMLButtonElement;
  /** True while the box is laid over the page because the browser cannot show it full screen. */
  private overlaid = false;
  /** Whether the box filled the screen when `changed` was last called: it is called only when that changes. */
  private shown = false;

  /**
   * `box` is what fills the screen; `changed` is called after it enters or leaves full screen, and `entering` just
   * before it asks to enter, while the page is still as it was.
   */
  constructor(private readonly box: HTMLElement, private readonly changed: (full: boolean) => void, private readonly entering?: () => void) {
    for (const name of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(name, () => this.update());
    // Esc leaves the overlay; real full screen is left by the browser itself. Walk mode's own Esc (stop walking) and
    // the drawing's (put a pressed person away) go first: they mark the key as handled, and a second Esc then leaves.
    // So does closing a popover of the Sun strip or a menu, seen before it closes.
    let popoverOpen = false;
    document.addEventListener("keydown", () => (popoverOpen = this.box.querySelector("details[open], [role='menu']:not([hidden])") !== null), true);
    document.addEventListener("keydown", (event) => {
      if (this.overlaid && event.key === "Escape" && !event.defaultPrevented && !popoverOpen) {
        event.preventDefault();
        this.setOverlay(false);
      }
    });
  }

  /** The button for the box. */
  button(): HTMLButtonElement {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "plandl-tool plandl-fullscreen";
    element.addEventListener("click", () => void this.toggle());
    this.element = element;
    this.show();
    return element;
  }

  /** Whether the box fills the screen, either way. */
  get active(): boolean {
    return this.overlaid || fullscreenElement() === this.box;
  }

  async toggle(): Promise<void> {
    if (this.active) await this.exit();
    else await this.enter();
  }

  async enter(): Promise<void> {
    if (this.active) return;
    this.entering?.();
    if (!canGoFullscreen(this.box)) {
      this.setOverlay(true);
      return;
    }
    const box = this.box as WebkitElement;
    const request = Promise.resolve(typeof box.requestFullscreen === "function" ? box.requestFullscreen({ navigationUI: "hide" }) : box.webkitRequestFullscreen?.());
    // Refused (a frame without allowfullscreen, say), or never answered (some embedded browsers): lay it over the page
    // instead. Should full screen come after all, it takes over from the overlay (update).
    const answered = await Promise.race([
      request.then(() => true, () => false),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), REQUEST_TIMEOUT_MS)),
    ]);
    if (!answered && fullscreenElement() !== this.box) this.setOverlay(true);
  }

  async exit(): Promise<void> {
    if (this.overlaid) {
      this.setOverlay(false);
      return;
    }
    if (fullscreenElement() !== this.box) return;
    const doc = document as WebkitDocument;
    try {
      if (typeof doc.exitFullscreen === "function") await doc.exitFullscreen();
      else await doc.webkitExitFullscreen?.();
    } catch {
      // Already left.
    }
  }

  private setOverlay(on: boolean): void {
    if (this.overlaid === on) return;
    this.overlaid = on;
    this.box.classList.toggle("plandl-stage-overlaid", on);
    // The page under the overlay must not scroll with the fingers that turn the model or pan the drawing.
    document.documentElement.classList.toggle("plandl-stage-overlay-open", on);
    this.update();
  }

  private show(): void {
    if (!this.element) return;
    const full = this.active;
    this.element.innerHTML = full ? EXIT_FULL_ICON : ENTER_FULL_ICON;
    this.element.setAttribute("aria-label", full ? "Exit full screen" : "Full screen");
    this.element.title = full ? "Exit full screen (Esc)" : "Show the plan full screen";
  }

  /** The icon and the name follow the state, whoever changed it (a button, Esc, the browser). */
  private update(): void {
    if (this.overlaid && fullscreenElement() === this.box) {
      this.overlaid = false;
      this.box.classList.remove("plandl-stage-overlaid");
      document.documentElement.classList.remove("plandl-stage-overlay-open");
    }
    const full = this.active;
    this.show();
    this.box.classList.toggle("plandl-stage-full", full);
    if (full === this.shown) return;
    this.shown = full;
    this.changed(full);
  }
}
