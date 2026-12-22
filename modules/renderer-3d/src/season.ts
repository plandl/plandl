import type { Point } from "@plandl/core/internal";

// The season in the 3D view, from the Sun panel's day and the place's latitude. Pure functions of the two, so the same
// plan, place and day always look the same; Play, which runs through the hours of one day, never changes it.
//
// How it is worked out:
// - The southern hemisphere is the northern one half a year on.
// - A temperate year runs through the plants' calendar (KEYS, set for 50° north, about London's or Frankfurt's
//   latitude): snow and bare trees in winter, blossom and fresh leaves in spring, full green in summer, the leaves
//   turning and falling in autumn. Each quantity is interpolated smoothly between its keys, so the seasons blend over a
//   few weeks rather than switch on a date.
// - Spring comes later and autumn earlier further from the equator, by SHIFT days for each degree of latitude (as
//   Hopkins' bioclimatic law has it, a little more gently), at most SHIFT_LIMIT days either way.
// - Snow lies only where winters bring it: from none below SNOW_LATITUDE[0] to all of it above SNOW_LATITUDE[1], so a
//   mild winter (Rome, Lisbon, Los Angeles) is bare and grey with a little or no snow. Latitude is all it goes by; a
//   continental winter and a maritime one at the same latitude look the same.
// - In the tropics (TROPICS: blending from the temperate year to the tropical one between these latitudes) the trees
//   stay green, nothing snows or turns, and the year is a wet season and a dry one, when the grass browns; on the
//   equator (EQUATOR), green all year.

/** How the plants, the ground and the light look in a season. Each value runs from 0 to 1. */
export interface Season {
  /** Deciduous leaves on the trees, bushes and flower beds: 0 bare, 1 in full leaf. */
  leaves: number;
  /** How far the leaves have turned: 0 green, 1 yellow, orange and red. */
  turn: number;
  /** New leaves' fresh light green in spring. */
  fresh: number;
  /** Blossom on FRUIT trees. */
  blossom: number;
  /** Flowers on FLOWERING bushes. */
  flowering: number;
  /** Fruit on FRUIT trees in late summer. */
  fruit: number;
  /** Flower beds in bloom: 0 dormant, 1 in full bloom. */
  bloom: number;
  /** Fallen leaves on the ground under deciduous trees. */
  fallen: number;
  /** Snow lying on everything open to the sky that faces up: 0 none, 1 all covered; in between, patches. */
  snow: number;
  /** A cold winter light: a paler sky, a weaker, cooler sun. */
  cold: number;
  /** The tropics' dry season: browner grass. */
  dry: number;
  /** What to call it: Winter, Spring, Summer, Autumn, Wet season, Dry season or Tropical. */
  name: string;
  /**
   * Christmas lights on the house and a conifer in the garden, and a garland round the front door: from 25 November to
   * 25 January (FESTIVE), by the calendar, the same north and south of the equator.
   */
  festive: boolean;
}

/** The days of the year with Christmas decorations, 1 January being 1 in a year of 365 days: 25 November to 25 January. */
export const FESTIVE = Object.freeze({ from: 329, to: 25 });

/** Whether a day of the year (1 to 365) has Christmas decorations: from FESTIVE.from to the end of the year, and on to FESTIVE.to. */
export function festiveDay(dayOfYear: number): boolean {
  const day = Math.round(dayOfYear);
  return day >= FESTIVE.from || day <= FESTIVE.to;
}

/** The look without the Sun panel, or without a date: high summer, as the 3D view has always been drawn. */
export const SUMMER: Season = Object.freeze({ leaves: 1, turn: 0, fresh: 0, blossom: 0, flowering: 0, fruit: 0, bloom: 1, fallen: 0, snow: 0, cold: 0, dry: 0, name: "Summer", festive: false });

type Keys = ReadonlyArray<readonly [number, number]>;

/**
 * The temperate year at 50° north, by day of the year (1 January is 1): each quantity's value on some days, eased
 * between them. Every list starts at day 0 and ends at day 365 with the same value, so the year wraps round.
 */
