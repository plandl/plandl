import { cornerFireplace, HEARTH_DEPTH, HEARTH_SIDE, bathGeometry, benchTierLayout, bidetFrame, bidetGeometry, cooktopGlass, cooktopZones, islandStools, sinkBowl, NIGHTSTAND_DEPTH, NIGHTSTAND_WIDTH, POOL_STEP, POOL_STEPS, SQUAT_TOILET, STOOL_SIZE, TREE_TRUNK, showerGeometry, tableChairs, tableGeometry, treeType, vanityMirror, pottedPlantType, tableFlowers } from "@plandl/core/internal";
import type { BushType, FurnitureFace, PottedPlantType, ResolvedFurniture, TableShape, TreeType } from "@plandl/core/internal";
import { project } from "./frame.js";
import type { Frame } from "./frame.js";

const OUTLINE = 'fill="white" stroke="#2d3748" stroke-width="26" stroke-linejoin="round"';
const DETAIL = 'fill="none" stroke="#2d3748" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"';
const FILLED_DETAIL = 'fill="#e2e8f0" stroke="#2d3748" stroke-width="20" stroke-linejoin="round"';

function format(value: number): string {
  return Number(value.toFixed(2)).toString();
}

function rect(x: number, y: number, width: number, height: number, attributes = OUTLINE, radius = 0): string {
  return `<rect x="${format(x)}" y="${format(y)}" width="${format(width)}" height="${format(height)}" rx="${format(radius)}" ${attributes}/>`;
}

function ellipse(cx: number, cy: number, rx: number, ry: number, attributes = DETAIL): string {
  return `<ellipse cx="${format(cx)}" cy="${format(cy)}" rx="${format(rx)}" ry="${format(ry)}" ${attributes}/>`;
}

function line(x1: number, y1: number, x2: number, y2: number, attributes = DETAIL): string {
  return `<line x1="${format(x1)}" y1="${format(y1)}" x2="${format(x2)}" y2="${format(y2)}" ${attributes}/>`;
}

function path(data: string, attributes = DETAIL): string {
  return `<path d="${data}" ${attributes}/>`;
}

function bed(width: number, height: number): string {
  return [
    rect(0, 0, width, height, OUTLINE, Math.min(width, height) * 0.04),
    rect(0, 0, width, height * 0.05, FILLED_DETAIL),
    rect(width * 0.1, height * 0.09, width * 0.35, height * 0.17, FILLED_DETAIL, height * 0.04),
    rect(width * 0.55, height * 0.09, width * 0.35, height * 0.17, FILLED_DETAIL, height * 0.04),
    line(0, height * 0.36, width, height * 0.36),
    path(`M 0 ${format(height * 0.42)} L ${format(width * 0.48)} ${format(height * 0.7)} L ${format(width)} ${format(height * 0.42)}`),
    line(width * 0.48, height * 0.7, width * 0.48, height)
  ].join("");
}

/** A nightstand beside the headboard, with a lamp on it. (x, 0) is its corner against the wall. */
function nightstand(x: number): string {
  return [
    rect(x, 0, NIGHTSTAND_WIDTH, NIGHTSTAND_DEPTH, OUTLINE, 30),
    ellipse(x + NIGHTSTAND_WIDTH / 2, NIGHTSTAND_DEPTH / 2, 110, 110, FILLED_DETAIL)
  ].join("");
}

/** The bench across the foot of a bed: a padded seat, buttoned along its middle, centred on the bed. */
function footBench(bed: number, foot: number, { width, depth }: { width: number; depth: number }): string {
  const x = (bed - width) / 2;
  const inset = depth * 0.12;
  const buttons = Math.max(2, Math.round(width / 350));
  return [
    rect(x, foot, width, depth, OUTLINE, 30),
    rect(x + inset, foot + inset, width - 2 * inset, depth - 2 * inset, FILLED_DETAIL, 40),
    ...Array.from({ length: buttons }, (_, index) => ellipse(x + width * (index + 0.5) / buttons, foot + depth / 2, 14, 14))
  ].join("");
}

/** A cot: its frame, the bars down both long sides, and the mattress with a blanket tucked in at the foot. */
function cot(width: number, depth: number): string {
  const long = Math.max(width, depth);
  const short = Math.min(width, depth);
  const rail = short * 0.09;
  const bars = Math.max(4, Math.round((long - 2 * rail) / 110));
  const shapes = [rect(0, 0, long, short, OUTLINE, 30)];
  for (let index = 1; index < bars; index += 1) {
    const x = rail + (long - 2 * rail) * index / bars;
    shapes.push(line(x, 0, x, rail), line(x, short - rail, x, short));
  }
  shapes.push(
    rect(rail, rail, long - 2 * rail, short - 2 * rail, OUTLINE, 50),
    rect(long * 0.45, rail, long * 0.55 - rail, short - 2 * rail, FILLED_DETAIL, 40),
    line(long * 0.52, rail, long * 0.52, short - rail)
  );
  // End-on to its wall it lies along its depth, its head at the wall.
  return width >= depth ? shapes.join("") : `<g transform="matrix(0 1 1 0 0 0)">${shapes.join("")}</g>`;
}

/** Divides a seat running from `from` to `to` (along x or y) into cushions about 700mm long. */
function cushionLines(from: number, to: number, line: (at: number) => string): string[] {
  const count = Math.max(1, Math.round((to - from) / 700));
  const lines: string[] = [];
  for (let index = 1; index < count; index += 1) lines.push(line(from + (to - from) * index / count));
  return lines;
}

/**
 * A corner or chaise sofa drawn with its deeper end at x = width: WIDTH along the wall, DEPTH the seat,
 * and that end reaching `reach` from the wall. A corner sofa has a backrest down the outside of its second
 * side and an arm across its end; a chaise has a low arm along its outside and an open foot.
 */
function shapedSofa(width: number, depth: number, shape: "CORNER" | "CHAISE", reach: number): string {
  const back = depth * 0.2;
  const arm = depth * 0.2;
  const inner = width - depth;
  const shapes = [
    path(`M 0 0 H ${format(width)} V ${format(reach)} H ${format(inner)} V ${format(depth)} H 0 Z`, OUTLINE),
    rect(0, 0, width, back, FILLED_DETAIL, back * 0.25),
    rect(0, depth * 0.15, arm, depth * 0.85, FILLED_DETAIL, arm * 0.2),
    ...cushionLines(arm, inner, (x) => line(x, back, x, depth)),
    line(inner, back, inner, depth)
  ];
  if (shape === "CORNER") {
    shapes.push(rect(width - back, 0, back, reach, FILLED_DETAIL, back * 0.25));
    shapes.push(rect(inner, reach - arm, depth, arm, FILLED_DETAIL, arm * 0.2));
    shapes.push(line(inner, depth, width - back, depth));
    shapes.push(...cushionLines(depth, reach - arm, (y) => line(inner, y, width - back, y)));
  } else {
    const low = arm * 0.6;
    shapes.push(rect(width - low, depth * 0.15, low, reach - depth * 0.15, FILLED_DETAIL, low * 0.3));
    shapes.push(line(inner + depth * 0.1, reach - depth * 0.12, width - low - depth * 0.1, reach - depth * 0.12));
  }
  return shapes.join("");
}

function armchair(width: number, depth: number): string {
  return [
    rect(0, 0, width, depth, OUTLINE, depth * 0.1),
    rect(0, 0, width, depth * 0.25, FILLED_DETAIL, depth * 0.06),
    rect(0, depth * 0.15, width * 0.18, depth * 0.85, FILLED_DETAIL, depth * 0.05),
    rect(width * 0.82, depth * 0.15, width * 0.18, depth * 0.85, FILLED_DETAIL, depth * 0.05),
    line(width * 0.18, depth * 0.85, width * 0.82, depth * 0.85)
  ].join("");
}

/** A sun lounger, head against the wall: a raised backrest, then slats down to the foot. */
function lounger(width: number, depth: number): string {
  const shapes = [
    rect(0, 0, width, depth, OUTLINE, width * 0.1),
    rect(width * 0.08, depth * 0.03, width * 0.84, depth * 0.3, FILLED_DETAIL, width * 0.08)
  ];
  for (let y = depth * 0.42; y < depth * 0.96; y += depth * 0.08) {
    shapes.push(line(width * 0.12, y, width * 0.88, y));
  }
  return shapes.join("");
}

