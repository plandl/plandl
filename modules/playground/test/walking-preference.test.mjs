// node --test modules/playground/test/*.test.mjs (after npm run build) — the Walking choice remembered on the site.
import assert from "node:assert/strict";
import { test } from "node:test";

/** A page's localStorage and window, enough for the preference: a Map, and an EventTarget for its events. */
function page() {
  const items = new Map();
  const storage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key)
  };
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  globalThis.window = new EventTarget();
  return items;
}

const { onWalkingChange, setWalkingPreference, walkingPreference } = await import("../dist/walking-preference.js");

test("Free until the reader chooses, and Free is not stored", () => {
  const items = page();
  assert.equal(walkingPreference(), "free");
  setWalkingPreference("solid");
  assert.equal(items.get("plandl-walking"), "solid");
  assert.equal(walkingPreference(), "solid");
  setWalkingPreference("free");
  assert.equal(items.has("plandl-walking"), false);
  assert.equal(walkingPreference(), "free");
});

test("an unknown stored value reads as Free", () => {
  const items = page();
  items.set("plandl-walking", "arcade");
  assert.equal(walkingPreference(), "free");
});

test("every view on the page hears the choice, and other tabs' changes", () => {
  page();
  const heard = [];
  onWalkingChange((walking) => heard.push(walking));
  setWalkingPreference("solid");
  const storage = (key, newValue) => Object.assign(new Event("storage"), { key, newValue });
  window.dispatchEvent(storage("plandl-walking", "free"));
  window.dispatchEvent(storage("plandl-shading", "off"));
  window.dispatchEvent(storage("plandl-walking", null));
  assert.deepEqual(heard, ["solid", "free", "free"]);
});

test("without storage the switch still works for the page", () => {
  Object.defineProperty(globalThis, "localStorage", {
    get() {
      throw new Error("blocked");
    },
    configurable: true
  });
  globalThis.window = new EventTarget();
  const heard = [];
  onWalkingChange((walking) => heard.push(walking));
  assert.equal(walkingPreference(), "free");
  setWalkingPreference("solid");
  assert.deepEqual(heard, ["solid"]);
});
