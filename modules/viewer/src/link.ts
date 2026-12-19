// Links to a view of a plan: https://plandl.com/view#<id>?<view>, "@plandl/viewer/link". The plan's id (its base58
// SHA-256, planId in @plandl/core), then everything the viewer needs to show the plan the way someone left it
// (PlanViewState, view-state.ts): 2D or 3D, how it is turned, the storey, the drawing's toggles and units, from the top or
// Outside, the sun, the camera or the walker, and the doors opened or shut. It all stays after the #, so it never
// reaches a server. No DOM here: the MCP server reads and writes these links too.
//
// <view> is a query string, written by viewQuery (viewLink) and read by parseViewQuery (parseViewLink):
//   2d | 3d                          the drawing or the model
//   rot=90|180|270, mirror           a quarter turn clockwise at a time, and left to right
//   storey=<name>                    the storey chosen
//   opt=<option>,...                 in a plan with options, the options picked; without it, the plan's defaults
//   grid=0, labels=0, clear=1, ft    the drawing's toggles where they differ from the viewer's defaults, and U.S. units
//   roof                             Outside: the 3D model's mode with the roofs on (without it, from the top, roofs off). The
//                                    word is from when the model had a Roof switch, so older links read the same
//   sun=<lat>,<lon>,<MM-DD>,<HH:MM>,<north>
//                                    the Sun panel open: the place, the day, the clock time (the place's standard
//                                    time) and north, degrees clockwise from the top of the drawing
//   cam=<x>,<y>,<z>,<tx>,<ty>,<tz>,<fov>
//                                    the camera and the point it looks at, plan millimetres (z up from the ground),
//                                    and its field of view in degrees
//   walk=<storey>,<x>,<y>,<heading>,<pitch>
//                                    walking: the storey (index, lowest first), where they stand (plan millimetres),
//                                    which way they face (degrees anticlockwise from the drawing's +X) and look up
//   open=<door>,..., shut=<door>,... the doors opened or shut, each as <storey>:<x>:<y>, the middle of the door
//                                    (storey index, plan millimetres), which a door keeps however the text around it
//                                    changes
// A link with a view sets all of it: what it leaves out takes the viewer's default (2D, grid and labels on, clearances
// off, metric, from the top, no sun, the first camera), so it opens the same for everyone.
import { isPlanId } from "@plandl/core";
import type { PlanViewState } from "./view-state.js";

export type ViewState = Partial<PlanViewState>;

/** The view a link without one opens on: the plan's 3D model, from the viewer's first camera. */
export const LINK_DEFAULTS: PlanViewState = {
  mode: "2d",
  rotate: 0,
  mirror: false,
  grid: true,
  labels: true,
  clearances: false,
  units: "metric",
  look: "top"
};

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Day of the year (1 to 365, a year without 29 February) as MM-DD. */
export function dayToDate(day: number): string {
  let rest = Math.max(1, Math.min(365, Math.round(day)));
  let month = 0;
  while (rest > MONTH_DAYS[month]!) rest -= MONTH_DAYS[month++]!;
  return `${String(month + 1).padStart(2, "0")}-${String(rest).padStart(2, "0")}`;
}

/** MM-DD as the day of the year, or undefined for a day that is not one (29 February counts as 1 March). */
export function dateToDay(date: string): number | undefined {
  const match = /^(\d{1,2})-(\d{1,2})$/.exec(date);
  if (!match) return undefined;
  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > (month === 2 ? 29 : MONTH_DAYS[month - 1]!)) return undefined;
  return Math.min(365, MONTH_DAYS.slice(0, month - 1).reduce((sum, days) => sum + days, 0) + day);
}

function clock(minutes: number): string {
  const whole = Math.max(0, Math.min(1439, Math.round(minutes)));
  return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}

/** A number as short as it reads: at most `places` decimals, no trailing zeros. */
function short(value: number, places = 0): string {
  const text = value.toFixed(places);
  return places > 0 ? text.replace(/\.?0+$/, "") : text;
}

function numbers(text: string | null, count: number): number[] | undefined {
  if (text === null) return undefined;
  const parts = text.split(",");
  if (parts.length !== count) return undefined;
  const values = parts.map((part) => (part.trim() === "" ? NaN : Number(part)));
  return values.every(Number.isFinite) ? values : undefined;
}

