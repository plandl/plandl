import { defaultSelection, normalizeSelection, optionSetup, pickOption } from "@plandl/core/internal";
import type { PlanDocument, ResolvedPlan } from "@plandl/core/internal";
import { menuItem, menuSection, placeMenu } from "./menu.js";

// The Options menu, shared by the viewers and the playground: a plan with options (OPTION= on its lines) offers each
// group as radio buttons (PICK=ONE) or checkboxes (PICK=ANY), and the plan is drawn as they pick it. The button shows only
// for a plan with options. The choice is the host's (mount.ts, the playground): this file lists the choices and turns a
// press into the next selection.

/** An option or a group as a reader sees it: its LABEL, else its name with _ as a space. */
export function optionLabel(name: string): string {
  return name.replace(/_/g, " ");
}

export interface OptionChoice {
  option: string;
  label: string;
  picked: boolean;
}

export interface OptionSection {
  /** The group's LABEL or name; absent for options in no group. */
  title?: string;
  /** ONE: radio buttons; ANY: checkboxes. */
  pick: "ONE" | "ANY";
  choices: OptionChoice[];
}

/**
 * The menu's sections for a resolved plan: a section for each group, in the plan's order, and one at the end, without a
 * title, for the options in no group. Empty for a plan without options.
 */
export function optionSections(plan: ResolvedPlan): OptionSection[] {
  const options = plan.options;
  if (!options) return [];
  const choice = (option: string): OptionChoice => ({ option, label: optionLabel(option), picked: options.picked.includes(option) });
  const named = options.groups.filter((group) => group.name !== undefined).map((group): OptionSection => ({
    title: group.label ?? optionLabel(group.name!),
    pick: group.pick,
    choices: group.options.map(choice)
  }));
  const loose = options.groups.filter((group) => group.name === undefined).flatMap((group) => group.options.map(choice));
  return loose.length > 0 ? [...named, { pick: "ANY", choices: loose }] : named;
}

/**
 * The options to resolve a parsed plan with: `wanted` made whole (radio groups it leaves out keep their default), or
 * the defaults when nothing was chosen. Undefined for a plan without options.
 */
export function selectionFor(document: PlanDocument, wanted: readonly string[] | undefined): string[] | undefined {
  const setup = optionSetup(document);
  if (setup.options.length === 0) return undefined;
  return wanted === undefined ? defaultSelection(setup) : normalizeSelection(setup, wanted);
}

/** The selection after pressing `option` in the menu: a radio button picks it, a checkbox turns it on or off. */
export function toggledSelection(document: PlanDocument, selection: readonly string[], option: string): string[] {
  const setup = optionSetup(document);
  const group = setup.groupOf.get(option);
  return pickOption(setup, selection, option, group?.pick === "ONE" || !selection.includes(option));
}

/** Whether a selection is what the plan picks when nobody chooses, so a link need not carry it. */
export function isDefaultSelection(document: PlanDocument, selection: readonly string[]): boolean {
  const first = defaultSelection(optionSetup(document));
  return first.length === selection.length && first.every((option) => selection.includes(option));
}

/** The Options button, its menu and the bar they are in, as controls.ts finds them. */
export interface OptionsControls {
  options?: HTMLButtonElement;
  optionsMenu?: HTMLElement;
  viewBar: HTMLElement;
}

/**
 * Connects the Options button: it opens the menu of the plan `current()` returns, and a press on an option calls
 * `choose` with it; the menu stays open, so several can be set in turn. The arrow keys, Home and End go through it, and
 * Escape closes it. Returns `sync`, which shows the button only for a plan with options and refills an open menu.
 */
export function connectOptionsMenu(controls: OptionsControls, current: () => ResolvedPlan | undefined, choose: (option: string) => void): { sync(): void } {
  const { options: button, optionsMenu: menu, viewBar } = controls;
  if (!button || !menu) return { sync() {} };
  menu.id = `plandl-options-${Math.random().toString(36).slice(2, 10)}`;
  button.setAttribute("aria-controls", menu.id);
  const fill = (): boolean => {
    const plan = current();
    const sections = plan ? optionSections(plan) : [];
    if (sections.length === 0) return false;
    menu.replaceChildren(...sections.flatMap((section) => menuSection(menu, section.title, section.choices.map((choice) => {
      const item = menuItem(choice.label, choice.picked, () => {
        choose(choice.option);
        fill();
        menu.querySelector<HTMLButtonElement>(`[data-option="${CSS.escape(choice.option)}"]`)?.focus({ preventScroll: true });
      });
      item.dataset.option = choice.option;
      if (section.pick === "ANY") item.setAttribute("role", "menuitemcheckbox");
      return item;
    }))));
    return true;
  };
  const close = (): void => {
    if (menu.hidden) return;
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
  };
  const open = (): void => {
    if (!fill()) return;
    menu.hidden = false;
    button.setAttribute("aria-expanded", "true");
    placeMenu(menu, button, viewBar);
    menu.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  };
  button.addEventListener("click", () => (menu.hidden ? open() : close()));
  document.addEventListener("pointerdown", (event) => {
    if (event.target instanceof Node && !menu.contains(event.target) && !button.contains(event.target)) close();
  });
  menu.addEventListener("keydown", (event) => {
    const items = [...menu.querySelectorAll<HTMLButtonElement>("button")];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const go = (index: number): void => items[(index + items.length) % items.length]?.focus({ preventScroll: true });
    if (event.key === "Escape") {
      close();
      event.stopPropagation();
      button.focus({ preventScroll: true });
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") go(at + (event.key === "ArrowDown" ? 1 : -1));
    else if (event.key === "Home" || event.key === "End") go(event.key === "Home" ? 0 : -1);
    else {
      if (event.key === "Tab") close();
      return;
    }
    event.preventDefault();
  });
  return {
    sync() {
      const plan = current();
      button.hidden = !plan?.options;
      if (button.hidden) close();
      else if (!menu.hidden) fill();
    }
  };
}