const GLASS = 'fill="#dbe7f3" stroke="#2d3748" stroke-width="16" stroke-linejoin="round"';

/**
 * A car seen from above, nose against the wall (y = 0) and its tail at y = length: a body with rounded corners,
 * headlights, the bonnet, the windscreen, the roof, side windows and the rear window, tail lights, and a mirror
 * sticking out on each side by the windscreen. WIDTH is the body without its mirrors.
 */
function car(width: number, length: number): string {
  const w = (share: number): number => width * share;
  const l = (share: number): number => length * share;
  const quad = (points: Array<[number, number]>, attributes: string): string =>
    path(`M ${points.map(([x, y]) => `${format(x)} ${format(y)}`).join(" L ")} Z`, attributes);
  const mirror = (x: number): string => rect(x, l(0.285), w(0.09), l(0.035), FILLED_DETAIL, w(0.03));
  return [
    mirror(-w(0.07)),
    mirror(w(0.98)),
    `<rect x="0" y="0" width="${format(width)}" height="${format(length)}" rx="${format(w(0.2))}" ry="${format(l(0.08))}" ${OUTLINE}/>`,
    // Headlights and tail lights.
    rect(w(0.1), l(0.012), w(0.2), l(0.03), FILLED_DETAIL, w(0.04)),
    rect(w(0.7), l(0.012), w(0.2), l(0.03), FILLED_DETAIL, w(0.04)),
    rect(w(0.1), l(0.962), w(0.18), l(0.022), FILLED_DETAIL, w(0.03)),
    rect(w(0.72), l(0.962), w(0.18), l(0.022), FILLED_DETAIL, w(0.03)),
    // The bonnet's two creases.
    line(w(0.3), l(0.07), w(0.26), l(0.27)),
    line(w(0.7), l(0.07), w(0.74), l(0.27)),
    // Windscreen, wide at the bonnet and narrower at the roof; the rear window the other way round.
    quad([[w(0.1), l(0.29)], [w(0.9), l(0.29)], [w(0.82), l(0.41)], [w(0.18), l(0.41)]], GLASS),
    quad([[w(0.18), l(0.75)], [w(0.82), l(0.75)], [w(0.88), l(0.84)], [w(0.12), l(0.84)]], GLASS),
    // Side windows between the windscreen and the rear window.
    quad([[w(0.06), l(0.33)], [w(0.14), l(0.42)], [w(0.14), l(0.74)], [w(0.07), l(0.8)]], GLASS),
    quad([[w(0.94), l(0.33)], [w(0.86), l(0.42)], [w(0.86), l(0.74)], [w(0.93), l(0.8)]], GLASS),
    // The roof.
    rect(w(0.18), l(0.41), w(0.64), l(0.34), FILLED_DETAIL, w(0.06))
  ].join("");
}

function sofa(width: number, height: number): string {
  const shapes = [
    rect(0, 0, width, height, OUTLINE, height * 0.08),
    rect(0, 0, width, height * 0.2, FILLED_DETAIL, height * 0.05),
    rect(0, height * 0.15, width * 0.1, height * 0.85, FILLED_DETAIL, height * 0.04),
    rect(width * 0.9, height * 0.15, width * 0.1, height * 0.85, FILLED_DETAIL, height * 0.04)
  ];
  const cushions = width > 2200 ? 3 : 2;
  for (let index = 1; index < cushions; index += 1) {
    shapes.push(line(width * 0.1 + width * 0.8 * index / cushions, height * 0.22, width * 0.1 + width * 0.8 * index / cushions, height * 0.9));
  }
  shapes.push(line(width * 0.1, height * 0.82, width * 0.9, height * 0.82));
  return shapes.join("");
}

/** Real chair size in millimetres, and how far a chair tucks under the tabletop. */
const CHAIR = 450;
const CHAIR_TUCK = 100;

/** A chair with its backrest on the side away from the table. (x, y) is its top-left corner. */
function chairSymbol(x: number, y: number, back: "top" | "bottom" | "left" | "right"): string {
  const shapes = [rect(x, y, CHAIR, CHAIR, OUTLINE, CHAIR * 0.12)];
  const inset = CHAIR * 0.16;
  if (back === "top") shapes.push(line(x + inset, y + inset, x + CHAIR - inset, y + inset));
  if (back === "bottom") shapes.push(line(x + inset, y + CHAIR - inset, x + CHAIR - inset, y + CHAIR - inset));
  if (back === "left") shapes.push(line(x + inset, y + inset, x + inset, y + CHAIR - inset));
  if (back === "right") shapes.push(line(x + CHAIR - inset, y + inset, x + CHAIR - inset, y + CHAIR - inset));
  return shapes.join("");
}

/**
 * WIDTH x DEPTH is the tabletop. Chairs keep their real size and sit around it, tucked slightly under, on the sides
 * the core resolved (CHAIRS, or by default the front and back, and the ends of a table at least 700mm deep): one per
 * 650mm along the front and the back, and one at each end. The core makes the clearance deeper on those sides.
 * The back (y < 0) is toward the table's wall.
 */
function table(width: number, depth: number, sides: readonly FurnitureFace[] | undefined): string {
  const shapes: string[] = [];
  const chairs = tableChairs(width, depth, sides);
  const has = (face: FurnitureFace): boolean => chairs.sides.includes(face);
  for (let index = 0; index < chairs.perSide; index += 1) {
    const x = width * (index + 0.5) / chairs.perSide - CHAIR / 2;
    if (has("BACK")) shapes.push(chairSymbol(x, -CHAIR + CHAIR_TUCK, "top"));
    if (has("FRONT")) shapes.push(chairSymbol(x, depth - CHAIR_TUCK, "bottom"));
  }
  if (has("START")) shapes.push(chairSymbol(-CHAIR + CHAIR_TUCK, depth / 2 - CHAIR / 2, "left"));
  if (has("END")) shapes.push(chairSymbol(width - CHAIR_TUCK, depth / 2 - CHAIR / 2, "right"));
  // The tabletop is drawn last so the tucked part of each chair is hidden under it.
  shapes.push(rect(0, 0, width, depth, FILLED_DETAIL, Math.min(width, depth) * 0.03));
  return shapes.join("");
}

/**
 * A ROUND or OVAL table: chairs spaced round the edge, each turned to face the middle of the table with its backrest
 * outward and tucked slightly under, then the top over them: a circle WIDTH across, or a stadium (two semicircles
 * DEPTH across joined by straight sides).
 */
function shapedTable(width: number, depth: number, shape: TableShape, sides: readonly FurnitureFace[]): string {
  const shapes: string[] = [];
  for (const { at, angle } of tableGeometry(width, depth, shape, sides).chairs) {
    // Drawn with its backrest at the bottom (+y), then turned so +y points out from the table at this point.
    const centre = CHAIR / 2 - CHAIR_TUCK;
    const x = at.a + Math.sin(angle) * centre;
    const y = at.d + Math.cos(angle) * centre;
    shapes.push(`<g transform="translate(${format(x)} ${format(y)}) rotate(${format(-angle * 180 / Math.PI)})">${chairSymbol(-CHAIR / 2, -CHAIR / 2, "bottom")}</g>`);
  }
  const radius = depth / 2;
  if (shape === "ROUND") {
    shapes.push(ellipse(width / 2, radius, width / 2, radius, FILLED_DETAIL));
  } else {
    const arc = `A ${format(radius)} ${format(radius)} 0 0 1`;
    shapes.push(path(`M ${format(radius)} 0 H ${format(width - radius)} ${arc} ${format(width - radius)} ${format(depth)} H ${format(radius)} ${arc} ${format(radius)} 0 Z`, FILLED_DETAIL));
  }
  return shapes.join("");
}

/**
 * A kitchen ISLAND: the worktop over its base. With STOOLS, round bar stools stand along that side, tucked slightly
 * under the worktop, which overhangs the base there for knees: the inner outline, the base, stops short of that edge,
 * so the overhang reads as the wider band between them.
 */
