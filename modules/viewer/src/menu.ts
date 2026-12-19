// The controls' two menus, Storey and More (controls-template.ts): the items of the one, and where either opens.

/** Space kept between a menu and its button, and the window's edges, px. */
const GAP = 6;
const EDGE = 8;

/** One of a menu's choices: where you are is checked. */
export function menuItem(label: string, checked: boolean, choose: () => void): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.className = "plandl-menu-item";
  element.setAttribute("role", "menuitemradio");
  element.setAttribute("aria-checked", String(checked));
  element.textContent = label;
  element.addEventListener("click", choose);
  return element;
}

/** A group of a menu's items, with its name over it when it has one, or nothing without items. */
export function menuSection(menu: HTMLElement, title: string | undefined, items: HTMLButtonElement[]): HTMLElement[] {
  if (items.length === 0) return [];
  const group = document.createElement("div");
  group.className = "plandl-menu-group";
  group.setAttribute("role", "group");
  if (title) {
    const heading = document.createElement("div");
    heading.className = "plandl-menu-heading";
    // aria-labelledby is a list of ids split at spaces, so an option group's LABEL ("The bedroom") must not keep its own.
    heading.id = `${menu.id}-${title.toLowerCase().replace(/\s+/g, "-")}`;
    heading.textContent = title;
    heading.setAttribute("aria-hidden", "true");
    group.setAttribute("aria-labelledby", heading.id);
    group.append(heading);
  }
  group.append(...items);
  return [group];
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Where a menu `size` goes, in window px, for a button at `anchor`: under it, or over it where there is room only there,
 * as at the foot of the screen; or with `beside`, left of the bar that begins at `beside`, level with the button. Its left
 * edge lines up with the button's, or with `end` its right edge with the button's right, kept inside the window. `height`
 * is the room it has where it would not fit: it scrolls.
 */
export function menuPlace(size: { width: number; height: number }, anchor: Box, window: { width: number; height: number }, options: { end?: boolean; beside?: number } = {}): { left: number; top: number; height?: number } {
  const keep = (value: number, length: number, room: number): number => Math.max(EDGE, Math.min(value, room - length - EDGE));
  if (options.beside !== undefined) {
    const height = Math.min(size.height, window.height - 2 * EDGE);
    return { left: keep(options.beside - size.width - GAP, size.width, window.width), top: keep(anchor.top, height, window.height), ...(height < size.height ? { height } : {}) };
  }
  const left = keep(options.end ? anchor.right - size.width : anchor.left, size.width, window.width);
  const below = window.height - anchor.bottom - GAP - EDGE;
  const above = anchor.top - GAP - EDGE;
  if (size.height <= below) return { left, top: anchor.bottom + GAP };
  if (size.height <= above) return { left, top: anchor.top - GAP - size.height };
  const height = Math.max(120, below, above);
  return below >= above ? { left, top: anchor.bottom + GAP, height } : { left, top: anchor.top - GAP - height, height };
}

/** Puts an open menu where menuPlace says, inside the line of controls (`bar`), which moves with the page. */
export function placeMenu(menu: HTMLElement, button: HTMLElement, bar: HTMLElement, end = false): void {
  menu.style.maxHeight = "";
  const rail = bar.closest<HTMLElement>(".plandl-controls")?.dataset.layout === "rail";
  const own = bar.getBoundingClientRect();
  const place = menuPlace({ width: menu.offsetWidth, height: menu.offsetHeight }, button.getBoundingClientRect(), { width: document.documentElement.clientWidth, height: window.innerHeight }, { end, ...(rail ? { beside: own.left } : {}) });
  menu.style.left = `${place.left - own.left - bar.clientLeft}px`;
  menu.style.top = `${place.top - own.top - bar.clientTop}px`;
  menu.style.right = "auto";
  menu.style.bottom = "auto";
  if (place.height !== undefined) menu.style.maxHeight = `${place.height}px`;
}
