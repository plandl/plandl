// @plandl/core/geometry: the measurements and shapes a drawing of a plan needs beyond the stable API, for programs that draw
// plans, such as @plandl/svg and @plandl/3d, which are released on their own (github.com/plandl/plandl-render). Within a
// major version names are added here, never changed or removed: test/geometry.test.mjs holds the list.
export { attachedParts, occupiedFloor } from "./analyze.js";
export { groundBank, groundCuts, groundHoles, groundOver, groundPits, wellWalls } from "./basements.js";
export { bathGeometry } from "./bath.js";
export { enclosedCourtyards } from "./courtyards.js";
export { BIDET, CAR_DOOR_SPAN, CURTAIN_DEPTH, DEFAULT_STOREY_HEIGHT, DOOR_LEAF_THICKNESS, DOUBLE_BED_WIDTH, FENCE_POST_SPACING, FURNITURE_CLEARANCES, GARAGE_DOOR_DRUM, GARAGE_DOOR_HEIGHT, GARAGE_DOOR_TILT_OUT, HEARTH_DEPTH, HEARTH_SIDE, NIGHTSTAND_DEPTH, NIGHTSTAND_WIDTH, POCKET_MIN_WALL, POOL_STEP, POOL_STEPS, RAMP_WALL, ROOF_OVERHANG, SLIDING_DOOR_REACH, SQUAT_TOILET, STAIR_DEPTH, TREE_TRUNK, VANITY_DESK, WALL_HUNG, bidetFrame, bidetGeometry, doorFrame, doorLeafWidth, tableChairs, tableFlowers, vanityMirror } from "./defaults.js";
export { cornerFireplace } from "./fireplace.js";
export { MIN_FANLIGHT, glassSpans, spanAlong } from "./glazing.js";
export { isDiagonal, leftAtEnd, openingInward, spaceContains, spaceOutline } from "./half.js";
export { BIDET_BOTTOM, CHAIR_SEAT_HEIGHT, FIREBOX_BOTTOM, FIREBOX_HEIGHT, FOOT_BENCH_HEIGHT, FURNITURE_HEIGHTS, GROUND_LEVEL, HEIGHT_DEFINITIONS, HOOD_BOTTOM, HOOKS_HEM, HOOKS_LINE, MIRROR_BOTTOM, MIRROR_TALL_BOTTOM, MIRROR_TALL_TOP, NIGHTSTAND_HEIGHT, OUTSIDE_WALL_HEIGHT, PLANTER_BOX_HEIGHT, POOL_STEP_RISE, POOL_WATER_DROP, RAILING_HEIGHT, SLAB_THICKNESS, STAIR_RAILING_HEIGHT, TABLE_FLOWERS_HEIGHT, TREE_FORMS, WALL_CABINET_BOTTOM, benchTierLayout, furnitureHeight, openingHeights, pottedPlantType, treeType, windowGlass } from "./heights.js";
export { STOOL_SEAT_HEIGHT, STOOL_SIZE, islandStools } from "./island.js";
export { openingLeaves } from "./leaves.js";
export { flightRailings, openCorners, opensToCeiling, railingOutlines, stepRailings, voidRailings } from "./open-edges.js";
export { LOW_PARTITION, edgeWithoutPartitions, partitionBox, partitionSlats, runsOut } from "./partition.js";
export { openingOutline } from "./place.js";
export { EPSILON, anticlockwise, area, clipConvex, rectangle, signedArea, subtractConvex, tidy } from "./polygons.js";
export { rampGround, rampHeight } from "./ramps.js";
export { openingHostWalls, wallPoints } from "./resolve.js";
export { ROOF_BUILD, roofShape, roofShapes } from "./roof-shape.js";
export type { RoofOptions, RoofSettings, RoofShape } from "./roof-shape.js";
export { defaultPitch, joinedTerraces, ringGroups, roofOutlines, terraceRoofs } from "./roofs.js";
export type { RoofEdgeKind, TerraceRoofShape } from "./roofs.js";
export { band, convexPieces } from "./route.js";
export { shaftStacks } from "./shafts.js";
export { showerGeometry } from "./shower.js";
export type { LocalPoint } from "./shower.js";
export { offsetRings, offsetRingsWithSources, straightSkeleton } from "./skeleton.js";
export type { Point3 } from "./skeleton.js";
export { slidingLeaves } from "./sliding.js";
export { stackedWith, stairCut } from "./stacked-stairs.js";
export { freeDepth, givenUp, openingReaches, stairDrawing, stairFrame, stairUnderside, takenCells, treadsPerFlight, undersideAbove, undersideAt, wallInStair, wayOntoStair } from "./stairs.js";
export { outward, tableGeometry } from "./table.js";
export { railingSlats } from "./terrace-edges.js";
export { flightsAcross, lowCeilings, lowestOver, openEdges, stairFloor, wallUnderFlight } from "./under-stair.js";
export type { LowCeiling } from "./under-stair.js";
export { cooktopGlass, cooktopZones, facingBox, sinkBowl } from "./worktop.js";
export type { LocalBox } from "./worktop.js";