const KEYS: Readonly<Record<Exclude<keyof Season, "name" | "dry" | "festive">, Keys>> = {
  leaves: [[0, 0], [70, 0], [90, 0.35], [115, 0.85], [130, 1], [282, 1], [305, 0.65], [322, 0.15], [334, 0], [365, 0]],
  turn: [[0, 1], [40, 1], [64, 0], [250, 0], [278, 0.35], [298, 0.85], [312, 1], [365, 1]],
  fresh: [[0, 0], [62, 0], [88, 1], [120, 1], [150, 0], [365, 0]],
  blossom: [[0, 0], [62, 0], [84, 0.75], [95, 1], [115, 1], [135, 0], [365, 0]],
  flowering: [[0, 0], [85, 0], [105, 1], [175, 1], [200, 0], [365, 0]],
  fruit: [[0, 0], [185, 0], [215, 1], [275, 1], [295, 0], [365, 0]],
  bloom: [[0, 0], [60, 0], [90, 0.45], [120, 1], [262, 1], [300, 0.3], [320, 0], [365, 0]],
  fallen: [[0, 0], [290, 0], [314, 1], [334, 1], [358, 0], [365, 0]],
  snow: [[0, 1], [45, 1], [65, 0], [328, 0], [348, 1], [365, 1]],
  cold: [[0, 1], [50, 1], [90, 0.3], [120, 0], [275, 0], [320, 0.6], [345, 1], [365, 1]]
};

/** The latitude KEYS are set for, the days spring is later (and autumn earlier) for each degree further from the equator, and the most it moves. */
const REFERENCE_LATITUDE = 50;
const SHIFT = 3;
const SHIFT_LIMIT = 30;
/** Snow lies from none at the first latitude to all of it at the second. */
export const SNOW_LATITUDE: readonly [number, number] = [39, 47];
/** The tropical year takes over from the temperate one between these latitudes (towards the equator). */
export const TROPICS: readonly [number, number] = [28, 20];
/** Within this latitude of the equator there is no dry season to speak of; beyond the second, a full one. */
export const EQUATOR: readonly [number, number] = [6, 14];

const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
/** A smooth step from 0 at `edge0` to 1 at `edge1` (either way round). */
export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** A list of keys at `day`, eased between the keys on either side. */
function at(keys: Keys, day: number): number {
  const d = ((day % 365) + 365) % 365;
  for (let k = 0; k < keys.length - 1; k += 1) {
    const [d0, v0] = keys[k]!;
    const [d1, v1] = keys[k + 1]!;
    if (d < d0 || d > d1) continue;
    return v0 + (v1 - v0) * smoothstep(d0, d1, d);
  }
  return keys[keys.length - 1]![1];
}

/** The season's name by the plants' calendar at `day` (northern, at the reference latitude). */
function temperateName(day: number): string {
  const d = ((day % 365) + 365) % 365;
  if (d >= 335 || d < 60) return "Winter";
  if (d < 152) return "Spring";
  if (d < 244) return "Summer";
  return "Autumn";
}

/**
 * The season on a day of the year (1 to 365) at a latitude (degrees, north positive). See the notes at the top of this
 * file for how it is worked out.
 */
export function seasonAt(dayOfYear: number, latitude: number): Season {
  const lat = clamp(Number.isFinite(latitude) ? latitude : 0, -90, 90);
  const away = Math.abs(lat);
  // The southern hemisphere's year is the northern one half a year on.
  const day = lat < 0 ? dayOfYear + 182.5 : dayOfYear;
  // Later springs and earlier autumns away from the equator: the calendar is pulled back round mid-April and on round
  // mid-October, smoothly, and not at all at midsummer and midwinter, so the year still wraps round.
  const shift = clamp(SHIFT * (away - REFERENCE_LATITUDE), -SHIFT_LIMIT, SHIFT_LIMIT);
  const plants = day - shift * Math.sin((2 * Math.PI * (day - 15)) / 365);
  const temperate = Object.fromEntries((Object.keys(KEYS) as Array<keyof typeof KEYS>).map((key) => [key, at(KEYS[key], plants)])) as Record<keyof typeof KEYS, number>;
  const snowy = smoothstep(SNOW_LATITUDE[0], SNOW_LATITUDE[1], away);
  temperate.snow *= snowy;
  // A mild winter is grey, but not as cold-looking as a snowy one.
  temperate.cold *= 0.6 + 0.4 * snowy;
  // The tropics: green all year, a dry season in the local winter, browner grass; none of it on the equator.
  const tropical = smoothstep(TROPICS[0], TROPICS[1], away);
  const seasonal = smoothstep(EQUATOR[0], EQUATOR[1], away);
  const dryness = clamp(1.4 * Math.cos((2 * Math.PI * (day - 45)) / 365)) * seasonal;
  const mixed = (key: keyof typeof KEYS, tropicalValue: number): number => temperate[key] + (tropicalValue - temperate[key]) * tropical;
  const name = tropical < 0.5 ? temperateName(plants) : seasonal < 0.5 ? "Tropical" : Math.cos((2 * Math.PI * (day - 45)) / 365) > 0 ? "Dry season" : "Wet season";
  return {
    leaves: mixed("leaves", 1),
    turn: mixed("turn", 0),
    fresh: mixed("fresh", 0.2 * (1 - dryness)),
    blossom: mixed("blossom", 0.15),
    flowering: mixed("flowering", 0.6),
    fruit: mixed("fruit", 0.3),
    bloom: mixed("bloom", 1 - 0.4 * dryness),
    fallen: mixed("fallen", 0) * (1 - temperate.snow),
    snow: mixed("snow", 0),
    cold: mixed("cold", 0),
    dry: dryness * tropical,
    name,
    festive: festiveDay(dayOfYear)
  };
}

