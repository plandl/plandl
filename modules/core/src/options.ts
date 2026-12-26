import { formatString } from "./names.js";
import type { Definition, Diagnostic, GroupDefinition, OptionGroup, PlanDocument, ResolvedPlan, SourceLocation } from "./types.js";

// Options: alternatives within one plan. A line that ends with OPTION=Kid is in the plan only when the option Kid is
// picked, and one with OPTION=[Porch,PorchRoof] only when both are; lines without OPTION are always in it. GROUP=name
// on a line puts its option in a group, and a GROUP line says how the group is picked: PICK=ONE (radio buttons, the
// default) picks exactly one option, PICK=ANY (checkboxes) any of them. An option in no group is a checkbox of its own.
//
// A selection, the options picked, is applied to the parsed document before anything is resolved: the lines it leaves
// out are dropped, and the rest keep their lines, so every later step sees an ordinary plan. Nothing is picked at
// random and nothing depends on the order options are asked for, so a selection always gives the same plan.

/** A plan's groups of options, and the problems with how they are written. */
export interface OptionSetup {
  groups: OptionGroup[];
  /** Every option, in the order of groups and their options. */
  options: string[];
  /** The group each option is in. */
  groupOf: Map<string, OptionGroup>;
  diagnostics: Diagnostic[];
}

const error = (diagnostics: Diagnostic[], code: string, message: string, location: SourceLocation): void => {
  diagnostics.push({ code, message, severity: "error", location });
};

const quote = (names: readonly string[]): string => names.map(formatString).join(", ");

/** Whether the plan has options: any line with OPTION, or a GROUP line. */
export function hasOptions(document: PlanDocument): boolean {
  return (document.groups?.length ?? 0) > 0 || document.definitions.some((definition) => definition.options !== undefined);
}

