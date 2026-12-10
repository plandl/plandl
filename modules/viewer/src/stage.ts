import type { ResolvedPlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { buildScene, normalizeDegrees, seasonAt, sunPatches, WalkWorld } from "@plandl/3d";
import type { Scene3D, SunPatch } from "@plandl/3d";
import type { ModelView, PlanViewer3D, ViewOptions } from "@plandl/3d/viewer";
import { connectShadingButtons, connectWalkingButtons, showShading, showWalking } from "./controls.js";
import type { PlanControls } from "./controls.js";
import { onShadingChange, shadingPreference } from "./shading-preference.js";
import { onWalkingChange, walkingPreference } from "./walking-preference.js";
import { dragCompass } from "./compass-drag.js";
import { createSunPanel } from "./sun-panel.js";
import { FullscreenToggle } from "./fullscreen.js";
import { storeyChoices, storeyIndex } from "./storey-picker.js";
import { onlyHouse, walkAsks, walkHouses, walkStoreys } from "./walk-choices.js";
import { connectWalkPress, touchCapable } from "./walk-press.js";
import type { WalkPress, WalkSpot } from "./walk-press.js";
import { connectPanZoom } from "./pan-zoom.js";
import type { PanZoom } from "./pan-zoom.js";
import { sheetFrame } from "./drawing-point.js";
import type { SheetFrame } from "./drawing-point.js";
import type { Look, SunView } from "./view-state.js";

// The 2D / 3D switch and the Sun panel of one plan, shared by the plan viewers and the playground (controls.ts).
// "3D" swaps the drawing for a three.js model you can orbit, pan and zoom. Its corner holds the three modes of the view,
// Top, Outside and Walk, as one group, and full screen (fullscreen.ts), where 2D and Sun join them. The mode decides the
// roofs: Top, where 3D opens each time, looks straight down with every roof and ceiling off; Outside (VIEW_NAMES) looks
// from the front left, above, with them on; and walking puts them on (PlanViewer3D). Clicking the mode you are in puts
// its view back. In 3D the line's Storey select hides (style/controls.css): where there are storeys, a ▾ beside Top
// opens a menu of them instead (fillTopMenu), and Top cuts the model away above the storey chosen (on a site, above a
// level of all its houses). The select stays the record of the choice, so 2D and Top show the same storey, and the
// menu sets it. Outside shows the whole house, its roofs on, and keeps the storey for when Top comes back. "Walk" puts
// you inside, at eye height, with a hint along the model's top edge on how to move, shown for a few seconds with a
// mouse and not at all on a touch screen. Where there is something to choose, the houses of a site or the storeys of a
// house (walk-choices.ts), Walk opens a menu of them over itself. The ▾ beside it opens that menu, while you walk too;
// its first choice, "Outside, at the front door", puts you on the ground a few metres in front of the way in, facing
// it (on a site, the house's you are in, or the site's gate), and where there is nothing else to choose "Inside" goes
// back in as Walk does. Esc, Walk again, or Top or Outside stop walking, back to the mode you came from or the one clicked; choosing a
// storey in Top's menu stops walking too, flying out to Top.
// A press on the 2D drawing walks in there (walk-press.ts): on a floor someone could stand on, a person shows with the
// way they look; dragging turns them, and letting go turns 3D on and flies down from Top to their eyes, on the storey
// drawn (the one pressed, where storeys stand side by side) and in the house pressed on a site. Esc goes back to Top.
// On a touch screen, where a finger scrolls the page, Walk in the drawing's corner arms that for the next touch.
// Full screen is the page's viewer enlarged (fullscreen.ts): the whole stage, the drawing and the model, from a button in
// the bottom-right corner of either (left of the drawing's compass while Sun is on, placeCorner), with the line of
// controls along the bottom edge, under the view, and the Sun panel under that, as on the page. The same pieces stay in
// the same places in 2D and 3D: only the icons that belong to one view change, as on the page. The drawing fills the
// view at the largest size that fits; the wheel, a pinch, + and − zoom it, a drag pans it once zoomed (pan-zoom.ts), and
// Fit, beside full screen in its corner, fits it again. Switching between 2D and 3D, or walking in from the drawing,
// stays full screen; leaving puts the controls back under the plan.
// Shading, in the ⋯ menu, turns the model's ambient occlusion on or off, or leaves it to the device (Auto); it applies
// to every 3D view on the site and is remembered (shading-preference.ts). It is dimmed in 2D, where it means nothing.
// Walking, beside it, lets Walk pass through furniture, inner walls and shut doors (Free, the default) or stops it at
// them (Solid), while walking too; remembered the same way (walking-preference.ts), and dimmed in 2D. A press on the
// drawing is refused on furniture or in a wall either way.
// "Sun" opens the panel: in 2D the sunlit floor is drawn over the plan, in 3D the sun lights the model and casts its
// shadows. While Sun is on, a compass shows where north is: on the drawing in its bottom-right corner (drawn by the
// renderer), and over the 3D view in its bottom-left corner, turning with the camera. Dragging either sets north.
// three.js is not in this bundle: the 3D view (@plandl/3d/viewer) is loaded the first time a reader turns 3D on, from
// where setThreeSource says (mountViewer's `three`), by default plandl-3d.js at the data-plandl-3d attribute of the
// script tag that loaded this bundle.

/** How long the walking hint shows before it fades, seconds, and how long the fade takes, ms (style/controls.css). */
const HINT_SECONDS = 5;
const HINT_FADE_MS = 600;

/** The names of the 3D view's modes, on their buttons and in their titles; docs/content/docs/3d-view.md uses them too. */
const VIEW_NAMES = { top: "Top", outside: "Outside", walk: "Walk" } as const;

/** What the 3D view needs from @plandl/3d/viewer: the module itself, or plandl-3d.js's global PlanDL3D. */
export type Viewer3DModule = { PlanViewer3D: new (container: HTMLElement) => PlanViewer3D };
/** Where the 3D view comes from: a function that loads it (an import()), or the address of plandl-3d.js. */
export type ThreeSource = string | (() => Promise<Viewer3DModule>);

const scriptUrl = (document.currentScript ?? document.querySelector("script[data-plandl-3d]"))?.getAttribute("data-plandl-3d") ?? undefined;
let source: ThreeSource | undefined;
let loading: Promise<Viewer3DModule> | undefined;

/**
 * Sets where the 3D view comes from, for every viewer on the page, until it has loaded. Without it: the global
 * PlanDL3D, if a page has loaded plandl-3d.js already, else the address in the data-plandl-3d attribute of the script
 * tag that loaded this bundle (or of any script tag, if the page runs it later).
 */
export function setThreeSource(three: ThreeSource): void {
  source = three;
}

function globalModule(): Viewer3DModule | undefined {
  return (window as unknown as { PlanDL3D?: Viewer3DModule }).PlanDL3D;
}

function load3d(): Promise<Viewer3DModule> {
  const loaded = globalModule();
  if (loaded) return Promise.resolve(loaded);
  if (typeof source === "function") {
    const load = source;
    loading ??= load().catch((error: unknown) => {
      loading = undefined;
      throw error instanceof Error ? error : new Error("The 3D view could not be loaded.");
    });
    return loading;
  }
  const bundleUrl = source ?? scriptUrl;
  loading ??= new Promise<Viewer3DModule>((resolve, reject) => {
    if (!bundleUrl) {
      reject(new Error("The 3D view is not available on this page."));
      return;
    }
    const script = document.createElement("script");
    script.src = bundleUrl;
    script.async = true;
    script.onload = () => {
      const module = globalModule();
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

/** The menus over the modes: Top's storeys, and Walk's houses and storeys. */
type MenuName = "top" | "walk";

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

/** A ▾ that opens a menu: hidden until there is something in it. */
function menuButton(className: string, menu: HTMLElement): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.className = `plandl-3d-more ${className}`;
  element.innerHTML = '<span aria-hidden="true">▾</span>';
  element.hidden = true;
  element.setAttribute("aria-haspopup", "menu");
  element.setAttribute("aria-controls", menu.id);
  element.setAttribute("aria-expanded", "false");
  return element;
}

/** A menu that opens over the modes, closed. */
function menuElement(className: string, label: string): HTMLDivElement {
  const element = document.createElement("div");
  element.className = `plandl-3d-menu ${className}`;
  element.setAttribute("role", "menu");
  element.setAttribute("aria-label", label);
  element.id = `${className}-${Math.random().toString(36).slice(2, 10)}`;
  element.hidden = true;
  return element;
}

/** One of a menu's choices: where you are is checked. */
function menuItem(label: string, checked: boolean, choose: () => void): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.setAttribute("role", "menuitemradio");
  element.setAttribute("aria-checked", String(checked));
  element.textContent = label;
  element.addEventListener("click", choose);
  return element;
}

/** A titled group of a menu's items, or nothing without items. */
function menuSection(menu: HTMLElement, title: string, items: HTMLButtonElement[]): HTMLElement[] {
  if (items.length === 0) return [];
  const group = document.createElement("div");
  group.className = "plandl-3d-menu-group";
  group.setAttribute("role", "group");
  const heading = document.createElement("div");
  heading.className = "plandl-3d-menu-heading";
  heading.id = `${menu.id}-${title.toLowerCase()}`;
  heading.textContent = title;
  heading.setAttribute("aria-hidden", "true");
  group.setAttribute("aria-labelledby", heading.id);
  group.append(heading, ...items);
  return [group];
}

/** The stage's part of a figure's view (view-state.ts). */
export interface StageView {
  mode: "2d" | "3d";
  /** In 3D: Top or Outside, which decides the roofs; while walking, the one Esc goes back to. */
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
  /** Whether the drawing's and the model's corners offer full screen; true unless false (a frame that refuses it). */
  fullscreen?: boolean;
}

export class PlanStage {
  /** The SVG goes here. */
  readonly drawing: HTMLDivElement;
  private readonly box: HTMLDivElement;
  private readonly status: HTMLParagraphElement;
  private readonly topButton: HTMLButtonElement;
  private readonly outsideButton: HTMLButtonElement;
  private readonly walkButton: HTMLButtonElement;
  /** ▾ beside Top, for a plan or site with storeys: opens the menu of storeys to cut the model away above. */
  private readonly topMore: HTMLButtonElement;
  /** The storeys Top shows (fillTopMenu). */
  private readonly topMenu: HTMLDivElement;
  /** ▾ beside Walk, where there is something to choose: opens the menu of houses and storeys, while walking too. */
  private readonly walkMore: HTMLButtonElement;
  /** The houses and storeys to walk into (fillWalkMenu). */
  private readonly walkMenu: HTMLDivElement;
  private readonly toggle: FullscreenToggle;
  /** The drawing's bottom-right corner, as the model's: full screen, and Fit while zoomed in. */
  private readonly corner: HTMLDivElement;
  /** Fits the zoomed drawing again; shown only while it is zoomed in, in full screen (placeCorner). */
  private readonly fitButton: HTMLButtonElement;
  /** Arms walking in from the drawing on a touch screen (walk-press.ts); shown only where there is one. */
  private readonly armButton: HTMLButtonElement;
  /** While walk-in is armed: what the next touch does, along the drawing's top edge. */
  private readonly armHint: HTMLParagraphElement;
  /** Where the line of controls stands under the plan while full screen has it (placeControls). */
  private home?: Comment;
  /** How tall the plan stood on the page when full screen began: the model takes that height after it (modelHeight). */
  private pageHeight = 0;
  private readonly press: WalkPress;
  private readonly zoom: PanZoom;
  /** The drawing's viewBox when last shown: a new one (Rotate, a storey) fits it again. */
  private sheet = "";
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
  /** The plan's model and what can be stood on in it, built once for both the drawing's presses and the 3D view. */
  private built?: { plan: ResolvedPlan; scene: Scene3D; world?: WalkWorld };
  /** The frames of drawings without their grid drawn (drawing-point.ts), found by drawing them again with it. */
  private readonly frames = new WeakMap<SVGSVGElement, SheetFrame | undefined>();
  /** Where a press on the drawing walks in, once the model is shown. */
  private pendingWalk?: WalkSpot;
  /** Resolves walkIn's promise once show3d has begun the pending walk (or could not). */
  private walkBegun?: () => void;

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
    const camera = document.createElement("div");
    camera.className = "plandl-3d-camera";
    this.topButton = button("plandl-3d-top", VIEW_NAMES.top, `${VIEW_NAMES.top}: look straight down on the model, the top of the drawing up, with the roofs off`, "⊡");
    this.outsideButton = button("plandl-3d-outside", VIEW_NAMES.outside, `${VIEW_NAMES.outside}: look at the model from the front left, above it, with the roofs on`, "⌂");
    this.walkButton = button("plandl-3d-walk", VIEW_NAMES.walk, "", "\u{1F6B6}\u{FE0E}");
    this.topMenu = menuElement("plandl-3d-top-menu", "Storey");
    this.topMore = menuButton("plandl-3d-top-more", this.topMenu);
    this.walkMenu = menuElement("plandl-3d-walk-menu", "Walk into");
    this.walkMore = menuButton("plandl-3d-walk-more", this.walkMenu);
    for (const mode of [this.topButton, this.outsideButton, this.walkButton]) mode.setAttribute("aria-pressed", "false");
    // The three modes, one group, with a ▾ beside Top for the storeys and one beside Walk for the houses and storeys to
    // walk into. Their menus open upwards over the group, inside the box so that full screen keeps them.
    const modes = document.createElement("span");
    modes.className = "plandl-3d-modes";
    modes.setAttribute("role", "group");
    modes.setAttribute("aria-label", "View");
    modes.append(this.topButton, this.topMore, this.outsideButton, this.walkButton, this.walkMore, this.topMenu, this.walkMenu);
    camera.append(modes);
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
    this.corner = document.createElement("div");
    this.corner.className = "plandl-drawing-corner";
    this.fitButton = document.createElement("button");
    this.fitButton.type = "button";
    this.fitButton.className = "plandl-drawing-fit";
    this.fitButton.textContent = "Fit";
    this.fitButton.title = "Fit the whole drawing on the screen (0, or double-click)";
    this.fitButton.hidden = true;
    // A finger on the drawing scrolls the page, so on a touch screen Walk, left of the others, arms walking in: the next
    // touch on a floor puts the person down (walk-press.ts). With a mouse a press does that, and the button stays hidden.
    this.armButton = button("plandl-drawing-walk", VIEW_NAMES.walk, "Walk in: touch a floor, drag to face a way, and let go", "\u{1F6B6}\u{FE0E}");
    this.armButton.setAttribute("aria-pressed", "false");
    const touch = window.matchMedia("(any-pointer: coarse)");
    const showArm = (): void => {
      this.armButton.hidden = !touchCapable(touch.matches, navigator.maxTouchPoints ?? 0);
      if (this.armButton.hidden) this.press?.arm(false);
    };
    showArm();
    touch.addEventListener("change", showArm);
    this.corner.append(this.armButton, this.fitButton);
    this.armHint = document.createElement("p");
    this.armHint.className = "plandl-3d-hint plandl-drawing-hint";
    this.armHint.setAttribute("role", "status");
    this.armHint.textContent = "Touch a floor, drag to face a way";
    this.armHint.hidden = true;
    parts.canvas.classList.add("plandl-stage");
    parts.canvas.replaceChildren(this.drawing, this.corner, this.armHint, this.box);
    // The person a press puts down is drawn over the SVG, in its box (walk-press.ts).
    this.drawing.style.position = "relative";
    this.press = connectWalkPress(this.drawing, {
      plan: () => this.plan,
      world: () => this.walkWorld(),
      frame: (svg) => this.frameOf(svg),
      enabled: () => this.mode === "2d" && !this.drawing.hidden,
      walk: (spot) => this.walkFromDrawing(spot),
      armed: (on) => this.showArmed(on)
    });
    this.armButton.addEventListener("click", () => this.press.arm(!this.press.armed));

    // The Sun panel opens directly under the line of controls that holds its button.
    this.panel = createSunPanel(() => this.sunChanged(), parts.planKey);
    controls.viewBar.after(this.panel.element);
    controls.sun.setAttribute("aria-controls", this.panel.element.id = `plandl-sun-${Math.random().toString(36).slice(2, 10)}`);

    controls.mode2d.addEventListener("click", () => this.setMode("2d"));
    controls.mode3d.addEventListener("click", () => this.setMode("3d"));
    controls.sun.addEventListener("click", () => this.showSun(!this.sun));
    // Drag the compass on the drawing, or over the model, to set north. On the drawing its bearing is north itself; over
    // the model the camera has turned and foreshortened it, so north moves by the angle between the pointer and the
    // needle, a few times over, until the needle lies under the pointer.
    dragCompass(this.drawing, (target) => target.closest(".plandl-compass"), (bearing) => this.panel.setNorth(bearing));
    // After the walk press and the compass, which take their own presses first.
    this.zoom = connectPanZoom(this.drawing, {
      enabled: () => this.mode === "2d" && this.toggle.active,
      walking: () => this.press.pressing,
      cancelWalk: () => this.press.cancel(),
      moved: () => this.placeCorner()
    });
    new ResizeObserver(() => this.placeCorner()).observe(parts.canvas);
    // Full screen, after the walk press, whose Esc goes first. Entering it notes how tall the plan stands on the page,
    // for the model to take that height again there after switching in full screen (modelHeight).
    this.toggle = new FullscreenToggle(parts.canvas, (full) => this.fullscreenChanged(full), () => {
      const shown = this.mode === "3d" ? this.box : this.drawing;
      if (shown.offsetHeight > 0) this.pageHeight = shown.offsetHeight;
    });
    if (parts.fullscreen !== false) {
      this.corner.append(this.toggle.button("plandl-drawing-fullscreen", "the drawing"));
      camera.append(this.toggle.button("plandl-3d-fullscreen", "the model"));
    }
    this.fitButton.addEventListener("click", () => {
      this.zoom.reset();
      this.toggle.focusButton(this.corner);
    });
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
      else if (this.plan && walkAsks(this.plan)) this.toggleMenu("walk");
      else this.walkInto(this.plan ? onlyHouse(this.plan) : undefined, this.storey ?? 0);
    });
    this.walkMore.addEventListener("click", () => this.toggleMenu("walk"));
    this.topMore.addEventListener("click", () => this.toggleMenu("top"));
    // A menu closes on Escape, back to its ▾ (or Walk's into the model while walking, so keys walk), and on a press
    // anywhere else; the arrow keys, Home and End go through it.
    document.addEventListener("pointerdown", (event) => {
      if ((!this.walkMenu.hidden || !this.topMenu.hidden) && event.target instanceof Node && !modes.contains(event.target)) this.openMenu();
    });
    for (const menu of [this.topMenu, this.walkMenu]) {
      menu.addEventListener("keydown", (event) => {
        const items = [...menu.querySelectorAll<HTMLButtonElement>("button")];
        const at = items.indexOf(document.activeElement as HTMLButtonElement);
        const go = (index: number): void => items[(index + items.length) % items.length]?.focus({ preventScroll: true });
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          this.openMenu();
          if (menu === this.topMenu) this.topMore.focus({ preventScroll: true });
          else this.focusAfterMenu();
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          go(at + (event.key === "ArrowDown" ? 1 : -1));
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          go(event.key === "Home" ? 0 : -1);
        } else if (event.key === "Tab") this.openMenu();
      });
    }
    connectShadingButtons(controls.shading);
    onShadingChange((shading) => {
      showShading(controls.shading, shading);
      this.viewer?.setShading(shading);
    });
    connectWalkingButtons(controls.walking);
    onWalkingChange((walking) => {
      showWalking(controls.walking, walking);
      this.viewer?.setWalking(walking);
    });
    this.layout();
  }

  /**
   * Shows how the model is seen from outside: Top, straight down with the roofs off, or Outside, from the front left
   * with the roofs on. Choosing it again puts its view back; while walking it stops, flying out to it.
   */
  private chooseLook(look: Look): void {
    this.look = look;
    this.openMenu();
    if (this.mode === "3d") this.viewer?.set(this.viewOptions());
    this.leaving = true;
    try {
      if (look === "top") this.viewer?.topView();
      else this.viewer?.resetView();
    } finally {
      this.leaving = false;
    }
    this.showModes();
  }

  /**
   * Walks into a house (on a site; undefined elsewhere) on a storey, or on its ground floor when it is not that high, as
   * PlanViewer3D.startWalk does; while walking, the camera flies there.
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

  /**
   * A press on the drawing let go: 3D opens on Top, as it always does, and flies down into Walk at that spot, facing
   * the way the person on the drawing faced (show3d).
   */
  private walkFromDrawing(spot: WalkSpot): void {
    void this.walkIn(spot);
  }

  /**
   * Walks in at `spot` as a press on the drawing does (walkFromDrawing): from the drawing, 3D on Top and down into the
   * walk; already walking, the camera flies over (PlanViewer3D.startWalk). Resolves once the walk has begun.
   */
  async walkIn(spot: WalkSpot): Promise<void> {
    if (!this.plan) return;
    this.walkHouse = spot.house;
    this.walkStorey = spot.storey;
    if (this.mode === "3d" && this.viewer?.isWalking) {
      this.viewer.startWalk(spot.storey, spot.house, spot);
      return;
    }
    // A walk asked for before resolves too: this one takes its place.
    this.walkBegun?.();
    this.pendingWalk = spot;
    const begun = new Promise<void>((resolve) => (this.walkBegun = resolve));
    // 3D shows itself once the drawing is drawn again (setMode); show3d takes the spot and begins the walk.
    if (this.mode === "3d") void this.show3d();
    else this.setMode("3d");
    this.bringIn();
    await begun;
  }

  /** Brings the model's box into the window, which a press low on a tall drawing could leave it out of. */
  private bringIn(): void {
    // The model's box is no taller than most of the window, so a press low on a tall drawing could leave it above the
    // view: bring it in. In full screen it fills the screen already.
    if (this.toggle.active) return;
    const box = this.box.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) {
      const smooth = typeof matchMedia === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.box.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
    }
  }

  /** The model of the plan shown, built once for it. */
  private sceneOf(plan: ResolvedPlan): Scene3D {
    if (this.built?.plan !== plan) this.built = { plan, scene: buildScene(plan) };
    return this.built.scene;
  }

  /** What can be stood on in the plan shown, with every door open, as walking has them. */
  private walkWorld(): WalkWorld | undefined {
    const plan = this.plan;
    if (!plan) return undefined;
    const scene = this.sceneOf(plan);
    this.built!.world ??= new WalkWorld(scene);
    return this.built!.world;
  }

  /**
   * Where plan (0, 0) is on a drawing: from its grid, or with the grid off, from the same drawing with it on. The
   * renderer keeps the grid's band either way (keepGridSpace), so the frame is the same; the label style that gives
   * the drawing's own viewBox is the one drawn.
   */
  private frameOf(svg: SVGSVGElement): SheetFrame | undefined {
    const plan = this.plan;
    if (!plan?.grid) return undefined;
    const grid = svg.querySelector("g.plandl-grid");
    if (grid) return sheetFrame(grid.outerHTML, plan.grid);
    if (this.frames.has(svg)) return this.frames.get(svg);
    const groups = svg.querySelectorAll("g.plandl-storey");
    const storey = groups.length === 1 && (plan.storeys?.length ?? 0) > 1 ? groups[0]!.getAttribute("data-storey") ?? undefined : undefined;
    const viewBox = svg.getAttribute("viewBox");
    let frame: SheetFrame | undefined;
    for (const gridLabels of ["dimensions", "numbers"] as const) {
      const markup = renderSvg(plan, { grid: true, keepGridSpace: true, gridLabels, labels: false, ...(storey !== undefined ? { storey } : {}) });
      frame ??= sheetFrame(markup, plan.grid);
      if (viewBox && markup.includes(`viewBox="${viewBox}"`)) {
        frame = sheetFrame(markup, plan.grid);
        break;
      }
    }
    this.frames.set(svg, frame);
    return frame;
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
    const outdoors = walking && this.viewer?.isOutdoors === true;
    // A house walks you in at once, on the storey you are on (or the one Top shows), and the menu stays open on its
    // storeys, if it has two or more; a storey walks you there and closes the menu.
    const houses = walkHouses(plan).map(({ name, label }, index) =>
      menuItem(label, walking && name === this.walkHouse, () => {
        this.walkInto(name, this.viewer?.isWalking ? this.currentStorey() : this.storey ?? 0);
        if (walkStoreys(plan, name).length === 0) {
          this.openMenu();
          return;
        }
        this.fillWalkMenu();
        this.placeMenu(this.walkMenu);
        this.walkMenu.querySelectorAll<HTMLButtonElement>("button")[index]?.focus({ preventScroll: true });
      })
    );
    const storeys = walkStoreys(plan, house).map(({ index, label }) =>
      menuItem(label, storey === index && !outdoors, () => {
        this.openMenu();
        this.walkInto(house, index);
      })
    );
    // Outside, at the way in of the house you are in, or with none chosen on a site at its gate or any house's door.
    const gate = house === undefined && this.sceneOf(plan).entrances.some((entrance) => entrance.id.startsWith("gate@"));
    const where = [menuItem(gate ? "Outside, at the gate" : "Outside, at the front door", outdoors, () => {
      this.openMenu();
      this.walkOutside(house);
    })];
    // With no houses or storeys to go in by, Inside does it.
    if (houses.length === 0 && storeys.length === 0) {
      where.push(menuItem("Inside", walking && !outdoors, () => {
        this.openMenu();
        this.walkInto(house, 0);
      }));
    }
    this.walkMenu.replaceChildren(...menuSection(this.walkMenu, "Where", where), ...menuSection(this.walkMenu, "House", houses), ...menuSection(this.walkMenu, "Storey", storeys));
  }

  /** Walks in from outside, at the way in of a house (on a site) or of the plan (PlanViewer3D.walkOutside). */
  private walkOutside(house: string | undefined): void {
    if (!this.viewer || !this.plan) return;
    if (!this.viewer.walkOutside(house)) return;
    this.walkHouse = house ?? this.viewer.walkingHouse;
    this.walkStorey = 0;
    this.showModes();
  }

  /**
   * Fills Top's menu: All storeys, then the plan's storeys, or a site's levels (storey-picker.ts), as the Storey select
   * lists them, with the one the select holds checked.
   */
  private fillTopMenu(): void {
    const plan = this.plan;
    const select = this.parts.controls.storeySelect;
    if (!plan || !select) return;
    const choices = [{ value: "", label: "All storeys" }, ...storeyChoices(plan)];
    const items = choices.map(({ value, label }) => menuItem(label, select.value === value, () => this.chooseStorey(value)));
    this.topMenu.replaceChildren(...menuSection(this.topMenu, "Storey", items));
  }

  /**
   * Shows a storey from above: the Storey select takes it, as if the reader had chosen it there, so the host draws the
   * plan again and the 2D drawing shows the same storey. From Outside or while walking, it goes to Top.
   */
  private chooseStorey(value: string): void {
    const select = this.parts.controls.storeySelect;
    if (!select) return;
    this.openMenu();
    if (select.value !== value) {
      select.value = value;
      select.dispatchEvent(new Event("change"));
    }
    if (this.viewer?.isWalking || this.look !== "top") this.chooseLook("top");
    this.topMore.focus({ preventScroll: true });
  }

  /** Opens a menu, closing the other, or closes it if it is open; not while its ▾ is hidden, with nothing to choose. */
  private toggleMenu(name: MenuName): void {
    const [menu, more] = name === "top" ? [this.topMenu, this.topMore] : [this.walkMenu, this.walkMore];
    if (more.hidden) return;
    this.openMenu(menu.hidden ? name : undefined);
  }

  /**
   * Opens a menu over the modes, Top's or Walk's, where you are (or the first) focused, and closes the other; without
   * a name, closes both.
   */
  private openMenu(name?: MenuName): void {
    const menus: Array<[MenuName, HTMLDivElement, HTMLButtonElement]> = [
      ["top", this.topMenu, this.topMore],
      ["walk", this.walkMenu, this.walkMore]
    ];
    for (const [which, menu, more] of menus) {
      const open = which === name;
      if (open) {
        if (which === "top") this.fillTopMenu();
        else this.fillWalkMenu();
      }
      menu.hidden = !open;
      more.setAttribute("aria-expanded", String(open));
    }
    if (this.walkButton.hasAttribute("aria-haspopup")) this.walkButton.setAttribute("aria-expanded", String(name === "walk"));
    const menu = name === "top" ? this.topMenu : name === "walk" ? this.walkMenu : undefined;
    if (!menu) return;
    this.placeMenu(menu);
    const items = [...menu.querySelectorAll<HTMLButtonElement>("button")];
    (items.find((item) => item.getAttribute("aria-checked") === "true") ?? items[0])?.focus({ preventScroll: true });
  }

  /**
   * Walk's menu lines up with the group's right edge, Top's with its left (style/controls.css), unless that takes it
   * past an edge of the model, as where the buttons wrap on a phone: then it moves back inside the box. It is no taller
   * than the room above the buttons, and scrolls.
   */
  private placeMenu(menu: HTMLDivElement): void {
    menu.style.translate = "";
    menu.style.maxHeight = "";
    const box = this.box.getBoundingClientRect();
    const placed = menu.getBoundingClientRect();
    const shift = Math.max(0, box.left + 4 - placed.left) || -Math.max(0, placed.right - (box.right - 4));
    if (shift !== 0) menu.style.translate = `${shift}px 0`;
    const room = placed.bottom - box.top - 8;
    if (menu.offsetHeight > room) menu.style.maxHeight = `${Math.max(120, room)}px`;
  }

  /** After the menu closes on Escape: into the model while walking, so that keys walk; else back to Walk. */
  private focusAfterMenu(): void {
    if (this.viewer?.isWalking) this.box.querySelector<HTMLCanvasElement>(".plandl-3d-canvas")?.focus({ preventScroll: true });
    else this.walkButton.focus({ preventScroll: true });
  }

  /**
   * Shows which mode is on, Top, Outside or Walk; whether Top has storeys to choose, with ▾ beside it; and what Walk
   * does: ask where (with ▾ beside it, to ask again while walking), walk in at once, or stop.
   */
  private showModes(): void {
    const walking = this.viewer?.isWalking === true;
    const asks = this.plan !== undefined && walkAsks(this.plan);
    const storeys = this.plan !== undefined && this.parts.controls.storeySelect !== undefined && storeyChoices(this.plan).length > 1;
    this.topButton.setAttribute("aria-pressed", String(!walking && this.look === "top"));
    this.outsideButton.setAttribute("aria-pressed", String(!walking && this.look === "outside"));
    this.walkButton.setAttribute("aria-pressed", String(walking));
    for (const element of [this.parts.controls.root, this.box]) {
      if (walking) element.dataset.walking = "";
      else delete element.dataset.walking;
    }
    this.topMore.hidden = !storeys;
    if (!storeys && !this.topMenu.hidden) this.openMenu();
    const site = this.plan?.storeys === undefined && (this.plan?.plans?.length ?? 0) > 0;
    this.topMore.title = `Choose the storey to look down on${site ? ", on every house" : ""}: the model is cut away above it`;
    this.topMore.setAttribute("aria-label", this.topMore.title);
    // Outside, at the front door, is always there to choose.
    this.walkMore.hidden = this.plan === undefined;
    if (this.walkMore.hidden && !this.walkMenu.hidden) this.openMenu();
    const houses = this.plan !== undefined && walkHouses(this.plan).length > 0;
    const where = houses ? "the house and the storey" : "the storey";
    this.walkMore.title = asks ? `Choose where to walk: outside, or ${where}` : "Choose where to walk: outside, or inside";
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
    this.panel.element.hidden = !on;
    if (on && restore) this.panel.restore();
    this.parts.redraw();
    this.turnCompass();
  }

  /** Whether the stage fills the screen (fullscreen.ts), the drawing or the model. */
  get fullscreen(): boolean {
    return this.toggle.active;
  }

  /** Whether the model is shown, not the drawing: a site's storey counts only then (storey-picker.ts). */
  get threeD(): boolean {
    return this.mode === "3d";
  }

  /**
   * The stage's part of the figure's view (view-state.ts): 2D or 3D, the Sun panel, and in 3D how the model is seen,
   * with its look, Top or Outside (while walking, the one Esc goes back to).
   */
  view(): StageView {
    const view: StageView = { mode: this.mode };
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
    // Turning 3D on opens on Top, with the roofs off: the view's own look then goes over that.
    const changed = view.mode !== undefined && view.mode !== this.mode;
    if (view.mode) this.setMode(view.mode);
    if (view.look) {
      this.look = view.look;
      if (this.mode === "3d") this.pendingLook = view.look;
    }
    if (view.model?.camera || view.model?.walk) this.pendingLook = undefined;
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
   * The stage entered or left full screen. Leaving fits the drawing again and puts the controls back (placeControls).
   * The focus stays where it was, and while walking the model keeps it, so keys still walk.
   */
  private fullscreenChanged(full: boolean): void {
    if (!full) this.zoom.reset();
    this.box.classList.toggle("plandl-3d-full", full);
    this.placeControls();
    if (this.viewer?.isWalking) this.box.querySelector<HTMLCanvasElement>(".plandl-3d-canvas")?.focus({ preventScroll: true });
    this.placeCorner();
    // Back on the page in 3D: the model takes the drawing's height there again.
    if (!full && this.mode === "3d") this.box.style.height = `${this.modelHeight()}px`;
  }

  /**
   * Where the controls go: in full screen the line of controls, with the Sun panel under it, comes into the stage,
   * under the view, in 2D and 3D alike (style/controls.css); out of it, back under the plan. Moving them keeps the
   * focus where it was.
   */
  private placeControls(): void {
    const { controls, canvas } = this.parts;
    const full = this.toggle.active;
    const active = document.activeElement;
    const focused = active instanceof HTMLElement && controls.root.contains(active) ? active : undefined;
    if (full && controls.root.parentElement !== canvas) {
      this.home = document.createComment(" the controls, while the plan is full screen ");
      controls.root.before(this.home);
      canvas.append(controls.root);
    } else if (!full && this.home) {
      this.home.replaceWith(controls.root);
      this.home = undefined;
    }
    if (focused?.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
  }

  /**
   * Walk-in armed or not: the button is pressed, the hint shows, and the drawing keeps the finger from scrolling the
   * page (full screen keeps it always, for the zoom).
   */
  private showArmed(on: boolean): void {
    this.armButton.setAttribute("aria-pressed", String(on));
    this.armHint.hidden = !on;
    this.drawing.classList.toggle("plandl-walk-armed", on);
    if (on) this.drawing.style.touchAction = "none";
    else this.drawing.style.removeProperty("touch-action");
  }

  /**
   * The drawing's full-screen button sits in its bottom-right corner, where the model's does; the drawing's compass,
   * with Sun on, is drawn there too. Where they would overlap, the button moves left of the compass.
   */
  private placeCorner(): void {
    if (!this.corner) return;
    const zoomed = this.zoom?.zoomed === true;
    if (this.fitButton.hidden === zoomed) {
      // Fit goes as the drawing fits: the focus moves to full screen, beside it.
      if (!zoomed && document.activeElement === this.fitButton) this.toggle.focusButton(this.corner);
      this.fitButton.hidden = !zoomed;
    }
    this.corner.style.removeProperty("--plandl-corner-clear");
    if (this.mode !== "2d" || this.drawing.hidden) return;
    const compass = this.drawing.querySelector(".plandl-compass")?.getBoundingClientRect();
    if (!compass || compass.width === 0) return;
    const button = this.corner.getBoundingClientRect();
    const overlaps = compass.left < button.right && compass.right > button.left && compass.top < button.bottom && compass.bottom > button.top;
    if (overlaps) this.corner.style.setProperty("--plandl-corner-clear", `${Math.ceil(button.right - compass.left + 6)}px`);
  }

  /** How tall the model stands on the page: as tall as the drawing was, within the window. */
  private modelHeight(): number {
    const drawing = this.toggle?.active || this.drawing.hidden ? this.pageHeight : this.drawing.offsetHeight;
    return Math.max(320, Math.min(drawing || 480, window.innerHeight * 0.8));
  }

  /** Shows the drawing or the model; the model opens on Top each time, looking straight down with the roofs off. */
  private setMode(mode: "2d" | "3d"): void {
    if (mode === this.mode) return;
    if (mode === "2d") {
      this.openMenu();
      this.leaving = true;
      try {
        this.viewer?.stopWalk();
      } finally {
        this.leaving = false;
      }
    } else {
      this.look = "top";
      this.pendingLook = "top";
    }
    if (mode === "3d") this.box.style.height = `${this.modelHeight()}px`;
    this.mode = mode;
    this.layout();
    this.parts.redraw();
  }

  /**
   * Shows the drawing or the model. The line keeps its shape left of the icons: the CSS hides the Grid, Labels and
   * Clearances icons in 3D, right of 2D / 3D, Sun and Storey.
   */
  private layout(): void {
    const three = this.mode === "3d";
    const { controls } = this.parts;
    this.drawing.hidden = three;
    this.box.hidden = !three;
    if (three) this.press.arm(false);
    controls.root.dataset.mode = this.mode;
    this.parts.canvas.dataset.stageMode = this.mode;
    controls.mode2d.setAttribute("aria-pressed", String(!three));
    controls.mode3d.setAttribute("aria-pressed", String(three));
    // m / ft only changes the drawing's numbers, Shading and Walking only the model's; Rotate and Mirror leave the menu
    // in 3D (CSS).
    for (const button of controls.units) button.disabled = three;
    for (const button of [...controls.shading, ...controls.walking]) button.disabled = !three;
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
    // The zoom goes on the new SVG; a drawing of other proportions (turned, another storey) fits again.
    const sheet = this.drawing.querySelector(":scope > svg")?.getAttribute("viewBox") ?? "";
    if (sheet !== this.sheet) {
      this.sheet = sheet;
      this.zoom.reset();
    } else this.zoom.apply();
    this.placeCorner();
    // A storey's name, or on a site a level (storey-picker.ts), as the index the model counts storeys by.
    this.storey = storeyIndex(plan, storey);
    // The houses and storeys may have changed (in the playground): Walk and its menu follow.
    if (this.walkHouse !== undefined && !(plan.plans ?? []).some((placement) => placement.name === this.walkHouse)) this.walkHouse = undefined;
    this.showModes();
    if (!this.walkMenu.hidden) this.fillWalkMenu();
    if (!this.topMenu.hidden) this.fillTopMenu();
    if (this.mode === "3d") void this.show3d();
  }

  /** The plan has errors: show the message in the drawing's place. */
  /** Leaves full screen and lets the 3D view, its WebGL context with it, go. */
  dispose(): void {
    if (this.toggle.active) void this.toggle.exit();
    this.viewer?.dispose();
    this.viewer = undefined;
  }

  showError(message: HTMLElement): void {
    this.drawing.replaceChildren(message);
    this.drawing.hidden = false;
    this.box.hidden = true;
  }

  private viewOptions(): ViewOptions {
    // The mode decides the roofs: on Outside, off on Top; walking puts them on whatever this says (PlanViewer3D). Only
    // Top cuts the model away above a storey: Outside shows the whole house, and walking every storey.
    const options: ViewOptions = { roof: this.look === "outside" };
    if (this.storey !== undefined && this.look === "top") options.storey = this.storey;
    if (this.sun) {
      const { position, north, settings } = this.panel.state();
      options.sun = { azimuth: position.azimuth, altitude: position.altitude, north };
      // The season follows the day and the latitude (season.ts); without the Sun panel the garden is in summer.
      options.season = seasonAt(settings.dayOfYear, settings.latitude);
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
          this.viewer.setWalking(walkingPreference());
          this.viewer.onRender = () => this.turnCompass();
          this.viewer.onWalkChange = (walking) => this.walkChanged(walking);
        }
        this.status.textContent = "";
      } catch (error) {
        this.status.textContent = error instanceof Error ? error.message : String(error);
        this.walkBegun?.();
        this.walkBegun = undefined;
        return;
      }
    }
    if (this.plan !== plan) return;
    if (this.shownPlan === plan) this.viewer.set(this.viewOptions());
    else {
      this.shownPlan = plan;
      this.viewer.show(this.sceneOf(plan), this.viewOptions());
    }
    if (!this.pendingLook && !this.pendingWalk) return;
    // A new view sizes its canvas on the next frame (PlanViewer3D.fit), and the top view fits the model to its shape.
    if (created) await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const look = this.pendingLook;
    const spot = this.pendingWalk;
    const begun = this.walkBegun;
    this.pendingLook = undefined;
    this.pendingWalk = undefined;
    this.walkBegun = undefined;
    try {
      if (this.mode !== "3d" || this.viewer.isWalking) return;
      if (look === "top") this.viewer.topView(true);
      else if (look) this.viewer.resetView();
      // A press on the drawing: down from Top into that spot (straight there with reduced motion, PlanViewer3D.fly).
      if (spot && this.plan === plan) {
        this.viewer.startWalk(spot.storey, spot.house, spot);
        this.showModes();
      }
    } finally {
      begun?.();
    }
  }

  /**
   * Walking started or stopped, from here, from a link or from the model itself (Esc, or a plan that leaves no floor to
   * stand on). Stopped from the model, it flies out to the first view, Outside's: from Top it goes on to the top.
   */
  private walkChanged(walking: boolean): void {
    if (!walking && !this.leaving && !this.applying && this.look === "top") this.viewer?.topView();
    if (!walking) this.openMenu();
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
export function figureStage(view: HTMLElement, controls: PlanControls | undefined, redraw: () => void, planKey?: string, fullscreen?: boolean): PlanStage | undefined {
  const canvas = view.querySelector<HTMLElement>(".plandl-view-canvas");
  if (!canvas || !controls) return undefined;
  return new PlanStage({ canvas, controls, redraw, planKey, ...(fullscreen === false ? { fullscreen } : {}) });
}
