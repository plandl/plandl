import { resolvePlan } from "@plandl/core";
import { orientSource, parsePlan } from "@plandl/parser";
import { renderSvg } from "@plandl/renderer";
import { gridPreference, setGridPreference } from "./grid-preference.js";
import { PlanStage } from "./stage.js";
import { syncStoreyPicker } from "./storey-picker.js";
import { connectUnitsSelect, onUnitsChange, unitsPreference } from "./units-preference.js";

const editor = document.querySelector<HTMLTextAreaElement>("#plandl-editor");
const preview = document.querySelector<HTMLDivElement>("#plandl-preview");
const status = document.querySelector<HTMLParagraphElement>("#plandl-status");
const diagnostics = document.querySelector<HTMLUListElement>("#plandl-diagnostics");
const gridToggle = document.querySelector<HTMLInputElement>("#plandl-grid");
const clearanceToggle = document.querySelector<HTMLInputElement>("#plandl-clearances");
const labelToggle = document.querySelector<HTMLInputElement>("#plandl-labels");
const storeySelect = document.querySelector<HTMLSelectElement>("#plandl-storey");
const unitsSelect = document.querySelector<HTMLSelectElement>("#plandl-units");
const rotateButton = document.querySelector<HTMLButtonElement>("#plandl-rotate");
const mirrorButton = document.querySelector<HTMLButtonElement>("#plandl-mirror");
const storeyControl = storeySelect?.closest<HTMLElement>(".plandl-storey-label");

if (editor && preview && status && diagnostics) {
  let scheduled = false;
  // Metric or U.S.: remembered, and shared with the plan viewers on the same page and the rest of the site.
  let units = unitsPreference();
  // "3D" and "Sun" (stage.ts): the plan as a 3D model, and the sunlight on its floor.
  const controlBar = document.querySelector<HTMLElement>(".plandl-preview-controls");
  const stage = controlBar
    ? new PlanStage({
      canvas: preview,
      controls: controlBar,
      panelAfter: controlBar,
      twoDOnly: [gridToggle, clearanceToggle, labelToggle, unitsSelect].map((input) => input?.closest<HTMLElement>("label")).filter((label): label is HTMLElement => !!label),
      buttonClass: "plandl-orient-button",
      labelClass: "plandl-grid-label",
      redraw: () => update()
    })
    : undefined;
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
    // Replace the text as an edit, so the browser's undo takes the turn back.
    editor.focus();
    editor.select();
    if (!document.execCommand("insertText", false, turned)) editor.value = turned;
    update();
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

    const storey = storeySelect && storeyControl ? syncStoreyPicker(storeySelect, storeyControl, plan) : undefined;
    (stage?.drawing ?? preview).innerHTML = renderSvg(plan, { grid: gridToggle?.checked ?? false, clearances: clearanceToggle?.checked ?? false, labels: labelToggle?.checked ?? true, storey, keepGridSpace: true, units, ...stage?.svgOptions(plan) });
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

  editor.addEventListener("input", schedule);
  storeySelect?.addEventListener("change", update);
  clearanceToggle?.addEventListener("change", update);
  labelToggle?.addEventListener("change", update);
  rotateButton?.addEventListener("click", () => turn(1, false));
  mirrorButton?.addEventListener("click", () => turn(0, true));
  if (unitsSelect) connectUnitsSelect(unitsSelect);
  onUnitsChange((chosen) => {
    units = chosen;
    if (unitsSelect) unitsSelect.value = chosen;
    update();
  });
  if (gridToggle) {
    gridToggle.checked = gridPreference();
    gridToggle.addEventListener("change", () => {
      setGridPreference(gridToggle.checked);
      update();
    });
  }
  update();
}
