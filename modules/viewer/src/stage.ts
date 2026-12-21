import type { ResolvedPlan } from "@plandl/core/internal";
import { renderSvg } from "@plandl/svg";
import { buildScene, seasonAt, sunPatches, WalkWorld } from "@plandl/3d";
import type { Scene3D, SunPatch } from "@plandl/3d";
import type { ModelView, PlanViewer3D, ViewOptions } from "@plandl/3d/viewer";
import { connectShadingButtons, connectWalkingButtons, showShading, showWalking } from "./controls.js";
import type { PlanControls } from "./controls.js";
import { onShadingChange, shadingPreference } from "./shading-preference.js";
import { onWalkingChange, walkingPreference } from "./walking-preference.js";
import { connectCompass } from "./compass-pull.js";
import { COMPASS, MINUS_ICON, PLUS_ICON } from "./icons.js";
import { barLayout } from "./bar-layout.js";
import type { BarLayout } from "./bar-layout.js";
import { menuItem, menuSection, placeMenu } from "./menu.js";
import { createSunPanel } from "./sun-panel.js";
import { FullscreenToggle } from "./fullscreen.js";
import { storeyChoices, storeyIndex } from "./storey-picker.js";
import { groundIndex, onlyHouse, walkHouses, walkStoreys } from "./walk-choices.js";
import { connectWalkPress } from "./walk-press.js";
import type { WalkPress, WalkSpot } from "./walk-press.js";
import { WALK_HINT } from "./walker.js";
import { threeFailure } from "./three-failure.js";
import { connectPanZoom, ZOOM_STEP } from "./pan-zoom.js";
import type { PanZoom } from "./pan-zoom.js";
import { nearestPanel, sheetFrame, sheetToPlan } from "./drawing-point.js";
import type { PlanPoint, SheetFrame } from "./drawing-point.js";
import type { Look, SunView } from "./view-state.js";

// The plan on its stage, and the views of it, shared by the plan viewers and the playground: one bar of controls
// (controls-template.ts) for the drawing and the model, in the page and in full screen.
// The four views are one switch. 2D is the drawing. 3D swaps it for a three.js model one can orbit, pan and zoom, seen
// from straight above with every roof and ceiling off, where it opens; Outside looks at it from the front left, above,
// with them on; pressing the view one is in puts its camera back. Walk puts the reader inside at eye height, with the
// roofs on (PlanViewer3D). In 3D and Outside it walks in at once, on the storey shown. In 2D it first arms walking in
// (walk-press.ts): the next press on a floor puts a person there, a drag turns them, and letting go turns 3D on and flies
// down to their eyes, in the house pressed on a site. Esc, or Walk again, stops walking, back to the view before.
// A drag on the drawing moves it otherwise, and it zooms as pan-zoom.ts says. − + and Fit stand bottom left on the plan,
// for a mouse, in 2D, 3D and Outside; on a touch screen two fingers zoom, only Fit shows, once there is something to fit,
// and More has − and + (style/controls.css).
// Storey opens a menu: the storeys to show in 2D and 3D, the model cut away above the one chosen (on a site, above a level
// of all its houses), and while walking the houses and storeys to go to, and the ground outside the way in. A hidden
// select keeps the choice of storey for the hosts. Outside shows the whole house: choosing a storey there goes to 3D.
// Full screen (fullscreen.ts) is the page's viewer enlarged: the whole stage, with the bar along the foot of the screen,
// or at the right on a phone held sideways (bar-layout.ts), in the same order. The Sun strip opens between the plan and
// the bar there, and under the bar in the page, so that the bar never moves. Leaving puts the controls back.
// "Sun" opens the strip: in 2D the sunlit floor is drawn over the plan, in 3D the sun lights the model and casts its
// shadows, and a compass stands bottom right, over the drawing or the model, whose camera it turns with. Pulling an arrow
// out of it sets north (compass-pull.ts). The drawing itself never turns.
// Shading and Walking, in More, apply to every 3D view on the site and are remembered (shading-preference.ts,
// walking-preference.ts); they are greyed in 2D, where they mean nothing, as Units, Rotate and Mirror are in 3D.
// three.js is not in this bundle: the 3D view (@plandl/3d/viewer) is loaded the first time a reader turns 3D on, from
// where setThreeSource says (mountViewer's `three`), by default plandl-3d.js at the data-plandl-3d attribute of the
// script tag that loaded this bundle.

/** How long the walking hint shows before it fades, seconds, and how long the fade takes, ms (style/controls.css). */
const HINT_SECONDS = 5;
const HINT_FADE_MS = 600;

