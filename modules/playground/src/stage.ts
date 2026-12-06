import type { ResolvedPlan } from "@plandl/core";
import { buildScene, sunPatches } from "@plandl/renderer-3d";
import type { SunPatch } from "@plandl/renderer-3d";
import type { PlanViewer3D, ViewOptions } from "@plandl/renderer-3d/viewer";
import type { PlanControls } from "./controls.js";
import { createSunPanel } from "./sun-panel.js";
import type { SunState } from "./sun-panel.js";

// The 2D / 3D switch and the Sun panel of one plan, shared by the plan viewers and the playground (controls.ts).
// "3D" swaps the drawing for a three.js model you can orbit, pan and zoom, with a "Roof" checkbox in the view bar and
// "Top" and "Reset view" in the model's corner; the storey select cuts the model away above the storey chosen. "Sun" opens the panel: in 2D the sunlit floor is
// drawn over the plan, in 3D the sun lights the model and casts its shadows.
// three.js is not in this bundle: plandl-3d.js is loaded the first time a reader turns 3D on. Its address is the
// data-plandl-3d attribute of the script tag that loaded this bundle (or of any script tag, if the page runs it later).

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
}

export class PlanStage {
  /** The SVG goes here. */
  readonly drawing: HTMLDivElement;
  private readonly box: HTMLDivElement;
  private readonly status: HTMLParagraphElement;
  private readonly panel: ReturnType<typeof createSunPanel>;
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
    // Top and Reset view sit in the model's corner, where map and model viewers keep them, not in the rows under it.
    const camera = document.createElement("div");
    camera.className = "plandl-3d-camera";
    const top = button("plandl-3d-top", "Top", "Look straight down on the model, the top of the drawing up", "⊡");
    const reset = button("plandl-3d-reset", "Reset view", "Put the 3D view back where it started", "⌂");
    camera.append(top, reset);
    this.box.append(this.status, camera);
    parts.canvas.replaceChildren(this.drawing, this.box);

    // The Sun panel opens directly under the view bar that holds its button, above the display strip.
    this.panel = createSunPanel(() => this.sunChanged());
    controls.viewBar.after(this.panel.element);
    controls.sun.setAttribute("aria-controls", this.panel.element.id = `plandl-sun-${Math.random().toString(36).slice(2, 10)}`);

    controls.mode2d.addEventListener("click", () => this.setMode("2d"));
    controls.mode3d.addEventListener("click", () => this.setMode("3d"));
    controls.sun.addEventListener("click", () => {
      this.sun = !this.sun;
      controls.sun.setAttribute("aria-expanded", String(this.sun));
      this.panel.element.hidden = !this.sun;
      parts.redraw();
    });
    reset.addEventListener("click", () => this.viewer?.resetView());
    top.addEventListener("click", () => this.viewer?.topView());
    controls.roof.addEventListener("change", () => this.viewer?.set(this.viewOptions()));
    this.layout();
  }

  private setMode(mode: "2d" | "3d"): void {
    if (mode === this.mode) return;
    if (mode === "3d") this.box.style.height = `${Math.max(320, Math.min(this.drawing.offsetHeight || 480, window.innerHeight * 0.8))}px`;
    this.mode = mode;
    this.layout();
    this.parts.redraw();
  }

  /**
   * Shows the drawing or the model. The rows keep their shape: the CSS swaps Rotate and Mirror for Roof in the view bar's
   * slot, and the display strip's toggles, which only change the drawing, are dimmed and disabled rather than removed.
   */
  private layout(): void {
    const three = this.mode === "3d";
    const { controls } = this.parts;
    this.drawing.hidden = three;
    this.box.hidden = !three;
    controls.root.dataset.mode = this.mode;
    controls.mode2d.setAttribute("aria-pressed", String(!three));
    controls.mode3d.setAttribute("aria-pressed", String(three));
    for (const input of [controls.grid, controls.clearances, controls.labels, ...controls.units]) input.disabled = three;
    const show = controls.displayBar.querySelector<HTMLElement>(".plandl-show");
    if (show) show.title = three ? "These change the 2D drawing" : "";
  }

/** Extra options for renderSvg: the sunlit floor, while the Sun panel is open in 2D. */
  svgOptions(plan: ResolvedPlan): { sunlight?: SunPatch[] } {
    if (!this.sun) return {};
    const { position, north } = this.panel.state();
    return { sunlight: sunPatches(plan, position, north) };
  }

  /** Called after each redraw with the plan drawn and the storey chosen (undefined for all). */
  show(plan: ResolvedPlan, storey?: string): void {
    this.plan = plan;
    const index = storey === undefined ? undefined : plan.storeys?.findIndex((candidate) => candidate.name === storey);
    this.storey = index === undefined || index < 0 ? undefined : index;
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
    if (!this.viewer) {
      this.status.textContent = "Loading the 3D view…";
      try {
        const module = await load3d();
        this.viewer ??= new module.PlanViewer3D(this.box);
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

  private sunChanged(): void {
    if (this.mode === "3d") this.viewer?.set(this.viewOptions());
    else this.parts.redraw();
  }
}

/** The stage of a plan viewer figure (partials/plandl-view.html), or undefined when it has no canvas or controls. */
export function figureStage(view: HTMLElement, controls: PlanControls | undefined, redraw: () => void): PlanStage | undefined {
  const canvas = view.querySelector<HTMLElement>(".plandl-view-canvas");
  if (!canvas || !controls) return undefined;
  return new PlanStage({ canvas, controls, redraw });
}
