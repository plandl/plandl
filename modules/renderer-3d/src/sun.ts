// The sun's position in the sky, by the NOAA Solar Calculator's equations (after Jean Meeus, Astronomical Algorithms):
// good to about a hundredth of a degree for years 1800-2100 away from the horizon, where refraction dominates.
// https://gml.noaa.gov/grad/solcalc/calcdetails.html

const RADIANS = Math.PI / 180;
const sin = (degrees: number): number => Math.sin(degrees * RADIANS);
const cos = (degrees: number): number => Math.cos(degrees * RADIANS);
const tan = (degrees: number): number => Math.tan(degrees * RADIANS);
const asin = (value: number): number => Math.asin(Math.max(-1, Math.min(1, value))) / RADIANS;
const acos = (value: number): number => Math.acos(Math.max(-1, Math.min(1, value))) / RADIANS;
const modulo = (value: number, divisor: number): number => ((value % divisor) + divisor) % divisor;

export interface SolarPosition {
  /** Degrees clockwise from true north: 90 east, 180 south, 270 west. */
  azimuth: number;
  /** Degrees above the horizon, with atmospheric refraction; negative when the sun is below it. */
  altitude: number;
  /** The sun's declination, degrees. */
  declination: number;
  /** Apparent minus mean solar time, minutes. */
  equationOfTime: number;
}

/**
 * The sun's position seen from a place at an instant. Latitude is positive north, longitude positive east, both in
 * degrees; the instant is a Date (UTC milliseconds).
 */
export function solarPosition(date: Date, latitude: number, longitude: number): SolarPosition {
  const julianDay = date.getTime() / 86400000 + 2440587.5;
  const t = (julianDay - 2451545) / 36525;
  const meanLongitude = modulo(280.46646 + t * (36000.76983 + t * 0.0003032), 360);
  const meanAnomaly = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const centre = sin(meanAnomaly) * (1.914602 - t * (0.004817 + 0.000014 * t))
    + sin(2 * meanAnomaly) * (0.019993 - 0.000101 * t)
    + sin(3 * meanAnomaly) * 0.000289;
  const omega = 125.04 - 1934.136 * t;
  const apparentLongitude = meanLongitude + centre - 0.00569 - 0.00478 * sin(omega);
  const meanObliquity = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const obliquity = meanObliquity + 0.00256 * cos(omega);
  const declination = asin(sin(obliquity) * sin(apparentLongitude));
  const y = tan(obliquity / 2) ** 2;
  const equationOfTime = 4 / RADIANS * (
    y * Math.sin(2 * meanLongitude * RADIANS)
    - 2 * eccentricity * Math.sin(meanAnomaly * RADIANS)
    + 4 * eccentricity * y * Math.sin(meanAnomaly * RADIANS) * Math.cos(2 * meanLongitude * RADIANS)
    - 0.5 * y * y * Math.sin(4 * meanLongitude * RADIANS)
    - 1.25 * eccentricity * eccentricity * Math.sin(2 * meanAnomaly * RADIANS)
  );
  const minutesUtc = modulo(date.getTime() / 60000, 1440);
  const trueSolarTime = modulo(minutesUtc + equationOfTime + 4 * longitude, 1440);
  const hourAngle = trueSolarTime / 4 < 0 ? trueSolarTime / 4 + 180 : trueSolarTime / 4 - 180;
  const zenith = acos(sin(latitude) * sin(declination) + cos(latitude) * cos(declination) * cos(hourAngle));
  const elevation = 90 - zenith;
  const denominator = cos(latitude) * sin(zenith);
  const fromNorth = Math.abs(denominator) < 1e-12 ? 0 : acos((sin(latitude) * cos(zenith) - sin(declination)) / denominator);
  const azimuth = hourAngle > 0 ? modulo(fromNorth + 180, 360) : modulo(540 - fromNorth, 360);
  return { azimuth, altitude: elevation + refraction(elevation), declination, equationOfTime };
}

/** NOAA's approximate atmospheric refraction near the horizon, degrees. */
function refraction(elevation: number): number {
  if (elevation > 85) return 0;
  const t = tan(elevation);
  const seconds = elevation > 5 ? 58.1 / t - 0.07 / t ** 3 + 0.000086 / t ** 5
    : elevation > -0.575 ? 1735 + elevation * (-518.2 + elevation * (103.4 + elevation * (-12.79 + elevation * 0.711)))
    : -20.772 / t;
  return seconds / 3600;
}

/** A place, and when to look at the sun from it. */
export interface SunSettings {
  latitude: number;
  longitude: number;
  /** The place's standard time, hours ahead of UTC (5.5 for India). Daylight saving is not applied. */
  utcOffset: number;
  /** 1 (1 January) to 365. */
  dayOfYear: number;
  /** Clock time in the place's standard time, minutes after midnight. */
  minutes: number;
  /** The year the day falls in; any non-leap year gives the same days. Default 2026. */
  year?: number;
}