function island(furniture: ResolvedFurniture): string {
  const { width, depth, stools } = furniture;
  if (!stools) return [rect(0, 0, width, depth, FILLED_DETAIL), rect(width * 0.08, depth * 0.08, width * 0.84, depth * 0.84)].join("");
  const layout = islandStools(width, depth, stools);
  const inset = Math.min(width, depth) * 0.08;
  const base = { d0: layout.base.d0 + (layout.base.d0 > 0 ? 0 : inset), d1: layout.base.d1 - (layout.base.d1 < depth ? 0 : inset) };
  const radius = STOOL_SIZE / 2;
  return [
    ...layout.stools.flatMap(({ a, d }) => [ellipse(a, d, radius, radius, OUTLINE), ellipse(a, d, radius * 0.55, radius * 0.55)]),
    rect(0, 0, width, depth, FILLED_DETAIL),
    rect(inset, base.d0, width - 2 * inset, base.d1 - base.d0)
  ].join("");
}

/** WIDTH x DEPTH is the desktop; one real-size chair sits in front of it, tucked slightly under. */
function desk(width: number, depth: number): string {
  return [
    chairSymbol(width / 2 - CHAIR / 2, depth - CHAIR_TUCK, "bottom"),
    rect(0, 0, width, depth, FILLED_DETAIL, Math.min(width, depth) * 0.03),
    line(width * 0.1, depth * 0.25, width * 0.9, depth * 0.25)
  ].join("");
}

/**
 * A vanity desk: a desk whose mirror stands at its back, the hatched pane a MIRROR is drawn as, outlined solid because
 * it stands on the top and does not hang over it.
 */
function vanityDesk(width: number, depth: number): string {
  const { a0, a1, d } = vanityMirror(width);
  return [
    chairSymbol(width / 2 - CHAIR / 2, depth - CHAIR_TUCK, "bottom"),
    rect(0, 0, width, depth, FILLED_DETAIL, Math.min(width, depth) * 0.03),
    `<g transform="translate(${format(a0)} 0)">${mirror(a1 - a0, d, true)}</g>`
  ].join("");
}

function sink(width: number, height: number): string {
  return [
    rect(0, 0, width, height, OUTLINE, Math.min(width, height) * 0.05),
    ellipse(width * 0.5, height * 0.58, width * 0.32, height * 0.26, FILLED_DETAIL),
    ellipse(width * 0.5, height * 0.16, width * 0.05, height * 0.05),
    path(`M ${format(width * 0.5)} ${format(height * 0.18)} v ${format(height * 0.12)}`)
  ].join("");
}

function toilet(width: number, height: number): string {
  return [
    rect(width * 0.15, 0, width * 0.7, height * 0.25, FILLED_DETAIL, width * 0.05),
    ellipse(width * 0.5, height * 0.6, width * 0.38, height * 0.36, OUTLINE),
    ellipse(width * 0.5, height * 0.62, width * 0.24, height * 0.23),
    ellipse(width * 0.5, height * 0.12, width * 0.04, height * 0.025)
  ].join("");
}

/**
 * A squat pan (TOILET TYPE=SQUAT) seen from above: set in the floor a little off its wall, an elongated bowl with a
 * hood over its end toward the wall, a ridged footrest on each side toward the open end, and the flush cistern high on
 * the wall behind it, dashed like the other pieces hung on a wall, its pipe down to the hood.
 */
function squatToilet(width: number, depth: number): string {
  const pan = Math.min(depth, depth * SQUAT_TOILET.pan / 700);
  const top = depth - pan;
  const y = (share: number): number => top + pan * share;
  const middle = width / 2;
  const bowl = { rx: width * 0.2, top: y(0.12), bottom: y(0.9) };
  const hood = y(0.34);
  const cistern = Math.min(SQUAT_TOILET.cistern.depth, depth * 0.3);
  const footrest = (x: number): string => [
    rect(x, y(0.46), width * 0.17, pan * 0.4, FILLED_DETAIL, width * 0.04),
    ...[0.56, 0.66, 0.76].map((share) => line(x + width * 0.04, y(share), x + width * 0.13, y(share)))
  ].join("");
  return [
    rect(width * 0.25, 0, width * 0.5, cistern, OVERHEAD, 20),
    line(middle, cistern, middle, bowl.top),
    rect(0, top, width, pan, OUTLINE, width * 0.22),
    path(`M ${format(middle - bowl.rx)} ${format(hood)} L ${format(middle - bowl.rx)} ${format(bowl.bottom - bowl.rx)} A ${format(bowl.rx)} ${format(bowl.rx)} 0 0 0 ${format(middle + bowl.rx)} ${format(bowl.bottom - bowl.rx)} L ${format(middle + bowl.rx)} ${format(hood)} Z`, FILLED_DETAIL),
    ellipse(middle, y(0.78), width * 0.06, width * 0.06),
    // The hood: a half dome over the bowl's end toward the wall.
    path(`M ${format(middle - bowl.rx - 12)} ${format(hood)} L ${format(middle - bowl.rx - 12)} ${format(bowl.top + bowl.rx)} A ${format(bowl.rx + 12)} ${format(bowl.rx + 12)} 0 0 1 ${format(middle + bowl.rx + 12)} ${format(bowl.top + bowl.rx)} L ${format(middle + bowl.rx + 12)} ${format(hood)} Z`, OUTLINE),
    footrest(width * 0.04),
    footrest(width * 0.79)
  ].join("");
}

/**
 * A bidet seen from above: straight sides from the wall to a round front, which hide its foot or the gap under it, the bowl inside its rim with the
 * drain in it, and on the ledge behind the bowl the tap, its spout reaching over. No cistern and no seat, so it does not
 * read as the toilet it stands beside.
 */
function bidet(width: number, depth: number): string {
  const { front, bowl, tap, drain } = bidetGeometry(width, depth);
  const middle = width / 2;
  const half = middle - bowl.a0;
  const corner = half * 0.35;
  return [
    path(`M 0 0 H ${format(width)} V ${format(front)} A ${format(middle)} ${format(depth - front)} 0 0 1 0 ${format(front)} Z`, OUTLINE),
    path(`M ${format(bowl.a0 + corner)} ${format(bowl.d0)} H ${format(bowl.a1 - corner)} Q ${format(bowl.a1)} ${format(bowl.d0)} ${format(bowl.a1)} ${format(bowl.d0 + corner)} V ${format(bowl.front)} A ${format(half)} ${format(bowl.d1 - bowl.front)} 0 0 1 ${format(bowl.a0)} ${format(bowl.front)} V ${format(bowl.d0 + corner)} Q ${format(bowl.a0)} ${format(bowl.d0)} ${format(bowl.a0 + corner)} ${format(bowl.d0)} Z`, FILLED_DETAIL),
    ellipse(middle, drain + width * 0.04, width * 0.07, width * 0.07),
    line(middle - width * 0.14, tap, middle + width * 0.14, tap),
    line(middle, tap, middle, bowl.d0 + depth * 0.03)
  ].join("");
}

/** A BOXED wall-hung bidet: the box round its frame against the wall, wider than the bidet, and the bidet in front of it. */
function boxedBidet(width: number, depth: number): string {
  const frame = bidetFrame(width, depth);
  return rect(frame.a0, 0, frame.a1 - frame.a0, frame.depth) + `<g transform="translate(0 ${format(frame.depth)})">${bidet(width, depth - frame.depth)}</g>`;
}

function bath(width: number, height: number): string {
  const radius = Math.min(width, height) * 0.15;
  return [
    rect(0, 0, width, height, OUTLINE, radius),
    rect(width * 0.1, height * 0.1, width * 0.8, height * 0.8, FILLED_DETAIL, radius),
    ellipse(width * 0.5, height * 0.82, width * 0.04, height * 0.025)
  ].join("");
}

/**
 * A corner bath, its corner at x = 0: the rim, whose front curves or cuts across the corner, the bowl inside it, the
 * drain in the middle, and the tap on the rim along the wall.
 */
