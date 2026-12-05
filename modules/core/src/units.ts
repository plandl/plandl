/**
 * Display units. Plans are always written and resolved in millimetres; these only change how a length or an area is
 * shown: in metres and square metres (metric), or in feet and inches and square feet (U.S. customary).
 *
 * Metric shows metres to two decimals with trailing zeros dropped (3.6 m, 12.25 m²), as the renderer and the room
 * table always have. U.S. shows lengths to the nearest inch (12′ 6″, 9″) and areas to the nearest square foot (132 ft²).
 */
export type Units = "metric" | "us";

export const UNITS: readonly Units[] = ["metric", "us"];

/** Millimetres in an inch and in a foot, exactly. */
export const MM_PER_INCH = 25.4;
export const MM_PER_FOOT = 304.8;
/** Square millimetres in a square foot (304.8²), so 1 m² is about 10.7639 ft². */
export const MM2_PER_SQUARE_FOOT = MM_PER_FOOT * MM_PER_FOOT;

/** "metric" or "us" (any case) from a flag or a stored choice, or undefined for anything else. */
export function parseUnits(value: string | null | undefined): Units | undefined {
  const normalized = value?.trim().toLowerCase();
  return normalized === "metric" || normalized === "us" ? normalized : undefined;
}

function twoDecimals(value: number): string {
  return Number(value.toFixed(2)).toString();
}

/** Whole inches split into feet and inches: 150 → 12′ 6″, 9 → 9″, 144 → 12′ 0″. */
function feetAndInches(totalInches: number): string {
  const sign = totalInches < 0 ? "-" : "";
  const inches = Math.abs(totalInches);
  const feet = Math.floor(inches / 12);
  const rest = inches % 12;
  return feet === 0 ? `${sign}${rest}″` : `${sign}${feet}′ ${rest}″`;
}

/** A length in millimetres as a number in the chosen units, without the unit for metric: "3.6" or "11′ 10″". */
export function lengthValue(millimetres: number, units: Units = "metric"): string {
  if (units === "us") return feetAndInches(Math.round(millimetres / MM_PER_INCH));
  return twoDecimals(millimetres / 1000);
}

/** A length in millimetres: "3.6 m" or "11′ 10″" (to the nearest inch). */
export function formatLength(millimetres: number, units: Units = "metric"): string {
  return units === "us" ? lengthValue(millimetres, units) : `${lengthValue(millimetres, units)} m`;
}

/** Width by depth in millimetres: "3.6 x 4.2 m" or "11′ 10″ x 13′ 9″". */
export function formatSize(width: number, depth: number, units: Units = "metric"): string {
  const size = `${lengthValue(width, units)} x ${lengthValue(depth, units)}`;
  return units === "us" ? size : `${size} m`;
}

/** An area in square millimetres as a number in the chosen units: "12.25" (m²) or "132" (ft², whole). */
export function areaValue(squareMillimetres: number, units: Units = "metric"): string {
  if (units === "us") return String(Math.round(squareMillimetres / MM2_PER_SQUARE_FOOT) || 0);
  return twoDecimals(squareMillimetres / 1e6);
}

/** An area in square millimetres: "12.25 m²" or "132 ft²". */
export function formatArea(squareMillimetres: number, units: Units = "metric"): string {
  return `${areaValue(squareMillimetres, units)} ${units === "us" ? "ft²" : "m²"}`;
}
