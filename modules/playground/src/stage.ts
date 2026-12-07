import type { ResolvedPlan } from "@plandl/core";
import { buildScene, normalizeDegrees, sunPatches } from "@plandl/renderer-3d";
import type { SunPatch } from "@plandl/renderer-3d";
import type { ModelView, PlanViewer3D, ViewOptions } from "@plandl/renderer-3d/viewer";
import { connectShadingButtons, showShading } from "./controls.js";
import type { PlanControls } from "./controls.js";
import { onShadingChange, shadingPreference } from "./shading-preference.js";
import { dragCompass } from "./compass-drag.js";
import { createSunPanel } from "./sun-panel.js";
import { FullscreenToggle } from "./fullscreen.js";
import { storeyIndex } from "./storey-picker.js";
import type { SunView } from "./view-state.js";

// The 2D / 3D switch and the Sun panel of one plan, shared by the plan viewers and the playground (controls.ts).
// "3D" swaps the drawing for a three.js model you can orbit, pan and zoom, with "Roof", "Walk", "Top", "Reset view" and
// full screen (fullscreen.ts) in the model's corner, where full screen also puts the Storey select; the storey select cuts the model away above the storey chosen
// (on a site, above a level of all its houses), and Roof puts back every roof and ceiling over the storeys shown.
// "Walk" puts you inside, at eye height, on that storey, with a hint along the model's top edge on how to move,
// shown for a few seconds with a mouse and not at all on a touch screen. On a site with two or more houses it first
// opens a menu over itself, of the houses by LABEL (or NAME), and walks into the one chosen.
// Shading, in the ⋯ menu, turns the model's ambient occlusion on or off, or leaves it to the device (Auto); it applies
// to every 3D view on the site and is remembered (shading-preference.ts). It is dimmed in 2D, where it means nothing.
// "Sun" opens the panel: in 2D the sunlit floor is drawn over the plan, in 3D the sun lights the model and casts its
// shadows. While Sun is on, a compass shows where north is: on the drawing in its bottom-right corner (drawn by the
// renderer), and over the 3D view in its bottom-left corner, turning with the camera. Dragging either sets north.
// three.js is not in this bundle: plandl-3d.js is loaded the first time a reader turns 3D on. Its address is the
// data-plandl-3d attribute of the script tag that loaded this bundle (or of any script tag, if the page runs it later).

/** How long the walking hint shows before it fades, seconds, and how long the fade takes, ms (plandl-controls.css). */
const HINT_SECONDS = 5;
const HINT_FADE_MS = 600;

type Viewer3DModule = { PlanViewer3D: new (container: HTMLElement) => PlanViewer3D };

const bundleUrl = (document.currentScript ?? document.querySelector("script[data-plandl-3d]"))?.getAttribute("data-plandl-3d") ?? undefined;
let loading: Promise<Viewer3DModule> | undefined;

function load3d(): Promise<Viewer3DModule> {
  const loaded = (window as unknown as { PlanDL3D?: Viewer3DModule }).PlanDL3D;
  if (loaded) return Promise.resolve(loaded);
  loading ??= new Promise<Viewer3DModule>((resolve, reject) => {
    if (!bundleUrl) {
      reject(new Error("The 3D view is not available on this page."));
      return;
    }
    const script = document.createElement("script");
    script.src = bundleUrl;
    script.async = true;
    script.onload = () => {
      const module = (window as unknown as { PlanDL3D?: Viewer3DModule }).PlanDL3D;
      if (module) resolve(module);
      else reject(new Error("The 3D view did not load."));
    };
    script.onerror = () => {
      loading = undefined;
      reject(new Error("The 3D view could not be loaded."));
    };
    document.head.append(script);
  });
  return loading;
}

function button(className: string, label: string, title: string, glyph: string): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.className = className;
  element.title = title;
  const icon = document.createElement("span");
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = glyph;
  element.append(icon, ` ${label}`);
  return element;
}

export interface StageParts {
  /** The element whose content is the drawing: it gets a box for the SVG and one for the 3D view. */
  canvas: HTMLElement;
  /** The controls under the plan (controls.ts). */
  controls: PlanControls;
  /** Draws the plan again (the host calls drawing and show from there). */
  redraw: () => void;
  /** Names the plan, so that its north is remembered (sun-panel.ts); without one, north is not remembered. */
  planKey?: string;
}