function cornerBath(furniture: ResolvedFurniture): string {
  const { width, depth } = furniture;
  const { shape, at } = furniture.corner!;
  const geometry = bathGeometry(width, depth, shape, at);
  const rim = Math.min(110, Math.min(width, depth) * 0.1);
  // The front is drawn as one curve, or one straight line.
  const edge = (W: number, D: number, flat: number, from: number): string => {
    const front = shape === "QUADRANT" ? `A ${format(W - flat)} ${format(D - flat)} 0 0 1` : "L";
    return `M ${format(from)} ${format(from)} H ${format(from + W)} V ${format(from + flat)} ${front} ${format(from + flat)} ${format(from + D)} H ${format(from)} Z`;
  };
  const bowl = geometry.bowl(rim);
  const inner = bowl[2]!.d - rim;
  const middle = shape === "QUADRANT" ? 0.42 : 0.4;
  const body = [
    path(edge(width, depth, geometry.flat, 0), OUTLINE),
    path(edge(width - 2 * rim, depth - 2 * rim, inner, rim), FILLED_DETAIL),
    ellipse(width * middle, depth * middle, 35, 35),
    ellipse(width * middle, rim * 0.5, 22, 22),
    line(width * middle, rim * 0.5 + 22, width * middle, rim + 70)
  ].join("");
  return geometry.mirrored ? mirrored(width, body) : body;
}

/** A COOKTOP's glass and the rings of its zones, as set into a worktop; on its own it stands in a unit's outline. */
function cooktop(width: number, depth: number, setIn: boolean): string {
  const glass = cooktopGlass(width, depth);
  return [
    ...(setIn ? [] : [rect(0, 0, width, depth)]),
    rect(glass.a0, glass.d0, glass.a1 - glass.a0, glass.d1 - glass.d0, FILLED_DETAIL, 20),
    ...cooktopZones(width, depth).map(({ a, d, r }) => ellipse(a, d, r, r))
  ].join("");
}

/** A SINK set into a worktop: its bowl alone, with the drain, and the tap behind it. */
function inlaidSink(width: number, depth: number): string {
  const bowl = sinkBowl(width, depth);
  const middle = width / 2;
  return [
    rect(bowl.a0, bowl.d0, bowl.a1 - bowl.a0, bowl.d1 - bowl.d0, FILLED_DETAIL, 50),
    ellipse(middle, (bowl.d0 + bowl.d1) / 2, 28, 28),
    ellipse(middle, depth * 0.16, 26, 26),
    path(`M ${format(middle)} ${format(depth * 0.16 + 26)} V ${format(bowl.d0 + 60)}`)
  ].join("");
}

/** Base units; with a sink or cooktop set into them, one plain worktop, whose insets are drawn over it. */
function cabinet(width: number, height: number, worktop = false): string {
  const shapes = [rect(0, 0, width, height)];
  if (worktop) return shapes.join("");
  const divisions = Math.max(2, Math.round(width / 600));
  for (let index = 1; index < divisions; index += 1) {
    shapes.push(line(width * index / divisions, 0, width * index / divisions, height));
  }
  shapes.push(line(0, height, width, 0));
  return shapes.join("");
}

/** Drawn dashed: a piece that hangs on the wall above the floor, as plans draw wall units and a hood over the counter. */
const OVERHEAD = 'fill="none" stroke="#2d3748" stroke-width="18" stroke-dasharray="70 45" stroke-linejoin="round"';

/** Kitchen wall units: the run's outline and the seams between doors about 600mm wide, all dashed. */
function wallCabinet(width: number, depth: number): string {
  const shapes = [rect(0, 0, width, depth, OVERHEAD)];
  const doors = Math.max(1, Math.round(width / 600));
  for (let index = 1; index < doors; index += 1) shapes.push(line(width * index / doors, 0, width * index / doors, depth, OVERHEAD));
  return shapes.join("");
}

/** A cooker hood: its canopy, crossed, and the chimney at the back of its middle, all dashed. */
function hood(width: number, depth: number): string {
  const chimney = Math.min(300, width * 0.5);
  return [
    rect(0, 0, width, depth, OVERHEAD),
    line(0, 0, width, depth, OVERHEAD),
    line(width, 0, 0, depth, OVERHEAD),
    rect((width - chimney) / 2, 0, chimney, Math.min(250, depth * 0.5), OVERHEAD)
  ].join("");
}

/** A mirror's glass, pale blue, and how thick it is drawn: thicker than its 25mm, so it shows at a plan's scale. */
const MIRROR_GLASS = 'fill="#dcebf6" stroke="none"';
const MIRROR_DRAWN = 90;

/**
 * A mirror: a thin pane of glass against the wall, hatched with short diagonals as glass is. One over a basin or a
 * chest is outlined dashed, hung over the pieces under it; a full-length one, which comes down almost to the floor,
 * solid.
 */
function mirror(width: number, depth: number, tall: boolean): string {
  const t = Math.max(depth, MIRROR_DRAWN);
  const shapes = [rect(0, 0, width, t, MIRROR_GLASS)];
  const count = Math.max(1, Math.round(width / 150));
  for (let index = 0; index < count; index += 1) {
    const x = width * (index + 0.5) / count;
    shapes.push(line(x - t * 0.35, t * 0.8, x + t * 0.35, t * 0.2, 'fill="none" stroke="#5a7a94" stroke-width="10" stroke-linecap="round"'));
  }
  shapes.push(rect(0, 0, width, t, tall ? 'fill="none" stroke="#2d3748" stroke-width="18" stroke-linejoin="round"' : OVERHEAD));
  return shapes.join("");
}

function oven(width: number, height: number): string {
  return [
    rect(0, 0, width, height),
    rect(width * 0.12, height * 0.3, width * 0.76, height * 0.58, FILLED_DETAIL, height * 0.03),
    line(width * 0.12, height * 0.16, width * 0.88, height * 0.16),
    ellipse(width * 0.25, height * 0.12, width * 0.04, height * 0.04),
    ellipse(width * 0.75, height * 0.12, width * 0.04, height * 0.04)
  ].join("");
}

function shower(width: number, height: number): string {
  return [
    rect(0, 0, width, height),
    line(0, 0, width, height),
    line(width, 0, 0, height),
    ellipse(width * 0.5, height * 0.5, width * 0.08, height * 0.08, FILLED_DETAIL)
  ].join("");
}

/**
 * A shaped shower tray, drawn with its closed end at x = 0: the corner it stands in, or for WALK_IN the end away from
 * the open entry. QUADRANT has a curved sliding door, PENTAGON a door on the diagonal, CORNER two sliding doors that
 * meet at the outer corner, each front half panel and half door; WALK_IN a fixed screen along the front up to the entry.
 */
function shapedShower(furniture: ResolvedFurniture): string {
  const { width, depth } = furniture;
  const { shape, at } = furniture.enclosure!;
  const geometry = showerGeometry(width, depth, shape, at);
  const short = Math.min(width, depth);
  const inset = short * 0.07;
  const drain = (x: number, y: number): string => ellipse(x, y, short * 0.07, short * 0.07, FILLED_DETAIL);
  const glass = 'stroke="#2d3748" stroke-width="36" stroke-linecap="round"';
  const body: string[] = [];
  if (shape === "QUADRANT") {
    const radius = geometry.radius!;
    const cx = width - radius;
    const cy = depth - radius;
    body.push(path(`M 0 0 H ${format(width)} V ${format(cy)} A ${format(radius)} ${format(radius)} 0 0 1 ${format(cx)} ${format(depth)} H 0 Z`, OUTLINE));
    const rim = radius - inset;
    body.push(path(`M ${format(inset)} ${format(inset)} H ${format(width - inset)} V ${format(cy)} A ${format(rim)} ${format(rim)} 0 0 1 ${format(cx)} ${format(depth - inset)} H ${format(inset)} Z`));
    // The sliding door, on the curve.
    const point = (angle: number, r: number): string => `${format(cx + r * Math.cos(angle))} ${format(cy + r * Math.sin(angle))}`;
    const door = radius - inset / 2;
    body.push(path(`M ${point(Math.PI / 12, door)} A ${format(door)} ${format(door)} 0 0 1 ${point(Math.PI * 5 / 12, door)}`, `fill="none" ${glass}`));
    body.push(drain(cx * 0.75, cy * 0.75));
  } else if (shape === "PENTAGON") {
    const cut = geometry.cut!;
    body.push(path(`M 0 0 H ${format(width)} V ${format(depth - cut)} L ${format(width - cut)} ${format(depth)} H 0 Z`, OUTLINE));
    const slant = inset * (Math.SQRT2 - 1);
    body.push(path(`M ${format(inset)} ${format(inset)} H ${format(width - inset)} V ${format(depth - cut - slant)} L ${format(width - cut - slant)} ${format(depth - inset)} H ${format(inset)} Z`));
    // The door, along the middle of the diagonal.
    const along = (share: number): [number, number] => [width - cut * share - inset * 0.35, depth - cut + cut * share - inset * 0.35];
    const [x1, y1] = along(0.2);
    const [x2, y2] = along(0.8);
    body.push(line(x1, y1, x2, y2, glass));
    body.push(drain((width - cut) * 0.6, (depth - cut) * 0.6));
  } else if (shape === "CORNER") {
    body.push(rect(0, 0, width, depth));
    // Each front side: a fixed panel from the wall, and a door sliding past it to the outer corner.
    const panel = inset * 0.5;
    const door = inset * 1.3;
    body.push(line(panel, depth - panel, width * 0.55, depth - panel, glass));
    body.push(line(width * 0.45, depth - door, width - door, depth - door, glass));
    body.push(line(width - panel, panel, width - panel, depth * 0.55, glass));
    body.push(line(width - door, depth * 0.45, width - door, depth - door, glass));
    body.push(drain(width * 0.4, depth * 0.4));
  } else {
    body.push(rect(0, 0, width, depth), line(0, 0, width, depth), line(width, 0, 0, depth));
    // The fixed screen along the front, from the closed end to the open entry.
    body.push(line(inset * 0.5, depth - inset * 0.5, width - geometry.entry!, depth - inset * 0.5, glass));
    body.push(drain(width * 0.5, depth * 0.5));
  }
  return geometry.mirrored ? mirrored(width, body.join("")) : body.join("");
}

