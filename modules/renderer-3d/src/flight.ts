// The camera's flight from where you walk to another storey or house, chosen in Walk's menu while walking: up and over
// the roofs to another house, or a shorter rise or drop through the floors to another storey of the same one. Plain
// numbers in metres and radians, so it is tested without a browser; viewer.ts flies the camera along it.

/** Where the camera is and which way it looks: metres, Z up; heading anticlockwise from +X, pitch up from level. */
export interface FlightPose {
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
}

export interface WalkFlight {
  /** How long the flight takes, ms. */
  duration: number;
  /** Where the camera is a fraction `t` (0 to 1) of the way through the flight's time. */
  at(t: number): FlightPose;
}

/** The shortest and longest flight, ms, and how long each metre of the path adds. */
export const FLIGHT_SHORTEST = 1000;
export const FLIGHT_LONGEST = 2000;
const FLIGHT_PER_METRE = 15;
/** Over the roofs: how far above the highest roof the flight tops out, at least, and as a share of the way across. */
const CLEAR_ROOFS = 4;
const CLEAR_SHARE = 0.3;
/** Looking down at the house ahead, at most this far below level, radians: never quite straight down. */
const STEEPEST = 1.15;

/**
 * The flight from one walker's eyes to another's. With `over` (the top of the highest roof, metres), to another house:
 * it rises from the eyes straight up out through the roof, turning to look the way it goes, crosses above the roofs
 * looking down at the house ahead, and comes straight down into the room, levelling out to face the way the new walker
 * faces. The higher the further it goes. Without `over`, to another storey of the same house: up to the higher of the two
 * storeys, across, and down, turning from one walker's view to the other's on the way. Eased in and out; the longer the
 * path, the longer it takes, between FLIGHT_SHORTEST and FLIGHT_LONGEST.
 */
export function walkFlight(from: FlightPose, to: FlightPose, over?: { top: number }): WalkFlight {
  const across = Math.hypot(to.x - from.x, to.y - from.y);
  // The height of the path's middle control points. A cubic Bézier with them both at `cruise` tops out at
  // 3/4 cruise + 1/8 of each end's height.
  const cruise = over
    ? Math.max(from.z, to.z, (over.top + Math.max(CLEAR_ROOFS, across * CLEAR_SHARE) - (from.z + to.z) / 8) / 0.75)
    : Math.max(from.z, to.z);
  const heights = [from.z, cruise, cruise, to.z] as const;
  // Across in a straight line, eased: the plan position of a Bézier with its controls at the two ends, twice each.
  const point = (s: number): { x: number; y: number; z: number } => {
    const along = smoothstep(s);
    return { x: from.x + (to.x - from.x) * along, y: from.y + (to.y - from.y) * along, z: bezier(heights, s) };
  };
  const way = across > 1 ? Math.atan2(to.y - from.y, to.x - from.x) : to.heading;
  const look = (s: number, at: { x: number; y: number; z: number }): { heading: number; pitch: number } => {
    if (!over) return { heading: mixAngle(from.heading, to.heading, smoothstep(s)), pitch: mix(from.pitch, to.pitch, smoothstep(s)) };
    // Looking the way it flies, down at the new walker's eyes; from the walker's view, and at the end into theirs.
    const left = Math.hypot(to.x - at.x, to.y - at.y);
    const ahead = { heading: way, pitch: Math.max(-STEEPEST, Math.min(0, Math.atan2(to.z - at.z, left))) };
    const turned = ramp(s, 0, 0.4);
    const landed = ramp(s, 0.65, 1);
    const heading = mixAngle(mixAngle(from.heading, ahead.heading, turned), to.heading, landed);
    const pitch = mix(mix(from.pitch, ahead.pitch, turned), to.pitch, landed);
    return { heading, pitch };
  };
  const pose = (t: number): FlightPose => {
    const s = smoothstep(Math.max(0, Math.min(1, t)));
    if (s >= 1) return { ...to };
    const at = point(s);
    return { ...at, ...look(s, at) };
  };
  let length = 0;
  let last = point(0);
  for (let index = 1; index <= 32; index += 1) {
    const next = point(index / 32);
    length += Math.hypot(next.x - last.x, next.y - last.y, next.z - last.z);
    last = next;
  }
  const duration = Math.round(Math.max(FLIGHT_SHORTEST, Math.min(FLIGHT_LONGEST, 900 + FLIGHT_PER_METRE * length)));
  return { duration, at: pose };
}

/**
 * How far a new flight has taken over from the one it cut short, `t` (0 to 1) of the way through the handover: none
 * at first and all at the end, easing in and out so the camera keeps its speed and direction where the old flight
 * left off, and has the new flight's at the end.
 */
export function handover(t: number): number {
  return smoothstep(Math.max(0, Math.min(1, t)));
}

/** How long a flight cut short takes to hand over to the new one, ms. */
export const HANDOVER = 500;

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** 0 before `from`, 1 after `to`, and eased in and out between. */
function ramp(t: number, from: number, to: number): number {
  return smoothstep(Math.max(0, Math.min(1, (t - from) / (to - from))));
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** From one angle to another the shorter way round. */
function mixAngle(a: number, b: number, t: number): number {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
}

function bezier(values: readonly [number, number, number, number], t: number): number {
  const u = 1 - t;
  return u * u * u * values[0] + 3 * u * u * t * values[1] + 3 * u * t * t * values[2] + t * t * t * values[3];
}
