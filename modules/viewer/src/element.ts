// "@plandl/viewer/element": <plandl-viewer>, the viewer as an HTML element. Importing this module defines it.
//   <plandl-viewer source='{"version":"1.0",...}'>...</plandl-viewer>   the plan's JSON in an attribute
//   <plandl-viewer><script type="application/json">{"version":"1.0",...}</script></plandl-viewer>   or in the element
// Attributes:
//   source           the plan's JSON (else the text in the element)
//   view             a view to open on, as a view link's query: "3d", "3d&roof", "2d&rot=90&ft" (link.ts)
//   grid-labels      "numbers" to number the grid lines
//   plan-key         a name to remember the plan's north under
//   hide             controls to leave out, separated by spaces: sun rotate units shading walking drawing fullscreen
// The element's `viewer` is the ViewerHandle (state, apply, setSource). Changing `source` shows the new plan. A
// "plandl-viewchange" event, with the view as its detail, says what the reader sees once they stop changing it.
import { mountViewer } from "./index.js";
import type { ViewerHandle } from "./mount.js";
import { parseViewQuery } from "./link.js";

const HIDEABLE = ["sun", "rotate", "units", "shading", "walking", "drawing"] as const;

export class PlanViewerElement extends HTMLElement {
  static observedAttributes = ["source"];
  viewer?: ViewerHandle;

  connectedCallback(): void {
    if (this.viewer) return;
    const text = this.getAttribute("source") ?? this.querySelector("script[type='application/json'], script[type='text/plain']")?.textContent ?? this.textContent ?? "";
    this.replaceChildren();
    const hide = new Set((this.getAttribute("hide") ?? "").split(/\s+/).filter(Boolean));
    const view = this.getAttribute("view");
    const gridLabels = this.getAttribute("grid-labels");
    const planKey = this.getAttribute("plan-key");
    this.viewer = mountViewer(this, {
      source: text.trim(),
      controls: Object.fromEntries(HIDEABLE.filter((name) => hide.has(name)).map((name) => [name, false])),
      ...(hide.has("fullscreen") ? { fullscreen: false } : {}),
      ...(view !== null ? { state: parseViewQuery(view) } : {}),
      ...(gridLabels === "numbers" ? { gridLabels: "numbers" as const } : {}),
      ...(planKey ? { planKey } : {}),
      onViewChange: (state) => this.dispatchEvent(new CustomEvent("plandl-viewchange", { detail: state, bubbles: true }))
    });
  }

  attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
    if (name === "source" && this.viewer && value !== null) this.viewer.setSource(value);
  }
}

if (!customElements.get("plandl-viewer")) customElements.define("plandl-viewer", PlanViewerElement);

declare global {
  interface HTMLElementTagNameMap {
    "plandl-viewer": PlanViewerElement;
  }
}
