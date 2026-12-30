// @plandl/core: the PlanDL language. Read a plan's JSON (parsePlan), check and resolve it into rooms, walls, doors,
// windows and furniture with their geometry (resolvePlan, or resolveSource for both), summarize it, turn or mirror its
// text (orientSource), and format sizes in metric or U.S. units. Everything here is stable within a minor version.
// The language's text is in "@plandl/core/spec", the syntax highlighter in "@plandl/core/highlight", what drawing a plan
// needs in "@plandl/core/geometry", and the rest of the compiler, for the plandl command, in "@plandl/core/internal".

// The model: the parsed document, the resolved plan and its parts, diagnostics, and the language's vocabulary.
export type * from "./types.js";
export {
  BATH_SHAPES,
  BIDET_TYPES,
  BUSH_TYPES,
  DOOR_TYPES,
  FENCE_TYPES,
  FURNITURE_TYPES,
  HALF_CORNERS,
  OUTSIDE,
  PARTITION_TYPES,
  POTTED_PLANT_TYPES,
  ROOF_TYPES,
  ROOM_TYPES,
  SHOWER_SHAPES,
  TABLE_SHAPES,
  TABLE_TYPES,
  DESK_SHAPES,
  DESK_TYPES,
  TERRACE_TYPES,
  TOILET_TYPES,
  TREE_TYPES
} from "./types.js";

// Reading, checking and resolving a plan's JSON.
export { applyPatch, inferPlan, orientPlan, parsePlan } from "./json/plan.js";
export { resolvePlan } from "./resolve.js";
export type { PlacedPlanResult, ResolveOptions } from "./compose.js";
export { placementOptions, resolveSource } from "./parser/compose.js";
export type { FoundPlan, PlanFinder } from "./parser/compose.js";
// Writing and changing a plan's JSON: its layout, JSON Merge Patch and what a patch changed, its schema.
export { changesOf, formatPlan, mergePatch } from "./json/format.js";
export type { PlanChange } from "./json/format.js";
export { planSchema, validatePlan } from "./json/schema.js";
export { readJson } from "./json/read.js";
export type { ReadJson } from "./json/read.js";
export { positionOf } from "./json/locate.js";
export { orientDiagnostic } from "./place.js";
export { WARNING_CODES, coverageOf, summarizePlan } from "./analyze.js";
export type { CoverageEntry, PlacementSummary, PlanSummary, RoomSummary } from "./analyze.js";
export { allSpaces, groundStorey, storeyNames, storeyPlan } from "./storeys.js";
// Grid lines as a plan writes them: GRID's index or a GRIDLINE's NAME, and the resolved grid's index of either.
export { findLine, lineLabel, lineNames, ownLines, rangeLabel } from "./gridlines.js";

// Options: the alternatives a plan offers (OPTION= and GROUP= on its lines, GROUP lines), and the selections that pick them.
export { applySelection, defaultSelection, normalizeSelection, optionSetup, pickOption } from "./options.js";
export type { OptionSetup } from "./options.js";

// Reports, as plandl check prints them.
export { countAdvice, countIssues, countWarnings, coverageReport, diagnosticsByLine, diagnosticsInOrder, formatDiagnostic, issuesOf, numberWarnings, roomTable } from "./report.js";
export type { NumberedWarning, RoomTableOptions } from "./report.js";

// Plan ids: the base58 SHA-256 a PLAN line's HASH= names a plan by, and plandl.com stores it under.
export { decodeBase58, encodeBase58, isPlanId, planId } from "./plan-id.js";

// Sizes.
export * from "./units.js";
export { FURNITURE_DEFAULT_WIDTHS, FURNITURE_DEPTHS, FURNITURE_TYPICAL_WIDTHS } from "./defaults.js";

// The language's version, and writing values the way PlanDL reads them.
export * from "./version.js";
export { formatString, isBareWord } from "./names.js";
