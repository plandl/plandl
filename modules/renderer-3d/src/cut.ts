// Which storeys the 3D view shows, and which of their solids: the rule behind the Storey select and the roofs (off on Top,
// on Outside and while walking). No three.js here, so it is tested without a browser.

/**
 * The highest storey shown (index, lowest first): the one chosen, or the highest of `storeys`. Walking, every storey
 * stands round you.
 */
export function cutStorey(storeys: number, chosen: number | undefined, walking = false): number {
  const highest = Math.max(0, storeys - 1);
  return walking ? highest : Math.min(chosen ?? highest, highest);
}

/**
 * Whether a solid is drawn: every storey up to the cut, and of those, a roof or a ceiling with nothing above it (a
 * `ceiling` solid) only with the roof on. Off, it comes off every storey shown at once: the upper storey's and a
 * one-storey wing's, or each house's on a site. A solid that is not drawn still casts its shadow (viewer.ts).
 */
export function solidShown(solid: { storey: number; ceiling?: boolean }, cut: number, roof: boolean): boolean {
  return solid.storey <= cut && (solid.ceiling !== true || roof);
}
