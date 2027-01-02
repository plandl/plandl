// The JSON Schema of a plan, from the parameters the compiler takes, and a validator for the part of JSON Schema it
// uses, so check needs no schema library.

import { COMMANDS, PARTITION_NAMES, PLOT_COMMANDS, POTTED_PLANT_NAMES, RAILING_NAMES, commandParameters } from "../parser/parser.js";
import { RAILING_HEIGHT } from "../heights.js";
import { didYouMean } from "../names.js";
import { POTTED_PLANT_TYPES } from "../types.js";
import { SPEC_VERSION } from "../version.js";
import { BARE, isObject, NAMED, pointer, type JsonObject } from "./keys.js";

type SchemaNode = JsonObject;

/** What people call a cot and the bench at the foot of a bed, and how each is written. */
const COT_NAMES = new Set(["crib", "baby_cot", "baby_crib", "baby_bed", "cot_bed", "bassinet", "cradle", "bedside_cot", "bedside_crib"]);
const FOOT_BENCH_NAMES = new Set(["foot_bench", "bed_bench", "bed_end_bench", "end_of_bed_bench", "bedroom_bench", "bench"]);
function bedroomName(kind: string, holder: string, fields: readonly string[], held: readonly string[]): string {
  if (COT_NAMES.has(kind) && held.includes("cot")) return ' A baby\'s cot is written "cot":{"wall":"top","offset":0,"width":1250}.';
  if (!FOOT_BENCH_NAMES.has(kind)) return "";
  if (/^bed(:|$)/.test(holder) && fields.includes("foot_bench")) return ' The bench at the foot of a bed is written "foot_bench":true on the bed.';
  return held.includes("bed") ? ' The bench at the foot of a bed is part of the bed: write "foot_bench":true on it.' : "";
}

/** What people call a potted plant, a box of plants and a vase of flowers, and how each is written. */
const PLANT_NAMES = new Set(["houseplant", "house_plant", "potted_plant", "pot_plant", "indoor_plant", "plants", "plant_pot", "flower_pot", "flowerpot", "pot"]);
const PLANTER_NAMES = new Set(["planter_box", "plant_box", "flower_box", "window_box", "trough", "plant_divider", "raised_bed", "jardiniere"]);
const VASE_NAMES = new Set(["flowers", "vase", "flower_vase", "vase_of_flowers", "bouquet", "flower", "centerpiece", "centrepiece"]);
function plantName(kind: string, holder: string, fields: readonly string[], held: readonly string[]): string {
  const potted = (type?: string): string => `"plant":{"wall":"left","offset":100,"width":600${type ? `,"type":"${type}"` : ""}}`;
  if (VASE_NAMES.has(kind)) {
    if (fields.includes("flowers")) return ' A vase of flowers in the middle of a table is written "flowers":true on the table.';
    if (held.includes("plant")) return ` Flowers in a vase stand on a table: write "flowers":true on the table. A flowering plant in a pot is written ${potted("flowering")}, and a flower bed belongs in a terrace that is a garden or on the plot.`;
    if (kind === "flowers" || kind === "vase") return fields.includes("wall") ? ' A vase of flowers stands on a table only: write "flowers":true on a "table".' : "";
    return "";
  }
  if (/^plant(:|$)/.test(holder)) {
    if (kind === "depth" || kind === "diameter" || kind === "spread") return ' A plant is round: "width" is how far its leaves spread, and it takes no "depth".';
    if (kind === "clearance") return " A plant needs no clear floor round it.";
    if (kind === "height") return ' A plant\'s height follows its "type" and "width".';
  }
  // In the garden plants grow in the ground.
  if (/^plot(:|$)/.test(holder)) return kind === "plant" || PLANT_NAMES.has(kind) ? ' A potted plant stands in a building\'s plan, in a room or on a terrace. In the garden write a "bush:1", a "tree:1" or a bed of "flowers:1".' : "";
  if (!held.includes("plant")) return "";
  if (PLANT_NAMES.has(kind)) return ` A potted plant is written ${potted()}, "type" one of ${POTTED_PLANT_TYPES.map((type) => type.toLowerCase()).join(", ")}.`;
  if (PLANTER_NAMES.has(kind)) return ' A long box of plants is written "planter":{"wall":"left","offset":100,"width":900,"depth":300}.';
  const type = Object.hasOwn(POTTED_PLANT_NAMES, kind.toUpperCase()) ? POTTED_PLANT_NAMES[kind.toUpperCase()]!.toLowerCase() : undefined;
  return type ? ` A potted plant such as ${/^[aeiou]/.test(kind) ? "an" : "a"} ${kind.replaceAll("_", " ")} is written ${potted(type)}.` : "";
}

