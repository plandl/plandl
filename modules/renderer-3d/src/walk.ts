import type { Point } from "@plandl/core/internal";
import { rampHeight } from "@plandl/core/internal";
import type { Entrance, Scene3D, Solid } from "./scene.js";

// Walking through a Scene3D: a person as an upright cylinder who stands on whatever solid is under their feet, steps
// up a stair's riser or a door's threshold, and cannot pass through walls, furniture or a pool. A door that opens and
// shuts stops nobody while it stands open; shut, its leaf (or a garage door's panel) is in the way. Plain geometry in
// plan millimetres, so it is tested without a browser.
// That is "solid" walking. "Free" walking, the site's default (the ⋯ menu's Walking switch), passes through what is
// indoors and in the garden: furniture, inner walls, doors shut or open, the pool, posts. The house's envelope still
// stops you, so you go in and out through its doors and openings: outer walls, windows and their guards, railings, and a
// plot's fence (a gate is walked through either way). Floors and stairs are the same either way: you step up a stair,
// and a floor's edge is a drop no one walks off. Where free walking stops with the eyes in something (a wall, a tall
// cupboard, a shut door), settle() finds the nearest spot that is clear of it.
// Outside, the ground is walked on out to the yard: YARD_MARGIN past the model on every side, the plot's fence or a
// site's edge and the roofs' eaves included. Nearing its edge you slow down, and at it you stop. A plan with no PLOT
// can be stood on anywhere in its yard (standAt); a plot's land, or a site's ground as given, is where that is.

/** Eyes above the floor, mm. */
export const EYE_HEIGHT = 1600;
/** A person, as a cylinder: how wide round (the radius) and how tall, mm. */
export const BODY_RADIUS = 150;
export const BODY_HEIGHT = 1800;
/** The highest step up that can be walked onto, and the deepest step down, mm: more than that is a wall or a drop. */
export const STEP_UP = 300;
export const STEP_DOWN = 600;
/**
 * Furniture lower than this above the feet (a bed, a table) stops only the feet, which reach this far, mm. A stair's
 * step stops nobody but someone standing on the spot below it: the steps are climbed one at a time. Under the high part
 * of a flight you walk as far as there is BODY_HEIGHT under it.
 */
export const KNEE_HEIGHT = 1000;
export const FOOT_RADIUS = 50;
/** How close the eyes may come to something at their height at rest, mm: nearer, the camera would show its inside. */
export const EYE_ROOM = 120;
/** How far settle() looks for a clear spot, mm. */
export const SETTLE_REACH = 1000;

/** How far past the model, on every side, the ground can be walked on, mm. */
export const YARD_MARGIN = 10000;
/** Over the last this many mm before the yard's edge, walking towards it slows down, mm. */
export const YARD_EASE = 2000;
/** How fast you still walk towards the yard's edge right at it, as a share of the pace. */
const YARD_CRAWL = 0.15;
/** How far in front of a house's way in walking outside starts, at most and at least, mm (entrance()). */
export const ENTRANCE_FAR = 5000;
export const ENTRANCE_NEAR = 1500;

/** How walking meets what is in the way: "free" passes through all but the house's envelope and the fence; "solid" is stopped by it all. */
export type Walking = "free" | "solid";

export const WALKINGS: readonly Walking[] = ["free", "solid"];

/** A stored or written way of walking, or undefined for anything else (missing or misspelt). */
export function parseWalking(value: string | null | undefined): Walking | undefined {
  const text = value?.trim().toLowerCase();
  return WALKINGS.find((walking) => walking === text);
}

export interface Walker {
  /** Where the feet are: plan millimetres, and the height of the floor stood on. */
  x: number;
  y: number;
  z: number;
  /** Which way they face, radians anticlockwise from the drawing's +X (to the right); and how far they look up. */
  heading: number;
  pitch: number;
}

interface Block {
  solid: Solid;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  /** For a step of a stair: the height of the floor its first step stands on, mm. */
  foot?: number;
}

