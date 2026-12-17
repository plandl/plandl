// How the bar of controls is laid out for the room it has (stage.ts, style/controls.css), always in the same order:
// "line", "rows" (the views and Sun over the rest) or "rail" (the two rows as two columns, at the right of the screen).

export type BarLayout = "line" | "rows" | "rail";

/** The narrowest one line takes with three icons, and what one more adds, px; Storey's name is cut short before that. */
const LINE = 640;
const ICON = 40;
/** A screen no taller than this and wider than tall is a phone held sideways: a bar along its foot would take too much. */
const LOW = 520;

/** The layout for a bar `width` wide, or for a screen `width` by `height` filled by the plan, with so many icons. */
export function barLayout({ width, height, full, icons }: { width: number; height: number; full: boolean; icons: number }): BarLayout {
  if (full && height <= LOW && width > height) return "rail";
  return width >= LINE + Math.max(0, icons - 3) * ICON ? "line" : "rows";
}
