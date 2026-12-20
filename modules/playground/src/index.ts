import { countAdvice, issuesOf, resolvePlan } from "@plandl/core/internal";
import { applyPatch, highlightPlandl, isObject, orientPlan, parsePlan, readJson } from "@plandl/core/internal";
import { parseGridLabels, renderSvg } from "@plandl/svg";
import type { Diagnostic, PlanChange, PlanDocument, ResolvedPlan } from "@plandl/core/internal";
import { connectOptionsMenu, connectUnitsButtons, createControls, elementAt, gridPreference, isDefaultSelection, issuesPreference, jsonValueRange, onUnitsChange, PlanStage, planControls, selectionFor, setGridPreference, setIssuesPreference, showUnits, syncStoreyPicker, toggledSelection, unitsPreference } from "@plandl/viewer/internal";
import { IssueList } from "./issue-list.js";

// The playground on plandl.org's front page: a plan's JSON in an editor, highlighted as it is typed, drawn beside it
// with the viewers' controls, and checked as plandl check checks it. Pasting a JSON Merge Patch changes the whole plan;
// pressing a room, a door or a piece of furniture on the drawing selects its object in the editor.

/**
 * A pasted text that is a JSON Merge Patch to the plan, rather than text to put where the cursor is: a JSON object
 * without "version", which a whole plan starts with. Pasted over the whole text, it is the new text instead.
 */
function isPatch(text: string): boolean {
  if (!/^\s*\{/.test(text)) return false;
  const read = readJson(text);
  return isObject(read.json) && read.diagnostics.length === 0 && !("version" in read.json);
}

/** What a patch did, in a few words: "1 added, 1 removed, 2 changed". */
function changeSummary(changes: readonly PlanChange[]): string {
  const count = (change: PlanChange["change"]): number => changes.filter((entry) => entry.change === change).length;
  const parts = (["added", "removed", "changed"] as const).filter((change) => count(change) > 0).map((change) => `${count(change)} ${change}`);
  return parts.length > 0 ? parts.join(", ") : "nothing changed";
}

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
  // empty line still needs its height, so a source ending in a line break gets a space after it. `anchor` marks an
  // offset in it, to scroll to.
  const paint = (anchor?: number): void => {
    if (!highlight) return;
    const text = editor.value.endsWith("\n") ? `${editor.value} ` : editor.value;
    highlight.innerHTML = anchor === undefined ? highlightPlandl(text) : `${highlightPlandl(text.slice(0, anchor))}<span class="plandl-editor-anchor"></span>${highlightPlandl(text.slice(anchor))}`;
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
  // Rotate turns the plan a quarter turn clockwise and Mirror flips it left to right by rewriting its JSON in the
  // editor (orientPlan), so the wall named top is always the one drawn at the top. A plan with errors is left as it is.
  const turn = (quarterTurns: number, mirror: boolean): void => {
    const parsed = parsePlan(editor.value);
    const turned = resolvePlan(parsed.document, parsed.diagnostics).diagnostics.some((diagnostic) => diagnostic.severity === "error") ? undefined : orientPlan(editor.value, quarterTurns, mirror);
    if (turned === undefined) {
      status.textContent = "Fix the issues first: only a valid plan can be turned.";
      status.dataset.state = "error";
      return;
    }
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
  // Pasting a JSON Merge Patch (the part of the plan that changes, null to delete, as an agent writes a change)
  // applies it to the whole plan, instead of putting it where the cursor is. One that does not apply changes nothing
  // and says why.
  editor.addEventListener("paste", (event) => {
    const pasted = event.clipboardData?.getData("text/plain") ?? "";
    const whole = editor.selectionStart === 0 && editor.selectionEnd === editor.value.length;
    if (whole || editor.value.trim() === "" || !isPatch(pasted)) return;
    event.preventDefault();
    const result = applyPatch(editor.value, pasted);
    if (result.source === undefined) {
      const first = result.diagnostics.find((diagnostic) => diagnostic.severity === "error");
      status.textContent = `The pasted patch was not applied${first ? `: ${first.location ? `line ${first.location.line}: ` : ""}${first.message}` : "."}`;
      status.dataset.state = "error";
      return;
    }
    note = `Patch applied: ${changeSummary(result.changes)}`;
    replaceText(result.source);
  });

  // Pressing a room, a door, a window or a piece of furniture on the drawing selects its object in the editor: the
  // compiler's line it was read as gives its JSON Pointer, and that where it starts. A press that moved the drawing,
  // or one on a warning's mark, is not one; nor is one while the drawing is of an older text than the editor's.
  let pressedAt: { x: number; y: number } | undefined;
  stage?.drawing.addEventListener("pointerdown", (event) => {
    pressedAt = { x: event.clientX, y: event.clientY };
  });
  stage?.drawing.addEventListener("click", (event) => {
    const moved = !pressedAt || Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) > 4;
    pressedAt = undefined;
    if (moved || !drawn || drawn.source !== editor.value || (event.target instanceof Element && event.target.closest(".plandl-issues"))) return;
    const map = drawn.document.json;
    const at = stage.pointAt(event.clientX, event.clientY);
    const picked = at && elementAt(drawn.plan, at.point, at.storey);
    const pointer = picked && map ? map.pointers[picked.location.line - 1] : undefined;
    const position = pointer === undefined ? undefined : map?.positions.get(pointer);
    const range = position && jsonValueRange(editor.value, position.line, position.column);
    if (!range) return;
    editor.focus({ preventScroll: true });
    editor.setSelectionRange(range[0], range[1]);
    // The frame scrolls, not the textarea: bring the object's first line a third of the way down it.
    const frame = editor.parentElement;
    paint(range[0]);
    const anchor = highlight?.querySelector(".plandl-editor-anchor");
    if (frame && anchor) frame.scrollTop += anchor.getBoundingClientRect().top - frame.getBoundingClientRect().top - frame.clientHeight / 3;
    paint();
  });

  // The options the reader picked in the Options menu, or undefined for the plan's defaults; and the plan as last drawn.
  let wanted: string[] | undefined;
  let shown: { document: PlanDocument; plan: ResolvedPlan } | undefined;
  // The plan drawn, and the text it was drawn from: with errors, the drawing is of the last valid text.
  let drawn: { source: string; document: PlanDocument; plan: ResolvedPlan } | undefined;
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
    drawn = { source: editor.value, document: parsed.document, plan };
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
