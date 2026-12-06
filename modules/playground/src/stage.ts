import type { ResolvedPlan } from "@plandl/core";
import { buildScene, sunPatches } from "@plandl/renderer-3d";
import type { SunPatch } from "@plandl/renderer-3d";
import type { PlanViewer3D, ViewOptions } from "@plandl/renderer-3d/viewer";
import { createSunPanel } from "./sun-panel.js";
import type { SunState } from "./sun-panel.js";

// The 2D / 3D switch and the Sun panel of one plan, shared by the plan viewers and the playground.
// "3D" swaps the drawing for a three.js model you can orbit, pan and zoom, with a "Roof" checkbox, "Top" and "Reset view";
// the storey select cuts the model away above the storey chosen. "Walk" puts you inside, at eye height, on that storey. "Sun" opens the panel: in 2D the sunlit floor is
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
  /** Where the buttons go. */
  controls: HTMLElement;
  /** Put the Sun panel after this element. */
  panelAfter: HTMLElement;
  /** Controls that only apply to the 2D drawing, hidden in 3D. */
  twoDOnly: HTMLElement[];
  /** Class for the buttons and the Roof label, to match the controls around them. */
  buttonClass?: string;
  labelClass?: string;
  /** Draws the plan again (the host calls drawing and show from there). */
  redraw: () => void;
}

export class PlanStage {
  /** The SVG goes here. */
  readonly drawing: HTMLDivElement;
  private readonly box: HTMLDivElement;
  private readonly status: HTMLParagraphElement;
  private readonly threeButton: HTMLButtonElement;
  private readonly sunButton: HTMLButtonElement;
  private readonly resetButton: HTMLButtonElement;
  private readonly topButton: HTMLButtonElement;
  private readonly walkButton: HTMLButtonElement;
  private readonly hint: HTMLParagraphElement;
  private readonly roofLabel: HTMLLabelElement;
  private readonly roofToggle: HTMLInputElement;
  private readonly panel: ReturnType<typeof createSunPanel>;
  private mode: "2d" | "3d" = "2d";
  private sun = false;
  private viewer?: PlanViewer3D;
  private plan?: ResolvedPlan;
  private storey?: number;
  private shownPlan?: ResolvedPlan;

  constructor(private readonly parts: StageParts) {
    this.drawing = document.createElement("div");
    this.drawing.className = "plandl-drawing";
    this.box = document.createElement("div");
    this.box.className = "plandl-3d";
    this.box.hidden = true;
    this.status = document.createElement("p");
    this.status.className = "plandl-3d-status";
    this.hint = document.createElement("p");
    this.hint.className = "plandl-3d-hint";
    this.hint.textContent = "Drag to look round. W A S D or the arrow keys to walk, Shift to run; click the floor to go there. Esc to stop.";
    this.hint.hidden = true;
    this.box.append(this.status, this.hint);
    parts.canvas.replaceChildren(this.drawing, this.box);

    const buttonClass = parts.buttonClass ? ` ${parts.buttonClass}` : "";
    this.threeButton = button(`plandl-3d-toggle${buttonClass}`, "3D", "Show the plan as a 3D model: drag to turn it, right-drag to move it, click it and scroll to zoom", "△");
    this.threeButton.setAttribute("aria-pressed", "false");
    this.sunButton = button(`plandl-sun-toggle${buttonClass}`, "Sun", "Show where the sun reaches the floor, for a place, a day and a time", "☀");
    this.sunButton.setAttribute("aria-expanded", "false");
    this.resetButton = button(`plandl-3d-reset${buttonClass}`, "Reset view", "Put the 3D view back where it started", "⌂");
    this.resetButton.hidden = true;
    this.topButton = button(`plandl-3d-top${buttonClass}`, "Top", "Look straight down on the model, the top of the drawing up", "⊡");
    this.topButton.hidden = true;
    this.walkButton = button(`plandl-3d-walk${buttonClass}`, "Walk", "Walk through the house at eye height, on the storey chosen", "\u{1F6B6}\u{FE0E}");
    this.walkButton.setAttribute("aria-pressed", "false");
    this.walkButton.hidden = true;
    this.roofToggle = document.createElement("input");
    this.roofToggle.type = "checkbox";
    this.roofLabel = document.createElement("label");
    if (parts.labelClass) this.roofLabel.className = parts.labelClass;
    this.roofLabel.append(this.roofToggle, " Roof");
    this.roofLabel.title = "Show the roof and the ceiling over the highest storey shown";
    this.roofLabel.hidden = true;
    parts.controls.append(this.roofLabel, this.topButton, this.resetButton, this.walkButton, this.threeButton, this.sunButton);

    this.panel = createSunPanel(() => this.sunChanged());
    parts.panelAfter.after(this.panel.element);
    this.sunButton.setAttribute("aria-controls", this.panel.element.id = `plandl-sun-${Math.random().toString(36).slice(2, 10)}`);

    this.threeButton.addEventListener("click", () => {
      this.mode = this.mode === "2d" ? "3d" : "2d";
      if (this.mode === "2d") this.viewer?.stopWalk();
      this.threeButton.setAttribute("aria-pressed", String(this.mode === "3d"));
      if (this.mode === "3d") this.box.style.height = `${Math.max(320, Math.min(this.drawing.offsetHeight || 480, window.innerHeight * 0.8))}px`;
      this.layout();
      parts.redraw();
    });
    this.sunButton.addEventListener("click", () => {
      this.sun = !this.sun;
      this.sunButton.setAttribute("aria-expanded", String(this.sun));
      this.panel.element.hidden = !this.sun;
      parts.redraw();
    });
    this.resetButton.addEventListener("click", () => this.viewer?.resetView());
    this.topButton.addEventListener("click", () => this.viewer?.topView());
    this.walkButton.addEventListener("click", () => {
      if (this.viewer?.isWalking) this.viewer.stopWalk();
      else this.viewer?.startWalk(this.storey ?? 0);
    });
    this.roofToggle.addEventListener("change", () => this.viewer?.set(this.viewOptions()));
  }

  private layout(): void {
    const three = this.mode === "3d";
    this.drawing.hidden = three;
    this.box.hidden = !three;
    this.roofLabel.hidden = !three || this.viewer?.isWalking === true;
    this.resetButton.hidden = !three;
    this.topButton.hidden = !three;
    this.walkButton.hidden = !three;
    for (const element of this.parts.twoDOnly) element.hidden = three;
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
    const chosen = index === undefined || index < 0 ? undefined : index;
    const moved = chosen !== this.storey;
    this.storey = chosen;
    // Choosing another storey while walking takes you there.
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
    const options: ViewOptions = { roof: this.roofToggle.checked };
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
        this.viewer.onWalkChange = (walking) => {
          this.walkButton.setAttribute("aria-pressed", String(walking));
          this.hint.hidden = !walking;
          this.roofLabel.hidden = walking || this.mode !== "3d";
        };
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
export function figureStage(view: HTMLElement, redraw: () => void): PlanStage | undefined {
  const canvas = view.querySelector<HTMLElement>(".plandl-view-canvas");
  const controls = view.querySelector<HTMLElement>(".plandl-view-controls");
  if (!canvas || !controls) return undefined;
  const twoDOnly = [".plandl-grid-toggle", ".plandl-clearance-toggle", ".plandl-label-toggle", ".plandl-units-select"]
    .map((selector) => view.querySelector(selector)?.closest<HTMLElement>("label"))
    .filter((label): label is HTMLElement => !!label);
  return new PlanStage({ canvas, controls, panelAfter: canvas, twoDOnly, redraw });
}
