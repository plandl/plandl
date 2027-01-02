// node --test modules/core/test/geometry.test.mjs (after npm run build) — "@plandl/core/geometry", which the drawing
// packages are built on from another repository: a name listed here is never removed within a major version.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as geometry from "@plandl/core/geometry";

const NAMES = `
  BIDET BIDET_BOTTOM CAR_DOOR_SPAN CHAIR_SEAT_HEIGHT CURTAIN_DEPTH DEFAULT_STOREY_HEIGHT DOOR_LEAF_THICKNESS
  DOUBLE_BED_WIDTH EPSILON FENCE_POST_SPACING FIREBOX_BOTTOM FIREBOX_HEIGHT FOOT_BENCH_HEIGHT FURNITURE_CLEARANCES
  FURNITURE_HEIGHTS GABLE_HEAD_CLEARANCE GARAGE_DOOR_DRUM GARAGE_DOOR_HEIGHT GARAGE_DOOR_TILT_OUT GROUND_LEVEL HEARTH_DEPTH HEARTH_SIDE
  HEIGHT_DEFINITIONS HOOD_BOTTOM HOOKS_HEM HOOKS_LINE LOW_PARTITION MIN_FANLIGHT MIRROR_BOTTOM MIRROR_TALL_BOTTOM
  MIRROR_TALL_TOP NIGHTSTAND_DEPTH NIGHTSTAND_HEIGHT NIGHTSTAND_WIDTH OUTSIDE_WALL_HEIGHT PLANTER_BOX_HEIGHT
  POCKET_MIN_WALL POOL_STEP POOL_STEPS POOL_STEP_RISE POOL_WATER_DROP RAILING_HEIGHT RAMP_WALL ROOF_BUILD
  ROOF_OVERHANG SLAB_THICKNESS SLIDING_DOOR_REACH SQUAT_TOILET STAIR_DEPTH STAIR_RAILING_HEIGHT STOOL_SEAT_HEIGHT
  STOOL_SIZE TABLE_FLOWERS_HEIGHT TREE_FORMS TREE_TRUNK VANITY_DESK WALL_CABINET_BOTTOM WALL_HUNG anticlockwise
  area attachedParts atticProfile band bathGeometry benchTierLayout bidetFrame bidetGeometry clipConvex convexPieces
  apartmentCorridors corridorDoors cooktopGlass cooktopZones cornerBasin cornerFireplace cornerUnit cutEndsGeometry defaultPitch deskGeometry doorFrame doorLeafWidth edgeWithoutPartitions
  enclosedCourtyards facingBox flightRailings flightsAcross freeDepth furnitureHeight gableHead givenUp glassSpans
  groundBank groundCuts groundHoles groundOver groundPits isDiagonal islandStools joinedTerraces leftAtEnd
  lowCeilings lowestOver occupiedFloor offsetRings offsetRingsWithSources openCorners openEdges openingHeights
  openingHostWalls openingInward openingLeaves openingOutline openingReaches opensToCeiling outward partitionBox
  partitionSlats pottedPlantType railingOutlines railingSlats rampGround rampHeight rectangle ringGroups
  roofOutlines roofShape roofShapes runsOut shaftStacks showerGeometry signedArea sinkBowl slidingLeaves
  spaceContains spaceOutline spanAlong spiralGeometry stackedWith stairCut stairDrawing stairFloor stairFrame stairUnderside
  stepRailings straightSkeleton subtractConvex tableChairs tableFlowers tableGeometry takenCells terraceRoofs tidy
  treadsPerFlight treeType undersideAbove undersideAt vanityMirror voidRailings wallInStair wallPoints
  wallUnderFlight wayOntoStair wellWalls windowGlass
`.trim().split(/\s+/);

test("@plandl/core/geometry has every name it had, and a new one is added to this list", () => {
  assert.deepEqual(Object.keys(geometry).sort(), NAMES.toSorted());
});
