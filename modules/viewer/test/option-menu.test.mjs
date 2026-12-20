// node --test modules/viewer/test/*.test.mjs (after npm run build) — the Options menu as a reader uses it: opening and
// closing it, pressing its radio buttons and checkboxes, and moving through it with the keys. The viewer has no DOM
// in Node, so a few stand-in elements below do what the menu asks of the page.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseLines, resolvePlan } from "@plandl/core/internal";
import { buildingOf, parseAny, resolveAny } from "../../core/test/plans.mjs";

/** An element with just what option-picker.ts, menu.ts and controls.ts use. */
class Element {
  constructor(tag, className = "") {
    this.tagName = tag.toUpperCase();
    this.className = className;
    this.children = [];
    this.parent = null;
    this.attributes = new Map();
    this.dataset = {};
    this.style = {};
    this.hidden = false;
    this.id = "";
    this.textContent = "";
    this.listeners = new Map();
    this.offsetWidth = 160;
    this.offsetHeight = 120;
    this.clientLeft = 0;
    this.clientTop = 0;
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  addEventListener(type, listener) { this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]); }
  /** Sends an event to this element's listeners, as the page would; returns it, to see what they did with it. */
  dispatch(type, fields = {}) {
    const event = { type, target: this, defaultPrevented: false, stopped: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.stopped = true; }, ...fields };
    for (const listener of this.listeners.get(type) ?? []) listener(event);
    return event;
  }
  click() { return this.dispatch("click"); }
  append(...nodes) {
    for (const node of nodes) {
      node.parent = this;
      this.children.push(node);
    }
  }
  replaceChildren(...nodes) {
    for (const child of this.children) child.parent = null;
    this.children = [];
    this.append(...nodes);
  }
  *descendants() {
    for (const child of this.children) {
      yield child;
      yield* child.descendants();
    }
  }
  /** A tag, a .class, [data-name] or [data-name="value"]: the selectors the viewer looks its controls up by. */
  matches(selector) {
    if (/^[a-z]+$/.test(selector)) return this.tagName === selector.toUpperCase();
    if (selector.startsWith(".")) return this.className.split(" ").includes(selector.slice(1));
    const data = /^\[data-([a-z-]+)(?:="(.*)")?\]$/.exec(selector);
    if (!data) return false;
    const value = this.dataset[data[1].replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())];
    return data[2] === undefined ? value !== undefined : value === data[2];
  }
  querySelectorAll(selector) { return [...this.descendants()].filter((element) => element.matches(selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector) {
    for (let element = this; element; element = element.parent) if (element.matches(selector)) return element;
    return null;
  }
  contains(node) {
    for (let element = node; element; element = element.parent) if (element === this) return true;
    return false;
  }
  focus() { globalThis.document.activeElement = this; }
  getBoundingClientRect() { return { left: 10, top: 500, right: 110, bottom: 540, width: 100, height: 40 }; }
}

const page = new Element("body");
globalThis.Node = Element;
globalThis.CSS = { escape: (text) => text.replace(/["\\]/g, "\\$&") };
globalThis.window = { innerHeight: 800 };
globalThis.document = {
  activeElement: null,
  documentElement: { clientWidth: 1200 },
  createElement: (tag) => new Element(tag),
  addEventListener: (type, listener) => page.addEventListener(type, listener)
};

const { connectOptionsMenu, toggledSelection } = await import("../dist/option-picker.js");
const { planControls } = await import("../dist/controls.js");

const { document: options } = parseAny(readFileSync("examples/options.plandl.json", "utf8"));
const plain = resolvePlan(parseAny("VERSION 1.0\nGRID LINES_X=[4m] LINES_Y=[4m]\nROOM NAME=A X=[0,1] Y=[0,1]\n").document);

/** The Options button and its menu in a bar, wired to a plan whose selection the menu changes, as mount.ts does. */
function menuFor() {
  const viewBar = new Element("div", "plandl-view-bar");
  const button = new Element("button", "plandl-options-button");
  const menu = new Element("div", "plandl-options-menu");
  menu.hidden = true;
  viewBar.append(button, menu);
  page.replaceChildren(viewBar);
  const state = { plan: resolvePlan(options), chosen: [] };
  const choose = (option) => {
    state.chosen.push(option);
    state.plan = resolvePlan(options, [], { selection: toggledSelection(options, state.plan.options.picked, option) });
  };
  const { sync } = connectOptionsMenu({ options: button, optionsMenu: menu, viewBar }, () => state.plan, choose);
  return { viewBar, button, menu, state, sync };
}

const items = (menu) => menu.querySelectorAll("button");
const checked = (menu) => items(menu).filter((item) => item.getAttribute("aria-checked") === "true").map((item) => item.dataset.option);

test("Options opens a menu of the plan's groups, its radio buttons and checkboxes, focused on the first", () => {
  const { button, menu, sync } = menuFor();
  assert.match(menu.id, /^plandl-options-[a-z0-9]+$/);
  assert.equal(button.getAttribute("aria-controls"), menu.id);
  sync();
  assert.equal(button.hidden, false);
  button.click();
  assert.equal(menu.hidden, false);
  assert.equal(button.getAttribute("aria-expanded"), "true");
  const groups = menu.children;
  assert.deepEqual(groups.map((group) => group.querySelector(".plandl-menu-heading")?.textContent), ["The bedroom", "Outdoor spaces", undefined]);
  // Each group is labelled by its heading's id, which has no space: aria-labelledby splits a list of ids at spaces.
  for (const group of groups.slice(0, 2)) {
    const heading = group.querySelector(".plandl-menu-heading");
    assert.doesNotMatch(heading.id, /\s/);
    assert.equal(group.getAttribute("aria-labelledby"), heading.id);
  }
  assert.deepEqual(items(menu).map((item) => [item.dataset.option, item.textContent, item.getAttribute("role")]), [
    ["Couple", "Couple", "menuitemradio"], ["Kid", "Kid", "menuitemradio"], ["Guest", "Guest", "menuitemradio"],
    ["Porch", "Porch", "menuitemcheckbox"], ["Back_terrace", "Back terrace", "menuitemcheckbox"], ["Porch_roof", "Porch roof", "menuitemcheckbox"]
  ]);
  assert.deepEqual(checked(menu), ["Couple"]);
  assert.equal(document.activeElement, items(menu)[0]);
  // In the bar, under the button: the button's left edge, below its foot.
  assert.deepEqual([menu.style.left, menu.style.top, menu.style.right], ["0px", "46px", "auto"]);
  button.click();
  assert.equal(menu.hidden, true);
  assert.equal(button.getAttribute("aria-expanded"), "false");
});

test("a press picks a radio button or turns a checkbox on and off, and the menu stays open, focused on that option", () => {
  const { button, menu, state } = menuFor();
  button.click();
  menu.querySelector('[data-option="Kid"]').click();
  assert.deepEqual(state.chosen, ["Kid"]);
  assert.deepEqual(state.plan.options.picked, ["Kid"]);
  assert.equal(menu.hidden, false);
  assert.deepEqual(checked(menu), ["Kid"], "the menu is filled again from the plan as now picked");
  assert.equal(document.activeElement, menu.querySelector('[data-option="Kid"]'));
  menu.querySelector('[data-option="Porch"]').click();
  menu.querySelector('[data-option="Porch_roof"]').click();
  assert.deepEqual(checked(menu), ["Kid", "Porch", "Porch_roof"]);
  assert.equal(state.plan.terraces[0].roof?.type, "SHED");
  menu.querySelector('[data-option="Porch"]').click();
  assert.deepEqual(checked(menu), ["Kid", "Porch_roof"]);
  assert.deepEqual(state.plan.terraces, []);
});

test("the arrow keys, Home and End go round the menu; Escape closes it and gives the button the focus; Tab closes it", () => {
  const { button, menu } = menuFor();
  button.click();
  const all = items(menu);
  const key = (name) => menu.dispatch("keydown", { key: name });
  assert.equal(key("ArrowDown").defaultPrevented, true);
  assert.equal(document.activeElement, all[1]);
  key("ArrowUp");
  key("ArrowUp");
  assert.equal(document.activeElement, all.at(-1), "up from the first is the last");
  key("ArrowDown");
  assert.equal(document.activeElement, all[0], "down from the last is the first");
  key("End");
  assert.equal(document.activeElement, all.at(-1));
  key("Home");
  assert.equal(document.activeElement, all[0]);
  const other = key("a");
  assert.deepEqual([other.defaultPrevented, menu.hidden], [false, false], "other keys are the page's");
  const escape = key("Escape");
  assert.deepEqual([escape.defaultPrevented, escape.stopped, menu.hidden, document.activeElement], [true, true, true, button]);
  assert.equal(key("Escape").stopped, true, "Escape on a closed menu does nothing more");

  button.click();
  const tab = key("Tab");
  assert.deepEqual([tab.defaultPrevented, menu.hidden], [false, true], "Tab moves on, and the menu closes behind it");
});

test("a press outside the menu and its button closes it; one inside does not", () => {
  const { viewBar, button, menu } = menuFor();
  button.click();
  menu.children[0].dispatch("pointerdown");
  page.dispatch("pointerdown", { target: items(menu)[1] });
  page.dispatch("pointerdown", { target: button });
  assert.equal(menu.hidden, false);
  page.dispatch("pointerdown", { target: viewBar });
  assert.equal(menu.hidden, true);
  page.dispatch("pointerdown", { target: "not a node" });
  assert.equal(menu.hidden, true);
});

test("sync shows the button only for a plan with options, closes the menu without them, and refills it with them", () => {
  const { button, menu, state, sync } = menuFor();
  button.click();
  state.plan = resolvePlan(options, [], { selection: ["Guest", "Back_terrace"] });
  sync();
  assert.deepEqual(checked(menu), ["Guest", "Back_terrace"], "an open menu shows the plan as it is now");
  state.plan = plain;
  sync();
  assert.deepEqual([button.hidden, menu.hidden, button.getAttribute("aria-expanded")], [true, true, "false"]);
  // Pressed anyway, the button opens nothing for a plan without options, or no plan at all.
  button.click();
  assert.equal(menu.hidden, true);
  state.plan = undefined;
  sync();
  button.click();
  assert.deepEqual([button.hidden, menu.hidden], [true, true]);
  // Controls with no Options button, as an older page has, connect to nothing.
  const none = connectOptionsMenu({ viewBar: new Element("div") }, () => resolvePlan(options), () => assert.fail("nothing to press"));
  assert.doesNotThrow(() => none.sync());
});

test("planControls finds the Options button and its menu, and leaves them out of controls without them", () => {
  const controls = (withOptions) => {
    const container = new Element("figure");
    const root = new Element("div", "plandl-controls");
    root.hidden = true;
    const more = new Element("details", "plandl-more");
    more.append(new Element("summary"), new Element("div", "plandl-more-menu"));
    const named = ["plandl-view-bar", "plandl-tools", "plandl-mode-2d", "plandl-mode-3d", "plandl-mode-outside", "plandl-mode-walk", "plandl-sun-toggle",
      "plandl-storey-button", "plandl-storey-menu", "plandl-grid-toggle", "plandl-clearance-toggle", "plandl-label-toggle"].map((name) => new Element(name.includes("menu") || name.includes("bar") || name === "plandl-tools" ? "div" : "button", name));
    root.append(more, ...named, ...(withOptions ? [new Element("button", "plandl-options-button"), new Element("div", "plandl-options-menu")] : []));
    container.append(root);
    return { root, found: planControls(container) };
  };
  const { root, found } = controls(true);
  assert.equal(root.hidden, false);
  assert.equal(found.options, root.querySelector(".plandl-options-button"));
  assert.equal(found.optionsMenu, root.querySelector(".plandl-options-menu"));
  const older = controls(false).found;
  assert.ok(older);
  assert.deepEqual([older.options, older.optionsMenu], [undefined, undefined]);
  assert.equal(planControls(new Element("figure")), undefined);
});
