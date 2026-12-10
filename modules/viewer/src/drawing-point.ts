// From a point on the 2D drawing to the plan, and back: plain arithmetic, tested without a browser (walk-press.ts uses
// it). The renderer draws plan millimetres one to one on its sheet, X to the right and Y flipped so that it runs up
// the page, shifted to leave its margin and the grid's band. That shift is not written in the SVG, but the grid is:
// the first line of its group is X grid line 0 and the one after the last X line is Y grid line 0 (renderSvg's
// gridOverlay). Storeys drawn side by side each sit in a group moved right by its offset, in the same frame.

export interface PlanPoint {
  x: number;
  y: number;
}

/** Where plan (0, 0) is on the sheet: a plan point (x, y) is drawn at (x + frame.x, frame.y - y). */
export interface SheetFrame {
  x: number;
  y: number;
}

/** The grid lines' positions, plan millimetres, as ResolvedPlan.grid has them. */
export interface GridLines {
  x: readonly number[];
  y: readonly number[];
}

const NUMBER = String.raw`(-?[\d.]+(?:e-?\d+)?)`;

/**
 * The frame of a drawing, from its markup (the whole SVG, or its plandl-grid group): undefined where no grid is drawn
 * or its lines are not as many as the plan's.
 */
export function sheetFrame(markup: string, grid: GridLines): SheetFrame | undefined {
  const start = markup.indexOf('<g class="plandl-grid"');
  if (start < 0 || grid.x.length === 0 || grid.y.length === 0) return undefined;
  const end = markup.indexOf("</g>", start);
  const group = markup.slice(start, end < 0 ? undefined : end);
  const lines = [...group.matchAll(new RegExp(`<line x1="${NUMBER}" y1="${NUMBER}"`, "g"))].map((match) => ({ x: Number(match[1]), y: Number(match[2]) }));
  const xLine = lines[0];
  const yLine = lines[grid.x.length];
  if (!xLine || !yLine || lines.length < grid.x.length + grid.y.length) return undefined;
  return { x: xLine.x - grid.x[0]!, y: yLine.y + grid.y[0]! };
}

/**
 * A site's open ground, which its drawing colours as grass: the rectangle from plan (0, 0) to its grid's last lines,
 * as the renderer draws it. Walking in counts it as a floor (WalkWorld.standAt), though the model has no slab for it.
 */
export function siteGround(grid: GridLines): PlanPoint[] {
  const maxX = grid.x[grid.x.length - 1] ?? 0;
  const maxY = grid.y[grid.y.length - 1] ?? 0;
  return [{ x: 0, y: 0 }, { x: maxX, y: 0 }, { x: maxX, y: maxY }, { x: 0, y: maxY }];
}

/** A point on the sheet (in the drawing's viewBox, inside its storey's group) as a plan point. */
export function sheetToPlan(point: PlanPoint, frame: SheetFrame): PlanPoint {
  return { x: point.x - frame.x, y: frame.y - point.y };
}

/** A plan point as a point on the sheet. */
export function planToSheet(point: PlanPoint, frame: SheetFrame): PlanPoint {
  return { x: point.x + frame.x, y: frame.y - point.y };
}

/**
 * Which of several drawings side by side a point is on: given the point as each would have it in the plan, the one
 * it lies nearest the grid of (inside it, or nearest its edge). -1 for none.
 */
export function nearestPanel(points: readonly PlanPoint[], grid: GridLines): number {
  const minX = Math.min(...grid.x);
  const maxX = Math.max(...grid.x);
  const minY = Math.min(...grid.y);
  const maxY = Math.max(...grid.y);
  let best = -1;
  let nearest = Infinity;
  points.forEach((point, index) => {
    const dx = Math.max(minX - point.x, 0, point.x - maxX);
    const dy = Math.max(minY - point.y, 0, point.y - maxY);
    const distance = Math.hypot(dx, dy);
    if (distance < nearest) {
      nearest = distance;
      best = index;
    }
  });
  return best;
}

/**
 * The heading of someone at `from` facing `to`, both on the sheet: radians anticlockwise from the plan's +X, in
 * (-π, π], as a walker's. The sheet's Y runs down the page, the plan's up. Undefined where the two are the same.
 */
export function sheetHeading(from: PlanPoint, to: PlanPoint): number | undefined {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return undefined;
  return Math.atan2(dy === 0 ? 0 : -dy, dx);
}

/**
 * The SVG transform that stands a figure drawn facing +X at a plan point, turned to a heading: on the sheet a heading
 * anticlockwise in the plan is clockwise, and SVG turns clockwise for a positive angle.
 */
export function figureTransform(point: PlanPoint, frame: SheetFrame, heading: number): string {
  const at = planToSheet(point, frame);
  const turn = -heading * (180 / Math.PI);
  const round = (value: number): string => String(Math.round(value * 10) / 10 || 0);
  return `translate(${round(at.x)} ${round(at.y)}) rotate(${round(turn)})`;
}