/** How a wall inside a room is written, by what people call it, and where it may not stand. */
function partitionName(kind: string, held: readonly string[]): string {
  const named = Object.hasOwn(PARTITION_NAMES, kind.toUpperCase()) ? PARTITION_NAMES[kind.toUpperCase()] : undefined;
  if (named === undefined && kind !== "partition") return "";
  const rest = named?.includes("GLASS") ? ',"type":"glass"' : named?.includes("SLATS") ? ',"type":"slats"' : named?.includes("HEIGHT") ? ',"height":1100' : "";
  const written = `"partition":{"wall":"top","offset":1000,"depth":900${rest}}`;
  if (held.includes("partition")) return ` A wall that stands inside a room without dividing it is written ${written}.`;
  return held.includes("bed") || held.includes("room") ? ` A partition stands in a room or on a terrace: write it in the "room:…" or "terrace:…", as ${written}.${held.includes("room") ? " A wall that divides the floor in two rooms is not written: give each room its lines of the grid." : ""}` : "";
}

// Kinds whose key takes no options. A plot's building does; a file's plan is keyed "^plan:[^:]+$".
const KEY_FIXED = new Set(["STOREY", "GROUP", "GRIDLINE", "PLOT"]);
/** kind:name, or with group:option pairs for what only some options have; a building, its storeys, groups and named lines are in every option. */
// A kind with a free name may also be keyed bare, "bed", where an object has one.
const keyPattern = (kind: string): string =>
  KEY_FIXED.has(kind) ? `^${kind.toLowerCase()}:[^:]+$` : BARE.has(kind.toLowerCase()) ? `^${kind.toLowerCase()}(:[^:]+(:[^:]+:[^:]+)*)?$` : `^${kind.toLowerCase()}:[^:]+(:[^:]+:[^:]+)*$`;

/** What grows in the ground, and what else people call a bush and flowers. */
const PLANTS = new Set(["TREE", "BUSH", "FLOWERS"]);
const GARDEN_PLANT_NAMES: Readonly<Record<string, string>> = { shrub: "bush", hedge: "bush", flower_bed: "flowers", flowerbed: "flowers", flower: "flowers", planting: "flowers" };
/** How a plant is written where one may not stand, or with a parameter it does not take. */
function gardenPlantName(key: string, at: string, held: readonly string[]): string {
  const kind = key.split(":")[0]!;
  const holder = /(?:^|\/)(tree|bush|flowers)(?::[^/]*)?$/.exec(at)?.[1];
  const inPlan = at.startsWith("/plan:");
  if (holder) {
    if (kind === "depth") return ` A ${holder} is round, "width" across${holder === "tree" ? ": the spread of its crown" : ""}. Leave "depth" out.`;
    if (kind === "at" && inPlan) return ` In a plan ${holder === "flowers" ? "flowers are" : `a ${holder} is`} placed from a wall, as furniture is: "wall":"left","offset":1000,"padding":800.`;
    return "";
  }
  if (PLANTS.has(kind.toUpperCase()) && inPlan) {
    return ` ${kind === "flowers" ? "Flowers grow" : `A ${kind} grows`} in planted ground: write ${kind === "flowers" ? "them" : "it"} in a terrace that is a garden, "terrace:Court":{"type":"garden",...,"${key}":{"wall":"left","offset":1000,"padding":800,"width":${kind === "bush" ? 1000 : 2000}}}, or on the plot, a "plot:Lot" at the top of the file beside the plan.${kind === "flowers" ? "" : ' In a room or on paving write a potted plant, "plant":{"wall":"left","offset":100,"width":600}.'}`;
  }
  const meant = GARDEN_PLANT_NAMES[kind];
  return meant && held.includes(meant) ? ` ${kind === "hedge" ? "A hedge is a row of bushes, each" : `A ${kind.replace("_", " ")} is`} written "${meant}".` : "";
}

