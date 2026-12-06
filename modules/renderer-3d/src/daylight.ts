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
