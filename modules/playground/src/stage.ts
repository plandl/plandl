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
import { onlyHouse, walkAsks, walkHouses, walkStoreys } from "./walk-choices.js";
import type { Look, SunView } from "./view-state.js";

// The 2D / 3D switch and the Sun panel of one plan, shared by the plan viewers and the playground (controls.ts).
// "3D" swaps the drawing for a three.js model you can orbit, pan and zoom. Its corner holds Roof, the three modes of the
// view, Top, Outside and Walk, as one group, and full screen (fullscreen.ts), where Sun and the Storey select join them.
// Top, where 3D opens each time, looks straight down with the roofs off; Outside (VIEW_NAMES) looks from the front left,
// above, with the roofs on. Clicking the mode you are in puts its view back. In both the Storey select cuts the model
// away above the storey chosen (on a site, above a level of all its houses), and Roof puts back, or takes off, every
// roof and ceiling over the storeys shown. "Walk" puts you inside, at eye height, with a hint along the model's top edge
// on how to move, shown for a few seconds with a mouse and not at all on a touch screen. Where there is something to
// choose, the houses of a site or the storeys of a house (walk-choices.ts), Walk opens a menu of them over itself, and
// the ▾ beside it opens that menu again while you walk; the Storey select hides meanwhile. Esc, Walk again, or Top or
// Outside stop walking, back to the mode you came from or the one clicked.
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

/** The names of the 3D view's modes, on their buttons and in their titles; docs/content/docs/3d-view.md uses them too. */
const VIEW_NAMES = { top: "Top", outside: "Outside", walk: "Walk" } as const;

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

