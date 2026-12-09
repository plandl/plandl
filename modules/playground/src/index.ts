import { resolvePlan } from "@plandl/core/internal";
import { highlightPlandl, orientSource, parsePlan } from "@plandl/core/internal";
import { parseGridLabels, renderSvg } from "@plandl/svg";
import { connectUnitsButtons, createControls, gridPreference, onUnitsChange, PlanStage, planControls, setGridPreference, showUnits, syncStoreyPicker, unitsPreference } from "@plandl/viewer/internal";

const editor = document.querySelector<HTMLTextAreaElement>("#plandl-editor");
const preview = document.querySelector<HTMLDivElement>("#plandl-preview");
const status = document.querySelector<HTMLParagraphElement>("#plandl-status");
const diagnostics = document.querySelector<HTMLUListElement>("#plandl-diagnostics");
// The highlighted source under the textarea's transparent text (shortcodes/plandl-playground.html, playground.css).
const highlight = document.querySelector<HTMLPreElement>(".plandl-editor-highlight");
// The controls under the plan, the same as under the plan viewers (@plandl/viewer's controls-template.ts), built here
// under the drawing.
const previewBox = document.querySelector<HTMLElement>(".plandl-preview");
if (previewBox && !previewBox.querySelector(".plandl-controls")) {
  document.querySelector("#plandl-preview")?.after(createControls({}, previewBox.querySelector<HTMLElement>("#plandl-preview")?.dataset.gridLabels === "numbers" ? "numbers" : "dimensions"));
}
const controls = planControls(previewBox);
// The grid's labels: the distances between its lines, or with data-grid-labels="numbers" (as on plandl.org, where
// readers learn the language) each line's index.
const gridLabels = parseGridLabels(preview?.dataset.gridLabels) ?? "dimensions";

if (editor && preview && status && diagnostics) {
  let scheduled = false;
  // Repaint the highlight at once on every edit, not on the next frame, so new text never shows unhighlighted. A last
  // empty line still needs its height, so a source ending in a line break gets a space after it.
  const paint = (): void => {
    if (!highlight) return;
    highlight.innerHTML = highlightPlandl(editor.value.endsWith("\n") ? `${editor.value} ` : editor.value);
  };
  if (highlight) {
    paint();
    highlight.parentElement?.classList.add("is-highlighted");
  }
  // Metric or U.S.: remembered, and shared with the plan viewers on the same page and the rest of the site.
  let units = unitsPreference();
  // "3D" and "Sun" (stage.ts): the plan as a 3D model, and the sunlight on its floor.
  const stage = controls ? new PlanStage({ canvas: preview, controls, redraw: () => update(), planKey: "playground" }) : undefined;
  // Rotate turns the plan a quarter turn clockwise and Mirror flips it left to right by rewriting the source in the
  // editor, so the wall named _TOP is always the one drawn at the top. A plan with errors is left as it is.
  const turn = (quarterTurns: number, mirror: boolean): void => {
    const parsed = parsePlan(editor.value);
    if (resolvePlan(parsed.document, parsed.diagnostics).diagnostics.some((diagnostic) => diagnostic.severity === "error")) {
      status.textContent = "Fix the issues first: only a valid plan can be turned.";
      status.dataset.state = "error";
      return;
    }
    const turned = orientSource(editor.value, quarterTurns, mirror);
    if (turned === editor.value) return;
    // Replace the text as an edit, so the browser's undo takes the turn back. In full screen the editor is out of sight:
    // the focus and the page under it stay where they were.
    const full = stage?.fullscreen === true;
    const back = document.activeElement;
    editor.focus({ preventScroll: full });
    editor.select();
    if (!document.execCommand("insertText", false, turned)) editor.value = turned;
    paint();
    update();
    if (full && back instanceof HTMLElement) back.focus({ preventScroll: true });
  };

  const update = () => {
    const parsed = parsePlan(editor.value);
    const plan = resolvePlan(parsed.document, parsed.diagnostics);
    const errors = plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error");
    diagnostics.replaceChildren();

    if (errors.length > 0) {
      status.textContent = `${errors.length} ${errors.length === 1 ? "issue" : "issues"} — showing the last valid plan`;
      status.dataset.state = "error";
      for (const diagnostic of errors) {
        const item = document.createElement("li");
        const location = diagnostic.location ? `${diagnostic.location.line}:${diagnostic.location.column} ` : "";
        item.textContent = `${location}${diagnostic.code} ${diagnostic.message}`;
        diagnostics.append(item);
      }
      return;
    }

    const { storeySelect, storeyLabel } = controls ?? {};
    const storey = storeySelect && storeyLabel ? syncStoreyPicker(storeySelect, storeyLabel, plan, stage?.threeD) : undefined;
    (stage?.drawing ?? preview).innerHTML = renderSvg(plan, { grid: controls?.grid.checked ?? true, gridLabels, clearances: controls?.clearances.checked ?? false, labels: controls?.labels.checked ?? true, storey, keepGridSpace: true, units, ...stage?.svgOptions(plan) });
    stage?.show(plan, storey);
    const warnings = plan.diagnostics.filter((diagnostic) => diagnostic.severity === "warning");
    const storeys = plan.storeys && plan.storeys.length > 1 ? `${plan.storeys.length} storeys · ` : "";
    status.textContent = `Valid · ${storeys}${plan.rooms.length} rooms · ${warnings.length === 0 ? "no warnings" : `${warnings.length} ${warnings.length === 1 ? "warning" : "warnings"}`}`;
    status.dataset.state = warnings.length === 0 ? "valid" : "warning";
    for (const diagnostic of warnings) {
      const item = document.createElement("li");
      item.dataset.severity = "warning";
      const location = diagnostic.location ? `${diagnostic.location.line}:${diagnostic.location.column} ` : "";
      item.textContent = `${location}${diagnostic.code} ${diagnostic.message}`;
      diagnostics.append(item);
    }
  };

  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      update();
    });
  };

  editor.addEventListener("input", () => {
    paint();
    schedule();
  });
  if (controls) {
    controls.storeySelect?.addEventListener("change", update);
    controls.clearances.addEventListener("change", update);
    controls.labels.addEventListener("change", update);
    controls.rotate?.addEventListener("click", () => turn(1, false));
    // Here Mirror rewrites the source like Rotate, so it is a plain action, not an on/off button as under the viewers.
    controls.mirror?.removeAttribute("aria-pressed");
    controls.mirror?.addEventListener("click", () => turn(0, true));
    connectUnitsButtons(controls.units);
    controls.grid.checked = gridPreference();
    controls.grid.addEventListener("change", () => {
      setGridPreference(controls.grid.checked);
      update();
    });
  }
  onUnitsChange((chosen) => {
    units = chosen;
    if (controls) showUnits(controls.units, chosen);
    update();
  });
  update();
}
