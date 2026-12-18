// The camera's flyover round the house from Outside (PlanViewer3D.resetView's spin): once round in FLYOVER.orbit s,
// starting from where the camera is and coming back to it. On the way it sinks to a low pass behind the house and
// rises again, and it draws in closer as it passes each side, so the house is seen from changing heights and distances
// rather than from one ring. It sets off and every change of height and distance eases in, so nothing jumps.

/** The camera's place round the point it looks at: how far, how high (radians above level) and which way (radians). */
export interface Orbit {
  distance: number;
  elevation: number;
  azimuth: number;
}

export const FLYOVER = Object.freeze({
  /** Once round, s. */
  orbit: 40,
  /** How long it takes to get up to speed, s. */
  start: 3,
  /** The lowest it goes, behind the house: this share of its first height, and never under `floor` (radians). */
  low: 0.35,
  floor: (12 * Math.PI) / 180,
  /** How much nearer it comes beside the house, a share of its first distance. */
  near: 0.3
});

/** Where the flyover has the camera `seconds` after it sets off from `from`. */
export function flyoverAt(from: Orbit, seconds: number): Orbit {
  const t = Math.max(0, seconds);
  // Speeding up evenly over FLYOVER.start s, then turning at an even pace.
  const run = t < FLYOVER.start ? (t * t) / (2 * FLYOVER.start) : t - FLYOVER.start / 2;
  const turned = (2 * Math.PI * run) / FLYOVER.orbit;
  // Lowest half way round, nearest a quarter and three quarters round: both 0 where it starts, and level there.
  const sink = (1 - Math.cos(turned)) / 2;
  const draw = (1 - Math.cos(2 * turned)) / 2;
  const lowest = Math.max(FLYOVER.floor, from.elevation * FLYOVER.low);
  return {
    distance: from.distance * (1 - FLYOVER.near * draw),
    elevation: from.elevation - Math.max(0, from.elevation - lowest) * sink,
    azimuth: from.azimuth + turned
  };
}