/** A colour as red, green and blue from 0 to 1. */
export type Colour = readonly [number, number, number];

/**
 * The grass's colour in a season, as a multiplier on its summer green: fresh in spring, yellower in autumn, dull and
 * grey in a bare winter, brown in a dry season.
 */
export function grassTint(season: Season): Colour {
  const bare = (1 - season.leaves) * (1 - season.snow);
  const tint: [number, number, number] = [1, 1, 1];
  const apply = (by: Colour, amount: number): void => {
    for (let k = 0; k < 3; k += 1) tint[k] = tint[k]! * (1 + (by[k]! - 1) * amount);
  };
  apply([1.04, 1.12, 0.9], season.fresh);
  apply([1.1, 1.0, 0.78], season.turn * season.leaves);
  apply([0.9, 0.9, 0.84], bare);
  apply([1.3, 1.12, 0.66], season.dry);
  return tint;
}

/**
 * What kind of plant a part belongs to, for its colours through the year (the viewer's plant shader). For leaves: a
 * DECIDUOUS tree's turn every colour from yellow to red; a BIRCH's yellow; a FRUIT tree's yellow and orange; a bush's
 * orange and red. For flowers: a FRUIT tree's blossom (and its fruit), and a FLOWERING bush's flowers.
 */
export const PLANT_KINDS = { tree: 0, birch: 1, fruit: 2, bush: 3, blossom: 0, flower: 1 } as const;

/**
 * A plant part's tag: the point it grows from and shrinks back to (plan millimetres, z up), its kind, and a seed from
 * 0 to 1 that varies its colour and when it turns. The seed comes from its position, so it is the same every time.
 */
export interface PlantTag {
  x: number;
  y: number;
  z: number;
  kind: number;
  seed: number;
}