function inside(polygon: readonly Point[], x: number, y: number): boolean {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) result = !result;
  }
  return result;
}

function distanceToEdges(polygon: readonly Point[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = dx * dx + dy * dy;
    const t = length > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / length)) : 0;
    best = Math.min(best, Math.hypot(a.x + dx * t - x, a.y + dy * t - y));
  }
  return best;
}

/** The middle of a footprint: the average of its corners. */
function middle(solid: Solid): Point {
  const count = solid.footprint.length;
  return {
    x: solid.footprint.reduce((sum, point) => sum + point.x, 0) / count,
    y: solid.footprint.reduce((sum, point) => sum + point.y, 0) / count
  };
}

function blockOf(solid: Solid): Block {
  const xs = solid.footprint.map((point) => point.x);
  const ys = solid.footprint.map((point) => point.y);
  return { solid, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/** Whether a solid is a door leaf: a hinged door's leaf, a garage door, or a gate. */
function isLeaf(solid: Solid): boolean {
  return solid.kind === "door" && solid.material === "door";
}

/** Whether an id names a plot's fence or one of its posts, on a site inside a placed plan's NAME/ too. */
function isFence(solid: Solid): boolean {
  return /(^|\/)fence:/.test(solid.id);
}

/**
 * Whether free walking passes through a solid: furniture (a car, a tree and a pool's water among it), curtains, a
 * door's leaf, jambs and head, an inner wall and where inner walls meet, and posts other than a fence's. Outer walls and
 * where they meet others, walls on a terrace, windows, railings and guards, the fence, floors, stairs and roofs stop you still.
 */
export function passable(solid: Solid): boolean {
  switch (solid.kind) {
    case "furniture":
    case "curtain":
    case "door":
      return true;
    case "wall":
      return solid.sides === "inner-wall";
    case "post":
      return !isFence(solid) && !/(^|\/)partition@\d+:outside:/.test(solid.id);
    default:
      return false;
  }
}

/** What can be stood on and walked into, from a scene. */
export class WalkWorld {
  /** How move() meets what is in the way; "solid" until set. */
  walking: Walking = "solid";
  /** What stands in the way whatever the doors do. */
  private readonly fixed: Block[];
  /** The ramps, walked on at the height of their slope and never in the way. */
  private readonly slopes: Block[];
  /** The leaves of the doors that open and shut, which stand in the way while they are shut. */
  private readonly leaves = new Map<Solid, Block>();
  /** Everything in the way: the fixed blocks and the shut leaves. */
  private blocks: Block[];
  private stairSteps?: Solid[];
  /** The ground that can be walked on: a rectangle round the model, YARD_MARGIN past it. */
  readonly yard: { minX: number; maxX: number; minY: number; maxY: number };

  /** `shut` says which doors start shut; without it every door stands open. */
  constructor(private readonly scene: Scene3D, shut: (solid: Solid) => boolean = () => false) {
    const { min, max } = scene.bounds;
    this.yard = { minX: min.x - YARD_MARGIN, maxX: max.x + YARD_MARGIN, minY: min.y - YARD_MARGIN, maxY: max.y + YARD_MARGIN };
    // Glass and guards are see-through but solid; a gate is walked through, shut as it is; a pool's water is walked
    // round, never on. A pitched roof is out of reach over the top ceiling, and its box is no shape to stand on;
    // a stair's step is one, and the railing along it stands in the way. A doormat is stepped on as the floor is.
    this.slopes = scene.solids.filter((solid) => solid.slope).map(blockOf);
    this.fixed = scene.solids.filter((solid) => !isLeaf(solid) && solid.kind !== "mat" && !solid.slope && (!solid.surfaces || solid.kind === "stair" || solid.kind === "railing")).map(blockOf);
    const feet = new Map<string, number>();
    const stairOf = (solid: Solid): string => `${solid.storey}:${solid.id.slice(0, solid.id.lastIndexOf(":"))}`;
    for (const solid of this.steps()) feet.set(stairOf(solid), Math.min(solid.bottom, feet.get(stairOf(solid)) ?? Infinity));
    for (const block of this.fixed) if (block.solid.kind === "stair") block.foot = feet.get(stairOf(block.solid))!;
    for (const solid of scene.solids) if (isLeaf(solid) && solid.open) this.leaves.set(solid, blockOf(solid));
    this.blocks = this.fixed;
    for (const solid of this.leaves.keys()) if (shut(solid)) this.shut(solid, true);
  }

  /** The stairs' steps, each a solid of its own: `<stair>:<n>`, numbered up from 1, and `<stair>:<n>~1` where part of it is over a room. */
  private steps(): Solid[] {
    this.stairSteps ??= this.scene.solids.filter((solid) => solid.kind === "stair");
    return this.stairSteps;
  }

  /** The doors that open and shut: their leaves, as the scene gives them. */
  get doors(): Solid[] {
    return [...this.leaves.keys()];
  }

  /** Shuts a door, so its leaf is in the way, or opens it. */
  shut(door: Solid, shut: boolean): void {
    const block = this.leaves.get(door);
    if (!block) return;
    const others = this.blocks.filter((candidate) => candidate !== block);
    this.blocks = shut ? [...others, block] : others;
  }

  /** Whether a door is shut, as far as walking goes. */
  isShut(door: Solid): boolean {
    const block = this.leaves.get(door);
    return block !== undefined && this.blocks.includes(block);
  }

  /** Whether a door, shut, would stand where someone stands at a point with feet at `z`: then it cannot be shut. */
  inTheWay(door: Solid, x: number, y: number, z: number): boolean {
    const block = this.leaves.get(door);
    if (!block) return false;
    const { solid } = block;
    if (solid.top <= z + STEP_UP || solid.bottom >= z + BODY_HEIGHT) return false;
    return inside(solid.footprint, x, y) || distanceToEdges(solid.footprint, x, y) < BODY_RADIUS;
  }

  /** The storey (index, lowest first) at the ground, after any basements. */
  get groundStorey(): number {
    return this.scene.groundStorey ?? 0;
  }

  /**
   * The height of the floor under a point that can be reached from feet at `z`: the highest top no more than a step up.
   * The ground counts from above it, where it is not dug away over a basement or a window well; -Infinity where nothing
   * is under the point.
   */
  floorAt(x: number, y: number, z: number): number {
    const dug = this.scene.groundHoles?.some((ring) => inside(ring, x, y)) ?? false;
    let floor = dug || z + STEP_UP < this.scene.ground ? -Infinity : this.scene.ground;
    for (const block of this.fixed) {
      const { solid } = block;
      if (solid.material === "water" || solid.material === "glass" || solid.material === "railing") continue;
      // A bank of grass (scene.ts, ground:bank) is walked over from the land at its foot to the ground at its top.
      if (solid.material === "lawn" && solid.surfaces) continue;
      if (solid.top > z + STEP_UP || solid.top <= floor) continue;
      if (x < block.minX || x > block.maxX || y < block.minY || y > block.maxY) continue;
      if (inside(solid.footprint, x, y)) floor = solid.top;
    }
    const slope = this.slopeAt(x, y);
    return slope !== undefined && slope <= z + STEP_UP && slope > floor ? slope : floor;
  }

  /** The height of a ramp's surface at a point; undefined off the ramps. */
  private slopeAt(x: number, y: number): number | undefined {
    const block = this.slopes.find(({ solid, minX, maxX, minY, maxY }) => x >= minX && x <= maxX && y >= minY && y <= maxY && inside(solid.footprint, x, y));
    if (!block) return undefined;
    const { from, out, heights } = block.solid.slope!;
    return rampHeight(heights, (x - from.x) * out.x + (y - from.y) * out.y);
  }

  /**
   * Whether someone standing at a point, feet at `z`, would be inside a wall, a piece of furniture or a pool, as solid
   * walking finds them: where someone may be put down, whichever way they then walk.
   */
  blocked(x: number, y: number, z: number): boolean {
    return this.hits(x, y, z, false);
  }

  /** Whether someone may stay at a point, feet at `z`, as walking goes now: nothing in the way that stops them. */
  clear(x: number, y: number, z: number): boolean {
    return !this.hits(x, y, z, this.walking === "free");
  }

  /** Whether a point is in the way for walking `free`ly, which passes through what passable() says, or solidly. */
  private hits(x: number, y: number, z: number, free: boolean): boolean {
    for (const block of this.blocks) {
      const { solid } = block;
      if (free && passable(solid)) continue;
      const water = solid.material === "water";
      // A solid in the way reaches above a step and below the head; water stops you whatever its height.
      if (!water && (solid.top <= z + STEP_UP || solid.bottom >= z + BODY_HEIGHT)) continue;
      // From the floor a stair stands on, the flight overhead stops you as a wall does, at its side and where it comes
      // down too low; from its steps, only what is right over the feet, so it is climbed close to its edge.
      const overhead = block.foot !== undefined && z < block.foot + 1 && solid.bottom > z + STEP_UP;
      const radius = solid.kind === "stair" ? (overhead ? BODY_RADIUS : 0) : solid.kind === "furniture" && !water && solid.top <= z + KNEE_HEIGHT ? FOOT_RADIUS : BODY_RADIUS;
      if (x < block.minX - radius || x > block.maxX + radius || y < block.minY - radius || y > block.maxY + radius) continue;
      if (inside(solid.footprint, x, y) || distanceToEdges(solid.footprint, x, y) < radius) return true;
    }
    return false;
  }

  /** Whether a point is in the yard, the ground that can be walked on. */
  inYard(x: number, y: number): boolean {
    return x >= this.yard.minX && x <= this.yard.maxX && y >= this.yard.minY && y <= this.yard.maxY;
  }

  /**
   * Where open ground counts as a floor to be put down on when no other is given (standAt): the yard, round a plan with
   * no PLOT. Undefined round a plot, whose land is where to stand, and on a site, whose ground the caller gives.
   */
  get openGround(): Point[] | undefined {
    if (this.scene.solids.some((solid) => solid.id.includes("/") || solid.id.startsWith("plot:"))) return undefined;
    return this.yardOutline();
  }

  private yardOutline(): Point[] {
    const { minX, maxX, minY, maxY } = this.yard;
    return [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }];
  }

  /** Whether a step to a point is allowed: nothing in the way, and no drop deeper than STEP_DOWN. */
  private standing(x: number, y: number, z: number, free: boolean): number | undefined {
    if (!this.inYard(x, y)) return undefined;
    const floor = this.floorAt(x, y, z);
    if (floor < z - STEP_DOWN) return undefined;
    if (this.hits(x, y, floor, free)) return undefined;
    return floor;
  }

  /**
   * Moves by (dx, dy) mm, in short steps so a wall is never jumped. Blocked straight ahead, it slides along the wall;
   * blocked both ways, it stops. Returns the walker where it ends up, on the floor there. Walking "free", what passable()
   * says is not in the way; walking "solid" from inside something (put there while walking free), it is not either until
   * the walker is out of it, so no one is stuck where they stand.
   */
  move(walker: Walker, dx: number, dy: number): Walker {
    let { x, y, z } = walker;
    // Towards the yard's edge, slower the nearer it is: along it, at the usual pace.
    const ease = (room: number): number => Math.max(YARD_CRAWL, Math.min(1, room / YARD_EASE));
    if (this.inYard(x, y)) {
      dx *= ease(dx > 0 ? this.yard.maxX - x : x - this.yard.minX);
      dy *= ease(dy > 0 ? this.yard.maxY - y : y - this.yard.minY);
    }
    const free = this.walking === "free" || this.hits(x, y, z, false);
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 25));
    for (let step = 0; step < steps; step += 1) {
      const sx = dx / steps;
      const sy = dy / steps;
      const tries: Array<[number, number]> = [[sx, sy], [sx, 0], [0, sy]];
      let moved = false;
      for (const [mx, my] of tries) {
        if (mx === 0 && my === 0) continue;
        const floor = this.standing(x + mx, y + my, z, free);
        if (floor === undefined) continue;
        x += mx;
        y += my;
        z = floor;
        moved = true;
        break;
      }
      if (!moved) break;
    }
    return { ...walker, x, y, z };
  }

  /**
   * Whether the eyes of someone at a point, feet at `z`, are in something or within EYE_ROOM of it. A stair is left out:
   * its steps are walked beside as before, whichever way you walk.
   */
  private eyesIn(x: number, y: number, z: number): boolean {
    const eye = z + EYE_HEIGHT;
    for (const block of this.blocks) {
      const { solid } = block;
      if (solid.kind === "stair" || solid.bottom >= eye + EYE_ROOM || solid.top <= eye - EYE_ROOM) continue;
      if (x < block.minX - EYE_ROOM || x > block.maxX + EYE_ROOM || y < block.minY - EYE_ROOM || y > block.maxY + EYE_ROOM) continue;
      if (inside(solid.footprint, x, y) || distanceToEdges(solid.footprint, x, y) < EYE_ROOM) return true;
    }
    return false;
  }

  /**
   * Where a walker at rest should stand: where they are, if it is clear; else the nearest clear spot within SETTLE_REACH
   * that a walk from there reaches on the same floor; else where they are. Walking "free", clear is the eyes in nothing
   * (a wall, a tall cupboard, a shut door): passing through a sofa or a bed they stay over it. Walking "solid", it is
   * also nothing in the way, as for anyone who walked there solidly; so it moves only someone left inside something by
   * walking free.
   */
  settle(walker: Walker): Walker {
    const { x, y, z } = walker;
    const solid = this.walking === "solid";
    const clear = (px: number, py: number, pz: number): boolean => !this.eyesIn(px, py, pz) && !(solid && this.hits(px, py, pz, false));
    if (clear(x, y, z)) return walker;
    for (let reach = 25; reach <= SETTLE_REACH; reach += 25) {
      const turns = Math.max(8, Math.ceil((2 * Math.PI * reach) / 50));
      for (let turn = 0; turn < turns; turn += 1) {
        const angle = (turn * 2 * Math.PI) / turns;
        const dx = Math.cos(angle) * reach;
        const dy = Math.sin(angle) * reach;
        if (this.eyesIn(x + dx, y + dy, z)) continue;
        const moved = this.move(walker, dx, dy);
        if (Math.hypot(moved.x - x - dx, moved.y - y - dy) < 1 && Math.abs(moved.z - z) <= STEP_UP && clear(moved.x, moved.y, moved.z)) return moved;
      }
    }
    return walker;
  }

  /** How far a point is from the nearest thing in the way for feet at `z`, up to `limit` mm. */
  clearance(x: number, y: number, z: number, limit = 3000): number {
    let best = limit;
    for (const block of this.blocks) {
      const { solid } = block;
      if (solid.material !== "water" && (solid.top <= z + STEP_UP || solid.bottom >= z + BODY_HEIGHT)) continue;
      if (x < block.minX - best || x > block.maxX + best || y < block.minY - best || y > block.maxY + best) continue;
      if (inside(solid.footprint, x, y)) return 0;
      best = Math.min(best, distanceToEdges(solid.footprint, x, y));
    }
    return best;
  }

  /**
   * The placed plan a point stands in, on a site: the one whose floor, terrace or lawn is under it (its PLAN line's
   * NAME, which begins the ids of its solids). Undefined off them, and in a plan that places none.
   */
  planAt(x: number, y: number): string | undefined {
    for (const solid of this.scene.solids) {
      const slash = solid.id.indexOf("/");
      if (solid.kind !== "slab" || slash < 0) continue;
      if (inside(solid.footprint, x, y)) return solid.id.slice(0, slash);
    }
    return undefined;
  }

  /**
   * Where to start on a storey: the most open spot on its room floors (on its terraces and gardens, if it has no rooms), facing
   * the longest clear view from there. On a site, `plan` names the placed plan to start in (its PLAN line's NAME);
   * without it, the most open spot among its houses' rooms on that storey, so in the biggest. Undefined when the
   * storey has nowhere to stand, or the plan named has nothing on it.
   */
  start(storey = this.groundStorey, plan?: string): Walker | undefined {
    const elevation = this.scene.storeys[storey]?.elevation;
    if (elevation === undefined) return undefined;
    // A storey's floor slabs, in the placed plan named if any. On a site each placed plan's stand at its own storey's
    // height, which may not be the site's.
    const slabs = this.scene.solids.filter((solid) => solid.kind === "slab" && solid.storey === storey && (Math.abs(solid.top - elevation) < 1 || solid.material === "floor")
      && (plan === undefined || solid.id.startsWith(`${plan}/`)));
    const rooms = slabs.filter((solid) => solid.material === "floor");
    const floors = rooms.length > 0 ? rooms : slabs.filter((solid) => solid.material === "terrace" || solid.material === "carport" || (solid.material === "lawn" && /(^|\/)slab:/.test(solid.id)));
    let best: { x: number; y: number; level: number; room: number } | undefined;
    for (const solid of floors) {
      const level = solid.top;
      const xs = solid.footprint.map((point) => point.x);
      const ys = solid.footprint.map((point) => point.y);
      for (let x = Math.min(...xs) + 125; x < Math.max(...xs); x += 250) {
        for (let y = Math.min(...ys) + 125; y < Math.max(...ys); y += 250) {
          if (!inside(solid.footprint, x, y) || Math.abs(this.floorAt(x, y, level) - level) > 1) continue;
          const room = this.clearance(x, y, level);
          if (room > BODY_RADIUS && (!best || room > best.room + 1)) best = { x, y, level, room };
        }
      }
    }
    if (!best) return undefined;
    return { x: best.x, y: best.y, z: best.level, heading: this.viewFrom(best.x, best.y, best.level), pitch: 0 };
  }

  /**
   * The way to look from a point, feet at `z`, as a Walker's heading (radians anticlockwise from +X). On a stair's step,
   * up the stair: towards the middle of the next step, or on the top step on along the way the last step came. Else the
   * way that is clear the furthest, in 16 directions from the drawing's up; up (π/2) when nothing is clearer than that.
   */
  viewFrom(x: number, y: number, z: number): number {
    const step = this.steps().find((solid) => Math.abs(solid.top - z) < 1 && inside(solid.footprint, x, y));
    if (step) {
      const match = /^(.*:)(\d+)(?:~\d+)?$/.exec(step.id);
      const number = match ? Number(match[2]) : NaN;
      const byNumber = (n: number): Solid | undefined => this.steps().find((solid) => solid.id === `${match?.[1]}${n}`);
      const next = byNumber(number + 1);
      const previous = byNumber(number - 1);
      const [from, to] = next ? [{ x, y }, middle(next)] : previous ? [middle(previous), middle(step)] : [undefined, undefined];
      if (from && to && (to.x !== from.x || to.y !== from.y)) return Math.atan2(to.y - from.y, to.x - from.x);
    }
    let heading = Math.PI / 2;
    let furthest = -1;
    for (let index = 0; index < 16; index += 1) {
      const angle = Math.PI / 2 + (index * Math.PI) / 8;
      let reach = 0;
      while (reach < 15000 && this.clearance(x + Math.cos(angle) * (reach + 250), y + Math.sin(angle) * (reach + 250), z, BODY_RADIUS) >= BODY_RADIUS / 2) reach += 250;
      if (reach > furthest + 1) {
        furthest = reach;
        heading = angle;
      }
    }
    return heading;
  }

  /**
   * Where someone put down at a point on a storey (index, lowest first) would stand: on a floor of that storey (a
   * room's, a stair's landing, a terrace, a carport, or a plot's lawn and walkways on the ground storey), or on the step
   * of a stair there (going up from it, or in its stairwell coming up from below), with nothing in the way there, walls,
   * furniture and pools as walking finds them. `ground` is where the open ground counts as a floor too, on the ground
   * storey: a site's, inside its grid, which the model has no slab for; by default the yard round a plan with no PLOT
   * (openGround). The height of the floor stood on, or undefined where there is no such floor (outside the plot, the
   * site or the yard, over a void, off the storey) or something stands in the way.
   */
  standAt(x: number, y: number, storey = this.groundStorey, ground: readonly Point[] | undefined = this.openGround): number | undefined {
    if (this.scene.storeys[storey] === undefined || !this.inYard(x, y)) return undefined;
    let top: number | undefined;
    for (const solid of this.scene.solids) {
      if (solid.kind !== "slab" || solid.storey !== storey || solid.surfaces) continue;
      if (solid.material === "water" || solid.material === "glass" || solid.material === "railing") continue;
      if ((top === undefined || solid.top > top) && inside(solid.footprint, x, y)) top = solid.top;
    }
    // A ramp down to a basement is stood on from the ground storey too, as it is seen from there.
    if (top === undefined && (storey === this.groundStorey || storey === this.groundStorey - 1)) top = this.slopeAt(x, y);
    // A stair's step: one going up from this storey stands on its floor; one coming up from the storey below shows in
    // the stairwell, where this storey has no floor.
    const step = (from: number): Solid | undefined => this.steps().find((solid) => solid.storey === from && inside(solid.footprint, x, y));
    const stair = step(storey) ?? (top === undefined ? step(storey - 1) : undefined);
    if (stair) top = stair.top;
    if (top === undefined && storey === this.groundStorey && ground && inside(ground, x, y)) top = this.scene.ground;
    if (top === undefined) return undefined;
    const floor = this.floorAt(x, y, top);
    if (floor < top - STEP_DOWN || this.blocked(x, y, floor)) return undefined;
    return floor;
  }

  /**
   * Whether someone at a point, feet at `z`, is out of doors: on no room's floor (on the ground, a lawn, a walkway, a
   * terrace or a carport).
   */
  outdoors(x: number, y: number, z: number): boolean {
    return !this.scene.solids.some((solid) => solid.kind === "slab" && solid.material === "floor" && Math.abs(solid.top - z) < 1 && inside(solid.footprint, x, y));
  }

  /**
   * The ways in to start outside at: the placed plan's named (its PLAN line's NAME) on a site; without one, a site's
   * own gates, else every house's. Most fitting first, as the scene ranks them.
   */
  entrances(plan?: string): Entrance[] {
    const all = this.scene.entrances;
    if (plan !== undefined) return all.filter((entrance) => entrance.id.startsWith(`${plan}/`));
    const own = all.filter((entrance) => !entrance.id.includes("/"));
    return own.length > 0 ? own : [...all].sort((a, b) => b.rank - a.rank);
  }

  /**
   * Where to start outside a house: out of doors (on the ground, a lawn, a walkway or a terrace) a few metres in front
   * of its way in (entrances()), facing it: ENTRANCE_FAR out if there is room, nearer or a little to the side if not,
   * where someone could be put down and could walk to the door from. On the plot's land or the site's ground, if there
   * is such a spot; else on the yard's. With no way in, or no room in front of any, in front of the middle of the
   * house's bottom side, facing up the drawing. On a site, `plan` names the house; without it, a gate of the site's
   * own, or the most fitting way into any house, and `house` says which house's it is. Undefined when there is nowhere
   * outside to stand.
   */
  entrance(plan?: string): (Walker & { house?: string }) | undefined {
    const free = this.walking;
    this.walking = "free";
    try {
      const entrances = this.entrances(plan);
      // The house's bottom side: where nothing else will do.
      const solids = this.scene.solids.filter((solid) => (solid.kind === "wall" || solid.kind === "slab") && solid.storey === this.groundStorey
        && !/(^|\/)plot:/.test(solid.id) && (plan === undefined || solid.id.startsWith(`${plan}/`)));
      const xs = solids.flatMap((solid) => solid.footprint.map((point) => point.x));
      const ys = solids.flatMap((solid) => solid.footprint.map((point) => point.y));
      const z = this.scene.storeys[this.groundStorey]?.elevation ?? 0;
      const front: Entrance | undefined = solids.length === 0 ? undefined
        : { id: "", x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.min(...ys), z, out: { x: 0, y: -1 }, width: Math.max(...xs) - Math.min(...xs), rank: 0 };
      for (const ground of [this.land(), this.yardOutline()]) {
        for (const entrance of entrances) {
          const spot = this.inFront(entrance, ground);
          const slash = entrance.id.lastIndexOf("/");
          if (spot) return slash < 0 ? spot : { ...spot, house: entrance.id.slice(0, slash) };
        }
        const spot = front && this.inFront(front, ground, false);
        if (spot) return spot;
      }
      return undefined;
    } finally {
      this.walking = free;
    }
  }

  /** The open ground that is part of the plan: none round a plot (its land is slabs), a site's extent, else the yard. */
  private land(): Point[] | undefined {
    if (this.scene.solids.some((solid) => solid.id.startsWith("plot:"))) return undefined;
    if (!this.scene.solids.some((solid) => solid.id.includes("/"))) return this.yardOutline();
    const { min, max } = this.scene.bounds;
    return [{ x: min.x, y: min.y }, { x: max.x, y: min.y }, { x: max.x, y: max.y }, { x: min.x, y: max.y }];
  }

  /** A spot in front of a way in, facing it, from ENTRANCE_FAR in to ENTRANCE_NEAR; `through` asks that it walk to it. */
  private inFront(entrance: Entrance, ground: readonly Point[] | undefined, through = true): Walker | undefined {
    const { out } = entrance;
    for (let distance = ENTRANCE_FAR; distance >= ENTRANCE_NEAR; distance -= 500) {
      for (const aside of [0, 500, -500, 1000, -1000]) {
        const x = entrance.x + out.x * distance - out.y * aside;
        const y = entrance.y + out.y * distance + out.x * aside;
        const z = this.standAt(x, y, this.groundStorey, ground);
        if (z === undefined || z > entrance.z + STEP_UP || z < entrance.z - STEP_DOWN || !this.outdoors(x, y, z)) continue;
        // Well on that ground, not at its edge: not in a gate, nor on the brink of a terrace.
        const reach = 2 * BODY_RADIUS;
        if (![[reach, 0], [-reach, 0], [0, reach], [0, -reach]].every(([ax, ay]) => this.standAt(x + ax!, y + ay!, this.groundStorey, ground) === z)) continue;
        // Walking from there to just outside the doorway, nothing stops you (a wall, a fence, a terrace's edge).
        if (through) {
          const near = { x: entrance.x + out.x * (BODY_RADIUS + 400), y: entrance.y + out.y * (BODY_RADIUS + 400) };
          const walked = this.move({ x, y, z, heading: 0, pitch: 0 }, near.x - x, near.y - y);
          if (Math.hypot(walked.x - near.x, walked.y - near.y) > 50) continue;
        }
        return { x, y, z, heading: Math.atan2(entrance.y - y, entrance.x - x), pitch: 0 };
      }
    }
    return undefined;
  }
}