/** What stands along a terrace's edge, and what else people call it. */
const EDGE_PARTS = new Set(["STEPS", "RAILING"]);
const STEPS_NAMES = new Set(["step", "outside_steps", "entrance_steps", "porch_steps", "garden_steps", "outdoor_steps", "treads", "stoop"]);
/** What the drafts of 1.0 wrote another way: a shower's "quadrant":"start", a pool's "size":[x,y]. */
function draftName(key: string, value: unknown, fields: readonly string[]): string {
  if (fields.includes("shape") && (fields.includes("corner") || fields.includes("entry")) && ["quadrant", "pentagon", "walk_in"].includes(key)) {
    const end = value === "end" ? "end" : "start";
    return ` Write "shape":"${key}",${key === "walk_in" ? `"entry":"${end}"` : `"corner":"${end}"`}.`;
  }
  if (key === "size" && fields.includes("width") && fields.includes("depth")) {
    const [width, depth] = Array.isArray(value) && value.length === 2 && value.every((length) => typeof length === "number") ? value : ["…", "…"];
    return ` Write "width":${width},"depth":${depth}.`;
  }
  return "";
}

/** What people call a building's main entrance, marked on its door. */
const ENTRANCE_NAMES = new Set(["main", "main_entrance", "main_door", "front", "front_door", "front_entrance", "is_entrance", "is_main", "is_main_entrance", "primary", "entry"]);
const entranceName = (kind: string, holder: string): string =>
  /^door(:|$)/.test(holder) && ENTRANCE_NAMES.has(kind) ? ' The main entrance is marked on its door: "entrance":true.' : "";

/** How a terrace's steps and railings are written, for another word or another place. */
function edgePartName(kind: string, holder: string, held: readonly string[]): string {
  const inTerrace = held.includes("railing");
  const railing = Object.hasOwn(RAILING_NAMES, kind.toUpperCase()) && !["wall", "open", "closed", "metal", "steel", "brick", "concrete"].includes(kind) ? RAILING_NAMES[kind.toUpperCase()] : ["guard", "guardrail", "guard_rail", "banister", "balustrades"].includes(kind) ? "OPEN" : undefined;
  // A wall on a terrace, by any of its names, is a partition; a low one along the edge is a railing.
  const partition = Object.hasOwn(PARTITION_NAMES, kind.toUpperCase()) ? PARTITION_NAMES[kind.toUpperCase()] : undefined;
  if (inTerrace && !railing && partition) {
    const type = partition.includes("GLASS") ? "glass" : partition.includes("SLATS") ? "slats" : undefined;
    return ` A wall on a terrace is written "partition":{"wall":"left","offset":0,"width":2000${type ? `,"type":"${type}"` : ""}} along its edge, or with "depth" out from the house. What stands ${RAILING_HEIGHT / 1000}m high along the edge is a "railing":{"type":"${type ?? "solid"}"}.`;
  }
  if (inTerrace && railing) return ` What stands along a terrace's edge is written "railing":{${railing === "OPEN" ? "" : `"type":"${railing.toLowerCase()}"`}}, with a "wall" for one side of it.`;
  if (STEPS_NAMES.has(kind) && inTerrace) return ' Steps down to the ground are written "steps":{"wall":"bottom"}.';
  if (/^(door|opening)(:|$)/.test(holder) && STEPS_NAMES.has(kind)) return ' Steps down to the ground outside a door are written "steps":2, the number of treads.';
  if (inTerrace || (kind !== "railing" && kind !== "steps")) return "";
  if (kind === "railing") return ' A railing stands along the edge of a terrace: write it in a "terrace:…". Round a stairwell or a void it comes by itself, where an "opening:…" leads onto it.';
  return ' Outside steps are a terrace\'s, "terrace:Porch":{...,"steps":{"wall":"bottom"}}, or a door\'s, "door:…":{...,"steps":2}. Steps between storeys are a "stair:…".';
}

