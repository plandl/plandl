import { seasonAt } from "@plandl/3d";

// The date slider's track (sun-panel.ts): the year coloured by its seasons where the house stands, as the 3D view's
// garden shows them (season.ts): winter, spring, summer and autumn in the north, half a year on in the south, a dry and a
// wet season in the tropics. Each colour runs into the next over the turn of the season.

const COLOURS: Record<string, string> = {
  Winter: "#b5cbe4",
  Spring: "#a9d79b",
  Summer: "#62ad6b",
  Autumn: "#e0a04f",
  "Dry season": "#dcc487",
  "Wet season": "#62ad6b",
  Tropical: "#62ad6b"
};
/** How far either side of a season's first day its colour blends into the one before, days. */
const BLEND = 12;

export interface SeasonSpan {
  name: string;
  /** Its first and last day, 1 to 365. A season over New Year is two spans. */
  from: number;
  to: number;
}

/** The year's seasons at a latitude, in order from 1 January. */
export function seasonSpans(latitude: number): SeasonSpan[] {
  const spans: SeasonSpan[] = [];
  for (let day = 1; day <= 365; day += 1) {
    const { name } = seasonAt(day, latitude);
    const last = spans[spans.length - 1];
    if (last?.name === name) last.to = day;
    else spans.push({ name, from: day, to: day });
  }
  return spans;
}

/** The track as a CSS gradient from 1 January to 31 December. */
export function seasonTrack(latitude: number): string {
  const percent = (day: number): string => `${Math.max(0, Math.min(100, ((day - 1) / 364) * 100)).toFixed(1)}%`;
  const stops = seasonSpans(latitude).map(({ name, from, to }) => `${COLOURS[name] ?? COLOURS.Summer} ${percent(from === 1 ? 1 : from + BLEND)} ${percent(to === 365 ? 365 : to - BLEND)}`);
  return `linear-gradient(to right, ${stops.join(", ")})`;
}
