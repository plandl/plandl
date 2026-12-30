// How the checks name things: in the words a person would use, with the room they are in, so a warning reads without
// the source beside it. Keywords and numbers to type (OFFSET=1.2m) belong in the part that says how to fix it.

import { OUTSIDE } from "./types.js";
import type { FurnitureEnd, FurnitureType, ResolvedClearance, ResolvedFurniture, ResolvedOpening, RoomType, WallSide } from "./types.js";

/** Each furniture type in words. */
export const FURNITURE_WORDS: Readonly<Record<FurnitureType, string>> = Object.freeze({
  BED: "bed",
  COT: "cot",
  DESK: "desk",
  CABINET: "cabinet",
  WALL_CABINET: "wall cabinet",
  SINK: "sink",
  FRIDGE: "fridge",
  OVEN: "oven",
  COOKTOP: "cooktop",
  HOOD: "cooker hood",
  DISHWASHER: "dishwasher",
  SOFA: "sofa",
  ARMCHAIR: "armchair",
  TV_STAND: "TV stand",
  TABLE: "table",
  ISLAND: "island",
  TOILET: "toilet",
  BIDET: "bidet",
  SHOWER: "shower",
  BATHTUB: "bathtub",
  WARDROBE: "wardrobe",
  MIRROR: "mirror",
  HOOKS: "row of coat hooks",
  SHOE_BENCH: "shoe bench",
  WASHER: "washing machine",
  LOUNGER: "sun lounger",
  CAR: "car",
  BENCH: "bench",
  HEATER: "sauna heater",
  POOL: "pool",
  TREE: "tree",
  BUSH: "bush",
  FLOWERS: "flower bed",
  BARBECUE: "barbecue",
  FIREPLACE: "fireplace",
  PLANT: "potted plant",
  PLANTER: "planter"
});

/** Each room type in words. */
export const ROOM_WORDS: Readonly<Record<RoomType, string>> = Object.freeze({
  LIVING: "living room",
  KITCHEN: "kitchen",
  DINING: "dining room",
  BEDROOM: "bedroom",
  BATHROOM: "bathroom",
  WC: "WC",
  CIRCULATION: "hall",
  STORAGE: "storage room",
  UTILITY: "utility room",
  OFFICE: "office",
  SAUNA: "sauna",
  GARAGE: "garage"
});

/** A word with its article: "a bed", "an office". */
export function withArticle(word: string): string {
  return `${/^[aeio]/i.test(word) ? "an" : "a"} ${word}`;
}

/** TYPE=COFFEE, which has no chairs. A table whose CHAIRS are written [] is checked as one too, at its ordinary height. */
export function isCoffeeTable(item: ResolvedFurniture): boolean {
  return item.type === "TABLE" && item.chairs?.length === 0;
}

/** A piece in words, with the shape that sets it apart: "corner bathtub", "coffee table". */
export function pieceWord(item: ResolvedFurniture): string {
  const word = FURNITURE_WORDS[item.type];
  if (item.otherWing) return "U-shaped sofa";
  if (item.wing) return item.wing.shape === "CHAISE" ? "chaise sofa" : "corner sofa";
  if (item.enclosure) return item.enclosure.shape === "WALK_IN" ? "walk-in shower" : "corner shower";
  if (item.corner) return item.type === "SINK" ? "corner basin" : "corner bathtub";
  if (item.unitCorner) return item.type === "SINK" ? "corner sink" : "corner cabinet";
  if (item.cutEnds) return `${Object.values(item.cutEnds).includes("ANGLED") ? "angled-end" : "rounded-end"} ${word}`;
  if (isCoffeeTable(item)) return "coffee table";
  if (item.shape) return `${item.shape.toLowerCase()} table`;
  if (item.desktop) return `${item.desktop.curved ? "curved " : ""}${item.deskType ? "vanity desk" : !item.desktop.at ? "desk" : item.desktop.reach === undefined ? "corner desk" : "L-shaped desk"}`;
  if (item.deskType) return "vanity desk";
  if (item.toiletType) return "squat toilet";
  if (item.bidetType) return "wall-hung bidet";
  if (item.type === "MIRROR" && item.tall) return "full-length mirror";
  return word;
}

/** An end of a piece or an opening, as drawn: OFFSET runs from the left end of a TOP or BOTTOM wall, and from the bottom of a LEFT or RIGHT one. */
export function endWord(side: WallSide, end: FurnitureEnd): "left" | "right" | "lower" | "upper" {
  if (side === "TOP" || side === "BOTTOM") return end === "START" ? "left" : "right";
  return end === "START" ? "lower" : "upper";
}

/** What the clear floor by a piece is for, as in "Keep 900mm free there to open its doors". */
export function clearanceUse(item: ResolvedFurniture, where: ResolvedClearance["where"]): string {
  if (item.type === "BED") return where.startsWith("FRONT") ? "to walk round it" : "to get in and out and make the bed";
  if (item.type === "CAR") return where === "BACK" ? "to walk round it" : "to open its doors";
  if (item.type === "ISLAND" && item.stools?.side === where) return "to sit on its stools and walk past behind them";
  if (item.type === "TABLE") {
    return where.split("_").some((side) => (item.chairs as readonly string[] | undefined)?.includes(side)) ? "to pull out a chair and walk past behind it" : "to walk past";
  }
  if (where === "MOUTH") return "to get in to its seats";
  if (item.toiletType) return "to squat and stand up";
  return CLEARANCE_USES[item.type] ?? "to use it";
}

