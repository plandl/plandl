import type { ResolvedPlan } from "@plandl/core/internal";

// The storey switch shared by the examples viewer and the playground. A plan with storeys is drawn
// all storeys side by side by default; the select narrows the drawing to one storey.
// A site, which places plans, is one level in 2D, where it draws each house's ground floor, so it has no select there.
// In 3D its houses stand with every storey, and a level cuts them all away above it, as high as the tallest.
// The select is never shown: it is the record of the choice, which the Storey button's menu (stage.ts) lists and sets, so
// 2D and 3D show the same storey.

const ALL = "";

/** Names for a site's levels when its houses do not agree on theirs. */
const ORDINALS = ["Ground floor", "First floor", "Second floor", "Third floor", "Fourth floor", "Fifth floor", "Sixth floor", "Seventh floor", "Eighth floor", "Ninth floor", "Tenth floor"];

export interface StoreyChoice {
  /** The select's value: the STOREY name, or on a site the level's index ("0" for the ground). */
  value: string;
  label: string;
}

/**
 * The storeys a reader can pick, lowest first: a plan's own, or a site's levels, one for each storey of its tallest
 * placed plan (the storeys buildScene gives a site). A site's levels take its houses' storey labels when every house
 * with STOREY lines labels each level it has the same way, and are "Ground floor", "First floor" and so on otherwise.
 * Empty for a plan without storeys and a site whose houses are all one storey high.
 */
export function storeyChoices(plan: ResolvedPlan): StoreyChoice[] {
  if (plan.storeys) return plan.storeys.map((storey) => ({ value: storey.name, label: storey.label ?? storey.name }));
  // Counted from the ground storey, as the plot's model has them: its houses' basements are below its first storey.
  const houses = (plan.plans ?? []).map((placement) => (placement.plan.storeys ?? []).filter((storey) => !storey.basement));
  const count = Math.max(0, ...houses.map((storeys) => storeys.length));
  if (count < 2) return [];
  const labels = Array.from({ length: count }, (_, level) => {
    const named = new Set(houses.filter((storeys) => storeys.length > level).map((storeys) => storeys[level]!.label ?? storeys[level]!.name));
    return named.size === 1 ? [...named][0]! : undefined;
  });
  const agree = labels.every((label) => label !== undefined) && new Set(labels).size === count;
  return labels.map((label, level) => ({ value: String(level), label: agree ? label! : ORDINALS[level] ?? `Floor ${level}` }));
}

/** The index (lowest first) of the storey a select value names, or undefined for all storeys or one not there. */
export function storeyIndex(plan: ResolvedPlan, value: string | undefined): number | undefined {
  if (value === undefined || value === ALL) return undefined;
  const index = storeyChoices(plan).findIndex((choice) => choice.value === value);
  return index < 0 ? undefined : index;
}

/**
 * Fills a storey <select> with "All storeys" and the plan's storeys, keeping the current choice while it exists,
 * and unhides the control only for plans with two or more storeys: on a site, only in 3D (`threeD`), though the choice
 * stays for when 3D comes back. The label itself never shows; hidden, it tells stage.ts to grey the Storey button. Returns the storey to
 * draw (a select value), or undefined for all.
 */
export function syncStoreyPicker(select: HTMLSelectElement, control: HTMLElement, plan: ResolvedPlan, threeD = false): string | undefined {
  const choices = storeyChoices(plan);
  const shown = choices.length > 1 && (plan.storeys !== undefined || threeD);
  control.hidden = !shown;
  const wanted = [ALL, ...choices.map((choice) => choice.value)];
  const labels = ["All storeys", ...choices.map((choice) => choice.label)];
  const present = [...select.options].map((option) => `${option.value}\t${option.text}`);
  if (present.join("\n") !== wanted.map((value, index) => `${value}\t${labels[index]}`).join("\n")) {
    const previous = select.value;
    select.replaceChildren(...wanted.map((value, index) => new Option(labels[index], value)));
    select.value = wanted.includes(previous) ? previous : ALL;
  }
  return shown && select.value !== ALL ? select.value : undefined;
}