/** The plan's groups of options, in the order the plan first names each, from its lines' OPTION and GROUP and its GROUP lines. */
export function optionSetup(document: PlanDocument): OptionSetup {
  const diagnostics: Diagnostic[] = [];
  const declared = new Map<string, GroupDefinition>();
  for (const group of document.groups ?? []) {
    if (declared.has(group.name)) {
      error(diagnostics, "DUPLICATE_GROUP", `GROUP ${formatString(group.name)} is already described on line ${declared.get(group.name)!.location.line}. Describe each group once.`, group.location);
      continue;
    }
    declared.set(group.name, group);
  }

  // Each option's group, from the first line that gives it one; an option first named only in a list waits for one.
  const groupName = new Map<string, { name: string; location: SourceLocation }>();
  const order: string[] = [];
  for (const definition of document.definitions) {
    for (const option of definition.options ?? []) if (!order.includes(option)) order.push(option);
    for (const [index, name] of (definition.groups ?? (definition.group === undefined ? [] : [definition.group])).entries()) {
      if (!name) continue;
      const option = definition.options![index]!;
      const previous = groupName.get(option);
      if (previous && previous.name !== name) {
        error(diagnostics, "OPTION_GROUP", `OPTION ${formatString(option)} is in GROUP ${formatString(previous.name)} on line ${previous.location.line}, so it cannot be in GROUP ${formatString(name)} too. Give it one group, or name the option differently.`, definition.location);
        continue;
      }
      if (!previous) groupName.set(option, { name, location: definition.location });
    }
  }

  // An option in no group is a checkbox of its own.
  const groups: OptionGroup[] = [];
  const groupOf = new Map<string, OptionGroup>();
  const named = new Map<string, OptionGroup>();
  for (const option of order) {
    const name = groupName.get(option)?.name;
    let group = name === undefined ? undefined : named.get(name);
    if (!group) {
      const line = name === undefined ? undefined : declared.get(name);
      group = name === undefined
        ? { pick: "ANY", options: [], defaults: [] }
        : { name, ...(line?.label !== undefined ? { label: line.label } : {}), pick: line?.pick ?? "ONE", options: [], defaults: [] };
      groups.push(group);
      if (name !== undefined) named.set(name, group);
    }
    group.options.push(option);
    groupOf.set(option, group);
  }

  for (const [name, line] of declared) {
    const group = named.get(name);
    if (!group) {
      error(diagnostics, "EMPTY_GROUP", `GROUP ${formatString(name)} has no options: no key names it. An option's key ends in its group and its name, "bed:1:${name}:Double", or remove the GROUP.`, line.location);
      continue;
    }
    const unknown = (line.defaults ?? []).filter((option) => !group.options.includes(option));
    if (unknown.length > 0) {
      error(diagnostics, "UNKNOWN_OPTION", `GROUP ${formatString(name)} DEFAULT names ${quote(unknown)}, which ${unknown.length === 1 ? "is not one of its options" : "are not among its options"}: ${quote(group.options)}.`, line.location);
    } else if (group.pick === "ONE" && line.defaults !== undefined && line.defaults.length !== 1) {
      error(diagnostics, "INVALID_PARAMETER", `GROUP ${formatString(name)} is PICK=ONE, radio buttons, so its DEFAULT is one option, such as DEFAULT=${formatString(group.options[0]!)}. Write PICK=ANY for checkboxes that may start with several picked.`, line.location);
    } else if (line.defaults !== undefined) {
      group.defaults = group.options.filter((option) => line.defaults!.includes(option));
    }
  }
  for (const group of groups) {
    if (group.pick === "ONE" && group.defaults.length === 0) group.defaults = [group.options[0]!];
    if (group.pick === "ONE" && group.options.length === 1) {
      const where = groupName.get(group.options[0]!)!.location;
      diagnostics.push({
        code: "OPTION_ALWAYS_PICKED",
        message: `GROUP ${formatString(group.name!)} picks one option and has only ${formatString(group.options[0]!)}, so it is always picked. Give the group another option, or write GROUP NAME=${formatString(group.name!)} PICK=ANY so it can be switched off.`,
        severity: "warning",
        location: where
      });
    }
  }

  // A line that needs two options of one radio group can never be in the plan.
  for (const definition of document.definitions) {
    const options = definition.options ?? [];
    for (const group of groups) {
      if (group.pick !== "ONE") continue;
      const both = options.filter((option) => group.options.includes(option));
      if (both.length > 1) {
        error(diagnostics, "OPTIONS_EXCLUSIVE", `This line needs ${quote(both)} picked together, but GROUP ${formatString(group.name!)} picks one of them, so it is never in the plan. Name one of them in OPTION.`, definition.location);
      }
    }
  }
  // Groups in the order the plan first mentions each: its GROUP line, or the first line naming one of its options.
  const firstLine = new Map<string, number>();
  for (const definition of document.definitions) {
    for (const option of definition.options ?? []) if (!firstLine.has(option)) firstLine.set(option, definition.location.line);
  }
  const position = (group: OptionGroup): number => Math.min(
    group.name !== undefined ? declared.get(group.name)?.location.line ?? Infinity : Infinity,
    ...group.options.map((option) => firstLine.get(option)!)
  );
  groups.sort((a, b) => position(a) - position(b));
  const options = groups.flatMap((group) => group.options);
  return { groups, options, groupOf, diagnostics };
}

/** The options picked when nobody chooses: each radio group's first option or DEFAULT, and the checkboxes its DEFAULT names. */
export function defaultSelection(setup: OptionSetup): string[] {
  return setup.groups.flatMap((group) => group.defaults);
}

/**
 * A selection made whole: each radio group gets the first of its options named, or its default, and each checkbox is
 * picked when named. Names that are no option are left out. In the order of groups and their options.
 */
export function normalizeSelection(setup: OptionSetup, names: readonly string[]): string[] {
  return setup.groups.flatMap((group) => {
    const named = group.options.filter((option) => names.includes(option));
    if (group.pick === "ANY") return named;
    const first = names.find((name) => group.options.includes(name));
    return first !== undefined ? [first] : group.defaults;
  });
}