function wardrobe(width: number, height: number): string {
  // Hanging rail along the middle with coat hangers across it; doors face into the room (y = depth).
  const shapes = [rect(0, 0, width, height), line(width * 0.04, height * 0.5, width * 0.96, height * 0.5)];
  const hangers = Math.max(3, Math.round(width / 250));
  for (let index = 1; index < hangers; index += 1) {
    const x = width * index / hangers;
    shapes.push(line(x - height * 0.08, height * 0.25, x + height * 0.08, height * 0.75));
  }
  return shapes.join("");
}

function washer(width: number, height: number): string {
  const size = Math.min(width, height);
  return [
    rect(0, 0, width, height, OUTLINE, size * 0.06),
    line(0, height * 0.18, width, height * 0.18),
    ellipse(width * 0.5, height * 0.58, size * 0.3, size * 0.3, FILLED_DETAIL),
    ellipse(width * 0.5, height * 0.58, size * 0.18, size * 0.18)
  ].join("");
}

function dishwasher(width: number, height: number): string {
  const shapes = [rect(0, 0, width, height), rect(width * 0.1, height * 0.12, width * 0.8, height * 0.76, FILLED_DETAIL)];
  for (const y of [0.35, 0.5, 0.65]) shapes.push(line(width * 0.18, height * y, width * 0.82, height * y));
  return shapes.join("");
}

/** A low cabinet with doors on its front and a flat screen standing on a foot along its back (y = 0 is the wall). */
function tvStand(width: number, height: number): string {
  const shapes = [rect(0, 0, width, height, OUTLINE, Math.min(width, height) * 0.04)];
  const doors = Math.max(2, Math.round(width / 600));
  for (let index = 1; index < doors; index += 1) {
    shapes.push(line(width * index / doors, height * 0.55, width * index / doors, height));
  }
  const panel = Math.max(30, height * 0.1);
  shapes.push(rect(width * 0.4, height * 0.12 + panel, width * 0.2, height * 0.18, FILLED_DETAIL, height * 0.03));
  shapes.push(rect(width * 0.1, height * 0.12, width * 0.8, panel, FILLED_DETAIL));
  return shapes.join("");
}

/** A fridge from above: its body plain against the wall (y = 0), its door a shaded strip along the front with a handle. */
function fridge(width: number, height: number): string {
  const door = height * 0.16;
  return [
    rect(0, 0, width, height),
    rect(0, height - door, width, door, FILLED_DETAIL),
    line(width * 0.66, height - door * 1.7, width * 0.88, height - door * 1.7)
  ].join("");
}

/** The edge where a sauna bench's tier steps down to the next: drawn heavier than the slats. */
const TIER_EDGE = 'fill="none" stroke="#2d3748" stroke-width="34" stroke-linecap="round"';

/**
 * A slatted bench, its back to the wall: slats run along it. A sauna bench in tiers is a band of slats for each tier,
 * the upper bench against the wall, with a heavy line where each steps down to the one in front of it.
 */
function bench(width: number, depth: number, tiers = 1): string {
  const shapes = [rect(0, 0, width, depth, OUTLINE, 20)];
  const bands = tiers > 1 ? benchTierLayout(depth, tiers) : [{ d0: 0, d1: depth }];
  for (const [index, band] of bands.entries()) {
    const deep = band.d1 - band.d0;
    const slats = Math.max(2, Math.round(deep / 120));
    for (let slat = 1; slat < slats; slat += 1) {
      const y = band.d0 + deep * slat / slats;
      shapes.push(line(width * 0.02, y, width * 0.98, y));
    }
    if (index > 0) shapes.push(line(0, band.d0, width, band.d0, TIER_EDGE));
  }
  return shapes.join("");
}

/** A row of coat hooks: the board along the wall, and each hook reaching out from it to a round tip. */
function hooks(width: number, depth: number): string {
  const board = depth * 0.3;
  const shapes = [rect(0, 0, width, board, FILLED_DETAIL)];
  const count = Math.max(2, Math.round(width / 150));
  const tip = Math.min(depth * 0.12, width / count / 4);
  for (let index = 0; index < count; index += 1) {
    const x = width * (index + 0.5) / count;
    shapes.push(line(x, board, x, depth - tip), ellipse(x, depth - tip, tip, tip, FILLED_DETAIL));
  }
  return shapes.join("");
}

/** A shoe bench: its padded seat, and dashed, as hidden below it, the uprights between the shoe shelves. */
function shoeBench(width: number, depth: number): string {
  const inset = Math.min(width, depth) * 0.1;
  const shapes = [rect(0, 0, width, depth, OUTLINE, 20), rect(inset, inset, width - 2 * inset, depth - 2 * inset, FILLED_DETAIL, 30)];
  const bays = Math.max(2, Math.round(width / 400));
  const hidden = 'fill="none" stroke="#2d3748" stroke-width="16" stroke-dasharray="40 30"';
  for (let index = 1; index < bays; index += 1) shapes.push(line(width * index / bays, inset, width * index / bays, depth - inset, hidden));
  return shapes.join("");
}

/** A sauna heater: its casing, and the stones heaped on top. */
function heater(width: number, depth: number): string {
  const shapes = [rect(0, 0, width, depth, FILLED_DETAIL, 30), rect(width * 0.12, depth * 0.12, width * 0.76, depth * 0.76, OUTLINE, 20)];
  const stone = Math.min(width, depth) * 0.09;
  for (const [x, y] of [[0.3, 0.32], [0.55, 0.28], [0.72, 0.45], [0.38, 0.55], [0.62, 0.68], [0.3, 0.75]] as const) {
    shapes.push(ellipse(width * x, depth * y, stone, stone, FILLED_DETAIL));
  }
  return shapes.join("");
}

const HEARTH = 'fill="#edf2f7" stroke="#2d3748" stroke-width="14" stroke-dasharray="50 35"';
const FIREBOX = 'fill="#2d3748" stroke="#2d3748" stroke-width="16" stroke-linejoin="round"';
const FLAME = 'fill="#ed8936" stroke="none"';

/**
 * A FIREPLACE from above, its back to the wall: against the wall a surround with the firebox open to the front, in a
 * corner the same with its front across the corner, or a stove: a body with its flue pipe at the back, the pipe's run
 * back to the wall dashed. Each with its hearth before it, dashed.
 */