/** Where the roof of what stands on a plot is written: a carport's in the carport, a building's in its plan. */
function plotRoofName(kind: string, value: unknown, at: string): string {
  if (kind !== "roof" || !/^\/plot:[^/]*$/.test(at)) return "";
  const { over, ...roof } = isObject(value) ? value : ({} as JsonObject);
  return ` A carport's roof is written in the carport: "carport:${typeof over === "string" ? over : "…"}":{...,"roof":${JSON.stringify(Object.keys(roof).length > 0 ? roof : { type: "hip" })}}. A building's is in its plan.`;
}

let cached: SchemaNode | undefined;

/** A JSON Schema (draft 2020-12) for plans. */
export function planSchema(): SchemaNode {
  if (cached) return structuredClone(cached);
  const definitions: Record<string, SchemaNode> = { value: { anyOf: [{ type: "string" }, { type: "number" }, { type: "boolean" }, { type: "array" }] } };
  const value = { $ref: "#/$defs/value" };
  const objectFor = (kind: string, plot: boolean, children: Record<string, SchemaNode> = {}, omit: readonly string[] = [], extra: Record<string, SchemaNode> = {}): SchemaNode => {
    const fields = (commandParameters(kind, plot)?.explicit ?? []).filter((field) => field !== "OPTION" && field !== "GROUP");
    const properties: Record<string, SchemaNode> = { note: { type: "string" }, inferred: { type: "object", description: "What plandl infer computed; check compares it", patternProperties: { "^": value } }, ...extra };
    for (const field of fields) if (!(field === "NAME" && NAMED.has(kind)) && !omit.includes(field) && !(field.toLowerCase() in properties)) properties[field.toLowerCase()] = value;
    return { type: "object", properties, patternProperties: children, additionalProperties: false };
  };
  const ref = (name: string): SchemaNode => ({ $ref: `#/$defs/${name}` });
  // A pool stands on the plot, never in a building's plan.
  const furniture = COMMANDS.filter((command) => commandParameters(command)?.explicit.includes("WALL") && command !== "POOL");
  // In a space, its wall is a side; elsewhere (on a stair's wall on the storey it rises to) a wall by its space's name.
  const inSpaces = furniture.filter((kind) => !EDGE_PARTS.has(kind));
  const onWall = Object.fromEntries(inSpaces.map((kind) => [keyPattern(kind), ref(`wall-${kind.toLowerCase()}`)]));
  // Steps and railings stand along a terrace's edge, so only in a terrace.
  const onEdge = Object.fromEntries([...EDGE_PARTS].map((kind) => [keyPattern(kind), ref(`edge-${kind.toLowerCase()}`)]));
  for (const kind of EDGE_PARTS) definitions[`edge-${kind.toLowerCase()}`] = objectFor(kind, false, {}, [], { wall: { enum: ["top", "bottom", "left", "right"] } });
  // A partition stands in a room or on a terrace, and nowhere else.
  const { [keyPattern("PARTITION")]: partition, ...onOtherWall } = onWall;
  // Plants grow in a garden terrace, so only in a space.
  const named = inSpaces.filter((kind) => !PLANTS.has(kind) && kind !== "PARTITION");
  const onNamedWall = Object.fromEntries(named.map((kind) => [keyPattern(kind), ref(`named-wall-${kind.toLowerCase()}`)]));
  for (const kind of inSpaces) {
    definitions[`wall-${kind.toLowerCase()}`] = objectFor(kind, false, {}, ["BETWEEN", "SIDE"], { wall: { enum: ["top", "bottom", "left", "right", "diagonal"] } });
    if (named.includes(kind)) definitions[`named-wall-${kind.toLowerCase()}`] = objectFor(kind, false, {}, [], { wall: { type: "string", pattern: "\\.(top|bottom|left|right|diagonal)$" } });
  }
  const parts: Record<string, SchemaNode> = {};
  for (const kind of ["ROOM", "TERRACE", "STAIR", "VOID"]) {
    definitions[kind.toLowerCase()] = objectFor(kind, false, kind === "ROOM" ? { ...onOtherWall, [keyPattern("PARTITION")]: partition! } : kind === "TERRACE" ? { ...onOtherWall, [keyPattern("PARTITION")]: partition!, ...onEdge } : onOtherWall);
    parts[keyPattern(kind)] = ref(kind.toLowerCase());
  }
  for (const kind of ["DOOR", "OPENING", "COLUMN", "ROOF", "BEARING", "GRIDLINE", "GROUP"]) {
    definitions[kind.toLowerCase()] = objectFor(kind, false);
    parts[keyPattern(kind)] = ref(kind.toLowerCase());
  }
  Object.assign(parts, onNamedWall);
  const apartmentObject = objectFor("APARTMENT", false, {}, [], { level: { type: "integer", description: "How many storeys above the street the apartment is, 0 the one at the street; only the view from its windows follows it" } });
  apartmentObject.description = "The plan is an apartment, one home in a building of many; new in PlanDL 1.1";
  definitions.storey = objectFor("STOREY", false, parts, ["BASEMENT"], { level: { type: "integer", description: "0 the storey at ground level, 1 the one above it, -1 a basement" } });
  definitions.storey.required = ["level"];
  definitions.plan = { ...objectFor("GRID", false, { ...parts, [keyPattern("STOREY")]: ref("storey") }), properties: { note: { type: "string" }, apartment: apartmentObject, grid: objectFor("GRID", false), default: objectFor("DEFAULT", false) } };
  const plotParts: Record<string, SchemaNode> = { [keyPattern("BUILDING")]: ref("plot-building") };
  for (const kind of PLOT_COMMANDS.filter((command) => command !== "PLOT" && command !== "BUILDING")) {
    // A carport holds its roof; the carport is what it is over.
    definitions[`plot-${kind.toLowerCase()}`] = objectFor(kind, true, kind === "CARPORT" ? { [keyPattern("ROOF")]: ref("carport-roof") } : {});
    plotParts[keyPattern(kind)] = ref(`plot-${kind.toLowerCase()}`);
  }
  definitions["carport-roof"] = objectFor("ROOF", true, {}, ["OVER"]);
  definitions["plot-building"] = objectFor("BUILDING", true, {}, ["HASH", "PLAN"], {
    plan: { type: "string", description: "The plan it is built to: a plan of this file, by its name" },
    hash: { type: "string", description: "The plan it is built to: a plan from the store, by its hash" }
  });
  definitions.plot = objectFor("PLOT", true, plotParts);
  // "fence" is the plot's fence as a word, "solid", or its one "fence:…" as an object.
  delete plotParts[keyPattern("FENCE")];
  plotParts["^fence:[^:]+(:[^:]+:[^:]+)*$"] = ref("plot-fence");
  definitions.plot.properties.fence = { anyOf: [value, ref("plot-fence")] };
  cached = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: `https://plandl.org/schema/plan-${SPEC_VERSION}.json`,
    title: `PlanDL ${SPEC_VERSION} plan`,
    type: "object",
    properties: { version: { type: "string" }, note: { type: "string" } },
    patternProperties: { [keyPattern("PLOT")]: ref("plot"), ["^plan:[^:]+$"]: ref("plan") },
    additionalProperties: false,
    $defs: definitions
  };
  return structuredClone(cached);
}

