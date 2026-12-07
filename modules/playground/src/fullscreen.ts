// Full screen for the 3D view: the button in the model's corner (stage.ts) shows the model alone, filling the screen.
// It uses the Fullscreen API on the model's box, or its webkit-prefixed form in Safari. Where an element cannot go full
// screen at all (Safari on iPhone), the box is laid over the page instead, fixed to the whole window, and Esc or the
// button puts it back. Either way the box changes size, so the viewer's ResizeObserver fits the renderer to it.

type WebkitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};
/** How long a request to go full screen may go unanswered before the box is laid over the page instead, ms. */
const REQUEST_TIMEOUT_MS = 1000;

type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

const ENTER_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg>';
const EXIT_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2v4H2M14 6h-4V2M10 14v-4h4M2 10h4v4"/></svg>';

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
  readonly button: HTMLButtonElement;
  /** True while the box is laid over the page because the browser cannot show it full screen. */
  private overlaid = false;

  /** `box` is what fills the screen; `changed` is called after it enters or leaves full screen. */
  constructor(private readonly box: HTMLElement, private readonly changed: (full: boolean) => void) {
    this.button = document.createElement("button");
    this.button.type = "button";
    this.button.className = "plandl-3d-fullscreen";
    this.button.addEventListener("click", () => void this.toggle());
    for (const name of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(name, () => this.update());
    // Esc leaves the overlay; real full screen is left by the browser itself. Walk mode's own Esc (stop walking) goes
    // first: it marks the key as handled, and a second Esc then leaves. So does closing a popover of the Sun timeline,
    // seen before it closes.
    let popoverOpen = false;
    document.addEventListener("keydown", () => (popoverOpen = this.box.querySelector("details[open]") !== null), true);
    document.addEventListener("keydown", (event) => {
      if (this.overlaid && event.key === "Escape" && !event.defaultPrevented && !popoverOpen) {
        event.preventDefault();
        this.setOverlay(false);
      }
    });
    this.update();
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
    this.box.classList.toggle("plandl-3d-overlaid", on);
    // The page under the overlay must not scroll with the fingers that turn the model.
    document.documentElement.classList.toggle("plandl-3d-overlay-open", on);
    this.update();
  }

  /** The icon and the name follow the state, whoever changed it (the button, Esc, the browser). */
  private update(): void {
    if (this.overlaid && fullscreenElement() === this.box) {
      this.overlaid = false;
      this.box.classList.remove("plandl-3d-overlaid");
      document.documentElement.classList.remove("plandl-3d-overlay-open");
    }
    const full = this.active;
    const label = full ? "Exit full screen" : "Full screen";
    this.button.innerHTML = full ? EXIT_ICON : ENTER_ICON;
    this.button.setAttribute("aria-label", label);
    this.button.title = full ? "Exit full screen (Esc)" : "Show the model full screen";
    this.box.classList.toggle("plandl-3d-full", full);
    this.changed(full);
  }
}
