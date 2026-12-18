import assert from "node:assert/strict";
import test from "node:test";
import { DAY_RATE, OPENING_TIME, YEAR_RATE, yearPlayTime } from "../dist/sun-play.js";

const LONDON = { latitude: 51.51, longitude: -0.13, utcOffset: 0 };
const SYDNEY = { latitude: -33.87, longitude: 151.21, utcOffset: 10 };

test("the day and the year each play in 16 seconds, the year from 1 January to 31 December", () => {
  assert.equal(Math.round(1440 / DAY_RATE), 16000);
  assert.equal(Math.round(1 + YEAR_RATE * 16000), 365);
});

test("the year plays at the time chosen, where the sun is up then on some day", () => {
  assert.equal(yearPlayTime(LONDON, 9 * 60), 9 * 60);
  // Light only in summer, north and south of the equator.
  assert.equal(yearPlayTime(LONDON, 19 * 60), 19 * 60);
  assert.equal(yearPlayTime(SYDNEY, 18 * 60 + 30), 18 * 60 + 30);
});

test("at a time that is night all year, as after the day has played, the year plays at 14:00", () => {
  assert.equal(OPENING_TIME, 840);
  assert.equal(yearPlayTime(LONDON, 23 * 60), 840);
  assert.equal(yearPlayTime(LONDON, 1440 + 20), 840);
  assert.equal(yearPlayTime(SYDNEY, 2 * 60), 840);
});

test("a time the reader chose stays when the year plays, by night too", () => {
  // As set to see the Christmas lights glow at night: 23:00 is night all year in London, but the reader chose it.
  assert.equal(yearPlayTime(LONDON, 23 * 60, true), 23 * 60);
  assert.equal(yearPlayTime(LONDON, 17 * 60 + 30, true), 17 * 60 + 30);
  assert.equal(yearPlayTime(SYDNEY, 2 * 60, true), 2 * 60);
});
