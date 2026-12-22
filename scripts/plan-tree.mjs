// A plan's JSON as a collapsible tree of nested <details>, for the Source, Inferred and Changes tabs on plandl.org
// (layouts/_partials/plandl-source-tabs.html). Built here rather than in Hugo, which would sort the keys: the tree keeps
// the file's order. It reads as the file does, laid out as formatPlan writes it: an object that formatPlan puts on one
// line (no parts, no note, at most 120 characters with its key) is one line here, and every other object a <details>
// that opens on its key. Keys, kinds, names and values each have a class, which assets/css/plandl-source.css colours,
// and a "note" is set as wrapped text. Every object carries its JSON Pointer (data-pointer), so the Check tab can open
// the tree at what a diagnostic is about (assets/js/plandl-source.js). The HTML is one line: Hextra's tabs pass it
// through Markdown, which leaves an HTML block alone until a blank line.

import { FURNITURE_TYPES } from "@plandl/core";
import { BARE } from "@plandl/core/internal";

const FURNITURE = new Set(FURNITURE_TYPES.map((type) => type.toLowerCase()));
const LINE = 120;

// Text needs only &, < and > escaped; an attribute its quotes too.
const text = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escape = (value) => text(value).replace(/"/g, "&quot;");
const span = (className, html) => `<span class="${className}">${html}</span>`;
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const plain = (value) => value === null || typeof value !== "object" || (Array.isArray(value) && value.every(plain));
const pointerOf = (at, key) => `${at}/${String(key).replace(/~/g, "~0").replace(/\//g, "~1")}`;

/** As formatPlan: an element with no parts and no note, whose inferred holds plain values only. */
const leaf = (value) =>
  !Array.isArray(value) && Object.entries(value).every(([key, entry]) => key !== "note" && (plain(entry) || (key === "inferred" && isObject(entry) && Object.values(entry).every(plain))));

/** The JSON text of a value on one line, as formatPlan writes it (no spaces). */
const inline = (value) => {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(inline).join(",")}]`;
  return `{${Object.entries(value).map(([key, entry]) => `${JSON.stringify(key)}:${inline(entry)}`).join(",")}}`;
};

/** A key: "room:Living" as its kind and its name (and an option's group and option), "inferred" as the compiler's, any other as a parameter. */
function keyHtml(key, value) {
  const colon = key.indexOf(":");
  if (colon > 0) {
    const kind = key.slice(0, colon);
    const kindClass = FURNITURE.has(kind) ? "pt-kind pt-furniture" : "pt-kind";
    // An option's object ends in :group:option, after its name.
    const [name, ...option] = key.slice(colon + 1).split(":");
    const suffix = option.length > 0 ? span("pt-option", `:${text(option.join(":"))}`) : "";
    return span("pt-key", `"${span(kindClass, text(kind))}:${span("pt-name", text(name))}${suffix}"`);
  }
  // The only one of its kind in its object, keyed bare: "bed".
  // A table's "flowers":true is a parameter, a plot's "flowers":{...} a flower bed.
  if (BARE.has(key) && value !== null && typeof value === "object") return span("pt-key", `"${span(FURNITURE.has(key) ? "pt-kind pt-furniture" : "pt-kind", text(key))}"`);
  if (key === "inferred") return span("pt-key pt-inferred-key", text(JSON.stringify(key)));
  return span("pt-key", text(JSON.stringify(key)));
}

/** A value on one line, highlighted. */
function valueHtml(value) {
  if (value === null || typeof value === "boolean") return span("pt-constant", String(value));
  if (typeof value === "number") return span("pt-number", String(value));
  if (typeof value === "string") return span("pt-string", text(JSON.stringify(value)));
  if (Array.isArray(value)) return `[${value.map(valueHtml).join(",")}]`;
  return `{${Object.entries(value).map(([key, entry]) => `${keyHtml(key, entry)}:${valueHtml(entry)}`).join(",")}}`;
}

/**
 * The tree of a plan's JSON (or of a patch). `open` is how many levels open on their own: 1 opens the file's plans
 * and plot, whose parts stay closed; Infinity opens every object.
 */
export function planTree(json, { open = 1, label = "Plan" } = {}) {
  const row = (html, className = "pt-row", at) => `<div class="${className}"${at === undefined ? "" : ` data-pointer="${escape(at)}"`}>${html}</div>`;
  const comma = (last) => (last ? "" : ",");

  // One member of an object (key given) or item of a list, at `depth` (the root's members are at depth 1).
  const node = (key, value, at, depth, last) => {
    const label = key === undefined ? "" : `${keyHtml(key)}:`;
    if (key === "note" && typeof value === "string") {
      return row(`${label}"${span("pt-note", text(value))}"${comma(last)}`, "pt-row pt-note-row", at);
    }
    const prefix = depth * 2 + (key === undefined ? 0 : JSON.stringify(key).length + 1);
    if (plain(value) || (leaf(value) && prefix + inline(value).length <= LINE) || (isObject(value) && Object.keys(value).length === 0)) {
      return row(`${label}${valueHtml(value)}${comma(last)}`, isObject(value) ? "pt-row pt-leaf" : "pt-row", at);
    }
    const list = Array.isArray(value);
    const entries = list ? value.map((entry, index) => [undefined, entry, pointerOf(at, index)]) : Object.entries(value).map(([k, entry]) => [k, entry, pointerOf(at, k)]);
    const [opening, closing] = list ? ["[", "]"] : ["{", "}"];
    const body = entries.map(([k, entry, here], index) => node(k, entry, here, depth + 1, index === entries.length - 1)).join("");
    const inferred = key === "inferred" ? " pt-inferred" : "";
    return (
      `<details class="pt-node${inferred}" data-pointer="${escape(at)}"${depth <= open ? " open" : ""}>` +
      `<summary>${label}${opening}${span("pt-more", `…${closing}${comma(last)}`)}</summary>` +
      `<div class="pt-body">${body}</div>` +
      row(`${closing}${comma(last)}`, "pt-row pt-close") +
      `</details>`
    );
  };

  if (!isObject(json)) return `<div class="plandl-tree">${row(valueHtml(json))}</div>`;
  const entries = Object.entries(json);
  const members = entries.map(([key, value], index) => node(key, value, pointerOf("", key), 1, index === entries.length - 1)).join("");
  return `<div class="plandl-tree" role="group" aria-label="${escape(label)}">${row("{")}<div class="pt-body">${members}</div>${row("}")}</div>`;
}

/**
 * The smallest JSON Merge Patch (RFC 7386) that makes `after` of `before`: what changed, null for what went. Keys keep
 * `after`'s order, removed ones last. A list that changed is given whole, as a patch must.
 */
export function patchBetween(before, after) {
  if (!isObject(before) || !isObject(after)) return after;
  const patch = {};
  for (const [key, value] of Object.entries(after)) {
    if (!(key in before)) patch[key] = value;
    else if (JSON.stringify(before[key]) !== JSON.stringify(value)) patch[key] = isObject(before[key]) && isObject(value) ? patchBetween(before[key], value) : value;
  }
  for (const key of Object.keys(before)) if (!(key in after)) patch[key] = null;
  return patch;
}

/** What plandl check reports, as the Check tab lists it: each diagnostic with its line:column and JSON Pointer. */
export function checkList(diagnostics) {
  const shown = diagnostics;
  if (shown.length === 0) return `<p class="plandl-check-ok">Valid, no warnings.</p>`;
  const counts = ["error", "warning", "advice"]
    .map((severity) => [severity, shown.filter((diagnostic) => diagnostic.severity === severity).length])
    .filter(([, count]) => count > 0)
    .map(([severity, count]) => `${count} ${severity === "advice" ? "advice" : `${severity}${count === 1 ? "" : "s"}`}`);
  const items = shown.map((diagnostic) => {
    const { line, column, pointer } = diagnostic.location ?? {};
    const where = line === undefined ? "" : span("pc-where", `${line}:${column ?? 1}`);
    const at = pointer === undefined ? "" : ` at <button type="button" class="pc-pointer" data-pointer="${escape(pointer)}" title="Show it in the source">${escape(pointer || "/")}</button>`;
    const options = diagnostic.options?.length ? ` ${span("pc-options", `in ${diagnostic.options.map(escape).join(", ")}`)}` : "";
    return `<li class="pc-${escape(diagnostic.severity)}"><div class="pc-head">${where} ${span("pc-severity", escape(diagnostic.severity))} <code class="pc-code">${escape(diagnostic.code)}</code>${at}${options}</div><div class="pc-message">${escape(diagnostic.message)}</div></li>`;
  });
  return `<div class="plandl-check"><p class="pc-count">${counts.join(", ")}</p><ul class="pc-list">${items.join("")}</ul></div>`;
}
