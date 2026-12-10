import { CITIES, daylight, nightToNight, normalizeDegrees, seasonAt, sunPosition } from "@plandl/3d";
import { dragCompass } from "./compass-drag.js";
import type { SunView } from "./view-state.js";
import type { SolarPosition, SunSettings } from "@plandl/3d";
import { viewerStorage } from "./storage.js";

// The Sun panel under a plan, a timeline in one line: Play, the day, the time, and where the house stands and which way
// north points. The time is a scrubber whose light band runs from sunrise to sunset; Play sweeps it through the day in a
// few seconds, from deep night through dawn, the day and dusk to deep night again (nightToNight), so the light can be
// watched crossing the rooms and the sky and the house lights can be watched changing. The day, and the place and north, open small popovers
// from their chips: a day slider with the solstices and equinoxes, and a city from a short list (or latitude and
// longitude) with north as a slider, a number and a compass. The place is remembered across the site, under PLACE_KEY. North
// belongs to the house, so it is remembered for each plan, under NORTH_KEY followed by the plan's key (stage.ts passes
// it); a plan with none saved starts at 0. Both are read again each time the panel opens. The day and the time start
// again on each page. North is any whole degree: type it, slide it, or drag the compass here, on the drawing or over the
// 3D view (stage.ts calls setNorth). The drawing itself never turns.

const PLACE_KEY = "plandl-sun-place";
const NORTH_KEY = "plandl-sun-north:";
const CUSTOM = "custom";
/** 21 March. */
const EQUINOX = 80;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface Place {
  city: string;
  latitude: number;
  longitude: number;
  utcOffset: number;
}

function rememberedPlace(): Place {
  const fallback = CITIES.find((city) => city.name === "London")!;
  try {
    const saved = JSON.parse(viewerStorage().getItem(PLACE_KEY) ?? "null") as Partial<Place> | null;
    if (saved && Number.isFinite(saved.latitude) && Number.isFinite(saved.longitude) && Number.isFinite(saved.utcOffset)) {
      return { city: typeof saved.city === "string" ? saved.city : CUSTOM, latitude: saved.latitude!, longitude: saved.longitude!, utcOffset: saved.utcOffset! };
    }
  } catch {
    // Unreadable or unavailable storage: start from the default place.
  }
  return { city: fallback.name, latitude: fallback.latitude, longitude: fallback.longitude, utcOffset: fallback.utcOffset };
}

function rememberPlace(place: Place): void {
  try {
    viewerStorage().setItem(PLACE_KEY, JSON.stringify(place));
  } catch {
    // Storage can be unavailable; the panel still works for this page.
  }
}

/** The north saved for the plan with this key, or 0. */
export function rememberedNorth(key: string | undefined): number {
  if (!key) return 0;
  try {
    const saved = Number(viewerStorage().getItem(NORTH_KEY + key) ?? "0");
    return Number.isFinite(saved) ? Math.round(normalizeDegrees(saved)) % 360 : 0;
  } catch {
    return 0;
  }
}

/** Saves north for the plan with this key; 0, the default, is saved by removing the entry. */
export function rememberNorth(key: string | undefined, north: number): void {
  if (!key) return;
  try {
    if (north === 0) viewerStorage().removeItem(NORTH_KEY + key);
    else viewerStorage().setItem(NORTH_KEY + key, String(north));
  } catch {
    // Storage can be unavailable; north still applies on this page.
  }
}

export function formatDay(day: number): string {
  const date = new Date(Date.UTC(2026, 0, day));
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

export function formatTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function formatOffset(hours: number): string {
  const sign = hours < 0 ? "−" : "+";
  const whole = Math.floor(Math.abs(hours));
  const minutes = Math.round((Math.abs(hours) - whole) * 60);
  return `UTC${sign}${whole}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}`;
}

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export interface SunState {
  settings: SunSettings;
  /** Degrees clockwise from the top of the drawing. */
  north: number;
  position: SolarPosition;
}

function range(min: number, max: number, step: number, value: number): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "range";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  return input;
}

