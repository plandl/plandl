import type { Point, ResolvedColumn } from "./types.js";

/** COLUMN without WIDTH: square, this wide, the default bearing wall's thickness, mm. */
export const COLUMN_SIZE = 250;
export const COLUMN_SOURCE = "a 250mm square reinforced concrete column is the least EN 1992-1-2's table gives for 60 minutes of fire at a usual load (250mm wide, its bars 46mm in), and as thick as the default bearing wall, so it stands flush in one; 300-400mm is usual under several storeys, and steel ones are 100-200mm";

/** Straight pieces round a SHAPE=ROUND column. */
const ROUND_STEPS = 32;

/** The outline of a column centred at `at`, anticlockwise from its low-X, low-Y corner; a round one from its high-X side. */
export function columnOutline(at: Point, width: number, depth: number, round: boolean): Point[] {
  if (round) {
    return Array.from({ length: ROUND_STEPS }, (_, step) => {
      const angle = (2 * Math.PI * step) / ROUND_STEPS;
      return { x: at.x + (width / 2) * Math.cos(angle), y: at.y + (width / 2) * Math.sin(angle) };
    });
  }
  const [x, y] = [width / 2, depth / 2];
  return [{ x: at.x - x, y: at.y - y }, { x: at.x + x, y: at.y - y }, { x: at.x + x, y: at.y + y }, { x: at.x - x, y: at.y + y }];
}

/** "the column at X line 1, Y line 2 (4.6m, 3.6m)": the crossing it is written at, which its own middle may be off. */
export function describeColumn(column: Pick<ResolvedColumn, "x" | "y" | "at">): string {
  const m = (value: number): string => `${Number((value / 1000).toFixed(2))}m`;
  return `the column at X line ${column.x}, Y line ${column.y} (${m(column.at.x)}, ${m(column.at.y)})`;
}