function fireplace(furniture: ResolvedFurniture): string {
  const { width, depth } = furniture;
  const kind = furniture.fireplace;
  if (kind?.type === "CORNER") {
    const geometry = cornerFireplace(width, depth, kind.at);
    const points = (list: Array<{ a: number; d: number }>): string => list.map(({ a, d }) => `${format(a)} ${format(d)}`).join(" L ");
    const [p, q] = geometry.front;
    // The firebox: a triangle from the middle of the front back toward the corner.
    const mid = { a: (p.a + q.a) / 2, d: (p.d + q.d) / 2 };
    const inset = 0.22;
    const near = (point: { a: number; d: number }) => ({ a: point.a + (mid.a - point.a) * inset, d: point.d + (mid.d - point.d) * inset });
    const back = { a: mid.a * 0.45, d: mid.d * 0.45 };
    const body = [
      path(`M ${points(geometry.hearth)} Z`, HEARTH),
      path(`M ${points(geometry.outline)} Z`, OUTLINE),
      path(`M ${points([near(p), back, near(q)])} Z`, FIREBOX),
      ellipse(mid.a * 0.72, mid.d * 0.72, Math.min(width, depth) * 0.07, Math.min(width, depth) * 0.07, FLAME)
    ].join("");
    return geometry.mirrored ? mirrored(width, body) : body;
  }
  if (kind?.type === "FREESTANDING") {
    const pipe = Math.min(150, width * 0.3);
    const plate = Math.max(-furniture.padding, -HEARTH_SIDE);
    return [
      rect(-HEARTH_SIDE, plate, width + 2 * HEARTH_SIDE, depth + HEARTH_DEPTH - plate, HEARTH),
      line(width / 2, -furniture.padding, width / 2, depth * 0.25, 'fill="none" stroke="#2d3748" stroke-width="16" stroke-dasharray="40 30"'),
      rect(0, 0, width, depth, FIREBOX, Math.min(width, depth) * 0.12),
      rect(width * 0.15, depth * 0.45, width * 0.7, depth * 0.45, 'fill="#4a5568" stroke="#a0aec0" stroke-width="12"', 20),
      ellipse(width / 2, depth * 0.68, width * 0.12, depth * 0.1, FLAME),
      ellipse(width / 2, depth * 0.25, pipe / 2, pipe / 2, 'fill="#718096" stroke="#1a202c" stroke-width="14"')
    ].join("");
  }
  const box = Math.min(depth * 0.75, depth - 60);
  return [
    rect(-HEARTH_SIDE, depth, width + 2 * HEARTH_SIDE, HEARTH_DEPTH, HEARTH),
    rect(0, 0, width, depth, OUTLINE),
    path(`M ${format(width * 0.3)} ${format(depth - box)} H ${format(width * 0.7)} L ${format(width * 0.82)} ${format(depth)} H ${format(width * 0.18)} Z`, FIREBOX),
    ellipse(width / 2, depth - box * 0.4, width * 0.08, box * 0.18, FLAME)
  ].join("");
}

const WATER = 'fill="#bee3f8" stroke="#2d3748" stroke-width="26" stroke-linejoin="round"';
const WAVE = 'fill="none" stroke="#3182ce" stroke-width="16" stroke-linecap="round"';

/**
 * A pool seen from above, its back to the wall: the water, hatched with rows of waves, and either entry steps across
 * one end (STEPS) or a ladder by the front edge near its START end. Drawn with its steps at x = 0.
 */
function pool(width: number, depth: number, steps: boolean): string {
  const stair = steps ? Math.min(POOL_STEP * POOL_STEPS, width / 3) : 0;
  const shapes = [rect(0, 0, width, depth, WATER)];
  // Waves: short crests in rows about 600mm apart, staggered, between the steps and the far end.
  const wave = 360;
  const rows = Math.max(1, Math.floor(depth / 600));
  for (let row = 0; row < rows; row += 1) {
    const y = depth * (row + 0.5) / rows;
    const shift = row % 2 === 0 ? 0 : wave;
    for (let x = stair + 200 + shift; x + wave <= width - 200; x += wave * 2) {
      shapes.push(path(`M ${format(x)} ${format(y)} q ${format(wave / 4)} ${format(-wave / 5)} ${format(wave / 2)} 0 t ${format(wave / 2)} 0`, WAVE));
    }
  }
  if (steps) {
    shapes.push(rect(0, 0, stair, depth, OUTLINE));
    for (let index = 1; index < POOL_STEPS; index += 1) shapes.push(line(stair * index / POOL_STEPS, 0, stair * index / POOL_STEPS, depth));
  } else {
    // A ladder hung on the front edge: two rails into the water and the rungs between them.
    const left = Math.min(600, width * 0.2);
    const right = left + 500;
    const reach = Math.min(450, depth * 0.3);
    shapes.push(line(left, depth, left, depth - reach), line(right, depth, right, depth - reach));
    for (const share of [0.35, 0.75]) shapes.push(line(left, depth - reach * share, right, depth - reach * share));
  }
  return shapes.join("");
}

const CROWN = 'fill="#c6f6d5" fill-opacity="0.6" stroke="#2f855a" stroke-width="20" stroke-linejoin="round"';
const LEAVES = 'fill="#9ae6b4" stroke="#2f855a" stroke-width="20" stroke-linejoin="round"';
const BRANCH = 'fill="none" stroke="#2f855a" stroke-width="16" stroke-linecap="round"';
const NEEDLES = 'fill="#68d391" fill-opacity="0.55" stroke="#276749" stroke-width="20" stroke-linejoin="round"';
const LIGHT_CROWN = 'fill="#e6f8d8" fill-opacity="0.7" stroke="#2f855a" stroke-width="20" stroke-linejoin="round"';
const EVERGREEN = 'fill="#68d391" stroke="#276749" stroke-width="20" stroke-linejoin="round"';
const FROND = 'fill="#c6f6d5" fill-opacity="0.75" stroke="#2f855a" stroke-width="18" stroke-linejoin="round"';
const FRUIT = 'fill="#fc8181" stroke="#c53030" stroke-width="12"';
const BLOSSOM = 'fill="#fbb6ce" stroke="#d53f8c" stroke-width="12"';
const BARK = 'fill="none" stroke="#2d3748" stroke-width="22" stroke-linecap="round"';

/** A round, lobed outline, like foliage seen from above: a lobe about every `spacing` mm round its edge. */
function foliage(size: number, spacing: number, attributes: string): string {
  const radius = size / 2;
  const lobes = Math.max(7, Math.round(2 * Math.PI * radius / spacing));
  const inner = radius * 0.9;
  const point = (index: number): string => {
    const angle = 2 * Math.PI * index / lobes;
    return `${format(radius + inner * Math.cos(angle))} ${format(radius + inner * Math.sin(angle))}`;
  };
  const bulge = inner * Math.sin(Math.PI / lobes) * 1.05;
  let data = `M ${point(0)}`;
  for (let index = 1; index <= lobes; index += 1) data += ` A ${format(bulge)} ${format(bulge)} 0 0 1 ${point(index)}`;
  return path(`${data} Z`, attributes);
}

/** A tree seen from above, by its TYPE: its crown, WIDTH across, round the trunk at the middle. */
function tree(size: number, type: TreeType): string {
  const middle = size / 2;
  const trunk = ellipse(middle, middle, TREE_TRUNK / 2, TREE_TRUNK / 2, OUTLINE);
  const spokes = (count: number, reach: number, turn: number, attributes = BRANCH): string[] => Array.from({ length: count }, (_, index) => {
    const angle = 2 * Math.PI * (index + turn) / count;
    return line(middle + TREE_TRUNK / 2 * Math.cos(angle), middle + TREE_TRUNK / 2 * Math.sin(angle), middle + size * reach * Math.cos(angle), middle + size * reach * Math.sin(angle), attributes);
  });
  switch (type) {
    case "CONIFER": {
      // Needles seen from above: a star of points round the edge, and whorls of branches out from the trunk.
      const radius = size / 2;
      const points = Math.max(14, Math.round(2 * Math.PI * radius / 320));
      const corners = Array.from({ length: 2 * points }, (_, index) => {
        const angle = Math.PI * index / points;
        const r = index % 2 === 0 ? radius : radius * 0.78;
        return `${format(middle + r * Math.cos(angle))} ${format(middle + r * Math.sin(angle))}`;
      });
      return [path(`M ${corners.join(" L ")} Z`, NEEDLES), ...spokes(10, 0.4, 0), trunk].join("");
    }
    case "BIRCH": {
      // A light, airy crown of small lobes, and a white trunk with dark marks across its bark.
      const marks = [-0.45, 0.1].map((share) => line(middle - TREE_TRUNK * 0.3, middle + TREE_TRUNK * share * 0.5, middle + TREE_TRUNK * 0.3, middle + TREE_TRUNK * share * 0.5, BARK));
      return [foliage(size, 500, LIGHT_CROWN), ...spokes(3, 0.32, 0.1), trunk, ...marks].join("");
    }
    case "FRUIT": {
      // A small round crown with fruit hanging in it.
      const fruit = [[0.27, 0.2], [-0.22, 0.27], [0.05, -0.3], [-0.3, -0.12], [0.3, -0.18], [0.12, 0.33]].map(([x, y]) => ellipse(middle + size * x!, middle + size * y!, size * 0.045, size * 0.045, FRUIT));
      return [foliage(size, 650, CROWN), ...spokes(5, 0.3, 0.25), ...fruit, trunk].join("");
    }
    case "PALM": {
      // Fronds spreading from the top of the trunk, each a long leaf with its midrib.
      const fronds = 8;
      const radius = size / 2;
      const shapes: string[] = [];
      for (let index = 0; index < fronds; index += 1) {
        const angle = 2 * Math.PI * (index + 0.5) / fronds;
        const along = (r: number, side: number): string => {
          const across = angle + Math.PI / 2;
          return `${format(middle + r * Math.cos(angle) + side * Math.cos(across))} ${format(middle + r * Math.sin(angle) + side * Math.sin(across))}`;
        };
        const wide = radius * 0.16;
        shapes.push(path(`M ${along(0, 0)} Q ${along(radius * 0.5, wide * 1.6)} ${along(radius, 0)} Q ${along(radius * 0.5, -wide * 1.6)} ${along(0, 0)} Z`, FROND));
        shapes.push(line(middle, middle, middle + radius * 0.96 * Math.cos(angle), middle + radius * 0.96 * Math.sin(angle), BRANCH));
      }
      return [...shapes, trunk].join("");
    }
    default:
      return [foliage(size, 900, CROWN), ...spokes(5, 0.3, 0.25), trunk].join("");
  }
}