/** A deterministic number from 0 to 1 for a plant at a position, and one of its parts. */
export function plantSeed(x: number, y: number, part: number): number {
  let h = 2166136261;
  for (const value of [Math.round(x), Math.round(y), part]) {
    h ^= value & 0xffff;
    h = Math.imul(h, 16777619);
    h ^= value >>> 16;
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return ((h >>> 0) % 10007) / 10007;
}

/** The autumn colours leaves turn, by kind of plant: each leaf clump takes one, by its seed. */
export const AUTUMN: Readonly<Record<number, readonly Colour[]>> = {
  0: [[0.86, 0.66, 0.16], [0.88, 0.46, 0.12], [0.72, 0.2, 0.12], [0.6, 0.36, 0.14]],
  1: [[0.93, 0.78, 0.22], [0.86, 0.7, 0.18], [0.95, 0.84, 0.36], [0.8, 0.62, 0.16]],
  2: [[0.88, 0.6, 0.14], [0.85, 0.72, 0.2], [0.8, 0.42, 0.12], [0.7, 0.5, 0.16]],
  3: [[0.75, 0.18, 0.12], [0.86, 0.36, 0.1], [0.62, 0.12, 0.16], [0.88, 0.5, 0.14]]
};

/** The autumn colour of a leaf clump of `kind` with `seed`: one of its kind's colours, deterministically. */
export function autumnColour(kind: number, seed: number): Colour {
  const colours = AUTUMN[kind] ?? AUTUMN[0]!;
  return colours[Math.floor(((seed * 7.31) % 1) * colours.length) % colours.length]!;
}

/**
 * How far a leaf clump with `seed` has turned when the season's `turn` is as given: the trees, and the clumps of one
 * tree, turn at different times, the earliest when the season starts turning and the last when it has turned.
 */
export function clumpTurn(turn: number, seed: number): number {
  return smoothstep(seed * 0.45, seed * 0.45 + 0.55, turn);
}

/** How full a clump with `seed` is at `amount` (leaves, blossom or bloom): the clumps fill out, and drop, one after another. */
export function clumpGrowth(amount: number, seed: number): number {
  return smoothstep(seed * 0.5, seed * 0.5 + 0.5, amount);
}

/** A roof, a carport's roof or a floor slab, which keeps the snow off what is under it: its outline and heights, mm. */
export interface Cover {
  footprint: readonly Point[];
  /** The courtyards inside a roof's outline: it covers nothing there. */
  holes?: ReadonlyArray<readonly Point[]>;
  bottom: number;
  top: number;
}

/**
 * Where snow cannot fall, as a grid over the model seen from above: each cell holds the highest underside of anything
 * that covers it (metres; COVER_NONE where nothing does). A point is under cover when a cover's underside is above it,
 * by COVER_CLEARANCE: indoors, under a covered terrace's or a carport's roof; not the open garden, an open terrace, or
 * the top of a roof. The viewer reads it in its shader for each pixel, so the snow stops at the eaves' line.
 */
export interface CoverGrid {
  /** The grid's corner and its size, metres. */
  minX: number;
  minY: number;
  sizeX: number;
  sizeY: number;
  width: number;
  height: number;
  /** width x height cells, row by row from minY. */
  data: Float32Array;
}

/** A cell nothing covers. */
export const COVER_NONE = -1000;
/** How far under a cover's underside a point must be to be under it, metres: a roof's own eaves are not under it. */
export const COVER_CLEARANCE = 0.05;

function inside(point: { x: number; y: number }, polygon: readonly Point[]): boolean {
  let within = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i]!, b = polygon[j]!;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) within = !within;
  }
  return within;
}

/**
 * The cover grid for the covers over a model's bounds (plan mm), at most `cells` across its longer side and cells no
 * smaller than `finest` mm. Every cell's middle is tested against each cover whose outline reaches it.
 */
export function coverGrid(covers: readonly Cover[], bounds: { min: { x: number; y: number }; max: { x: number; y: number } }, cells = 512, finest = 50): CoverGrid {
  const margin = 1000;
  const minX = bounds.min.x - margin, minY = bounds.min.y - margin;
  const spanX = bounds.max.x - bounds.min.x + 2 * margin, spanY = bounds.max.y - bounds.min.y + 2 * margin;
  const cell = Math.max(finest, Math.max(spanX, spanY) / cells);
  const width = Math.max(1, Math.ceil(spanX / cell));
  const height = Math.max(1, Math.ceil(spanY / cell));
  const data = new Float32Array(width * height).fill(COVER_NONE);
  for (const cover of covers) {
    const xs = cover.footprint.map((p) => p.x), ys = cover.footprint.map((p) => p.y);
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - minX) / cell)), i1 = Math.min(width - 1, Math.floor((Math.max(...xs) - minX) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(...ys) - minY) / cell)), j1 = Math.min(height - 1, Math.floor((Math.max(...ys) - minY) / cell));
    const underside = cover.bottom / 1000;
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        const at = j * width + i;
        if (data[at]! >= underside) continue;
        const middle = { x: minX + (i + 0.5) * cell, y: minY + (j + 0.5) * cell };
        if (inside(middle, cover.footprint) && !cover.holes?.some((hole) => inside(middle, hole))) data[at] = underside;
      }
    }
  }
  return { minX: minX / 1000, minY: minY / 1000, sizeX: (width * cell) / 1000, sizeY: (height * cell) / 1000, width, height, data };
}

/** Whether a point (metres, z up) is under cover in a grid, as the viewer's shader works it out. */
export function underCover(grid: CoverGrid, x: number, y: number, z: number): boolean {
  const i = Math.floor(((x - grid.minX) / grid.sizeX) * grid.width);
  const j = Math.floor(((y - grid.minY) / grid.sizeY) * grid.height);
  if (i < 0 || j < 0 || i >= grid.width || j >= grid.height) return false;
  return grid.data[j * grid.width + i]! - COVER_CLEARANCE >= z;
}