/** The stage's part of a figure's view (view-state.ts). */
export interface StageView {
  mode: "2d" | "3d";
  roof: boolean;
  /** In 3D: Top or Outside; while walking, the one Esc goes back to. */
  look?: Look;
  sun?: SunView;
  model?: ModelView;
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
  private readonly topButton: HTMLButtonElement;
  private readonly outsideButton: HTMLButtonElement;
  private readonly walkButton: HTMLButtonElement;
  /** ▾ beside Walk, where there is something to choose: opens the menu of houses and storeys, while walking too. */
  private readonly walkMore: HTMLButtonElement;
  /** The houses and storeys to walk into (openWalkMenu). */
  private readonly walkMenu: HTMLDivElement;
  /** The model's corner: Sun, Roof, Top, Outside, Walk and full screen, and in full screen the Storey select. */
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
  /** How the model is seen from outside: Top or Outside; while walking, the one Esc goes back to. */
  private look: Look = "top";
  /** A look to put the camera in once the model is shown: Top on turning 3D on. */
  private pendingLook?: Look;
  /** While this stage stops walking itself, flying back to its look: the viewer's onWalkChange has nothing to add. */
  private leaving = false;
  /** While a link's view is applied: its camera stands, even after walking. */
  private applying = false;
  /** The house and storey walked into last; the house is undefined outside a site or after a link put the walker in. */
  private walkHouse?: string;
  private walkStorey = 0;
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
    // Top, Outside and Walk sit in the model's corner, where map and model viewers keep them, not in the rows under it.
    const camera = (this.camera = document.createElement("div"));
    camera.className = "plandl-3d-camera";
    this.topButton = button("plandl-3d-top", VIEW_NAMES.top, `${VIEW_NAMES.top}: look straight down on the model, the top of the drawing up, with the roofs off`, "⊡");
    this.outsideButton = button("plandl-3d-outside", VIEW_NAMES.outside, `${VIEW_NAMES.outside}: look at the model from the front left, above it, with the roofs on`, "⌂");
    this.walkButton = button("plandl-3d-walk", VIEW_NAMES.walk, "", "\u{1F6B6}\u{FE0E}");
    this.walkMore = document.createElement("button");
    this.walkMore.type = "button";
    this.walkMore.className = "plandl-3d-walk-more";
    this.walkMore.innerHTML = '<span aria-hidden="true">▾</span>';
    this.walkMore.hidden = true;
    for (const mode of [this.topButton, this.outsideButton, this.walkButton]) mode.setAttribute("aria-pressed", "false");
    // Full screen shows the model alone, with these buttons, the hint and the compass, all inside the box, and the Sun
    // timeline over its top edge while Sun is on (fullscreenChanged); Sun joins the buttons there to turn it on and off.
    this.sunButton = button("plandl-3d-sun", "Sun", "Show the sun over the model, for a place, a day and a time", "☀");
    this.sunButton.setAttribute("aria-expanded", "false");
    this.fullscreen = new FullscreenToggle(this.box, (full) => this.fullscreenChanged(full));
    this.roofButton = button("plandl-3d-roof", "Roof", "Roof: every roof and ceiling over the storeys shown", "");
    this.roofButton.querySelector("span")!.innerHTML = '<svg viewBox="0 0 16 16"><path d="M1.5 8.5 8 2.5l6.5 6M3.5 7v6.5h9V7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    this.roofButton.setAttribute("aria-pressed", String(controls.roof.checked));
    // The three modes, one group, with ▾ and the menu of houses and storeys, which opens upwards over them, inside the
    // box so that full screen keeps it.
    const modes = document.createElement("span");
    modes.className = "plandl-3d-modes";
    modes.setAttribute("role", "group");
    modes.setAttribute("aria-label", "View");
    this.walkMenu = document.createElement("div");
    this.walkMenu.className = "plandl-3d-walk-menu";
    this.walkMenu.setAttribute("role", "menu");
    this.walkMenu.setAttribute("aria-label", "Walk into");
    this.walkMenu.id = `plandl-walk-${Math.random().toString(36).slice(2, 10)}`;
    this.walkMenu.hidden = true;
    this.walkMore.setAttribute("aria-haspopup", "menu");
    this.walkMore.setAttribute("aria-controls", this.walkMenu.id);
    this.walkMore.setAttribute("aria-expanded", "false");
    modes.append(this.topButton, this.outsideButton, this.walkButton, this.walkMore, this.walkMenu);
    camera.append(this.sunButton, this.roofButton, modes, this.fullscreen.button);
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
    this.topButton.addEventListener("click", () => this.chooseLook("top"));
    this.outsideButton.addEventListener("click", () => this.chooseLook("outside"));
    // Walk walks in, or asks where first; while walking it stops, and ▾ asks again.
    this.walkButton.addEventListener("click", () => {
      if (this.viewer?.isWalking) this.chooseLook(this.look);
      else if (this.plan && walkAsks(this.plan)) this.openWalkMenu(this.walkMenu.hidden !== false);
      else this.walkInto(this.plan ? onlyHouse(this.plan) : undefined, this.storey ?? 0);
    });
    this.walkMore.addEventListener("click", () => this.openWalkMenu(this.walkMenu.hidden !== false));
    // The menu closes on Escape, back to Walk (or into the model while walking, so keys walk), and on a press anywhere
    // else; the arrow keys, Home and End go through it.
    document.addEventListener("pointerdown", (event) => {
      if (!this.walkMenu.hidden && event.target instanceof Node && !modes.contains(event.target)) this.openWalkMenu(false);
    });
    this.walkMenu.addEventListener("keydown", (event) => {
      const items = [...this.walkMenu.querySelectorAll<HTMLButtonElement>("button")];
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      const go = (index: number): void => items[(index + items.length) % items.length]?.focus({ preventScroll: true });
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        this.openWalkMenu(false);
        this.focusAfterMenu();
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        go(at + (event.key === "ArrowDown" ? 1 : -1));
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        go(event.key === "Home" ? 0 : -1);
      } else if (event.key === "Tab") this.openWalkMenu(false);
    });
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

  /**
   * Shows how the model is seen from outside: Top, straight down with the roofs off, or Outside, from the front left
   * with the roofs on. Choosing it again puts its view and its roofs back; while walking it stops, flying out to it.
   */
  private chooseLook(look: Look): void {
    this.look = look;
    this.openWalkMenu(false);
    this.setRoof(look === "outside");
    this.leaving = true;
    try {
      if (look === "top") this.viewer?.topView();
      else this.viewer?.resetView();
    } finally {
      this.leaving = false;
    }
    this.showModes();
  }

  /** Sets Roof, in the corner and in the line, and shows the model with it. */
  private setRoof(on: boolean): void {
    const { controls } = this.parts;
    controls.roof.checked = on;
    this.roofButton.setAttribute("aria-pressed", String(on));
    if (this.mode === "3d") this.viewer?.set(this.viewOptions());
  }

  /**
   * Walks into a house (on a site; undefined elsewhere) on a storey, or on its ground floor when it is not that high, as
   * PlanViewer3D.startWalk does; while walking, it goes straight there.
   */
  private walkInto(house: string | undefined, storey: number): void {
    if (!this.viewer || !this.plan) return;
    const storeys = walkStoreys(this.plan, house);
    const level = storeys.length > 0 ? (storey < storeys.length ? storey : 0) : storey;
    this.walkHouse = house;
    this.walkStorey = level;
    this.viewer.startWalk(level, house);
    this.showModes();
  }

  /** The storey the walker stands on now, lowest first, as they may have climbed the stairs; else the one walked onto. */
  private currentStorey(): number {
    return this.viewer?.modelView.walk?.storey ?? this.walkStorey;
  }

  /**
   * Fills the menu: the houses of a site with two or more, then the storeys of the house you are in (or of the plan),
   * where there are two or more. While walking, where you are is checked.
   */
  private fillWalkMenu(): void {
    const plan = this.plan;
    if (!plan) return;
    const walking = this.viewer?.isWalking === true;
    const house = walking ? this.walkHouse ?? onlyHouse(plan) : onlyHouse(plan);
    const storey = walking ? this.currentStorey() : undefined;
    const section = (title: string, items: HTMLButtonElement[]): HTMLElement[] => {
      if (items.length === 0) return [];
      const group = document.createElement("div");
      group.className = "plandl-3d-walk-group";
      group.setAttribute("role", "group");
      const heading = document.createElement("div");
      heading.className = "plandl-3d-walk-heading";
      heading.id = `${this.walkMenu.id}-${title.toLowerCase()}`;
      heading.textContent = title;
      heading.setAttribute("aria-hidden", "true");
      group.setAttribute("aria-labelledby", heading.id);
      group.append(heading, ...items);
      return [group];
    };
    const item = (label: string, checked: boolean, choose: () => void): HTMLButtonElement => {
      const element = document.createElement("button");
      element.type = "button";
      element.setAttribute("role", "menuitemradio");
      element.setAttribute("aria-checked", String(checked));
      element.textContent = label;
      element.addEventListener("click", choose);
      return element;
    };
    // A house walks you in at once, on the storey you are on (or the one the Storey select shows), and the menu stays
    // open on its storeys, if it has two or more; a storey walks you there and closes the menu.
    const houses = walkHouses(plan).map(({ name, label }, index) =>
      item(label, walking && name === this.walkHouse, () => {
        this.walkInto(name, this.viewer?.isWalking ? this.currentStorey() : this.storey ?? 0);
        if (walkStoreys(plan, name).length === 0) {
          this.openWalkMenu(false);
          return;
        }
        this.fillWalkMenu();
        this.placeWalkMenu();
        this.walkMenu.querySelectorAll<HTMLButtonElement>("button")[index]?.focus({ preventScroll: true });
      })
    );
    const storeys = walkStoreys(plan, house).map(({ index, label }) =>
      item(label, storey === index, () => {
        this.openWalkMenu(false);
        this.walkInto(house, index);
      })
    );
    this.walkMenu.replaceChildren(...section("House", houses), ...section("Storey", storeys));
  }

  /** Opens the menu of houses and storeys over Walk, where you are (or the first) focused, or closes it. */
  private openWalkMenu(open: boolean): void {
    if (open) this.fillWalkMenu();
    this.walkMenu.hidden = !open;
    this.walkMore.setAttribute("aria-expanded", String(open));
    if (this.walkButton.hasAttribute("aria-haspopup")) this.walkButton.setAttribute("aria-expanded", String(open));
    if (!open) return;
    this.placeWalkMenu();
    const items = [...this.walkMenu.querySelectorAll<HTMLButtonElement>("button")];
    (items.find((item) => item.getAttribute("aria-checked") === "true") ?? items[0])?.focus({ preventScroll: true });
  }

  /**
   * It lines up with the group's right edge, unless that takes it past the model's left edge, as where the buttons wrap
   * on a phone: then it moves right, inside the box. It is no taller than the room above the buttons, and scrolls.
   */
  private placeWalkMenu(): void {
    const menu = this.walkMenu;
    menu.style.right = "";
    menu.style.maxHeight = "";
    const box = this.box.getBoundingClientRect();
    const past = box.left + 4 - menu.getBoundingClientRect().left;
    if (past > 0) menu.style.right = `${-past}px`;
    const room = menu.getBoundingClientRect().bottom - box.top - 8;
    if (menu.offsetHeight > room) menu.style.maxHeight = `${Math.max(120, room)}px`;
  }

  /** After the menu closes on Escape: into the model while walking, so that keys walk; else back to Walk. */
  private focusAfterMenu(): void {
    if (this.viewer?.isWalking) this.box.querySelector<HTMLCanvasElement>(".plandl-3d-canvas")?.focus({ preventScroll: true });
    else this.walkButton.focus({ preventScroll: true });
  }

  /**
   * Shows which mode is on, Top, Outside or Walk, and what Walk does: ask where (with ▾ beside it, to ask again while
   * walking), walk in at once, or stop. The Storey select hides while walking (plandl-controls.css).
   */
  private showModes(): void {
    const walking = this.viewer?.isWalking === true;
    const asks = this.plan !== undefined && walkAsks(this.plan);
    this.topButton.setAttribute("aria-pressed", String(!walking && this.look === "top"));
    this.outsideButton.setAttribute("aria-pressed", String(!walking && this.look === "outside"));
    this.walkButton.setAttribute("aria-pressed", String(walking));
    for (const element of [this.parts.controls.root, this.box]) {
      if (walking) element.dataset.walking = "";
      else delete element.dataset.walking;
    }
    this.walkMore.hidden = !asks;
    if (!asks && !this.walkMenu.hidden) this.openWalkMenu(false);
    const houses = this.plan !== undefined && walkHouses(this.plan).length > 0;
    const where = houses ? "the house and the storey" : "the storey";
    this.walkMore.title = `Choose ${where} to walk in`;
    this.walkMore.setAttribute("aria-label", this.walkMore.title);
    if (asks && !walking) {
      this.walkButton.setAttribute("aria-haspopup", "menu");
      this.walkButton.setAttribute("aria-controls", this.walkMenu.id);
      this.walkButton.setAttribute("aria-expanded", String(!this.walkMenu.hidden));
    } else for (const name of ["aria-haspopup", "aria-controls", "aria-expanded"]) this.walkButton.removeAttribute(name);
    this.walkButton.title = walking
      ? `Stop walking, back to ${VIEW_NAMES[this.look]} (Esc)`
      : asks ? `Walk through ${houses ? "a house" : "the house"} at eye height: choose ${where} first` : "Walk through the house at eye height";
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

  /**
   * The stage's part of the figure's view (view-state.ts): 2D or 3D, Roof, the Sun panel, and in 3D how the model is
   * seen, with its look, Top or Outside (while walking, the one Esc goes back to).
   */
  view(): StageView {
    const view: StageView = { mode: this.mode, roof: this.parts.controls.roof.checked };
    if (this.mode === "3d") view.look = this.look;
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
  async applyView(view: Partial<StageView>): Promise<void> {
    if ("sun" in view) {
      if (view.sun) {
        if (!this.sun) this.showSun(true, false);
        this.panel.set(view.sun);
      } else if (this.sun) this.showSun(false);
    }
    // Turning 3D on opens on Top, with the roofs off: the view's own look and Roof then go over that.
    const changed = view.mode !== undefined && view.mode !== this.mode;
    if (view.mode) this.setMode(view.mode);
    if (view.look) {
      this.look = view.look;
      if (this.mode === "3d") this.pendingLook = view.look;
    }
    if (view.model?.camera || view.model?.walk) this.pendingLook = undefined;
    if (view.roof !== undefined) this.setRoof(view.roof);
    this.showModes();
    if (!changed) this.parts.redraw();
    if (this.mode !== "3d") return;
    await this.show3d();
    if (!view.model) return;
    this.applying = true;
    try {
      this.viewer?.setModelView(view.model);
    } finally {
      this.applying = false;
    }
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

  /** Shows the drawing or the model; the model opens on Top each time, looking straight down with the roofs off. */
  private setMode(mode: "2d" | "3d"): void {
    if (mode === this.mode) return;
    if (mode === "2d") {
      this.openWalkMenu(false);
      this.leaving = true;
      try {
        this.viewer?.stopWalk();
      } finally {
        this.leaving = false;
      }
      void this.fullscreen.exit();
    } else {
      this.look = "top";
      this.pendingLook = "top";
      const { controls } = this.parts;
      controls.roof.checked = false;
      this.roofButton.setAttribute("aria-pressed", "false");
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
    this.showModes();
  }

  /** Extra options for renderSvg while the Sun panel is open in 2D: the sunlit floor, and the compass. */
  svgOptions(plan: ResolvedPlan): { sunlight?: SunPatch[]; north?: number } {
    if (!this.sun) return {};
    const { position, north } = this.panel.state();
    return { sunlight: sunPatches(plan, position, north), north };
  }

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

  /** Turns the compass over the model to where north lies on screen; hidden without the sun. */
  private turnCompass(): void {
    this.compass.hidden = !this.sun || !this.viewer;
    if (this.compass.hidden || !this.viewer) return;
    this.needle.setAttribute("transform", `rotate(${this.viewer.northOnScreen(this.panel.state().north).toFixed(1)})`);
  }

  /** Called after each redraw with the plan drawn and the storey chosen (undefined for all). */
  show(plan: ResolvedPlan, storey?: string): void {
    this.plan = plan;
    // A storey's name, or on a site a level (storey-picker.ts), as the index the model counts storeys by.
    this.storey = storeyIndex(plan, storey);
    // The houses and storeys may have changed (in the playground): Walk and its menu follow.
    if (this.walkHouse !== undefined && !(plan.plans ?? []).some((placement) => placement.name === this.walkHouse)) this.walkHouse = undefined;
    this.showModes();
    if (!this.walkMenu.hidden) this.fillWalkMenu();
    if (this.mode === "3d") void this.show3d();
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
    let created = false;
    if (!this.viewer) {
      this.status.textContent = "Loading the 3D view…";
      try {
        const module = await load3d();
        if (!this.viewer) {
          created = true;
          this.viewer = new module.PlanViewer3D(this.box);
          this.viewer.setShading(shadingPreference());
          this.viewer.onRender = () => this.turnCompass();
          this.viewer.onWalkChange = (walking) => this.walkChanged(walking);
        }
        this.status.textContent = "";
      } catch (error) {
        this.status.textContent = error instanceof Error ? error.message : String(error);
        return;
      }
    }
    if (this.plan !== plan) return;
    if (this.shownPlan === plan) this.viewer.set(this.viewOptions());
    else {
      this.shownPlan = plan;
      this.viewer.show(buildScene(plan), this.viewOptions());
    }
    if (!this.pendingLook) return;
    // A new view sizes its canvas on the next frame (PlanViewer3D.fit), and the top view fits the model to its shape.
    if (created) await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const look = this.pendingLook;
    this.pendingLook = undefined;
    if (!look || this.mode !== "3d" || this.viewer.isWalking) return;
    if (look === "top") this.viewer.topView(true);
    else this.viewer.resetView();
  }

  /**
   * Walking started or stopped, from here, from a link or from the model itself (Esc, or a plan that leaves no floor to
   * stand on). Stopped from the model, it flies out to the first view, Outside's: from Top it goes on to the top.
   */
  private walkChanged(walking: boolean): void {
    if (!walking && !this.leaving && !this.applying && this.look === "top") this.viewer?.topView();
    if (!walking) this.openWalkMenu(false);
    this.showHint(walking);
    this.layout();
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
