import type { Solid } from "./scene.js";

// Which doors stand open in the 3D view. Every door of a house that opens and shuts (a hinged, sliding or pocket door, a
// garage door or a French window's leaves, not a gate) stands shut from outside and open while walking, and a car's or a wardrobe's doors
// stand shut, until a reader clicks one, its leaf or a handle: from then on the door keeps the state they gave it, from outside and walking alike.
// Plain data, so it is tested without a browser.

/** How long a door takes to swing open or shut, ms. */
export const DOOR_SWING = 650;

/**
 * Names a door by where it stands: its storey and the middle of its leaf, to the millimetre. It outlives an edit of the
 * plan that moves the door's line in the file but leaves the door where it was, as the scene's `door@<line>` does not.
 */
export function doorKey(door: Solid): string {
  const n = door.footprint.length;
  const x = door.footprint.reduce((sum, point) => sum + point.x, 0) / n;
  const y = door.footprint.reduce((sum, point) => sum + point.y, 0) / n;
  return `${door.storey}:${Math.round(x)}:${Math.round(y)}`;
}

/**
 * The doors a click on one of them opens or shuts together: a car's four doors, all at once, so the open car shows the
 * whole of its door clearance; all of a wardrobe's leaves, so it opens as a whole; the pair of leaves of a French window
 * or of a double, sliding or pocket door; any other door alone. Its solid's id up to ":door:" for a car's or a
 * wardrobe's, up to ":leaf:" for a pair's, else the id itself.
 */
export function doorGroup(door: Solid): string {
  const at = door.id.search(/:(door|leaf):/);
  return at < 0 ? door.id : door.id.slice(0, at);
}

/** Whether a door stands open while walking until a reader shuts it: a house's doors do; a car's and a wardrobe's stay shut. */
export function opensForWalkers(door: Solid): boolean {
  return door.kind === "door";
}

/** The doors a reader has opened or shut, by key; the rest stand as the view has them. */
export class DoorStates {
  private readonly choices = new Map<string, boolean>();

  /** Whether a door stands open: as the reader left it, else open while walking and shut from outside. */
  isOpen(key: string, walking: boolean): boolean {
    return this.choices.get(key) ?? walking;
  }

  /** Opens or shuts a door, from now on whatever the view. */
  set(key: string, open: boolean): void {
    this.choices.set(key, open);
  }

  /** The doors the reader opened or shut, by key: true for open. */
  chosen(): Record<string, boolean> {
    return Object.fromEntries(this.choices);
  }

  /** Forgets every choice: each door stands as the view has it. */
  clear(): void {
    this.choices.clear();
  }
}

/**
 * Moves a door's openness (0 shut, 1 open) towards `target` by `ms` of a swing that takes `duration` ms from end to end;
 * at once when the duration is 0.
 */
export function swing(openness: number, target: number, ms: number, duration = DOOR_SWING): number {
  if (duration <= 0) return target;
  const step = ms / duration;
  return openness < target ? Math.min(target, openness + step) : Math.max(target, openness - step);
}

/** How far through its turn a door is at an openness: it starts and ends gently, as a door pushed by hand does. */
export function swingEase(openness: number): number {
  const t = Math.max(0, Math.min(1, openness));
  return t * t * (3 - 2 * t);
}
