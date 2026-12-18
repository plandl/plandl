import type { Diagnostic } from "@plandl/core/internal";

// The list under the plan: the warnings, then the advice. A warning or piece of advice has the number its mark has on the drawing (renderSvg's `issues`), on a button, so
// the keyboard reaches it. Pointing at a warning or focusing its number brings its mark forward while the others fade;
// pressing it keeps it so until it is pressed again, another is, or Escape is. A warning whose mark is on a storey that
// is not drawn shows that storey when pressed. One about no single place has a plain number. Styles: playground.css.

/** The page's header, which stays at the top as it scrolls, in CSS pixels. */
const HEADER = 64;

/** A diagnostic as one line of text: its place in the source, code and message. */
function textOf(diagnostic: Diagnostic): string {
  const location = diagnostic.location ? `${diagnostic.location.line}:${diagnostic.location.column} ` : "";
  return `${location}${diagnostic.code} ${diagnostic.message}`;
}

export class IssueList {
  private warnings: readonly Diagnostic[] = [];
  /** The text of the warning kept forward. By its text, so it stays while the plan is edited elsewhere. */
  private kept: string | undefined;
  /** The index of the warning pointed at, or whose number has the focus. */
  private pointed: number | undefined;

  constructor(private readonly list: HTMLUListElement, private readonly drawing: HTMLElement, private readonly showStorey: (storey: string) => void) {
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || this.kept === undefined) return;
      this.kept = undefined;
      this.highlight();
    });
  }

  /** The errors. They have no numbers: a plan with errors is not drawn, and the last valid one loses its marks. */
  showErrors(errors: readonly Diagnostic[]): void {
    this.warnings = [];
    this.pointed = undefined;
    this.drawing.querySelectorAll(".plandl-issues").forEach((marks) => marks.remove());
    this.list.replaceChildren(...errors.map((diagnostic) => {
      const item = document.createElement("li");
      item.textContent = textOf(diagnostic);
      return item;
    }));
  }

  /** The warnings, in the order their marks were numbered; `marked` is whether the drawing has marks at all. */
  showWarnings(warnings: readonly Diagnostic[], marked: boolean): void {
    this.warnings = warnings;
    this.pointed = undefined;
    if (!warnings.some((warning) => textOf(warning) === this.kept)) this.kept = undefined;
    this.list.replaceChildren(...warnings.map((warning, index) => this.item(warning, index, marked)));
    this.highlight();
  }

  private item(warning: Diagnostic, index: number, marked: boolean): HTMLLIElement {
    const item = document.createElement("li");
    item.dataset.severity = warning.severity;
    const text = document.createElement("span");
    text.id = `plandl-issue-text-${index + 1}`;
    text.textContent = textOf(warning);
    if (!marked || !warning.place) {
      const number = document.createElement("span");
      number.className = "plandl-issue-number";
      number.textContent = String(index + 1);
      if (marked) number.title = "Not marked: it is about no single place";
      item.append(number, text);
      return item;
    }
    const number = document.createElement("button");
    number.type = "button";
    number.className = "plandl-issue-number";
    number.textContent = String(index + 1);
    number.setAttribute("aria-label", `Show ${warning.severity === "advice" ? "advice" : "warning"} ${index + 1} on the plan`);
    number.setAttribute("aria-describedby", text.id);
    item.append(number, text);
    const point = (at: number | undefined): void => {
      this.pointed = at;
      this.highlight();
    };
    // A finger points at nothing: its press is the click below.
    item.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "touch") point(index);
    });
    item.addEventListener("pointerleave", () => point(undefined));
    number.addEventListener("focus", () => {
      if (number.matches(":focus-visible")) point(index);
    });
    number.addEventListener("blur", () => point(undefined));
    item.addEventListener("click", () => {
      // Selecting the text to copy it is not a press.
      const selection = getSelection();
      if (selection && !selection.isCollapsed && selection.containsNode(item, true)) return;
      this.press(index);
    });
    return item;
  }

  private press(index: number): void {
    const warning = this.warnings[index];
    if (!warning) return;
    const text = textOf(warning);
    this.kept = this.kept === text ? undefined : text;
    this.highlight();
    if (this.kept === undefined) return;
    if (!this.badge(index) && warning.place?.storey !== undefined) {
      const focused = this.list.contains(document.activeElement);
      this.showStorey(warning.place.storey);
      if (focused) this.list.children[index]?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    }
    // On a phone the plan may be scrolled out of sight above a long list.
    const badge = this.badge(index);
    const box = badge?.getBoundingClientRect();
    if (!badge || !box || box.height === 0 || (box.top >= HEADER && box.bottom <= innerHeight)) return;
    badge.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  private badge(index: number): Element | null {
    return this.drawing.querySelector(`.plandl-issue-badge[data-issue="${index + 1}"]`);
  }

  /** Brings the mark pointed at, or else the one kept, forward, and shows which warning is kept. */
  private highlight(): void {
    const kept = this.kept === undefined ? -1 : this.warnings.findIndex((warning) => textOf(warning) === this.kept);
    const index = this.pointed ?? (kept < 0 ? undefined : kept);
    const shown = index !== undefined && this.badge(index) !== null;
    this.drawing.querySelectorAll(".plandl-issues").forEach((marks) => marks.classList.toggle("has-current", shown));
    this.drawing.querySelectorAll<SVGElement>(".plandl-issues [data-issue]").forEach((mark) => mark.classList.toggle("is-current", shown && mark.dataset.issue === String(index! + 1)));
    [...this.list.children].forEach((item, at) => {
      item.classList.toggle("is-current", at === index);
      item.querySelector("button")?.setAttribute("aria-pressed", String(at === kept));
    });
  }
}
