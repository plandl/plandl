import { sunPosition } from "@plandl/3d";

// What the Sun strip's Play runs through (sun-panel.ts): the day with the time pressed, the year with the date pressed.
// Free of the DOM, so that it can be tested (modules/viewer/test/sun-play.test.mjs).

/** Either takes this long, ms: so twelve hours of daylight take 8 seconds, and a season about 4. */
const PLAY_MS = 16000;
/** Minutes of the day, and days of the year, for each millisecond. */
export const DAY_RATE = 1440 / PLAY_MS;
export const YEAR_RATE = 364 / PLAY_MS;

/** The time the strip opens at: the sun is high enough to light the floor through windows that face it. */
export const OPENING_TIME = 14 * 60;
const SOLSTICES = [172, 355];

/**
 * The time of day at which to play the year: the one chosen, or the opening time where the sun is down then all year, as
 * it is after the day has played to its night, since the whole year would pass in the dark.
 */
export function yearPlayTime(place: { latitude: number; longitude: number; utcOffset: number }, minutes: number): number {
  const time = minutes % 1440;
  return SOLSTICES.some((dayOfYear) => sunPosition({ ...place, dayOfYear, minutes: time }).altitude > 0) ? time : OPENING_TIME;
}