const CLEARANCE_USES: Readonly<Partial<Record<FurnitureType, string>>> = {
  COT: "to lift the child in and out",
  DESK: "to pull out the chair and stand up",
  CABINET: "to open it and work there",
  SINK: "to stand at it",
  FRIDGE: "to open its door",
  OVEN: "to open its door",
  COOKTOP: "to stand and cook",
  DISHWASHER: "to open its door and load it",
  WASHER: "to open its door and load it",
  SOFA: "for legs and to stand up",
  ARMCHAIR: "for legs and to stand up",
  TV_STAND: "so nothing stands in front of the screen",
  ISLAND: "to work at it",
  TOILET: "to sit down and stand up",
  BIDET: "to sit astride it",
  SHOWER: "to step out",
  BATHTUB: "to step out",
  WARDROBE: "to open it and dress",
  HOOKS: "to reach the coats",
  SHOE_BENCH: "to sit and put shoes on",
  LOUNGER: "to get on and off",
  BENCH: "to sit down and stand up",
  HEATER: "so nothing near it can catch fire",
  POOL: "to walk round the water",
  BARBECUE: "so nothing near it can catch fire",
  FIREPLACE: "so nothing near the fire can catch fire"
};

/** What a door, an opening or a window is called: "sliding door", "garage door", "window". */
export function openingWord(opening: ResolvedOpening): string {
  if (opening.overhead) return "garage door";
  if (opening.slide) return opening.slide.type === "POCKET" ? "pocket door" : "sliding door";
  if (opening.type === "WINDOW") return opening.tall ? "tall window" : "window";
  if (opening.type === "OPENING") return "opening";
  return opening.leaves === 2 ? "double door" : "door";
}

export interface Names {
  /** "the bed in Bedroom1"; beside another piece of the same room, "the bed". One of several alike adds its line. */
  piece: (item: ResolvedFurniture, beside?: ResolvedFurniture) => string;
  /** "in Bedroom1", "on Terrace", "in the garden". */
  place: (item: ResolvedFurniture) => string;
  /** "the door between Hall and Kitchen", "the window in Kitchen"; said beside a piece of that room, "the window". */
  opening: (opening: ResolvedOpening, beside?: ResolvedFurniture) => string;
}

interface Spaces {
  root: (name: string) => { name: string; type: string } | undefined;
  label: (name: string) => string;
}

/** Names for the pieces and openings of a plan; `rooms` gives the two spaces a door or opening joins. */
export function namesOf(
  furniture: readonly ResolvedFurniture[],
  openings: readonly ResolvedOpening[],
  spaces: Spaces,
  rooms: (opening: ResolvedOpening) => readonly string[] | undefined
): Names {
  const rootOf = (name: string): string => spaces.root(name)?.name ?? name;
  const place = (item: ResolvedFurniture): string => {
    const root = spaces.root(item.room);
    if (!root) return "in the garden";
    return `${root.type === "TERRACE" ? "on" : "in"} ${spaces.label(root.name)}`;
  };
  const line = (item: { location: { line: number } }, alike: boolean): string => alike ? ` (line ${item.location.line})` : "";
  const piece = (item: ResolvedFurniture, beside?: ResolvedFurniture): string => {
    const word = pieceWord(item);
    const alike = furniture.some((other) => other !== item && (other.storey ?? "") === (item.storey ?? "") && rootOf(other.room) === rootOf(item.room) && pieceWord(other) === word);
    const shared = beside !== undefined && rootOf(beside.room) === rootOf(item.room);
    const another = shared && beside !== item && pieceWord(beside) === word;
    return `${another ? "another" : "the"} ${word}${shared ? "" : ` ${place(item)}`}${line(item, alike)}`;
  };
  const named = (opening: ResolvedOpening): string => {
    const word = openingWord(opening);
    const joined = opening.type === "WINDOW" ? undefined : rooms(opening);
    if (!joined) return `the ${word} in ${spaces.label(rootOf(opening.component))}`;
    const [a, b] = joined.map((name) => name === OUTSIDE ? OUTSIDE : rootOf(name)) as [string, string];
    if (a === OUTSIDE || b === OUTSIDE) return `the ${word} from ${spaces.label(a === OUTSIDE ? b : a)} to the outside`;
    return `the ${word} between ${spaces.label(a)} and ${spaces.label(b)}`;
  };
  const opening = (item: ResolvedOpening, beside?: ResolvedFurniture): string => {
    const name = named(item);
    const shared = beside !== undefined && rootOf(beside.room) === rootOf(item.component);
    return `${shared && name === `the ${openingWord(item)} in ${spaces.label(rootOf(item.component))}` ? `the ${openingWord(item)}` : name}${line(item, openings.some((other) => other !== item && other.location.line !== item.location.line && (other.storey ?? "") === (item.storey ?? "") && named(other) === name))}`;
  };
  return { piece, place, opening };
}