/** The instant a SunSettings names. */
export function sunInstant(settings: SunSettings): Date {
  const start = Date.UTC(settings.year ?? 2026, 0, 1);
  return new Date(start + (settings.dayOfYear - 1) * 86400000 + (settings.minutes - settings.utcOffset * 60) * 60000);
}

export function sunPosition(settings: SunSettings): SolarPosition {
  return solarPosition(sunInstant(settings), settings.latitude, settings.longitude);
}

/**
 * When the sun is up on the settings' day, in minutes of the place's standard time: from sunrise to sunset, when the
 * sun's centre crosses the horizon (refraction included). The whole day (0 to 1440) under the midnight sun, and
 * undefined in the polar night. Found by sampling every 5 minutes and interpolating each crossing.
 */
export function daylight(settings: Omit<SunSettings, "minutes">): { sunrise: number; sunset: number } | undefined {
  const step = 5;
  const altitude = (minutes: number): number => sunPosition({ ...settings, minutes }).altitude;
  let sunrise: number | undefined;
  let sunset: number | undefined;
  let before = altitude(0);
  for (let minutes = step; minutes <= 1440; minutes += step) {
    const after = altitude(minutes);
    const crossing = minutes - step + (step * before) / (before - after);
    if (before <= 0 && after > 0 && sunrise === undefined) sunrise = crossing;
    if (before > 0 && after <= 0) sunset = crossing;
    before = after;
  }
  const upAtMidnight = altitude(0) > 0;
  if (sunrise === undefined && sunset === undefined) return upAtMidnight ? { sunrise: 0, sunset: 1440 } : undefined;
  return { sunrise: sunrise ?? 0, sunset: sunset !== undefined && sunset > (sunrise ?? 0) ? sunset : 1440 };
}

/** How far below the horizon the sun is in deep night, degrees: the end of nautical twilight, when the sky is dark. */
export const NIGHT_DEPTH = 12;
/** How long a played day stays in deep night at each end, minutes. */
const NIGHT_MARGIN = 15;

/**
 * The span a played day runs through, in minutes of the place's standard time: from deep night before sunrise to
 * deep night after sunset, so dawn and dusk play in full. It starts NIGHT_MARGIN minutes before the sun rises past
 * NIGHT_DEPTH below the horizon, and ends NIGHT_MARGIN minutes after it sinks below it again. Where it never sinks that
 * far, as in a northern summer, it runs from the darkest moment before sunrise to the darkest after sunset. Under the
 * midnight sun and in the polar night it is the whole day, 0 to 1440.
 */
export function nightToNight(settings: Omit<SunSettings, "minutes">): { start: number; end: number } {
  const light = daylight(settings);
  if (!light || (light.sunrise === 0 && light.sunset === 1440)) return { start: 0, end: 1440 };
  const step = 5;
  const altitude = (minutes: number): number => sunPosition({ ...settings, minutes }).altitude;
  // Before sunrise: back from sunrise to where the sun was NIGHT_DEPTH down, or else to its lowest.
  let start = 0;
  let lowest = Infinity;
  for (let minutes = Math.floor(light.sunrise / step) * step; minutes >= 0; minutes -= step) {
    const here = altitude(minutes);
    if (here <= -NIGHT_DEPTH) {
      start = Math.max(0, minutes - NIGHT_MARGIN);
      lowest = -Infinity;
      break;
    }
    if (here < lowest) {
      lowest = here;
      start = minutes;
    }
  }
  // After sunset: on from sunset the same way.
  let end = 1440;
  lowest = Infinity;
  for (let minutes = Math.ceil(light.sunset / step) * step; minutes <= 1440; minutes += step) {
    const here = altitude(minutes);
    if (here <= -NIGHT_DEPTH) {
      end = Math.min(1440, minutes + NIGHT_MARGIN);
      break;
    }
    if (here < lowest) {
      lowest = here;
      end = minutes;
    }
  }
  return { start, end };
}

/**
 * The direction toward the sun in plan coordinates (X right, Y up the drawing, Z up), as a unit vector. `north` is
 * where north points on the drawing, in degrees clockwise from the top: 0 when the top of the drawing faces north,
 * 90 when north is to the right.
 */
export function sunVector(position: { azimuth: number; altitude: number }, north: number): { x: number; y: number; z: number } {
  const bearing = (north + position.azimuth) * RADIANS;
  const flat = Math.cos(position.altitude * RADIANS);
  return { x: flat * Math.sin(bearing), y: flat * Math.cos(bearing), z: Math.sin(position.altitude * RADIANS) };
}