/** The query string after `#<id>?` for a view; empty for a view that is all defaults in 2D. */
export function viewQuery(state: ViewState): string {
  const parts: string[] = [];
  const add = (key: string, value?: string): void => {
    parts.push(value === undefined ? key : `${key}=${encodeURIComponent(value).replace(/%2C/g, ",").replace(/%3A/g, ":")}`);
  };
  add(state.mode === "3d" ? "3d" : "2d");
  const rotate = (((Math.round((state.rotate ?? 0) / 90) * 90) % 360) + 360) % 360;
  if (rotate) add("rot", String(rotate));
  if (state.mirror) add("mirror");
  if (state.storey) add("storey", state.storey);
  if (state.options) add("opt", state.options.join(","));
  if (state.grid === false) add("grid", "0");
  if (state.labels === false) add("labels", "0");
  if (state.clearances) add("clear", "1");
  if (state.units === "us") add("ft");
  if (state.look === "outside" || (state.look === undefined && state.roof)) add("roof");
  if (state.sun) {
    const { latitude, longitude, dayOfYear, minutes, north } = state.sun;
    add("sun", [short(latitude, 4), short(longitude, 4), dayToDate(dayOfYear), clock(minutes), short(north)].join(","));
  }
  if (state.walk) {
    const { storey, x, y, heading, pitch } = state.walk;
    add("walk", [storey, short(x), short(y), short(heading, 1), short(pitch, 1)].join(","));
  } else if (state.camera) {
    const { position: p, target: t, fov } = state.camera;
    add("cam", [p.x, p.y, p.z, t.x, t.y, t.z].map((value) => short(value)).concat(short(fov, 1)).join(","));
  }
  const doors = Object.entries(state.doors ?? {});
  const opened = doors.filter(([, open]) => open).map(([key]) => key);
  const shut = doors.filter(([, open]) => !open).map(([key]) => key);
  if (opened.length > 0) add("open", opened.join(","));
  if (shut.length > 0) add("shut", shut.join(","));
  return parts.join("&");
}

/** The view a query string after `#<id>?` describes, on top of the link defaults; parts it cannot read are left out. */
export function parseViewQuery(query: string): PlanViewState {
  const params = new URLSearchParams(query.replace(/^\?/, ""));
  const state: PlanViewState = { ...LINK_DEFAULTS };
  if (params.has("3d")) state.mode = "3d";
  const rotate = Number(params.get("rot"));
  if ([90, 180, 270].includes(rotate)) state.rotate = rotate;
  if (params.has("mirror")) state.mirror = true;
  const storey = params.get("storey");
  if (storey) state.storey = storey;
  const options = params.get("opt");
  if (options !== null) state.options = options.split(",").map((option) => option.trim()).filter(Boolean);
  if (params.get("grid") === "0") state.grid = false;
  if (params.get("labels") === "0") state.labels = false;
  if (params.get("clear") === "1") state.clearances = true;
  if (params.has("ft")) state.units = "us";
  if (params.has("roof")) state.look = "outside";
  const sun = params.get("sun")?.split(",");
  if (sun?.length === 5) {
    const [latitude, longitude, north] = [Number(sun[0]), Number(sun[1]), Number(sun[4])];
    const dayOfYear = dateToDay(sun[2]!);
    const time = /^(\d{1,2}):(\d{2})$/.exec(sun[3]!);
    const minutes = time ? Number(time[1]) * 60 + Number(time[2]) : NaN;
    if ([latitude, longitude, north, minutes].every(Number.isFinite) && dayOfYear !== undefined && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 && minutes < 1440) {
      state.sun = { latitude, longitude, dayOfYear, minutes, north };
    }
  }
  const walk = numbers(params.get("walk"), 5);
  const camera = numbers(params.get("cam"), 7);
  if (walk && Number.isInteger(walk[0]) && walk[0]! >= 0) {
    state.walk = { storey: walk[0]!, x: walk[1]!, y: walk[2]!, heading: walk[3]!, pitch: Math.max(-89, Math.min(89, walk[4]!)) };
  } else if (camera && camera[6]! > 1 && camera[6]! < 179) {
    state.camera = {
      position: { x: camera[0]!, y: camera[1]!, z: camera[2]! },
      target: { x: camera[3]!, y: camera[4]!, z: camera[5]! },
      fov: camera[6]!
    };
  }
  const doors: Record<string, boolean> = {};
  for (const [key, open] of [["open", true], ["shut", false]] as const) {
    for (const door of params.get(key)?.split(",") ?? []) if (/^\d+:-?\d+:-?\d+$/.test(door.trim())) doors[door.trim()] = open;
  }
  if (Object.keys(doors).length > 0) state.doors = doors;
  return state;
}

/** The hash of a link to a plan's view: `#<id>`, then `?<view>` when there is a view. */
export function viewHash(id: string, state?: ViewState): string {
  const query = state ? viewQuery(state) : "";
  return query ? `#${id}?${query}` : `#${id}`;
}

/** A link to a view of a saved plan, at plandl.com unless `origin` says otherwise. */
export function viewLink(id: string, state?: ViewState, origin = "https://plandl.com"): string {
  return `${origin.replace(/\/$/, "")}/view${viewHash(id, state)}`;
}

/** The plan id and view (absent for a link with none) in a link's hash: `#<id>` or `#<id>?<view>`. */
export function parseViewHash(hash: string): { id: string; state?: PlanViewState } | undefined {
  const text = hash.replace(/^#/, "");
  const at = text.indexOf("?");
  const id = decodeURIComponent(at < 0 ? text : text.slice(0, at));
  if (!isPlanId(id)) return undefined;
  return at < 0 ? { id } : { id, state: parseViewQuery(text.slice(at + 1)) };
}

/** The plan id and view in a link to plandl.com/view (or /edit), or undefined when it is not one. */
export function parseViewLink(link: string): { id: string; state?: PlanViewState } | undefined {
  try {
    return parseViewHash(new URL(link).hash);
  } catch {
    return undefined;
  }
}