/** How to move while walking, for a mouse and for a finger; and with a fireplace to light. */
const WALKING_HINT = {
  mouse: "Drag to look round. W A S D or the arrow keys to walk, Shift to run; click the floor to go there, a door to shut or open it. Esc, or another view, to stop.",
  touch: "Drag to look round. Tap the floor to walk there."
};
const WALKING_FIRE_HINT = {
  mouse: "Drag to look round. W A S D or the arrow keys to walk, Shift to run; click the floor to go there, a door to shut or open it, a fireplace to light it. Esc, or another view, to stop.",
  touch: "Drag to look round. Tap the floor to walk there, a fireplace to light it."
};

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

/** The stage's part of a figure's view (view-state.ts). */
export interface StageView {
  mode: "2d" | "3d";
  /** In 3D: from the top or from outside, which decides the roofs; while walking, the one Esc goes back to. */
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
  /** Whether the bar offers full screen; true unless false (a frame that refuses it). */
  fullscreen?: boolean;
}

export class PlanStage {
  /** The SVG goes here. */
  readonly drawing: HTMLDivElement;
  private readonly box: HTMLDivElement;
  private readonly status: HTMLParagraphElement;
  /** What stands over the drawing or the model: the hint, the zoom buttons and the compass. */
  private readonly hint: HTMLParagraphElement;
  private readonly zoomGroup: HTMLDivElement;
  private readonly fitButton: HTMLButtonElement;
  private readonly compass: HTMLDivElement;
  private readonly needle: SVGGElement;
  private readonly toggle: FullscreenToggle;
  /** Where the controls stand under the plan while full screen has them (placeControls). */
  private home?: Comment;
  /** How tall the plan stood on the page when full screen began: the model takes that height after it (modelHeight). */
  private pageHeight = 0;
  private barLayout: BarLayout = "line";
  private readonly press: WalkPress;
  private readonly zoom: PanZoom;
  /** The drawing's viewBox when last shown: a new one (Rotate, a storey) fits it again. */
  private sheet = "";
  private hintTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly panel: ReturnType<typeof createSunPanel>;
  private redrawing = 0;
  private mode: "2d" | "3d" = "2d";
  /** How the model is seen from outside it: from the top (3D) or Outside; while walking, the one Esc goes back to. */
  private look: Look = "top";
  /** A look to put the camera in once the model is shown. */
  private pendingLook?: Look;
  /** Whether the pending look, Outside chosen by the reader, sets the camera spinning round the house once there. */
  private pendingSpin = false;
  /** While this stage stops walking itself, flying back to its look: the viewer's onWalkChange has nothing to add. */
  private leaving = false;
  /** While a link's view is applied: its camera stands, even after walking. */
  private applying = false;
  /** The house and storey walked into last; the house is undefined outside a site or after a link put the walker in. */
  private walkHouse?: string;
  private walkStorey = 0;
  /** Where the walker was when the Storey button last said so. */
  private walkerAt = "";
  private sun = false;
  private viewer?: PlanViewer3D;
  private plan?: ResolvedPlan;
  private storey?: number;
  private shownPlan?: ResolvedPlan;
  /** The plan's model and what can be stood on in it, built once for both the drawing's presses and the 3D view. */
  private built?: { plan: ResolvedPlan; scene: Scene3D; world?: WalkWorld };
  /** The frames of drawings without their grid drawn (drawing-point.ts), found by drawing them again with it. */
  private readonly frames = new WeakMap<SVGSVGElement, SheetFrame | undefined>();
  /** Where to walk in once the model is shown: a press on the drawing, or Walk pressed while the model still loads. */
  private pendingWalk?: WalkSpot;
  private pendingStart = false;
  /** Resolves walkIn's promise once show3d has begun the pending walk (or could not). */
  private walkBegun?: () => void;