function number(value: number, step: number, min: number, max: number): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "number";
  input.step = String(step);
  input.min = String(min);
  input.max = String(max);
  input.value = String(value);
  return input;
}

function labelled(text: string, ...controls: Node[]): HTMLLabelElement {
  const label = document.createElement("label");
  const name = document.createElement("span");
  name.textContent = text;
  label.append(name, ...controls);
  return label;
}

/** A chip that opens a popover under the timeline: a <details>, so it works with the keyboard as it is. */
function popover(className: string, title: string): { details: HTMLDetailsElement; label: HTMLSpanElement; body: HTMLDivElement } {
  const details = document.createElement("details");
  details.className = `plandl-sun-pop ${className}`;
  const summary = document.createElement("summary");
  summary.className = "plandl-sun-chip";
  summary.title = title;
  const label = document.createElement("span");
  const caret = document.createElement("span");
  caret.className = "plandl-sun-caret";
  caret.setAttribute("aria-hidden", "true");
  caret.textContent = "▾";
  summary.append(label, caret);
  const body = document.createElement("div");
  body.className = "plandl-sun-popover";
  details.append(summary, body);
  return { details, label, body };
}

/** The solstices and equinoxes, as quick choices of day (2026). */
const SEASONS = [
  { day: 80, name: "March equinox" },
  { day: 172, name: "June solstice" },
  { day: 266, name: "September equinox" },
  { day: 355, name: "December solstice" }
];

/**
 * A day in the middle of each season, as quick choices: in the north January is winter, April spring, July summer and
 * October autumn; in the south the other way round. The button says which season it is where the house stands.
 */
const MID_SEASONS = [15, 110, 196, 288];

/** How fast Play sweeps the day, in minutes of the day for each millisecond: a whole day in 16 seconds, so 12 hours of
 * daylight take 8. */
const PLAY_RATE = 1440 / 16000;

export interface SunPanel {
  element: HTMLElement;
  state: () => SunState;
  /** Sets north (degrees clockwise from the top of the drawing, any value; kept to a whole 0–359), remembers it for the
   * plan and redraws. */
  setNorth: (degrees: number) => void;
  /** Reads the remembered place and the plan's north again, as the panel opens; the caller redraws. */
  restore: () => void;
  /**
   * Shows a place, day, time and north (from a link), without remembering the place or north: a city on the list when
   * the latitude and longitude are that city's, else those coordinates. Stops the day playing; redraws.
   */
  set: (view: SunView) => void;
}

/**
 * Builds the panel; `changed` is called with the new state whenever a control moves, and on every frame while the day
 * plays. `planKey` names the plan whose north is remembered (no key: north is not remembered).
 */