/** A selection with `option` picked, or with a checkbox `option` cleared when `on` is false. A radio option cannot be cleared: pick another. */
export function pickOption(setup: OptionSetup, selection: readonly string[], option: string, on = true): string[] {
  const group = setup.groupOf.get(option);
  if (!group) return normalizeSelection(setup, selection);
  const others = selection.filter((name) => !(group.pick === "ONE" ? group.options.includes(name) : name === option));
  return normalizeSelection(setup, on || group.pick === "ONE" ? [option, ...others] : others);
}

/** Whether a line is in the plan for this selection: it names no option, or every option it names is picked. */
export function isPicked(definition: Definition, selection: readonly string[]): boolean {
  return (definition.options ?? []).every((option) => selection.includes(option));
}

/** The document for a selection: the lines it picks, each where it was written, and no GROUP lines. */
export function applySelection(document: PlanDocument, selection: readonly string[]): PlanDocument {
  const unpicked = document.definitions.filter((definition) => !isPicked(definition, selection));
  // The rest as it is: a plot's buildings (its plans) and where in the JSON each line came from.
  const { unpicked: _, ...rest } = document;
  return {
    ...rest,
    definitions: document.definitions.filter((definition) => isPicked(definition, selection)),
    ...(unpicked.length > 0 ? { unpicked } : {})
  };
}

/**
 * The selections check resolves: the defaults first, then, for each set of options a line names, the defaults with
 * those picked. So every option is checked once against the defaults, and every line is in at least one selection.
 * A selection the same as an earlier one is left out.
 */
export function checkedSelections(setup: OptionSetup, document: PlanDocument): string[][] {
  const first = defaultSelection(setup);
  const selections = [first];
  const seen = new Set([first.join("\n")]);
  for (const definition of document.definitions) {
    if (definition.options === undefined) continue;
    let selection = first;
    for (const option of definition.options) selection = pickOption(setup, selection, option);
    if (!definition.options.every((option) => selection.includes(option))) continue;
    const key = selection.join("\n");
    if (seen.has(key)) continue;
    seen.add(key);
    selections.push(selection);
  }
  return selections;
}

/** The options a selection picks that its defaults do not. */
export function pickedBeyond(setup: OptionSetup, selection: readonly string[]): string[] {
  const first = defaultSelection(setup);
  return selection.filter((option) => !first.includes(option));
}

/** "with option Kid picked", "with options Porch and PorchRoof picked", or "with no options picked". */
export function describePicked(options: readonly string[]): string {
  if (options.length === 0) return "with no options picked";
  const names = options.map(formatString);
  const list = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `with option${options.length === 1 ? "" : "s"} ${list} picked`;
}

/** Each selection check resolved, with its plan, for the lines a plan with options was resolved from. */
export interface ResolvedSelection {
  picked: string[];
  document: PlanDocument;
  plan: ResolvedPlan;
}

const selectionsOf = new WeakMap<ResolvedPlan, ResolvedSelection[]>();

/** Record the selections a plan with options was checked in, the defaults first. resolvePlan calls this. */
export function recordSelections(plan: ResolvedPlan, selections: ResolvedSelection[]): void {
  selectionsOf.set(plan, selections);
}

/**
 * The resolved plan a line belongs to: of a plan with options checked in every selection, the first selection that
 * has the line; else the plan itself. plandl infer and orient read each line's facts from it.
 */
export function planFor(plan: ResolvedPlan, definition: Definition): ResolvedPlan {
  const selections = selectionsOf.get(plan);
  if (!selections) return plan;
  return selections.find((selection) => selection.document.definitions.includes(definition))?.plan ?? plan;
}

/** The selections a resolved plan was checked in, the defaults first; a plan without options has one, itself. */
export function selectionsFor(plan: ResolvedPlan, document: PlanDocument): ResolvedSelection[] {
  return selectionsOf.get(plan) ?? [{ picked: [], document, plan }];
}

/** Whether every selection a plan with options was checked in resolved without errors. */
export function selectionsValid(plan: ResolvedPlan): boolean {
  return (selectionsOf.get(plan) ?? [{ plan }]).every((selection) => !selection.plan.diagnostics.some((diagnostic) => diagnostic.severity === "error"));
}