/**
 * A plan's errors by the schema: the subset of JSON Schema planSchema uses (type, properties, patternProperties,
 * additionalProperties, $ref, anyOf, enum, pattern; jsonRules says what a storey without its required level needs). Each is a JSON Pointer and what is wrong there.
 */
export function validatePlan(json: unknown, root: SchemaNode = planSchema()): Array<{ pointer: string; message: string }> {
  const errors: Array<{ pointer: string; message: string }> = [];
  const defs = root.$defs as Record<string, SchemaNode>;
  const resolveRef = (node: SchemaNode): SchemaNode => (typeof node.$ref === "string" ? defs[node.$ref.replace("#/$defs/", "")]! : node);
  const typeOf = (value: unknown): string => (Array.isArray(value) ? "array" : value === null ? "null" : typeof value);
  const visit = (value: unknown, given: SchemaNode, at: string): void => {
    const node = resolveRef(given);
    if (Array.isArray(node.anyOf)) {
      // An object is wrong as the object it may be.
      const object = isObject(value) ? (node.anyOf as SchemaNode[]).find((option) => resolveRef(option).type === "object") : undefined;
      if (object) return visit(value, object, at);
      const fits = (node.anyOf as SchemaNode[]).some((option) => {
        const before = errors.length;
        visit(value, option, at);
        const ok = errors.length === before;
        errors.length = before;
        return ok;
      });
      if (!fits) errors.push({ pointer: at, message: `${JSON.stringify(value)} is no string, number, true or false or list.` });
      return;
    }
    if (Array.isArray(node.enum) && !node.enum.includes(value)) errors.push({ pointer: at, message: `${JSON.stringify(value)} is not one of ${node.enum.join(", ")}.` });
    if (typeof node.pattern === "string" && typeof value === "string" && !new RegExp(node.pattern).test(value)) errors.push({ pointer: at, message: `${JSON.stringify(value)} is no wall: write a side of a space by its name, such as "Stair.right".` });
    if (node.type === "integer" && Number.isInteger(value)) return;
    if (typeof node.type === "string" && typeOf(value) !== node.type) {
      errors.push({ pointer: at, message: `is ${typeOf(value) === "array" ? "a list" : `a ${typeOf(value)}`}, not ${node.type === "object" ? "an object" : node.type === "integer" ? "a whole number" : `a ${node.type}`}.${value === true && /\/flowers$/.test(at) ? ' For a vase of flowers write "flowers":true on the table it stands on.' : ""}` });
      return;
    }
    if (node.type !== "object" || !isObject(value)) return;
    for (const [key, child] of Object.entries(value)) {
      const here = `${at}${pointer(key)}`;
      const properties = (node.properties ?? {}) as Record<string, SchemaNode>;
      if (properties[key]) {
        visit(child, properties[key], here);
        continue;
      }
      const pattern = Object.entries((node.patternProperties ?? {}) as Record<string, SchemaNode>).find(([source]) => new RegExp(source).test(key));
      if (pattern) visit(child, pattern[1], here);
      else if (node.additionalProperties === false) {
        const fields = Object.keys(properties);
        // The kinds it holds, by their word: a pattern, ^bed(:...)?$, is no use to whoever wrote the plan.
        const held = Object.keys((node.patternProperties ?? {}) as object).map((source) => ({ kind: /^\^([a-z_]+)/.exec(source)![1]!, named: /^\^[a-z_]+:/.test(source) }));
        const kind = key.split(":")[0]!;
        const named = held.some((one) => one.named && one.kind === key)
          ? ` A ${key} is always named, as "${key}:${NAMED.has(key.toUpperCase()) ? "Main" : "1"}".`
          : key === "north" ? ' North is the land\'s: write it on the plot, "plot:Lot":{"north":30}. A plan has none of its own; it turns with the building built to it.' : "";
        const takes = [fields.join(", "), held.length > 0 ? `the kinds ${held.map((one) => one.kind).join(", ")}` : ""].filter(Boolean).join(", and ");
        const place = (PLOT_COMMANDS as readonly string[]).includes(kind.toUpperCase()) && at.startsWith("/plan:") ? kind === "plot" ? ' A plot stands at the top of the file, beside the plan, and the plan is built on it with a "building:…".' : ' It belongs on the plot, a "plot:Lot" at the top of the file beside the plan.' : "";
        errors.push({ pointer: here, message: `${key} is not allowed here.${named || draftName(key, child, fields) || entranceName(kind, at.split("/").at(-1)!) || edgePartName(kind, at.split("/").at(-1)!, held.map((one) => one.kind)) || partitionName(kind, held.map((one) => one.kind)) || bedroomName(kind, at.split("/").at(-1)!, fields, held.map((one) => one.kind)) || plantName(kind, at.split("/").at(-1)!, fields, held.map((one) => one.kind)) || gardenPlantName(key, at, held.map((one) => one.kind)) || plotRoofName(kind, child, at) || place || didYouMean(kind, [...fields, ...held.map((one) => one.kind)])} ${at || "The file"} takes ${takes}.` });
      }
    }
  };
  visit(json, root, "");
  return errors;
}
