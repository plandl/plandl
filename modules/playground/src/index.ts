import { countAdvice, issuesOf, resolvePlan } from "@plandl/core/internal";
import { applyChanges, highlightPlandl, isChangeset, orientSource, parsePlan } from "@plandl/core/internal";
import { parseGridLabels, renderSvg } from "@plandl/svg";
import type { Diagnostic, PlanDocument, ResolvedPlan } from "@plandl/core/internal";
import { connectOptionsMenu, connectUnitsButtons, createControls, gridPreference, isDefaultSelection, issuesPreference, onUnitsChange, PlanStage, planControls, selectionFor, setGridPreference, setIssuesPreference, showUnits, syncStoreyPicker, toggledSelection, unitsPreference } from "@plandl/viewer/internal";
import { IssueList } from "./issue-list.js";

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
  document.querySelector("#plandl-preview")?.after(createControls({ issues: true }, previewBox.querySelector<HTMLElement>("#plandl-preview")?.dataset.gridLabels === "numbers" ? "numbers" : "dimensions"));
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
  // The warnings under the plan, numbered as their marks on the drawing are.
  const issueList = new IssueList(diagnostics, preview, (storey) => {
    if (!controls?.storeySelect) return;
    controls.storeySelect.value = storey;
    update();
  });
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
    replaceText(turned);
  };
  // Replace the whole text as an edit, so the browser's undo takes it back. In full screen the editor is out of sight:
  // the focus and the page under it stay where they were.
  const replaceText = (text: string): void => {
    const full = stage?.fullscreen === true;
    const back = document.activeElement;
    editor.focus({ preventScroll: full });
    editor.select();
    replacing = true;
    if (!document.execCommand("insertText", false, text)) editor.value = text;
    replacing = false;
    paint();
    update();
    if (full && back instanceof HTMLElement) back.focus({ preventScroll: true });
  };
  // Pasting a changeset (DELETE, REPLACE and APPEND lines, as an agent writes them) applies it to the whole plan,
  // instead of putting its lines where the cursor is. A changeset that does not apply changes nothing and says why.
  editor.addEventListener("paste", (event) => {
    const pasted = event.clipboardData?.getData("text/plain") ?? "";
    if (!isChangeset(pasted)) return;
    event.preventDefault();
    const result = applyChanges(editor.value, pasted);
    if (result.source === undefined) {
      const first = result.diagnostics.find((diagnostic) => diagnostic.severity === "error");
      status.textContent = `The pasted changes were not applied${first ? `: line ${first.location?.line ?? 1} of them: ${first.message}` : "."}`;
      status.dataset.state = "error";
      return;
    }
    const removed = result.removed.length;
    const added = result.added.length;
    note = `Changes applied: ${removed} ${removed === 1 ? "line" : "lines"} removed, ${added} added`;
    replaceText(result.source);
  });

  // The options the reader picked in the Options menu, or undefined for the plan's defaults; and the plan as last drawn.
  let wanted: string[] | undefined;
  let shown: { document: PlanDocument; plan: ResolvedPlan } | undefined;
  const optionsMenu = controls ? connectOptionsMenu(controls, () => shown?.plan, (option) => {
    if (!shown?.plan.options) return;
    wanted = toggledSelection(shown.document, shown.plan.options.picked, option);
    update();
  }) : undefined;

  // What the last action did, said before the plan's status until the next edit: "Changes applied: ...".
  let note = "";
  let replacing = false;
  const update = () => {
    const parsed = parsePlan(editor.value);
    // With the plan's default options, it is checked as plandl check does, in every option; with others picked, as
    // they pick it. A problem only other options have is listed, unmarked: what it is about is not drawn.
    const selection = selectionFor(parsed.document, wanted);
    const picked = selection && !isDefaultSelection(parsed.document, selection) ? { selection } : {};
    const plan = resolvePlan(parsed.document, parsed.diagnostics, picked);
    plan.diagnostics = plan.diagnostics.map((diagnostic): Diagnostic => {
      if (!diagnostic.options || !diagnostic.place) return diagnostic;
      const { place: _place, ...rest } = diagnostic;
      return rest;
    });
    shown = { document: parsed.document, plan };
    optionsMenu?.sync();
    const errors = plan.diagnostics.filter((diagnostic) => diagnostic.severity === "error");

    if (errors.length > 0) {
      status.textContent = `${note ? `${note} · ` : ""}${errors.length} ${errors.length === 1 ? "issue" : "issues"} — showing the last valid plan`;
      status.dataset.state = "error";
      issueList.showErrors(errors);
      return;
    }

    const { storeySelect, storeyLabel } = controls ?? {};
    const storey = storeySelect && storeyLabel ? syncStoreyPicker(storeySelect, storeyLabel, plan, stage?.threeD) : undefined;
    // The warnings, then the advice, each in source order, as plandl check and --issues number them.
    const warnings = issuesOf(plan.diagnostics);
    const warningCount = warnings.filter((diagnostic) => diagnostic.severity === "warning").length;
    const adviceCount = warnings.length - warningCount;
    const marked = controls?.issues?.checked ?? true;
    (stage?.drawing ?? preview).innerHTML = renderSvg(plan, { ...(marked ? { issues: warnings } : {}), grid: controls?.grid.checked ?? true, gridLabels, clearances: controls?.clearances.checked ?? false, labels: controls?.labels.checked ?? true, storey, keepGridSpace: true, units, ...stage?.svgOptions(plan) });
    stage?.show(plan, storey);
    const storeys = plan.storeys && plan.storeys.length > 1 ? `${plan.storeys.length} storeys · ` : "";
    const advised = adviceCount > 0 ? ` · ${countAdvice(adviceCount)}` : "";
    status.textContent = `Valid · ${storeys}${plan.rooms.length} rooms · ${warningCount === 0 ? "no warnings" : `${warningCount} ${warningCount === 1 ? "warning" : "warnings"}`}${advised}`;
    status.dataset.state = warningCount > 0 ? "warning" : adviceCount > 0 ? "advice" : "valid";
    if (note) status.textContent = `${note} · ${status.textContent}`;
    issueList.showWarnings(warnings, marked);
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
    if (!replacing) note = "";
    paint();
    schedule();
  });
  if (controls) {
    controls.storeySelect?.addEventListener("change", update);
    controls.clearances.addEventListener("change", update);
    controls.labels.addEventListener("change", update);
    if (controls.issues) controls.issues.checked = issuesPreference();
    controls.issues?.addEventListener("change", () => {
      setIssuesPreference(controls.issues!.checked);
      update();
    });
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