export class PlanStage {
  /** The SVG goes here. */
  readonly drawing: HTMLDivElement;
  private readonly box: HTMLDivElement;
  private readonly status: HTMLParagraphElement;
  private readonly walkButton: HTMLButtonElement;
  /** On a site with two or more houses, the menu Walk opens to choose which to walk into (walkMenuOpen). */
  private readonly walkMenu: HTMLDivElement;
  /** The model's corner: Sun, Roof, Walk, Top, Reset view and full screen, and in full screen the Storey select. */
  private readonly camera: HTMLDivElement;
  private readonly fullscreen: FullscreenToggle;
  /** Sun in the model's corner, shown only in full screen, where the line of controls is not. */
  private readonly sunButton: HTMLButtonElement;
  /** Roof in the model's corner, so it is at hand in full screen too; the line's Roof checkbox keeps its state. */
  private readonly roofButton: HTMLButtonElement;
  private readonly hint: HTMLParagraphElement;
  private hintTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly panel: ReturnType<typeof createSunPanel>;
  private readonly compass: HTMLDivElement;
  private readonly needle: SVGGElement;
  private redrawing = 0;
  private mode: "2d" | "3d" = "2d";
  private sun = false;
  private viewer?: PlanViewer3D;
  private plan?: ResolvedPlan;
  private storey?: number;
  private shownPlan?: ResolvedPlan;

