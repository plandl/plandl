// Whether the 3D view adds ambient occlusion (GTAO), the soft shade in corners, under furniture and where walls meet.
// "auto" leaves it to the device, as before the reader could choose: on a wide screen with a mouse, off on a phone or a
// tablet, where it costs too much of the frame for what it adds. "on" and "off" are the reader's own choice, kept by
// the site (the playground's shading-preference.ts). No three.js here, so the controls can use it without loading it.

export type Shading = "auto" | "on" | "off";

export const SHADINGS: readonly Shading[] = ["auto", "on", "off"];

/** A stored or written shading, or undefined for anything else (missing, misspelt, from an older site). */
export function parseShading(value: string | null | undefined): Shading | undefined {
  const text = value?.trim().toLowerCase();
  return SHADINGS.find((shading) => shading === text);
}

/** The media query a device must match for "auto" to mean on. */
export const OCCLUSION_QUERY = "(min-width: 768px) and (pointer: fine)";

/** Whether this device gets ambient occlusion on "auto": a wide screen with a mouse or trackpad. False without a window. */
export function deviceWantsOcclusion(): boolean {
  return typeof matchMedia === "function" && matchMedia(OCCLUSION_QUERY).matches;
}

/**
 * Whether to draw ambient occlusion for `shading`: on "auto", on a device that wants it (`device`, by default this
 * one's media query, asked only on "auto").
 */
export function occlusionFor(shading: Shading, device?: boolean): boolean {
  return shading === "auto" ? (device ?? deviceWantsOcclusion()) : shading === "on";
}
