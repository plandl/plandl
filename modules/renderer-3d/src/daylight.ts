// The colour and strength of sunlight by the sun's altitude, for the 3D view. Pure functions of the altitude, so the
// light is the same for the same place, day and time.

/** A colour as red, green and blue from 0 to 1, in sRGB. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/**
 * The colour temperature of direct sunlight, in kelvin, with the sun `altitude` degrees above the horizon: about
 * 1900K, orange-red, at the horizon, golden near 5°, and close to daylight white (about 6000K) from 40° up, as the
 * light crosses less air.
 */
export function sunTemperature(altitude: number): number {
  const a = Math.max(0, altitude);
  return 1900 + 4300 * (1 - Math.exp(-a / 12));
}

/**
 * The colour of black-body light at `kelvin`, scaled so its brightest channel is 1 (Tanner Helland's fit to the
 * CIE 1964 colour-matching data, good from 1000K to 40000K).
 */
export function kelvinColour(kelvin: number): Rgb {
  const t = Math.min(40000, Math.max(1000, kelvin)) / 100;
  const clamp = (value: number): number => Math.min(255, Math.max(0, value));
  const r = t <= 66 ? 255 : clamp(329.698727446 * Math.pow(t - 60, -0.1332047592));
  const g = t <= 66 ? clamp(99.4708025861 * Math.log(t) - 161.1195681661) : clamp(288.1221695283 * Math.pow(t - 60, -0.0755148492));
  const b = t >= 66 ? 255 : t <= 19 ? 0 : clamp(138.5177312231 * Math.log(t - 10) - 305.0447927307);
  const top = Math.max(r, g, b);
  return { r: r / top, g: g / top, b: b / top };
}

/** The colour of direct sunlight with the sun `altitude` degrees up. */
export function sunColour(altitude: number): Rgb {
  return kelvinColour(sunTemperature(altitude));
}

/**
 * How strong direct sunlight is with the sun `altitude` degrees up, as a share of its strength overhead: the air mass
 * the light crosses (Kasten and Young, 1989) and Meinel's attenuation through it, 0.7 to the power of the air mass to
 * the 0.678. Zero at and below the horizon.
 */
export function sunStrength(altitude: number): number {
  if (altitude <= 0) return 0;
  return Math.min(1, transmitted(altitude) / transmitted(90));
}

/** The share of sunlight through the air with the sun `altitude` degrees up. */
function transmitted(altitude: number): number {
  const airMass = 1 / (Math.sin((altitude * Math.PI) / 180) + 0.50572 * Math.pow(altitude + 6.07995, -1.6364));
  return Math.pow(0.7, Math.pow(airMass, 0.678));
}

/** The light from the sky with the sun at some altitude: the background, the hemisphere light, and the environment. */
export interface SkyLight {
  /** The sky behind the model. */
  background: string;
  /** The hemisphere light's colour from above and from the ground, and its intensity. */
  sky: string;
  ground: string;
  hemisphere: number;
  /** The soft environment light's intensity. */
  environment: number;
}

/**
 * The sky at a few altitudes of the sun, high to low. Day down to 25°; golden and warmer to the horizon; civil
 * twilight to -6°, the sky going from sunset pink to blue; nautical twilight to -12°, then night with a little cool,
 * moonlit light, enough to make out the house.
 */
const SKY: ReadonlyArray<readonly [number, SkyLight]> = [
  [90, { background: "#dbe8f4", sky: "#eef4fb", ground: "#a39a88", hemisphere: 0.45, environment: 0.35 }],
  [25, { background: "#dbe8f4", sky: "#eef4fb", ground: "#a39a88", hemisphere: 0.45, environment: 0.35 }],
  [8, { background: "#e9dcc8", sky: "#f3e6d4", ground: "#a39a88", hemisphere: 0.4, environment: 0.3 }],
  [2, { background: "#efc49e", sky: "#f2d0b0", ground: "#998e80", hemisphere: 0.32, environment: 0.23 }],
  [0, { background: "#d99c80", sky: "#dba892", ground: "#887e74", hemisphere: 0.25, environment: 0.17 }],
  [-3, { background: "#7b6e8f", sky: "#9a94b8", ground: "#5c5860", hemisphere: 0.15, environment: 0.09 }],
  [-6, { background: "#33456a", sky: "#7088c4", ground: "#353a4a", hemisphere: 0.11, environment: 0.04 }],
  [-12, { background: "#101a2d", sky: "#6a84c8", ground: "#262c3c", hemisphere: 0.09, environment: 0.015 }],
  [-90, { background: "#101a2d", sky: "#6a84c8", ground: "#262c3c", hemisphere: 0.09, environment: 0.015 }]
];

function mix(a: string, b: string, t: number): string {
  const channel = (hex: string, k: number): number => parseInt(hex.slice(1 + 2 * k, 3 + 2 * k), 16);
  return `#${[0, 1, 2].map((k) => Math.round(channel(a, k) + (channel(b, k) - channel(a, k)) * t).toString(16).padStart(2, "0")).join("")}`;
}

/** The sky's light with the sun `altitude` degrees up (negative below the horizon), between the altitudes in SKY. */
export function skyLight(altitude: number): SkyLight {
  const a = Math.max(-90, Math.min(90, altitude));
  for (let k = 0; k < SKY.length - 1; k += 1) {
    const [high, upper] = SKY[k]!;
    const [low, lower] = SKY[k + 1]!;
    if (a > high || a < low) continue;
    const t = high === low ? 0 : (high - a) / (high - low);
    return {
      background: mix(upper.background, lower.background, t),
      sky: mix(upper.sky, lower.sky, t),
      ground: mix(upper.ground, lower.ground, t),
      hemisphere: upper.hemisphere + (lower.hemisphere - upper.hemisphere) * t,
      environment: upper.environment + (lower.environment - upper.environment) * t
    };
  }
  return SKY[SKY.length - 1]![1];
}

/**
 * How far the lights are on in the house, from 0 by day to 1 at night: they come on as the sun nears the horizon and
 * are fully on by the end of civil twilight, -6°. A smooth step, so the change is gradual.
 */
export function lampsOn(altitude: number): number {
  const t = Math.min(1, Math.max(0, (3 - altitude) / 9));
  return t * t * (3 - 2 * t);
}

/** The colour of the lamps in the house: warm white, 2700K. */
export const LAMP_TEMPERATURE = 2700;