export function createSunPanel(changed: (state: SunState) => void, planKey?: string): SunPanel {
  const place = rememberedPlace();
  let north = rememberedNorth(planKey);
  // The panel opens on the March equinox at 14:00: the sun is high enough to light the floor through windows that face
  // it, in either hemisphere. (Today's date left many plans unlit in winter, when the sun is low.)
  let day = EQUINOX;
  let minutes = 14 * 60;
  let light: { sunrise: number; sunset: number } | undefined;
  /** What Play sweeps through, deep night to deep night. */
  let span = { start: 0, end: 1440 };
  let playing = 0;
  // Set when Pause stops the day, so that Play goes on from there; any other change of time starts the next play afresh.
  let paused = false;

  const element = document.createElement("div");
  element.className = "plandl-sun-panel";
  element.hidden = true;

  // Play / Pause.
  const play = document.createElement("button");
  play.type = "button";
  play.className = "plandl-sun-play";
  play.setAttribute("aria-pressed", "false");

  // The day: a chip, and a popover with a slider and the solstices and equinoxes.
  const dayPop = popover("plandl-sun-day", "Day of the year");
  const dayInput = range(1, 365, 1, day);
  dayInput.setAttribute("aria-label", "Day of the year");
  const dayOutput = document.createElement("output");
  const seasons = document.createElement("div");
  seasons.className = "plandl-sun-seasons";
  for (const season of SEASONS) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = formatDay(season.day);
    button.title = season.name;
    button.addEventListener("click", () => setDay(season.day));
    seasons.append(button);
  }
  // The season the day falls in where the house stands (season.ts), which the 3D view's garden shows, and a day in the
  // middle of each season.
  const seasonOutput = document.createElement("p");
  seasonOutput.className = "plandl-sun-season";
  const picks = document.createElement("div");
  picks.className = "plandl-sun-seasons plandl-sun-season-picks";
  const pickButtons = MID_SEASONS.map((value) => {
    const button = document.createElement("button");
    button.type = "button";
    button.addEventListener("click", () => setDay(value));
    picks.append(button);
    return { value, button };
  });
  dayPop.body.append(labelled("Day", dayInput, dayOutput), seasons, seasonOutput, picks);

  // The time: a scrubber whose light band runs from sunrise to sunset, and the clock with where the sun stands.
  const timeInput = range(0, 1435, 5, minutes);
  timeInput.className = "plandl-sun-time";
  timeInput.setAttribute("aria-label", "Time of day");
  const clock = document.createElement("output");
  clock.className = "plandl-sun-clock";
  const clockTime = document.createElement("span");
  const clockSun = document.createElement("span");
  clockSun.className = "plandl-sun-where";
  clock.append(clockTime, clockSun);

  // The place and north: a chip, and a popover with the city or latitude and longitude, and north.
  const placePop = popover("plandl-sun-place", "Where the house stands, and which way north points on the drawing");
  const city = document.createElement("select");
  city.append(...CITIES.map((entry) => new Option(entry.name, entry.name)), new Option("Custom latitude and longitude", CUSTOM));
  city.value = CITIES.some((entry) => entry.name === place.city) ? place.city : CUSTOM;
  const latitude = number(place.latitude, 0.01, -90, 90);
  const longitude = number(place.longitude, 0.01, -180, 180);
  latitude.className = longitude.className = "plandl-sun-coordinate";
  const northInput = range(0, 359, 1, north);
  northInput.setAttribute("aria-label", "North, degrees clockwise from the top of the drawing");
  const northNumber = number(north, 1, 0, 359);
  northNumber.className = "plandl-sun-degrees";
  northNumber.setAttribute("aria-label", "North in degrees");
  const degreeSign = document.createElement("span");
  degreeSign.textContent = "°";
  degreeSign.setAttribute("aria-hidden", "true");
  const arrow = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  arrow.setAttribute("viewBox", "-12 -12 24 24");
  arrow.setAttribute("class", "plandl-sun-north");
  arrow.setAttribute("aria-hidden", "true");
  arrow.innerHTML = '<circle r="11" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M0 -9 L4 4 L0 1.5 L-4 4 Z" fill="currentColor"/>';
  const coordinates = document.createElement("div");
  coordinates.className = "plandl-sun-coordinates";
  coordinates.append(labelled("Latitude", latitude), labelled("Longitude", longitude));
  const northLabel = labelled("North", northInput, northNumber, degreeSign, arrow);
  northLabel.className = "plandl-sun-north-row";
  northLabel.title = "Which way north points on the drawing, clockwise from the top: type it, slide it, or drag a compass";
  const zone = document.createElement("p");
  zone.className = "plandl-sun-zone";
  placePop.body.append(labelled("Place", city), coordinates, northLabel, zone);

  // The whole sentence, for screen readers and as the clock's title.
  const readout = document.createElement("p");
  readout.className = "plandl-sun-readout";
  readout.setAttribute("aria-live", "polite");

  element.append(play, dayPop.details, timeInput, clock, placePop.details, readout);

  const current = (): Place => {
    const chosen = CITIES.find((entry) => entry.name === city.value);
    if (chosen) return { city: chosen.name, latitude: chosen.latitude, longitude: chosen.longitude, utcOffset: chosen.utcOffset };
    const lon = Math.max(-180, Math.min(180, Number(longitude.value) || 0));
    // A place not on the list keeps the time of its meridian: an hour for every 15° of longitude.
    return { city: CUSTOM, latitude: Math.max(-90, Math.min(90, Number(latitude.value) || 0)), longitude: lon, utcOffset: Math.round(lon / 15) };
  };

  const state = (): SunState => {
    const where = current();
    const settings: SunSettings = { latitude: where.latitude, longitude: where.longitude, utcOffset: where.utcOffset, dayOfYear: day, minutes };
    return { settings, north, position: sunPosition(settings) };
  };

  /** Sunrise and sunset for the day and place, drawn as the scrubber's light band. */
  const findLight = (): void => {
    const where = current();
    const place = { latitude: where.latitude, longitude: where.longitude, utcOffset: where.utcOffset, dayOfYear: day };
    light = daylight(place);
    span = nightToNight(place);
    const percent = (value: number): string => `${((value / 1440) * 100).toFixed(2)}%`;
    timeInput.style.setProperty("--sunrise", percent(light?.sunrise ?? 720));
    timeInput.style.setProperty("--sunset", percent(light?.sunset ?? 720));
    play.title = !light
      ? "Play the day: the sun does not rise, only the twilight at noon"
      : light.sunrise === 0 && light.sunset === 1440
        ? "Play the day: the sun does not set"
        : `Play the day, from night at ${formatTime(Math.round(span.start) % 1440)} to night at ${formatTime(Math.round(span.end) % 1440)}; sunrise ${formatTime(Math.round(light.sunrise))}, sunset ${formatTime(Math.round(light.sunset) % 1440)}`;
  };

  const show = (): SunState => {
    const now = state();
    const where = current();
    const whole = Math.round(minutes);
    if (document.activeElement !== timeInput) timeInput.value = String(whole);
    dayInput.value = String(day);
    const season = seasonAt(day, where.latitude);
    dayOutput.textContent = formatDay(day);
    dayPop.label.textContent = `${formatDay(day)} · ${season.name}`;
    seasonOutput.textContent = `${season.name} in the garden of the 3D view, at ${Math.abs(where.latitude).toFixed(0)}° ${where.latitude < 0 ? "S" : "N"}${season.snow > 0.02 ? ", with snow" : ""}.`;
    for (const { value, button } of pickButtons) {
      const name = seasonAt(value, where.latitude).name;
      button.textContent = `${formatDay(value).replace(/^\d+ /, "")} · ${name}`;
      button.title = `${formatDay(value)}: ${name.toLowerCase()} here`;
      button.setAttribute("aria-pressed", String(value === day));
    }
    northInput.value = String(north);
    if (document.activeElement !== northNumber) northNumber.value = String(north);
    arrow.style.transform = `rotate(${north}deg)`;
    const name = where.city === CUSTOM ? `${where.latitude.toFixed(2)}°, ${where.longitude.toFixed(2)}°` : where.city;
    placePop.label.textContent = `${name} · N ${north}°`;
    zone.textContent = `Times are the place's standard time, ${formatOffset(where.utcOffset)}, without daylight saving.`;
    const { altitude, azimuth } = now.position;
    clockTime.textContent = formatTime(whole % 1440);
    clockSun.textContent = altitude <= 0 ? "night" : altitude < 0.5 ? (whole < 720 ? "sunrise" : "sunset") : `${Math.round(altitude)}° ${COMPASS[Math.round(azimuth / 45) % 8]}`;
    readout.textContent = altitude > 0
      ? `${formatTime(whole % 1440)}: sun ${Math.round(altitude)}° above the horizon, from the ${COMPASS[Math.round(azimuth / 45) % 8]} (${Math.round(azimuth)}°).`
      : `${formatTime(whole % 1440)}: the sun is below the horizon, so nothing is sunlit.`;
    clock.title = `${readout.textContent} ${formatOffset(where.utcOffset)}, no daylight saving.`;
    play.setAttribute("aria-pressed", String(playing !== 0));
    play.setAttribute("aria-label", playing ? "Pause" : "Play the day");
    play.textContent = playing ? "❚❚" : "▶";
    return now;
  };

  const update = (): void => changed(show());

  const stop = (): void => {
    if (!playing) return;
    cancelAnimationFrame(playing);
    playing = 0;
    show();
  };

  // Play sweeps the day from deep night to deep night, then stops there; after Pause it goes on from where it stopped.
  const start = (): void => {
    const { start: from, end } = span;
    if (!paused || minutes < from || minutes >= end - 1) minutes = from;
    paused = false;
    let last = performance.now();
    const frame = (now: number): void => {
      if (element.hidden) {
        playing = 0;
        show();
        return;
      }
      minutes = Math.min(end, minutes + (now - last) * PLAY_RATE);
      last = now;
      if (minutes >= end) {
        playing = 0;
        update();
        return;
      }
      playing = requestAnimationFrame(frame);
      update();
    };
    playing = requestAnimationFrame(frame);
    update();
  };

  const setDay = (value: number): void => {
    paused = false;
    day = Math.max(1, Math.min(365, Math.round(value)));
    findLight();
    update();
  };

  play.addEventListener("click", () => {
    if (!playing) return start();
    stop();
    paused = true;
  });
  dayInput.addEventListener("input", () => setDay(Number(dayInput.value)));
  timeInput.addEventListener("input", () => {
    stop();
    paused = false;
    minutes = Number(timeInput.value);
    update();
  });

  const placeChanged = (): void => {
    rememberPlace(current());
    findLight();
    update();
  };
  city.addEventListener("change", () => {
    const chosen = CITIES.find((entry) => entry.name === city.value);
    if (chosen) {
      latitude.value = String(chosen.latitude);
      longitude.value = String(chosen.longitude);
    }
    placeChanged();
  });
  for (const input of [latitude, longitude]) {
    input.addEventListener("input", () => {
      city.value = CUSTOM;
      placeChanged();
    });
  }
  const setNorth = (degrees: number): void => {
    const whole = Math.round(normalizeDegrees(degrees)) % 360;
    if (whole === north) return;
    north = whole;
    rememberNorth(planKey, north);
    update();
  };
  // Another plan's panel, or another tab, may have changed the place, or this plan's north, since the panel was built.
  const restore = (): void => {
    const saved = rememberedPlace();
    city.value = CITIES.some((entry) => entry.name === saved.city) ? saved.city : CUSTOM;
    latitude.value = String(saved.latitude);
    longitude.value = String(saved.longitude);
    north = rememberedNorth(planKey);
    findLight();
    show();
  };
  northInput.addEventListener("input", () => setNorth(Number(northInput.value)));
  northNumber.addEventListener("input", () => {
    if (northNumber.value.trim() !== "" && Number.isFinite(Number(northNumber.value))) setNorth(Number(northNumber.value));
  });
  // Typing 360 or -10 is fine: it becomes 0 or 350 once the box is left.
  northNumber.addEventListener("change", () => {
    northNumber.value = String(north);
  });
  dragCompass(arrow, () => arrow, setNorth);

  // One popover at a time; each closes on Escape and on a click outside it.
  const pops = [dayPop.details, placePop.details];
  for (const pop of pops) {
    pop.addEventListener("toggle", () => {
      if (pop.open) for (const other of pops) if (other !== pop) other.open = false;
    });
    pop.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !pop.open) return;
      pop.open = false;
      pop.querySelector<HTMLElement>("summary")?.focus();
    });
  }
  document.addEventListener("pointerdown", (event) => {
    for (const pop of pops) if (pop.open && event.target instanceof Node && !pop.contains(event.target)) pop.open = false;
  });

  const set = (view: SunView): void => {
    stop();
    paused = false;
    const chosen = CITIES.find((entry) => Math.abs(entry.latitude - view.latitude) < 1e-6 && Math.abs(entry.longitude - view.longitude) < 1e-6);
    city.value = chosen ? chosen.name : CUSTOM;
    latitude.value = String(Math.max(-90, Math.min(90, view.latitude)));
    longitude.value = String(Math.max(-180, Math.min(180, view.longitude)));
    day = Math.max(1, Math.min(365, Math.round(view.dayOfYear)));
    minutes = Math.max(0, Math.min(1435, view.minutes));
    north = Math.round(normalizeDegrees(view.north)) % 360;
    findLight();
    update();
  };

  findLight();
  show();
  return { element, state, setNorth, restore, set };
}