/** A bush seen from above, by its TYPE: a lobed outline, darker and finer for an evergreen, with flowers on a flowering one. */
function bush(size: number, type: BushType): string {
  if (type === "EVERGREEN") return foliage(size, 260, EVERGREEN);
  if (type === "FLOWERING") {
    const middle = size / 2;
    const flowers = [[0.2, 0.15], [-0.18, 0.22], [0.02, -0.24], [-0.25, -0.1], [0.24, -0.16], [0, 0.02]].map(([x, y]) => ellipse(middle + size * x!, middle + size * y!, size * 0.07, size * 0.07, BLOSSOM));
    return [foliage(size, 350, LEAVES), ...flowers].join("");
  }
  return foliage(size, 350, LEAVES);
}

/** A barbecue: a round kettle grill, or a gas grill with side shelves and knobs along its front. */
function barbecue(width: number, depth: number): string {
  if (width < 900) {
    const radius = Math.min(width, depth) / 2;
    const middle = { x: width / 2, y: depth / 2 };
    const shapes = [ellipse(middle.x, middle.y, radius, radius, OUTLINE)];
    const grate = radius * 0.8;
    for (let index = -2; index <= 2; index += 1) {
      const y = grate * index / 3;
      const half = Math.sqrt(grate * grate - y * y);
      shapes.push(line(middle.x - half, middle.y + y, middle.x + half, middle.y + y));
    }
    return shapes.join("");
  }
  const shelf = Math.min(400, width * 0.2);
  const shapes = [rect(0, 0, shelf, depth * 0.8), rect(width - shelf, 0, shelf, depth * 0.8), rect(shelf, 0, width - 2 * shelf, depth, OUTLINE, 30)];
  const box = { x: shelf + 60, y: 60, width: width - 2 * shelf - 120, height: depth * 0.7 - 60 };
  shapes.push(rect(box.x, box.y, box.width, box.height, FILLED_DETAIL, 20));
  const bars = Math.max(3, Math.round(box.width / 120));
  for (let index = 1; index < bars; index += 1) shapes.push(line(box.x + box.width * index / bars, box.y, box.x + box.width * index / bars, box.y + box.height));
  const knobs = Math.max(2, Math.round((width - 2 * shelf) / 250));
  for (let index = 0; index < knobs; index += 1) {
    shapes.push(ellipse(shelf + (width - 2 * shelf) * (index + 0.5) / knobs, depth * 0.85, 40, 40, FILLED_DETAIL));
  }
  return shapes.join("");
}

const SOIL = 'fill="#faf5ea" stroke="#2f855a" stroke-width="20" stroke-linejoin="round"';
const BLOOMS = ["#f687b3", "#f6ad55", "#b794f4", "#fc8181"];

/** A flower bed: the soil, with flowers in staggered rows about 420mm apart. */
function flowers(width: number, depth: number): string {
  const shapes = [rect(0, 0, width, depth, SOIL, 40)];
  const step = 420;
  const rows = Math.max(1, Math.floor(depth / step));
  for (let row = 0; row < rows; row += 1) {
    const y = depth * (row + 0.5) / rows;
    const shift = row % 2 === 0 ? 0 : step / 2;
    let index = row;
    for (let x = step / 2 + shift; x <= width - step / 3; x += step) {
      const colour = BLOOMS[index % BLOOMS.length]!;
      shapes.push(ellipse(x, y, 120, 120, `fill="${colour}" stroke="none"`), ellipse(x, y, 40, 40, 'fill="#f6e05e" stroke="none"'));
      index += 1;
    }
  }
  return shapes.join("");
}

const POT = 'fill="#ecd9c6" stroke="#2d3748" stroke-width="20"';
const POT_LEAF = 'fill="#9ae6b4" stroke="#276749" stroke-width="12" stroke-linejoin="round"';
const POT_LEAF_BACK = 'fill="#68d391" stroke="#276749" stroke-width="12" stroke-linejoin="round"';
const POT_VEIN = 'fill="none" stroke="#276749" stroke-width="9" stroke-linecap="round"';

/** A leaf from (cx, cy) at an angle, from r0 to r1 out, `wide` across at `swell` of its length, with its midrib. */
function leaf(cx: number, cy: number, angle: number, r0: number, r1: number, wide: number, swell: number, attributes: string): string {
  const at = (r: number, side: number): string => `${format(cx + r * Math.cos(angle) - side * Math.sin(angle))} ${format(cy + r * Math.sin(angle) + side * Math.cos(angle))}`;
  const r = r0 + (r1 - r0) * swell;
  return [
    path(`M ${at(r0, 0)} Q ${at(r, wide)} ${at(r1, 0)} Q ${at(r, -wide)} ${at(r0, 0)} Z`, attributes),
    path(`M ${at(r0, 0)} L ${at(r0 + (r1 - r0) * 0.85, 0)}`, POT_VEIN)
  ].join("");
}

/** A flower seen from above: five petals round its eye, `radius` out. */
function bloom(x: number, y: number, radius: number, colour: string): string {
  const petals = Array.from({ length: 5 }, (_, index) => {
    const angle = 2 * Math.PI * index / 5 - Math.PI / 2;
    return ellipse(x + radius * 0.55 * Math.cos(angle), y + radius * 0.55 * Math.sin(angle), radius * 0.45, radius * 0.45, `fill="${colour}" stroke="none"`);
  });
  return [...petals, ellipse(x, y, radius * 0.28, radius * 0.28, 'fill="#f6e05e" stroke="none"')].join("");
}

/** A potted plant from above: its pot, and leaves out to its WIDTH as its TYPE has them. */
function pottedPlant(size: number, type: PottedPlantType): string {
  const middle = size / 2;
  const around = (count: number, turn: number, r0: number, r1: number, wide: number, swell: number, attributes: string): string[] => Array.from({ length: count }, (_, index) =>
    leaf(middle, middle, 2 * Math.PI * (index + turn) / count, middle * r0, middle * r1, middle * wide, swell, attributes));
  switch (type) {
    case "PALM":
      // Long slim fronds arching out over the pot.
      return [ellipse(middle, middle, middle * 0.36, middle * 0.36, POT), ...around(7, 0.5, 0, 0.84, 0.2, 0.45, POT_LEAF_BACK), ...around(7, 0, 0, 1, 0.2, 0.5, POT_LEAF)].join("");
    case "UPRIGHT":
      // Stiff blades that stay over the pot.
      return [ellipse(middle, middle, middle * 0.96, middle * 0.96, POT), ...around(6, 0.5, 0.05, 0.62, 0.24, 0.5, POT_LEAF_BACK), ...around(6, 0, 0.05, 0.78, 0.24, 0.5, POT_LEAF)].join("");
    case "FLOWERING": {
      const blooms = [[0, -0.42], [0.42, 0.06], [-0.4, 0.02], [0.12, 0.42]].map(([x, y], index) => bloom(middle * (1 + x!), middle * (1 + y!), middle * 0.32, index % 2 === 0 ? "#f687b3" : "#ed64a6"));
      return [ellipse(middle, middle, middle * 0.5, middle * 0.5, POT), ...around(9, 0, 0.1, 1, 0.42, 0.55, POT_LEAF), ...blooms].join("");
    }
    default:
      // Broad leaves, the lower ones reaching out from under the upper ones.
      return [ellipse(middle, middle, middle * 0.45, middle * 0.45, POT), ...around(6, 0.5, 0.1, 1, 0.6, 0.62, POT_LEAF_BACK), ...around(5, 0.2, 0.05, 0.7, 0.5, 0.6, POT_LEAF)].join("");
  }
}