  constructor(private readonly parts: StageParts) {
    const { controls, canvas } = parts;
    this.drawing = document.createElement("div");
    this.drawing.className = "plandl-drawing";
    this.box = document.createElement("div");
    this.box.className = "plandl-3d";
    this.box.hidden = true;
    this.status = document.createElement("p");
    this.status.className = "plandl-3d-status";
    this.box.append(this.status);

    const over = document.createElement("div");
    over.className = "plandl-over";
    this.hint = document.createElement("p");
    this.hint.className = "plandl-hint";
    this.hint.setAttribute("role", "status");
    this.hint.hidden = true;
    this.zoomGroup = document.createElement("div");
    this.zoomGroup.className = "plandl-segmented plandl-zoom";
    this.zoomGroup.setAttribute("role", "group");
    this.zoomGroup.setAttribute("aria-label", "Zoom");
    this.zoomGroup.innerHTML = `<button type="button" data-zoom="out" aria-label="Zoom out" title="Zoom out">${MINUS_ICON}</button><button type="button" data-zoom="in" aria-label="Zoom in" title="Zoom in">${PLUS_ICON}</button><button type="button" class="plandl-fit" title="Fit the whole plan again">Fit</button>`;
    this.fitButton = this.zoomGroup.querySelector<HTMLButtonElement>(".plandl-fit")!;
    this.compass = document.createElement("div");
    this.compass.className = "plandl-north";
    this.compass.tabIndex = 0;
    this.compass.hidden = true;
    this.compass.title = "North: pull an arrow out of the compass to set it";
    for (const [name, value] of [["role", "slider"], ["aria-label", "North, degrees clockwise from the top of the drawing"], ["aria-valuemin", "0"], ["aria-valuemax", "359"]]) this.compass.setAttribute(name!, value!);
    this.compass.innerHTML = COMPASS;
    this.needle = this.compass.querySelector<SVGGElement>(".plandl-north-needle")!;
    over.append(this.hint, this.zoomGroup, this.compass);
    canvas.classList.add("plandl-stage");
    canvas.replaceChildren(this.drawing, this.box, over);

    // The person a press puts down is drawn over the SVG, in its box (walk-press.ts).
    this.drawing.style.position = "relative";
    this.press = connectWalkPress(this.drawing, {
      plan: () => this.plan,
      world: () => this.walkWorld(),
      frame: (svg) => this.frameOf(svg),
      enabled: () => this.mode === "2d" && !this.drawing.hidden,
      walk: (spot) => void this.walkIn(spot),
      armed: () => this.showArmed()
    });
    // After the walk press, which takes its own presses first.
    this.zoom = connectPanZoom(this.drawing, {
      enabled: () => this.mode === "2d" && !this.drawing.hidden,
      full: () => this.toggle.active,
      armed: () => this.press.armed,
      walking: () => this.press.pressing,
      moved: () => this.showZoom()
    });

    // The Sun strip stands beside the bar that holds its button.
    this.panel = createSunPanel(() => this.sunChanged(), parts.planKey);
    controls.viewBar.after(this.panel.element);
    controls.sun.setAttribute("aria-controls", this.panel.element.id = `plandl-sun-${Math.random().toString(36).slice(2, 10)}`);
    connectCompass(this.compass, {
      north: () => this.panel.state().north,
      northAt: (bearing) => this.northAt(bearing),
      setNorth: (north) => this.panel.setNorth(north),
      fixed: () => this.panel.northFixed(),
      layer: () => (this.toggle.active ? canvas : document.body)
    });

    controls.mode2d.addEventListener("click", () => this.setMode("2d"));
    controls.mode3d.addEventListener("click", () => this.chooseLook("top"));
    controls.outside.addEventListener("click", () => this.chooseLook("outside"));
    controls.walk.addEventListener("click", () => this.pressWalk());
    controls.sun.addEventListener("click", () => this.showSun(!this.sun));
    this.connectStoreyMenu();
    for (const button of [...controls.zoom, ...this.zoomGroup.querySelectorAll<HTMLButtonElement>("[data-zoom]")]) {
      button.addEventListener("click", () => this.zoomBy(button.dataset.zoom === "in" ? ZOOM_STEP : 1 / ZOOM_STEP));
    }
    this.fitButton.addEventListener("click", () => this.fit());
    // In full screen + and − zoom about the middle and 0 fits, unless a field or a menu has the keys.
    document.addEventListener("keydown", (event) => {
      if (!this.toggle.active || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, select, textarea, [role='menu'], details[open]"))) return;
      if (event.key === "+" || event.key === "=") this.zoomBy(ZOOM_STEP);
      else if (event.key === "-" || event.key === "_") this.zoomBy(1 / ZOOM_STEP);
      else if (event.key === "0") this.fit();
      else return;
      event.preventDefault();
    });

    // Full screen, after the walk press, whose Esc goes first. Entering it notes how tall the plan stands on the page,
    // for the model to take that height again there after switching in full screen (modelHeight).
    this.toggle = new FullscreenToggle(canvas, (full) => this.fullscreenChanged(full), () => {
      const shown = this.mode === "3d" ? this.box : this.drawing;
      if (shown.offsetHeight > 0) this.pageHeight = shown.offsetHeight;
    });
    if (parts.fullscreen !== false) controls.tools.append(this.toggle.button());
    new ResizeObserver(() => {
      this.arrange();
      if (this.mode === "2d") this.zoom.apply();
    }).observe(canvas);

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
    this.arrange();
    this.layout();
  }

  /**
   * Shows the model from outside it: 3D, straight down with the roofs off, or Outside, from the front left with them on.
   * Choosing it again puts its camera back; while walking it stops, flying out to it.
   */
  private chooseLook(look: Look): void {
    this.closeStoreyMenu();
    // Outside, chosen, goes slowly round the house until the reader takes hold of the model.
    this.pendingSpin = look === "outside";
    if (this.mode === "2d") {
      this.setMode("3d", look);
      return;
    }
    this.look = look;
    this.pendingStart = false;
    if (!this.viewer) this.pendingLook = look;
    this.viewer?.set(this.viewOptions());
    this.leaving = true;
    try {
      if (look === "top") this.viewer?.topView();
      else this.viewer?.resetView(this.pendingSpin);
      this.pendingSpin = false;
    } finally {
      this.leaving = false;
    }
    this.showModes();
  }

  /** Walk pressed: from the drawing it arms walking in, from the model it walks in, and while walking it stops. */
  private pressWalk(): void {
    if (!this.plan) return;
    if (this.mode === "2d") this.press.arm(!this.press.armed);
    else if (this.viewer?.isWalking) this.chooseLook(this.look);
    else this.startWalking();
  }

  /** Walks in on the storey shown, in a site's only house or the one with the biggest room, once the model is there. */
  private startWalking(): void {
    if (!this.viewer || !this.plan) {
      this.pendingStart = true;
      return;
    }
    this.walkInto(onlyHouse(this.plan), this.look === "top" ? this.storey ?? groundIndex(this.plan) : groundIndex(this.plan));
  }

  /**
   * Walks into a house (on a site; undefined elsewhere) on a storey, or on its ground floor when it is not that high, as
   * PlanViewer3D.startWalk does; while walking, the camera flies there.
   */
  private walkInto(house: string | undefined, storey: number): void {
    if (!this.viewer || !this.plan) return;
    const storeys = walkStoreys(this.plan, house);
    const level = storeys.length > 0 ? (storeys.some((choice) => choice.index === storey) ? storey : groundIndex(this.plan)) : storey;
    this.viewer.startWalk(level, house);
    this.walkHouse = house ?? this.viewer.walkingHouse;
    this.walkStorey = level;
    this.showModes();
  }

  /**
   * Walks in at `spot` as a press on the drawing does: from the drawing, 3D from the top and down into the walk, facing
   * the way the person on the drawing faced; already walking, the camera flies over (PlanViewer3D.startWalk). Resolves
   * once the walk has begun.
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
   * The plan point drawn under a point on the screen (CSS px, as a pointer event gives it), and the storey it is drawn
   * on (undefined: a plan without storeys): undefined off the 2D drawing, or while Walk is armed, whose press it is.
   */
  pointAt(clientX: number, clientY: number): { point: PlanPoint; storey?: string } | undefined {
    const plan = this.plan;
    const svg = this.drawing.querySelector<SVGSVGElement>(":scope > svg");
    if (this.mode !== "2d" || this.drawing.hidden || this.press.armed || !plan?.grid || !svg) return undefined;
    const frame = this.frameOf(svg);
    if (!frame) return undefined;
    const groups: SVGGraphicsElement[] = [...svg.querySelectorAll<SVGGElement>("g.plandl-storey")];
    if (groups.length === 0) groups.push(svg);
    const points = groups.map((group) => {
      const matrix = group.getScreenCTM();
      return matrix ? sheetToPlan(new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse()), frame) : { x: NaN, y: NaN };
    });
    const index = nearestPanel(points, plan.grid);
    const point = points[index];
    if (!point || !Number.isFinite(point.x)) return undefined;
    const storey = groups[index]!.getAttribute("data-storey") ?? (plan.storeys && plan.storeys.length > 0 ? this.parts.controls.storeySelect?.value || undefined : undefined);
    return storey ? { point, storey } : { point };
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

  /** The house the walker is in, on a site: by where they stand, or outdoors the one they walked into last. */
  private currentHouse(plan: ResolvedPlan): string | undefined {
    const walk = (plan.plans?.length ?? 0) > 0 ? this.viewer?.modelView.walk : undefined;
    return (walk && this.walkWorld()?.planAt(walk.x, walk.y)) ?? this.walkHouse ?? onlyHouse(plan);
  }

  /** Walks in from outside, at the way in of a house (on a site) or of the plan (PlanViewer3D.walkOutside). */
  private walkOutside(house: string | undefined): void {
    if (!this.viewer || !this.plan) return;
    if (!this.viewer.walkOutside(house)) return;
    this.walkHouse = house ?? this.viewer.walkingHouse;
    this.walkStorey = 0;
    this.showModes();
  }

  /** Connects the Storey button and its menu: the arrow keys, Home and End go through it, and Escape closes it. */
  private connectStoreyMenu(): void {
    const { storey, storeyMenu } = this.parts.controls;
    storeyMenu.id = `plandl-storeys-${Math.random().toString(36).slice(2, 10)}`;
    storey.setAttribute("aria-controls", storeyMenu.id);
    storey.addEventListener("click", () => {
      if (storeyMenu.hidden) this.openStoreyMenu();
      else this.closeStoreyMenu();
    });
    document.addEventListener("pointerdown", (event) => {
      if (event.target instanceof Node && !storeyMenu.contains(event.target) && !storey.contains(event.target)) this.closeStoreyMenu();
    });
    storeyMenu.addEventListener("keydown", (event) => {
      const items = [...storeyMenu.querySelectorAll<HTMLButtonElement>("button")];
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      const go = (index: number): void => items[(index + items.length) % items.length]?.focus({ preventScroll: true });
      if (event.key === "Escape") {
        this.closeStoreyMenu();
        event.stopPropagation();
        storey.focus({ preventScroll: true });
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") go(at + (event.key === "ArrowDown" ? 1 : -1));
      else if (event.key === "Home" || event.key === "End") go(event.key === "Home" ? 0 : -1);
      else {
        if (event.key === "Tab") this.closeStoreyMenu();
        return;
      }
      event.preventDefault();
    });
  }

  private openStoreyMenu(): void {
    const { storey, storeyMenu, viewBar } = this.parts.controls;
    if (!this.fillStoreyMenu()) return;
    storeyMenu.hidden = false;
    storey.setAttribute("aria-expanded", "true");
    placeMenu(storeyMenu, storey, viewBar);
    const items = [...storeyMenu.querySelectorAll<HTMLButtonElement>("button")];
    (items.find((item) => item.getAttribute("aria-checked") === "true") ?? items[0])?.focus({ preventScroll: true });
  }

  private closeStoreyMenu(): void {
    const { storey, storeyMenu } = this.parts.controls;
    if (storeyMenu.hidden) return;
    storeyMenu.hidden = true;
    storey.setAttribute("aria-expanded", "false");
  }

  /**
   * Fills the menu: the storeys to show, or a site's levels (storey-picker.ts), as the hidden select lists them; while
   * walking, where to walk. False with nothing to choose.
   */
  private fillStoreyMenu(): boolean {
    const { storeyMenu, storeySelect, storeyLabel } = this.parts.controls;
    const plan = this.plan;
    if (!plan) return false;
    if (this.viewer?.isWalking) {
      storeyMenu.replaceChildren(...this.walkItems(plan));
      return true;
    }
    if (!storeySelect || storeyLabel?.hidden) return false;
    const shown = this.shownStorey();
    const items = [{ value: "", label: "All storeys" }, ...storeyChoices(plan)].map(({ value, label }) => menuItem(label, shown === value, () => this.chooseStorey(value)));
    storeyMenu.replaceChildren(...menuSection(storeyMenu, undefined, items));
    return true;
  }

  /**
   * Where to walk: the houses of a site with two or more, the storeys of the house one is in (or of the plan) where there
   * are two or more, and the ground outside the way in. Where one is, is checked.
   */
  private walkItems(plan: ResolvedPlan): HTMLElement[] {
    const { storeyMenu } = this.parts.controls;
    const go = (walk: () => void) => (): void => {
      this.closeStoreyMenu();
      walk();
      // Into the model, so that keys walk.
      this.focusModel();
    };
    const house = this.currentHouse(plan);
    const outdoors = this.viewer?.isOutdoors === true;
    const storey = outdoors ? undefined : this.currentStorey();
    const houses = walkHouses(plan).map(({ name, label }) => menuItem(label, name === house, go(() => this.walkInto(name, this.currentStorey()))));
    const storeys = walkStoreys(plan, house).map(({ index, label }) => menuItem(label, storey === index, go(() => this.walkInto(house, index))));
    if (storeys.length === 0) storeys.push(menuItem("Indoors", !outdoors, go(() => this.walkInto(house, 0))));
    // At the way in of the house one is in, or with none on a site at its gate or any house's door.
    const gate = house === undefined && this.sceneOf(plan).entrances.some((entrance) => entrance.id.startsWith("gate@"));
    const outside = [menuItem(gate ? "Outside, at the gate" : "Outside, at the front door", outdoors, go(() => this.walkOutside(house)))];
    return [...menuSection(storeyMenu, "House", houses), ...menuSection(storeyMenu, houses.length > 0 ? "Storey" : undefined, storeys), ...menuSection(storeyMenu, undefined, outside)];
  }

  /** The value of the storey shown: the select's choice, but Outside shows them all. */
  private shownStorey(): string {
    return this.mode === "3d" && this.look === "outside" ? "" : this.parts.controls.storeySelect?.value ?? "";
  }

  /**
   * Shows a storey: the select takes it, as if the reader had chosen it there, so the host draws the plan again and 2D and
   * 3D show the same storey. From Outside, which shows the whole house, a storey goes to 3D.
   */
  private chooseStorey(value: string): void {
    const { storeySelect: select, storey } = this.parts.controls;
    this.closeStoreyMenu();
    storey.focus({ preventScroll: true });
    if (!select || this.shownStorey() === value) return;
    if (select.value !== value) {
      select.value = value;
      select.dispatchEvent(new Event("change"));
    }
    if (this.mode === "3d" && this.look !== "top") this.chooseLook("top");
    this.showStorey();
  }

  /** What the Storey button says: the storey shown or walked on; greyed, "One storey", where there is none to choose. */
  private showStorey(): void {
    const { storey, storeyLabel } = this.parts.controls;
    const plan = this.plan;
    const walking = this.viewer?.isWalking === true;
    const choices = plan ? storeyChoices(plan) : [];
    const choosable = plan !== undefined && (walking || storeyLabel?.hidden === false);
    let name = "One storey";
    if (plan && walking) {
      const house = this.currentHouse(plan);
      const storeys = walkStoreys(plan, house);
      name = this.viewer!.isOutdoors ? "Outdoors" : storeys[this.currentStorey()]?.label ?? walkHouses(plan).find((candidate) => candidate.name === house)?.label ?? "Indoors";
    } else if (choosable) name = choices.find((choice) => choice.value === this.shownStorey())?.label ?? "All storeys";
    // A site's drawing shows its houses' ground floors.
    else if (choices.length > 1) name = choices[0]!.label;
    const text = storey.querySelector<HTMLElement>(".plandl-storey-name")!;
    const short = name.split(" ")[0]!;
    text.textContent = this.barLayout === "rail" ? short : name;
    // Its first word rather than a cut name, where there is room only for that.
    if (this.barLayout === "rows" && text.scrollWidth > text.clientWidth) text.textContent = short;
    storey.disabled = !choosable;
    storey.setAttribute("aria-label", `Storey: ${name}`);
    storey.title = walking ? "Choose where to walk" : choosable ? "Choose the storey to show" : choices.length > 1 ? "The drawing of a site shows its houses' ground floors" : "This plan has one storey";
    if (!choosable) this.closeStoreyMenu();
  }

  private focusModel(): void {
    this.box.querySelector<HTMLCanvasElement>(".plandl-3d-canvas")?.focus({ preventScroll: true });
  }

  /** Shows which view is on, and what Walk does from it. */
  private showModes(): void {
    const { mode2d, mode3d, outside, walk, root } = this.parts.controls;
    const three = this.mode === "3d";
    const walking = three && (this.viewer?.isWalking === true || this.pendingStart);
    const armed = this.press.armed;
    mode2d.setAttribute("aria-pressed", String(!three));
    mode3d.setAttribute("aria-pressed", String(three && !walking && this.look === "top"));
    outside.setAttribute("aria-pressed", String(three && !walking && this.look === "outside"));
    // "mixed" while armed: asked for, and waiting for the floor to walk in on.
    walk.setAttribute("aria-pressed", armed ? "mixed" : String(walking));
    walk.title = walking
      ? `Stop walking, back to ${this.look === "top" ? "3D" : "Outside"} (Esc)`
      : armed ? "Cancel walking in (Esc)" : three ? "Walk through the house at eye height" : "Walk through the house at eye height: press Walk, then a floor";
    for (const element of [root, this.box]) {
      if (walking) element.dataset.walking = "";
      else delete element.dataset.walking;
    }
    this.showStorey();
    this.showZoom();
  }

  /** Zooms the drawing or the model about its middle. */
  private zoomBy(factor: number): void {
    if (this.mode === "2d") this.zoom.zoomBy(factor);
    else this.viewer?.zoomBy(factor);
  }

  /** Fits the drawing again, or puts the model's camera back where its view begins. */
  private fit(): void {
    if (this.mode === "2d") this.zoom.reset();
    else if (!this.viewer?.isWalking) this.chooseLook(this.look);
  }

  /** The zoom buttons: none while walking, and Fit greyed while there is nothing to fit (on a touch screen, gone). */
  private showZoom(): void {
    // The drawing's first fit comes while the stage is being made.
    if (!this.zoom) return;
    const walking = this.mode === "3d" && this.viewer?.isWalking === true;
    const fitted = this.mode === "2d" ? this.zoom.fitted : this.viewer?.atRest !== false;
    this.zoomGroup.hidden = walking;
    this.zoomGroup.classList.toggle("plandl-fitted", fitted);
    if (fitted && document.activeElement === this.fitButton) this.zoomGroup.querySelector<HTMLElement>("[data-zoom='in']")?.focus({ preventScroll: true });
    this.fitButton.disabled = fitted;
    for (const button of this.parts.controls.zoom) button.disabled = walking;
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
   * with its look, from the top or Outside (while walking, the one Esc goes back to).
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
    // Turning 3D on opens from the top, with the roofs off: the view's own look then goes over that.
    const changed = view.mode !== undefined && view.mode !== this.mode;
    this.pendingSpin = false;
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

  /** The stage entered or left full screen: the controls come in or go back, and the plan fits its new size. */
  private fullscreenChanged(full: boolean): void {
    this.zoom.reset();
    if (this.viewer) this.viewer.wheelZooms = full;
    this.placeControls();
    this.arrange();
    if (this.viewer?.isWalking) this.focusModel();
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

  /** Lays the bar out for the room it has: one line, two rows, or at the right of a low screen (bar-layout.ts). */
  private arrange(): void {
    const { controls, canvas } = this.parts;
    const full = this.toggle.active;
    const width = full ? canvas.clientWidth : controls.root.clientWidth || canvas.clientWidth;
    if (width === 0) return;
    // Grid, Labels, Clearances, and Issues and Options where they show.
    const icons = 3 + (controls.issues ? 1 : 0) + (controls.options && !controls.options.hidden ? 1 : 0);
    const layout = barLayout({ width, height: canvas.clientHeight, full, icons });
    controls.root.dataset.layout = layout;
    canvas.dataset.layout = layout;
    if (layout !== this.barLayout) {
      this.barLayout = layout;
      controls.more.open = false;
      this.closeStoreyMenu();
    }
    this.showStorey();
  }

  /**
   * Walk armed or not: the button and the hint say so, and the drawing keeps the finger from scrolling the page (full
   * screen keeps it always).
   */
  private showArmed(): void {
    const armed = this.press.armed;
    this.drawing.classList.toggle("plandl-walk-armed", armed);
    this.showHint(armed ? WALK_HINT : undefined, false);
    this.showModes();
  }

  /** How tall the model stands on the page: as tall as the drawing was, within the window. */
  private modelHeight(): number {
    const drawing = this.toggle?.active || this.drawing.hidden ? this.pageHeight : this.drawing.offsetHeight;
    return Math.max(320, Math.min(drawing || 480, window.innerHeight * 0.8));
  }

  /** Shows the drawing or the model, which opens from the top with the roofs off unless asked for from outside. */
  private setMode(mode: "2d" | "3d", look: Look = "top"): void {
    this.press.arm(false);
    if (mode === this.mode) return;
    this.closeStoreyMenu();
    this.pendingStart = false;
    if (mode === "2d") {
      this.leaving = true;
      try {
        this.viewer?.stopWalk();
      } finally {
        this.leaving = false;
      }
    } else {
      this.look = look;
      this.pendingLook = look;
      this.box.style.height = `${this.modelHeight()}px`;
    }
    this.mode = mode;
    this.layout();
    this.parts.redraw();
  }

  /** Shows the drawing or the model, and greys what does nothing in it: nothing in the bar goes or moves. */
  private layout(): void {
    const three = this.mode === "3d";
    const { controls } = this.parts;
    this.drawing.hidden = three;
    this.box.hidden = !three;
    controls.root.dataset.mode = this.mode;
    this.parts.canvas.dataset.stageMode = this.mode;
    for (const control of [controls.grid, controls.labels, controls.clearances, controls.issues, controls.rotate, controls.mirror, ...controls.units]) {
      if (control) control.disabled = three;
    }
    for (const button of [...controls.shading, ...controls.walking]) button.disabled = !three;
    this.showModes();
    this.turnCompass();
  }

  /** The extra option for renderSvg while the Sun strip is open in 2D: the sunlit floor. */
  svgOptions(plan: ResolvedPlan): { sunlight?: SunPatch[] } {
    if (!this.sun) return {};
    const { position, north } = this.panel.state();
    return { sunlight: sunPatches(plan, position, north) };
  }

  /** Shows a hint along the top, in the words for a mouse or for a finger, fading after HINT_SECONDS; or none. */
  private showHint(words: { mouse: string; touch: string } | undefined, fades: boolean): void {
    clearTimeout(this.hintTimer);
    this.hint.classList.remove("plandl-hint-fading");
    this.hint.hidden = words === undefined;
    if (!words) return;
    this.hint.textContent = matchMedia("(pointer: coarse)").matches ? words.touch : words.mouse;
    if (!fades) return;
    this.hintTimer = setTimeout(() => {
      this.hint.classList.add("plandl-hint-fading");
      this.hintTimer = setTimeout(() => (this.hint.hidden = true), HINT_FADE_MS);
    }, HINT_SECONDS * 1000);
  }

  /**
   * Which north lies at a bearing on screen, as the compass is pulled there: on the drawing the bearing itself, over the
   * model the same turned with the camera.
   */
  private northAt(bearing: number): number {
    return this.mode === "2d" || !this.viewer ? bearing : bearing - this.viewer.northOnScreen(0);
  }

  /** Turns the compass to where north lies on the drawing, or from the camera over the model; hidden without the sun. */
  private turnCompass(): void {
    const three = this.mode === "3d";
    this.compass.hidden = !this.sun || (three && !this.viewer);
    if (this.compass.hidden) return;
    const { north } = this.panel.state();
    this.needle.setAttribute("transform", `rotate(${(three ? this.viewer!.northOnScreen(north) : north).toFixed(1)})`);
    this.compass.setAttribute("aria-valuenow", String(north));
    this.compass.setAttribute("aria-valuetext", `${north}°`);
  }

  /** Called after each redraw with the plan drawn and the storey chosen (undefined for all). */
  show(plan: ResolvedPlan, storey?: string): void {
    this.plan = plan;
    // A plot on the compass fixes north; a plan alone has none of its own.
    this.panel.fixNorth(plan.plot?.north);
    // The zoom goes on the new SVG; a drawing of other proportions (turned, another storey) fits again.
    const sheet = this.drawing.querySelector(":scope > svg")?.getAttribute("viewBox") ?? "";
    if (sheet !== this.sheet) {
      this.sheet = sheet;
      this.zoom.reset();
    } else this.zoom.apply();
    // A storey's name, or on a site a level (storey-picker.ts), as the index the model counts storeys by.
    this.storey = storeyIndex(plan, storey);
    // The houses and storeys may have changed (in the playground): the Storey menu follows.
    if (this.walkHouse !== undefined && !(plan.plans ?? []).some((placement) => placement.name === this.walkHouse)) this.walkHouse = undefined;
    this.showModes();
    if (!this.parts.controls.storeyMenu.hidden) this.fillStoreyMenu();
    if (this.mode === "3d") void this.show3d();
  }

  /** Leaves full screen and lets the 3D view, its WebGL context with it, go. */
  dispose(): void {
    if (this.toggle.active) void this.toggle.exit();
    this.viewer?.dispose();
    this.viewer = undefined;
  }

  /** The plan has errors: show the message in the drawing's place. */
  showError(message: HTMLElement): void {
    this.drawing.replaceChildren(message);
    this.drawing.hidden = false;
    this.box.hidden = true;
  }

  private viewOptions(): ViewOptions {
    // The view decides the roofs: on from Outside, off in 3D; walking puts them on whatever this says (PlanViewer3D). Only
    // 3D cuts the model away above a storey: Outside shows the whole house, and walking every storey.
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
          this.viewer.wheelZooms = this.toggle.active;
          this.viewer.onRender = () => this.rendered();
          this.viewer.onWalkChange = (walking) => this.walkChanged(walking);
        }
        this.status.textContent = "";
      } catch (error) {
        this.status.textContent = threeFailure(error);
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
    if (!this.pendingLook && !this.pendingWalk && !this.pendingStart) return;
    // A new view sizes its canvas on the next frame (PlanViewer3D.fit), and the top view fits the model to its shape.
    if (created) await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const look = this.pendingLook;
    const spot = this.pendingWalk;
    const begun = this.walkBegun;
    const start = this.pendingStart;
    const spin = this.pendingSpin;
    this.pendingStart = false;
    this.pendingSpin = false;
    this.pendingLook = undefined;
    this.pendingWalk = undefined;
    this.walkBegun = undefined;
    try {
      if (this.mode !== "3d" || this.viewer.isWalking) return;
      if (look === "top") this.viewer.topView(true);
      else if (look) this.viewer.resetView(spin);
      // A press on the drawing: down from the top into that spot (straight there with reduced motion, PlanViewer3D.fly).
      if (spot && this.plan === plan) {
        this.viewer.startWalk(spot.storey, spot.house, spot);
        this.showModes();
      } else if (start) this.startWalking();
    } finally {
      begun?.();
    }
  }

  /**
   * Walking started or stopped, from here, from a link or from the model itself (Esc, or a plan that leaves no floor to
   * stand on). Stopped from the model, it flies out to the first view, Outside's: from 3D it goes on to the top.
   */
  private walkChanged(walking: boolean): void {
    if (!walking && !this.leaving && !this.applying && this.look === "top") this.viewer?.topView();
    this.closeStoreyMenu();
    this.showHint(walking ? (this.viewer?.hasFires ? WALKING_FIRE_HINT : WALKING_HINT) : undefined, true);
    this.layout();
  }

  /** After each frame of the model: the compass turns with the camera, and Storey says where the walker has got to. */
  private rendered(): void {
    this.turnCompass();
    if (!this.viewer?.isWalking) {
      this.showZoom();
      return;
    }
    const at = `${this.currentStorey()} ${this.viewer.isOutdoors} ${this.plan && this.currentHouse(this.plan)}`;
    if (at === this.walkerAt) return;
    this.walkerAt = at;
    this.showStorey();
  }

  /** A Sun control moved: light the model again, or draw the plan again once per frame while a slider or compass is dragged. */
  private sunChanged(): void {
    this.turnCompass();
    if (this.mode === "3d") {
      this.viewer?.set(this.viewOptions());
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
