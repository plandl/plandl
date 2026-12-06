import { CITIES, normalizeDegrees, sunPosition } from "@plandl/renderer-3d";
import { dragCompass } from "./compass-drag.js";
import type { SolarPosition, SunSettings } from "@plandl/renderer-3d";

// The Sun panel under a plan: where the house stands (a city from a short list, or latitude and longitude), which way
// north points on the drawing, and the day and time. The place is remembered across the site, under PLACE_KEY. North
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
    const saved = JSON.parse(localStorage.getItem(PLACE_KEY) ?? "null") as Partial<Place> | null;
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
    localStorage.setItem(PLACE_KEY, JSON.stringify(place));
  } catch {
    // Storage can be unavailable; the panel still works for this page.
  }
}

/** The north saved for the plan with this key, or 0. */
export function rememberedNorth(key: string | undefined): number {
  if (!key) return 0;
  try {
    const saved = Number(localStorage.getItem(NORTH_KEY + key) ?? "0");
    return Number.isFinite(saved) ? Math.round(normalizeDegrees(saved)) % 360 : 0;
  } catch {
    return 0;
  }
}

/** Saves north for the plan with this key; 0, the default, is saved by removing the entry. */
export function rememberNorth(key: string | undefined, north: number): void {
  if (!key) return;
  try {
    if (north === 0) localStorage.removeItem(NORTH_KEY + key);
    else localStorage.setItem(NORTH_KEY + key, String(north));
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

function control(label: string, input: HTMLElement, output?: HTMLOutputElement): HTMLLabelElement {
  const wrapper = document.createElement("label");
  const text = document.createElement("span");
  text.textContent = label;
  wrapper.append(text, input);
  if (output) wrapper.append(output);
  return wrapper;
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

export interface SunPanel {
  element: HTMLElement;
  state: () => SunState;
  /** Sets north (degrees clockwise from the top of the drawing, any value; kept to a whole 0–359), remembers it for the
   * plan and redraws. */
  setNorth: (degrees: number) => void;
  /** Reads the remembered place and the plan's north again, as the panel opens; the caller redraws. */
  restore: () => void;
}

/**
 * Builds the panel; `changed` is called with the new state whenever a control moves. `planKey` names the plan whose north
 * is remembered (no key: north is not remembered).
 */
export function createSunPanel(changed: (state: SunState) => void, planKey?: string): SunPanel {
  const place = rememberedPlace();
  let north = rememberedNorth(planKey);
  // The panel opens on the March equinox at 14:00: the sun is high enough to light the floor through windows that face
  // it, in either hemisphere. (Today's date left many plans unlit in winter, when the sun is low.)
  let day = EQUINOX;
  let minutes = 14 * 60;

  const element = document.createElement("div");
  element.className = "plandl-sun-panel";
  element.hidden = true;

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
  const dayInput = range(1, 365, 1, day);
  const dayOutput = document.createElement("output");
  const timeInput = range(0, 1430, 10, minutes);
  const timeOutput = document.createElement("output");
  const readout = document.createElement("p");
  readout.className = "plandl-sun-readout";
  readout.setAttribute("aria-live", "polite");

  const placeRow = document.createElement("div");
  placeRow.className = "plandl-sun-row";
  placeRow.append(control("Place", city), control("Latitude", latitude), control("Longitude", longitude));
  const northLabel = control("North", northInput);
  northLabel.title = "Which way north points on the drawing, clockwise from the top: type it, slide it, or drag a compass";
  northLabel.append(northNumber, degreeSign, arrow);
  const sliders = document.createElement("div");
  sliders.className = "plandl-sun-row";
  sliders.append(northLabel, control("Day", dayInput, dayOutput), control("Time", timeInput, timeOutput));
  element.append(placeRow, sliders, readout);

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

  const show = (): SunState => {
    const now = state();
    northInput.value = String(north);
    if (document.activeElement !== northNumber) northNumber.value = String(north);
    arrow.style.transform = `rotate(${north}deg)`;
    dayOutput.textContent = formatDay(day);
    timeOutput.textContent = `${formatTime(minutes)} ${formatOffset(now.settings.utcOffset)}`;
    const { altitude, azimuth } = now.position;
    readout.textContent = altitude > 0
      ? `Sun ${Math.round(altitude)}° above the horizon, from the ${COMPASS[Math.round(azimuth / 45) % 8]} (${Math.round(azimuth)}°). Standard time, no daylight saving.`
      : "The sun is below the horizon: nothing is sunlit.";
    return now;
  };

  const update = (): void => changed(show());
  city.addEventListener("change", () => {
    const chosen = CITIES.find((entry) => entry.name === city.value);
    if (chosen) {
      latitude.value = String(chosen.latitude);
      longitude.value = String(chosen.longitude);
    }
    rememberPlace(current());
    update();
  });
  for (const input of [latitude, longitude]) {
    input.addEventListener("input", () => {
      city.value = CUSTOM;
      rememberPlace(current());
      update();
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
  dayInput.addEventListener("input", () => {
    day = Number(dayInput.value);
    update();
  });
  timeInput.addEventListener("input", () => {
    minutes = Number(timeInput.value);
    update();
  });
  show();
  return { element, state, setNorth, restore };
}