/** A planter: a long box, and a row of plants in it along its longer side. */
function planter(width: number, depth: number): string {
  const long = Math.max(width, depth);
  const short = Math.min(width, depth);
  const rim = Math.min(45, short * 0.15);
  const count = Math.max(1, Math.round((long - 2 * rim) / (short * 0.85)));
  const shapes = [rect(0, 0, width, depth, OUTLINE, 20), rect(rim, rim, width - 2 * rim, depth - 2 * rim, 'fill="#ecd9c6" stroke="#2d3748" stroke-width="12"', 12)];
  for (let index = 0; index < count; index += 1) {
    const along = rim + (long - 2 * rim) * (index + 0.5) / count;
    const [x, y] = width >= depth ? [along, short / 2] : [short / 2, along];
    const reach = Math.min(short / 2 - rim, (long - 2 * rim) / count / 2);
    for (let blade = 0; blade < 7; blade += 1) shapes.push(leaf(x, y, 2 * Math.PI * (blade + index * 0.5) / 7, 0, reach, reach * 0.45, 0.55, blade % 2 === 0 ? POT_LEAF : POT_LEAF_BACK));
  }
  return shapes.join("");
}

/** The vase of flowers in the middle of a table WIDTH x DEPTH: a round bunch of blooms with leaves under them. */
function vaseOfFlowers(width: number, depth: number): string {
  const radius = tableFlowers(width, depth) / 2;
  const [x, y] = [width / 2, depth / 2];
  const leaves = Array.from({ length: 8 }, (_, index) => leaf(x, y, 2 * Math.PI * (index + 0.5) / 8, 0, radius, radius * 0.4, 0.6, POT_LEAF));
  const blooms = Array.from({ length: 5 }, (_, index) => {
    const angle = 2 * Math.PI * index / 5 - Math.PI / 2;
    return bloom(x + radius * 0.5 * Math.cos(angle), y + radius * 0.5 * Math.sin(angle), radius * 0.36, BLOOMS[index % BLOOMS.length]!);
  });
  return `<g data-part="flowers">${[...leaves, ...blooms, bloom(x, y, radius * 0.36, "#ffffff")].join("")}</g>`;
}

/** Draws a piece mirrored along its wall, so a part at its START is drawn like one at its END. */
function mirrored(width: number, body: string): string {
  return `<g transform="matrix(-1 0 0 1 ${format(width)} 0)">${body}</g>`;
}

/** Turns a piece set into an island to the side it is used from. */
function facing(furniture: ResolvedFurniture, body: string): string {
  return furniture.setInto?.facing === "BACK" ? `<g transform="matrix(-1 0 0 -1 ${format(furniture.width)} ${format(furniture.depth)})">${body}</g>` : body;
}

function symbol(furniture: ResolvedFurniture): string {
  const { width, depth, wing } = furniture;
  switch (furniture.type) {
    case "BED": return [
      ...(furniture.nightstands ?? []).map((end) => nightstand(end === "START" ? -NIGHTSTAND_WIDTH : width)),
      bed(width, depth),
      ...(furniture.footBench ? [footBench(width, depth, furniture.footBench)] : [])
    ].join("");
    case "COT": return cot(width, depth);
    case "SOFA": {
      if (!wing) return sofa(width, depth);
      const body = shapedSofa(width, depth, wing.shape, wing.reach);
      return wing.at === "END" ? body : mirrored(width, body);
    }
    case "ARMCHAIR": return armchair(width, depth);
    case "TV_STAND": return tvStand(width, depth);
    case "LOUNGER": return lounger(width, depth);
    case "TABLE": {
      const body = furniture.shape ? shapedTable(width, depth, furniture.shape, furniture.chairs ?? []) : table(width, depth, furniture.chairs);
      return furniture.flowers ? `${body}${vaseOfFlowers(width, depth)}` : body;
    }
    case "SINK": return furniture.setInto ? facing(furniture, inlaidSink(width, depth)) : sink(width, depth);
    case "TOILET": return furniture.toiletType === "SQUAT" ? squatToilet(width, depth) : toilet(width, depth);
    case "BIDET": return furniture.boxed ? boxedBidet(width, depth) : bidet(width, depth);
    case "BATHTUB": return furniture.corner ? cornerBath(furniture) : bath(width, depth);
    case "CABINET": return cabinet(width, depth, furniture.insets !== undefined);
    case "WALL_CABINET": return wallCabinet(width, depth);
    case "HOOD": return hood(width, depth);
    case "FRIDGE": return fridge(width, depth);
    case "WARDROBE": return wardrobe(width, depth);
    case "HOOKS": return hooks(width, depth);
    case "MIRROR": return mirror(width, depth, furniture.tall === true);
    case "SHOE_BENCH": return shoeBench(width, depth);
    case "WASHER": return washer(width, depth);
    case "DISHWASHER": return dishwasher(width, depth);
    case "OVEN": return oven(width, depth);
    case "COOKTOP": return facing(furniture, cooktop(width, depth, furniture.setInto !== undefined));
    case "SHOWER": return furniture.enclosure ? shapedShower(furniture) : shower(width, depth);
    case "DESK": return furniture.deskType === "VANITY" ? vanityDesk(width, depth) : desk(width, depth);
    case "CAR": return car(width, depth);
    case "ISLAND": return island(furniture);
    case "BENCH": return bench(width, depth, furniture.tiers);
    case "HEATER": return heater(width, depth);
    case "POOL": {
      const body = pool(width, depth, furniture.steps !== undefined);
      return furniture.steps === "END" ? mirrored(width, body) : body;
    }
    case "TREE": return tree(width, treeType(furniture));
    case "BUSH": return bush(width, (furniture.plantType ?? "DECIDUOUS") as BushType);
    case "BARBECUE": return barbecue(width, depth);
    case "FLOWERS": return flowers(width, depth);
    case "FIREPLACE": return fireplace(furniture);
    case "PLANT": return pottedPlant(width, pottedPlantType(furniture));
    case "PLANTER": return planter(width, depth);
  }
}

function transform(furniture: ResolvedFurniture, frame: Frame): string {
  const start = furniture.footprint[0]!;
  const end = furniture.footprint[1]!;
  const last = furniture.footprint[3]!;
  const along = { x: (end.x - start.x) / furniture.width, y: (end.y - start.y) / furniture.width };
  const inward = { x: (last.x - start.x) / furniture.depth, y: (last.y - start.y) / furniture.depth };
  const projected = project(start, frame);
  // The footprint's axes on the sheet, where Y points down.
  return `matrix(${format(along.x)} ${format(-along.y)} ${format(inward.x)} ${format(-inward.y)} ${format(projected.x)} ${format(projected.y)})`;
}

export function renderFurniture(furniture: ResolvedFurniture, frame: Frame): string {
  const shaped = furniture.wing?.shape ?? furniture.enclosure?.shape ?? furniture.corner?.shape ?? furniture.shape ?? furniture.fireplace?.type;
  const shape = shaped ? ` data-shape="${shaped}"` : furniture.tall ? ' data-shape="TALL"' : "";
  const type = furniture.plantType ?? furniture.toiletType ?? furniture.bidetType ?? furniture.tableType ?? furniture.deskType;
  const kind = type ? ` data-type="${type}"` : "";
  return `<g data-furniture="${furniture.type}"${shape}${kind} transform="${transform(furniture, frame)}">${symbol(furniture)}</g>`;
}
