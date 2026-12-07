// node --test modules/playground/test/*.test.mjs (after npm run build) — the Shading choice remembered on the site.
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

const { onShadingChange, setShadingPreference, shadingPreference } = await import("../dist/shading-preference.js");

test("Auto until the reader chooses, and Auto is not stored", () => {
  const items = page();
  assert.equal(shadingPreference(), "auto");
  setShadingPreference("on");
  assert.equal(items.get("plandl-shading"), "on");
  assert.equal(shadingPreference(), "on");
  setShadingPreference("off");
  assert.equal(shadingPreference(), "off");
  setShadingPreference("auto");
  assert.equal(items.has("plandl-shading"), false);
  assert.equal(shadingPreference(), "auto");
});

test("an unknown stored value reads as Auto", () => {
  const items = page();
  items.set("plandl-shading", "maybe");
  assert.equal(shadingPreference(), "auto");
});

test("every view on the page hears the choice, and other tabs' changes", () => {
  page();
  const heard = [];
  onShadingChange((shading) => heard.push(shading));
  setShadingPreference("on");
  const storage = (key, newValue) => Object.assign(new Event("storage"), { key, newValue });
  window.dispatchEvent(storage("plandl-shading", "off"));
  window.dispatchEvent(storage("plandl-units", "us"));
  window.dispatchEvent(storage("plandl-shading", null));
  assert.deepEqual(heard, ["on", "off", "auto"]);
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
  onShadingChange((shading) => heard.push(shading));
  assert.equal(shadingPreference(), "auto");
  setShadingPreference("off");
  assert.deepEqual(heard, ["off"]);
});