/** Brings an angle in degrees into 0 (inclusive) to 360 (exclusive). */
export function normalizeDegrees(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/**
 * North as a unit vector in plan coordinates (X right, Y up the drawing), for north `north` degrees clockwise from the
 * top of the drawing: 0 is straight up the drawing, 90 to the right.
 */
export function northVector(north: number): { x: number; y: number } {
  const angle = north * RADIANS;
  return { x: Math.sin(angle), y: Math.cos(angle) };
}

/**
 * The bearing of a step on screen, in degrees clockwise from straight up: `dx` to the right and `dy` up, in the same
 * units.
 */
export function screenBearing(dx: number, dy: number): number {
  return normalizeDegrees(Math.atan2(dx, dy) / RADIANS);
}

/**
 * Where a compass over the model points, in degrees clockwise from straight up, for north `north` degrees clockwise from
 * the top of the drawing and a camera whose own right is `right` in plan coordinates. The compass lies flat, as if seen
 * from above: up is the way the camera looks, and its tilt changes nothing. Foreshortened with the ground, the needle of a
 * low camera would lie almost level whatever north is, and could not be pulled up.
 */
export function northInView(north: number, right: { x: number; y: number }): number {
  return normalizeDegrees(north + 90 - screenBearing(right.x, right.y));
}

/** A city: its name, latitude and longitude (degrees, north and east positive) and standard UTC offset (hours). */
export interface City {
  name: string;
  latitude: number;
  longitude: number;
  utcOffset: number;
}

/** A small built-in list of cities across latitudes, west to east. */
export const CITIES: readonly City[] = [
  { name: "Honolulu", latitude: 21.307, longitude: -157.858, utcOffset: -10 },
  { name: "Los Angeles", latitude: 34.052, longitude: -118.244, utcOffset: -8 },
  { name: "Vancouver", latitude: 49.283, longitude: -123.121, utcOffset: -8 },
  { name: "Denver", latitude: 39.739, longitude: -104.99, utcOffset: -7 },
  { name: "Mexico City", latitude: 19.433, longitude: -99.133, utcOffset: -6 },
  { name: "Chicago", latitude: 41.878, longitude: -87.63, utcOffset: -6 },
  { name: "New York", latitude: 40.713, longitude: -74.006, utcOffset: -5 },
  { name: "São Paulo", latitude: -23.551, longitude: -46.633, utcOffset: -3 },
  { name: "Buenos Aires", latitude: -34.604, longitude: -58.382, utcOffset: -3 },
  { name: "Reykjavík", latitude: 64.147, longitude: -21.943, utcOffset: 0 },
  { name: "London", latitude: 51.507, longitude: -0.128, utcOffset: 0 },
  { name: "Lisbon", latitude: 38.722, longitude: -9.139, utcOffset: 0 },
  { name: "Madrid", latitude: 40.417, longitude: -3.704, utcOffset: 1 },
  { name: "Paris", latitude: 48.857, longitude: 2.352, utcOffset: 1 },
  { name: "Berlin", latitude: 52.52, longitude: 13.405, utcOffset: 1 },
  { name: "Rome", latitude: 41.903, longitude: 12.496, utcOffset: 1 },
  { name: "Lagos", latitude: 6.524, longitude: 3.379, utcOffset: 1 },
  { name: "Cape Town", latitude: -33.925, longitude: 18.424, utcOffset: 2 },
  { name: "Cairo", latitude: 30.044, longitude: 31.236, utcOffset: 2 },
  { name: "Helsinki", latitude: 60.17, longitude: 24.938, utcOffset: 2 },
  { name: "Istanbul", latitude: 41.008, longitude: 28.978, utcOffset: 3 },
  { name: "Moscow", latitude: 55.756, longitude: 37.617, utcOffset: 3 },
  { name: "Nairobi", latitude: -1.292, longitude: 36.822, utcOffset: 3 },
  { name: "Dubai", latitude: 25.205, longitude: 55.271, utcOffset: 4 },
  { name: "Tashkent", latitude: 41.3, longitude: 69.24, utcOffset: 5 },
  { name: "Almaty", latitude: 43.239, longitude: 76.889, utcOffset: 5 },
  { name: "Mumbai", latitude: 19.076, longitude: 72.878, utcOffset: 5.5 },
  { name: "Bangkok", latitude: 13.756, longitude: 100.502, utcOffset: 7 },
  { name: "Singapore", latitude: 1.352, longitude: 103.82, utcOffset: 8 },
  { name: "Beijing", latitude: 39.904, longitude: 116.407, utcOffset: 8 },
  { name: "Perth", latitude: -31.95, longitude: 115.861, utcOffset: 8 },
  { name: "Tokyo", latitude: 35.676, longitude: 139.65, utcOffset: 9 },
  { name: "Sydney", latitude: -33.869, longitude: 151.209, utcOffset: 10 },
  { name: "Auckland", latitude: -36.848, longitude: 174.763, utcOffset: 12 }
];