  constructor(private readonly parts: StageParts) {
    const { controls } = parts;
    this.drawing = document.createElement("div");
    this.drawing.className = "plandl-drawing";
    this.box = document.createElement("div");
    this.box.className = "plandl-3d";
    this.box.hidden = true;
    this.status = document.createElement("p");
    this.status.className = "plandl-3d-status";
    // Walk, Top and Reset view sit in the model's corner, where map and model viewers keep them, not in the rows under it.
    const camera = (this.camera = document.createElement("div"));
    camera.className = "plandl-3d-camera";
    const top = button("plandl-3d-top", "Top", "Look straight down on the model, the top of the drawing up", "⊡");
    const reset = button("plandl-3d-reset", "Reset view", "Put the 3D view back where it started", "⌂");
    this.walkButton = button("plandl-3d-walk", "Walk", "Walk through the house at eye height, on the storey chosen", "\u{1F6B6}\u{FE0E}");
    this.walkButton.setAttribute("aria-pressed", "false");
    // Full screen shows the model alone, with these buttons, the hint and the compass, all inside the box, and the Sun
    // timeline over its top edge while Sun is on (fullscreenChanged); Sun joins the buttons there to turn it on and off.
    this.sunButton = button("plandl-3d-sun", "Sun", "Show the sun over the model, for a place, a day and a time", "☀");
    this.sunButton.setAttribute("aria-expanded", "false");
    this.fullscreen = new FullscreenToggle(this.box, (full) => this.fullscreenChanged(full));
    this.roofButton = button("plandl-3d-roof", "Roof", "Roof: every roof and ceiling over the storeys shown", "");
    this.roofButton.querySelector("span")!.innerHTML = '<svg viewBox="0 0 16 16"><path d="M1.5 8.5 8 2.5l6.5 6M3.5 7v6.5h9V7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    this.roofButton.setAttribute("aria-pressed", String(controls.roof.checked));
    // Walk and its menu of houses, which opens upwards over it, inside the box so that full screen keeps it.
    const walk = document.createElement("span");
    walk.className = "plandl-3d-walk-wrap";
    this.walkMenu = document.createElement("div");
    this.walkMenu.className = "plandl-3d-walk-menu";
    this.walkMenu.setAttribute("role", "menu");
    this.walkMenu.setAttribute("aria-label", "Walk into");
    this.walkMenu.id = `plandl-walk-${Math.random().toString(36).slice(2, 10)}`;
    this.walkMenu.hidden = true;
    walk.append(this.walkButton, this.walkMenu);
    camera.append(this.sunButton, this.roofButton, walk, top, reset, this.fullscreen.button);
    // When walking starts: how to move, along the model's top edge, clear of the compass and the buttons in the bottom
    // corners. It shows only with a mouse, since it names keys and clicks, and fades after HINT_SECONDS (showHint).
    this.hint = document.createElement("p");
    this.hint.className = "plandl-3d-hint";
    this.hint.textContent = "Drag to look round. W A S D or the arrow keys to walk, Shift to run; click the floor to go there, a door handle to shut or open the door. Esc to stop.";
    this.hint.hidden = true;
    // The compass over the model: drawn like the renderer's, turned to where north lies on screen.
    this.compass = document.createElement("div");
    this.compass.className = "plandl-3d-compass";
    this.compass.hidden = true;
    this.compass.title = "North. Drag to turn it";
    this.compass.innerHTML = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="46" fill="white" fill-opacity="0.92" stroke="#4a5568" stroke-width="2.5"/><g class="plandl-3d-needle"><polygon points="0,-26 10,0 -10,0" fill="#c53030"/><polygon points="0,26 10,0 -10,0" fill="#a0aec0"/><text y="-34" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-size="17" font-weight="700" fill="#c53030">N</text></g></svg>';
    this.needle = this.compass.querySelector<SVGGElement>(".plandl-3d-needle")!;
    this.box.append(this.status, this.hint, camera, this.compass);
    parts.canvas.replaceChildren(this.drawing, this.box);

    // The Sun panel opens directly under the line of controls that holds its button.
    this.panel = createSunPanel(() => this.sunChanged(), parts.planKey);
    controls.viewBar.after(this.panel.element);
    controls.sun.setAttribute("aria-controls", this.panel.element.id = `plandl-sun-${Math.random().toString(36).slice(2, 10)}`);
    this.sunButton.setAttribute("aria-controls", this.panel.element.id);
    this.sunButton.addEventListener("click", () => controls.sun.click());
    new ResizeObserver(() => this.fitHint()).observe(this.panel.element);

    controls.mode2d.addEventListener("click", () => this.setMode("2d"));
    controls.mode3d.addEventListener("click", () => this.setMode("3d"));
    controls.sun.addEventListener("click", () => this.showSun(!this.sun));
    // Drag the compass on the drawing, or over the model, to set north. On the drawing its bearing is north itself; over
    // the model the camera has turned and foreshortened it, so north moves by the angle between the pointer and the
    // needle, a few times over, until the needle lies under the pointer.
    dragCompass(this.drawing, (target) => target.closest(".plandl-compass"), (bearing) => this.panel.setNorth(bearing));
    dragCompass(this.compass, () => this.compass, (bearing) => {
      if (!this.viewer) return;
      let north = this.panel.state().north;
      for (let step = 0; step < 4; step += 1) {
        const turn = normalizeDegrees(bearing - this.viewer.northOnScreen(north) + 180) - 180;
        if (Math.abs(turn) < 0.5) break;
        north += turn;
      }
      this.panel.setNorth(north);
    });
    reset.addEventListener("click", () => this.viewer?.resetView());
    this.walkButton.addEventListener("click", () => {
      if (this.viewer?.isWalking) this.viewer.stopWalk();
      else if (this.houses().length > 1) this.openWalkMenu(this.walkMenu.hidden !== false);
      else this.viewer?.startWalk(this.storey ?? 0);
    });
    // The menu of houses closes on Escape, back to Walk, and on a press anywhere else; the arrow keys go up and down it.
    document.addEventListener("pointerdown", (event) => {
      if (!this.walkMenu.hidden && event.target instanceof Node && !walk.contains(event.target)) this.openWalkMenu(false);
    });
    this.walkMenu.addEventListener("keydown", (event) => {
      const items = [...this.walkMenu.querySelectorAll<HTMLButtonElement>("button")];
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        this.openWalkMenu(false);
        this.walkButton.focus({ preventScroll: true });
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        items[(at + step + items.length) % items.length]?.focus({ preventScroll: true });
      } else if (event.key === "Tab") this.openWalkMenu(false);
    });
    top.addEventListener("click", () => this.viewer?.topView());
    controls.roof.addEventListener("change", () => {
      this.roofButton.setAttribute("aria-pressed", String(controls.roof.checked));
      this.viewer?.set(this.viewOptions());
    });
    this.roofButton.addEventListener("click", () => controls.roof.click());
    connectShadingButtons(controls.shading);
    onShadingChange((shading) => {
      showShading(controls.shading, shading);
      this.viewer?.setShading(shading);
    });
    this.layout();
  }

  /** The houses Walk can go into: on a site, the plans it places (PLAN lines), each by its LABEL or NAME. */
  private houses(): Array<{ name: string; label: string }> {
    return (this.plan?.plans ?? []).map((placement) => ({ name: placement.name, label: placement.label ?? placement.name }));
  }

  /** Opens the menu of houses over Walk, its first house focused, or closes it. */
  private openWalkMenu(open: boolean): void {
    if (open) {
      this.walkMenu.replaceChildren(...this.houses().map(({ name, label }) => {
        const item = document.createElement("button");
        item.type = "button";
        item.setAttribute("role", "menuitem");
        item.textContent = label;
        item.addEventListener("click", () => {
          this.openWalkMenu(false);
          this.viewer?.startWalk(this.storey ?? 0, name);
        });
        return item;
      }));
    }
    this.walkMenu.hidden = !open;
    this.walkButton.setAttribute("aria-expanded", String(open));
    if (!open) return;
    // It lines up with Walk's right edge, unless that takes it past the model's left edge, as where the buttons wrap
    // on a phone and Walk starts a row: then it moves right, inside the box.
    this.walkMenu.style.right = "";
    const past = this.box.getBoundingClientRect().left + 4 - this.walkMenu.getBoundingClientRect().left;
    if (past > 0) this.walkMenu.style.right = `${-past}px`;
    this.walkMenu.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }

  /** Walk names its menu of houses on a site with two or more, and is a plain button otherwise. */
  private fitWalkButton(): void {
    const menu = this.houses().length > 1;
    if (!menu) this.openWalkMenu(false);
    for (const [name, value] of [["aria-haspopup", "menu"], ["aria-controls", this.walkMenu.id]] as const) {
      if (menu) this.walkButton.setAttribute(name, value);
      else this.walkButton.removeAttribute(name);
    }
    if (!menu) this.walkButton.removeAttribute("aria-expanded");
    else if (!this.walkButton.hasAttribute("aria-expanded")) this.walkButton.setAttribute("aria-expanded", "false");
    this.walkButton.title = menu ? "Walk through one of the houses at eye height, on the storey chosen" : "Walk through the house at eye height, on the storey chosen";
  }

  /** Opens or closes the Sun panel; opening it reads the remembered place and north, unless `restore` is false. */
  private showSun(on: boolean, restore = true): void {
    const { controls } = this.parts;
    this.sun = on;
    controls.sun.setAttribute("aria-expanded", String(on));
    this.sunButton.setAttribute("aria-expanded", String(on));
    this.panel.element.hidden = !on;
    if (on && restore) this.panel.restore();
    this.parts.redraw();
    this.turnCompass();
  }

  /** Whether the model is shown, not the drawing: a site's Storey select shows only then (storey-picker.ts). */
  get threeD(): boolean {
    return this.mode === "3d";
  }

  /** The stage's part of the figure's view (view-state.ts): 2D or 3D, Roof, the Sun panel, and how the model is seen. */
  view(): { mode: "2d" | "3d"; roof: boolean; sun?: SunView; model?: ModelView } {
    const view: { mode: "2d" | "3d"; roof: boolean; sun?: SunView; model?: ModelView } = { mode: this.mode, roof: this.parts.controls.roof.checked };
    if (this.sun) {
      const { settings, north } = this.panel.state();
      view.sun = { latitude: settings.latitude, longitude: settings.longitude, dayOfYear: settings.dayOfYear, minutes: settings.minutes, north };
    }
    if (this.mode === "3d" && this.viewer) view.model = this.viewer.modelView;
    return view;
  }

  /**
   * Shows the stage's part of a view: what is left out stays, except the Sun panel, which `sun: undefined` closes. The
   * model view applies once the 3D view has the plan, which this waits for.
   */
  async applyView(view: { mode?: "2d" | "3d"; roof?: boolean; sun?: SunView; model?: ModelView }): Promise<void> {
    const { controls } = this.parts;
    if (view.roof !== undefined && view.roof !== controls.roof.checked) {
      controls.roof.checked = view.roof;
      this.roofButton.setAttribute("aria-pressed", String(view.roof));
    }
    if ("sun" in view) {
      if (view.sun) {
        if (!this.sun) this.showSun(true, false);
        this.panel.set(view.sun);
      } else if (this.sun) this.showSun(false);
    }
    if (view.mode) this.setMode(view.mode);
    else this.parts.redraw();
    if (this.mode !== "3d") return;
    await this.show3d();
    if (view.model) this.viewer?.setModelView(view.model);
  }

  /**
   * The model entered or left full screen. The Sun timeline goes with it, over its top edge, and the Storey select
   * joins the buttons in its corner, first; both come back to the line of controls after. The focus stays where it
   * was, and while walking the model keeps it, so keys still walk.
   */
  private fullscreenChanged(full: boolean): void {
    const panel = this.panel?.element;
    if (!panel) return;
    const { controls } = this.parts;
    const storey = controls.storeyLabel;
    const active = document.activeElement;
    const focused = active instanceof HTMLElement && (panel.contains(active) || storey?.contains(active)) ? active : undefined;
    if (full && panel.parentElement !== this.box) this.box.append(panel);
    else if (!full && panel.parentElement === this.box) controls.viewBar.after(panel);
    if (storey && full && storey.parentElement !== this.camera) this.camera.prepend(storey);
    else if (storey && !full && storey.parentElement === this.camera) controls.sun.after(storey);
    if (this.viewer?.isWalking) this.box.querySelector<HTMLCanvasElement>(".plandl-3d-canvas")?.focus({ preventScroll: true });
    else focused?.focus({ preventScroll: true });
    this.fitHint();
  }

  /** In full screen with the Sun timeline over the model, the walking hint goes under it (plandl-controls.css). */
  private fitHint(): void {
    const panel = this.panel?.element;
    const over = panel !== undefined && panel.parentElement === this.box && !panel.hidden;
    this.box.style.setProperty("--plandl-3d-top", over ? `${panel.offsetHeight + 4}px` : "0px");
  }

  private setMode(mode: "2d" | "3d"): void {
    if (mode === this.mode) return;
    if (mode === "2d") {
      this.openWalkMenu(false);
      this.viewer?.stopWalk();
      void this.fullscreen.exit();
    }
    if (mode === "3d") this.box.style.height = `${Math.max(320, Math.min(this.drawing.offsetHeight || 480, window.innerHeight * 0.8))}px`;
    this.mode = mode;
    this.layout();
    this.parts.redraw();
  }

  /**
   * Shows the drawing or the model. The line keeps its shape left of the icons: the CSS swaps the Grid, Labels and
   * Clearances icons for Roof, which sit right of 2D / 3D, Sun and Storey.
   */
  private layout(): void {
    const three = this.mode === "3d";
    const { controls } = this.parts;
    this.drawing.hidden = three;
    this.box.hidden = !three;
    controls.root.dataset.mode = this.mode;
    controls.mode2d.setAttribute("aria-pressed", String(!three));
    controls.mode3d.setAttribute("aria-pressed", String(three));
    // m / ft only changes the drawing's numbers, Shading only the model's; Rotate and Mirror leave the menu in 3D (CSS).
    for (const button of controls.units) button.disabled = three;
    for (const button of controls.shading) button.disabled = !three;
    // Roof means nothing from inside: dimmed while walking, never removed, so the line keeps its shape.
    controls.roof.disabled = this.roofButton.disabled = this.viewer?.isWalking === true;
  }

  /** Extra options for renderSvg while the Sun panel is open in 2D: the sunlit floor, and the compass. */
  svgOptions(plan: ResolvedPlan): { sunlight?: SunPatch[]; north?: number } {
    if (!this.sun) return {};
    const { position, north } = this.panel.state();
    return { sunlight: sunPatches(plan, position, north), north };
  }

  /** Turns the compass over the model to where north lies on screen; hidden without the sun. */
  /**
   * The walking hint: shown when walking starts and faded out after HINT_SECONDS, and only where the main pointer is
   * a mouse or trackpad. On a touch screen it names keys there are none of, and covers a small view, so it stays hidden.
   */
  private showHint(walking: boolean): void {
    clearTimeout(this.hintTimer);
    this.hintTimer = undefined;
    this.hint.classList.remove("plandl-3d-hint-fading");
    const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    this.hint.hidden = !walking || touch;
    if (this.hint.hidden) return;
    this.hintTimer = setTimeout(() => {
      this.hint.classList.add("plandl-3d-hint-fading");
      this.hintTimer = setTimeout(() => {
        this.hint.hidden = true;
        this.hint.classList.remove("plandl-3d-hint-fading");
      }, HINT_FADE_MS);
    }, HINT_SECONDS * 1000);
  }

  private turnCompass(): void {
    this.compass.hidden = !this.sun || !this.viewer;
    if (this.compass.hidden || !this.viewer) return;
    this.needle.setAttribute("transform", `rotate(${this.viewer.northOnScreen(this.panel.state().north).toFixed(1)})`);
  }

  /** Called after each redraw with the plan drawn and the storey chosen (undefined for all). */
  show(plan: ResolvedPlan, storey?: string): void {
    this.plan = plan;
    this.fitWalkButton();
    // A storey's name, or on a site a level (storey-picker.ts), as the index the model counts storeys by.
    const chosen = storeyIndex(plan, storey);
    const moved = chosen !== this.storey;
    this.storey = chosen;
    // Choosing another storey while walking takes you there, in the house you are in (PlanViewer3D.startWalk).
    if (this.mode === "3d") void this.show3d().then(() => {
      if (moved && this.viewer?.isWalking) this.viewer.startWalk(this.storey ?? 0);
    });
  }

  /** The plan has errors: show the message in the drawing's place. */
  showError(message: HTMLElement): void {
    this.drawing.replaceChildren(message);
    this.drawing.hidden = false;
    this.box.hidden = true;
  }

  private viewOptions(): ViewOptions {
    const options: ViewOptions = { roof: this.parts.controls.roof.checked };
    if (this.storey !== undefined) options.storey = this.storey;
    if (this.sun) {
      const { position, north } = this.panel.state();
      options.sun = { azimuth: position.azimuth, altitude: position.altitude, north };
    }
    return options;
  }

  private async show3d(): Promise<void> {
    const plan = this.plan;
    if (!plan) return;
    this.layout();
    if (!this.viewer) {
      this.status.textContent = "Loading the 3D view…";
      try {
        const module = await load3d();
        if (!this.viewer) {
          this.viewer = new module.PlanViewer3D(this.box);
          this.viewer.setShading(shadingPreference());
          this.viewer.onRender = () => this.turnCompass();
          this.viewer.onWalkChange = (walking) => {
            this.walkButton.setAttribute("aria-pressed", String(walking));
            if (walking) this.openWalkMenu(false);
            this.showHint(walking);
            this.parts.controls.roof.disabled = this.roofButton.disabled = walking;
          };
        }
        this.status.textContent = "";
      } catch (error) {
        this.status.textContent = error instanceof Error ? error.message : String(error);
        return;
      }
    }
    if (this.plan !== plan) return;
    if (this.shownPlan === plan) {
      this.viewer.set(this.viewOptions());
      return;
    }
    this.shownPlan = plan;
    this.viewer.show(buildScene(plan), this.viewOptions());
  }

  /** A Sun control moved: light the model again, or draw the plan again once per frame while a slider or compass is dragged. */
  private sunChanged(): void {
    if (this.mode === "3d") {
      this.viewer?.set(this.viewOptions());
      this.turnCompass();
      return;
    }
    if (this.redrawing) return;
    this.redrawing = requestAnimationFrame(() => {
      this.redrawing = 0;
      this.parts.redraw();
    });
  }
}

/** The stage of a plan viewer figure (partials/plandl-view.html), or undefined when it has no canvas or controls. */
export function figureStage(view: HTMLElement, controls: PlanControls | undefined, redraw: () => void, planKey?: string): PlanStage | undefined {
  const canvas = view.querySelector<HTMLElement>(".plandl-view-canvas");
  if (!canvas || !controls) return undefined;
  return new PlanStage({ canvas, controls, redraw, planKey });
}
