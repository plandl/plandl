/**
 * Syntax highlighting for a PlanDL plan's JSON: one regular expression whose capturing groups each stand for one kind
 * of token, built from the language's own word lists so it keeps in step with the language. A key "room:Living" shows
 * its kind (room, or furniture such as sofa) and its name, and any group:option pairs after it; a bare key such as
 * "width" is a parameter; "note" and its text are a comment; a number such as 900, a wall such as "Living.top" and
 * the language's own words such as "bedroom" are told apart from other strings.
 *
 * The same expression runs in two places. The playground and anything else in the browser call highlightPlandl. The
 * plandl.org pages highlight ```plandl blocks at build time in Hugo (docs/layouts/_markup/render-codeblock-plandl.html),
 * whose Go regular expressions read the pattern and classes that scripts/generate-site.mjs writes from
 * highlightGrammar(). So the pattern keeps to what both JavaScript and Go (RE2) accept: no lookarounds, no
 * backreferences. Its alternatives cover every character, so the tokens put back together are the source.
 *
 * The classes are Chroma's short names, as Hugo gives highlighted code, styled in docs/static/css/site.css.
 */
import { BEYOND_TYPES, BIDET_TYPES, BUSH_TYPES, DESK_SHAPES, DESK_TYPES, DOOR_TYPES, FENCE_TYPES, FURNITURE_TYPES, HALF_CORNERS, PARTITION_TYPES, POTTED_PLANT_TYPES, RAILING_TYPES, ROOF_TYPES, ROOM_TYPES, SHOWER_SHAPES, TABLE_SHAPES, TABLE_TYPES, TERRACE_TYPES, TOILET_TYPES, TREE_TYPES } from "../types.js";
import { COMMANDS, VALUE_WORDS } from "./parser.js";
import { BARE } from "../json/keys.js";

export type PlandlTokenKind =
  | "comment"
  | "string"
  | "keyword"
  | "furniture"
  | "infer"
  | "attribute"
  | "operator"
  | "punctuation"
  | "number"
  | "range"
  | "constant"
  | "name"
  | "option"
  | "hash"
  | "wall-side"
  | "text";

export interface PlandlToken {
  kind: PlandlTokenKind;
  text: string;
}

/**
 * The Chroma class of each kind of token: comment c1, keyword k, and so on. A name, like plain text, has none: it is
 * drawn in the text's own colour, and a page full of plans is lighter without a span round every name.
 */
export const PLANDL_TOKEN_CLASSES: Readonly<Record<PlandlTokenKind, string>> = {
  comment: "c1",
  string: "s2",
  keyword: "k",
  furniture: "kt",
  infer: "kd",
  attribute: "na",
  operator: "o",
  punctuation: "p",
  number: "m",
  range: "m",
  constant: "kc",
  name: "",
  option: "nl",
  hash: "ss",
  "wall-side": "nb",
  text: ""
};

const lower = (words: readonly string[]): string[] => words.map((word) => word.toLowerCase());
const SIDES = ["top_left", "top_right", "bottom_left", "bottom_right", "top", "bottom", "left", "right", "diagonal"];
/** The kinds of a key that are furniture, and the rest: the plan's structure, and a file's buildings and plot. */
const FURNITURE_KINDS = lower(FURNITURE_TYPES);
const STRUCTURE_KINDS = [...new Set([...lower(COMMANDS).filter((kind) => !FURNITURE_KINDS.includes(kind)), "plan", "plot", "building", "storey", "group", "gridline"])];
const CONSTANTS = lower([
  ...new Set<string>([...VALUE_WORDS, ...ROOM_TYPES, ...TERRACE_TYPES, ...DOOR_TYPES, ...FENCE_TYPES, ...RAILING_TYPES, ...ROOF_TYPES, ...HALF_CORNERS, ...BIDET_TYPES, ...PARTITION_TYPES, ...SHOWER_SHAPES, ...TABLE_SHAPES, ...TABLE_TYPES, ...DESK_TYPES, ...DESK_SHAPES, ...TREE_TYPES, ...BUSH_TYPES, ...POTTED_PLANT_TYPES, ...TOILET_TYPES, ...BEYOND_TYPES])
]).filter((word) => word !== "true" && word !== "false");

/** Longest first, so a word is never cut short by another it starts with. */
const either = (words: readonly string[]): string => [...words].sort((a, b) => b.length - a.length || a.localeCompare(b)).join("|");

/** A string's inside: no quote, backslash or line break, or a backslash and what it escapes. */
const INSIDE = '(?:[^"\\\\\\n]|\\\\.)';
/** The kinds a part may be keyed by alone. */
const BARE_FURNITURE = FURNITURE_KINDS.filter((kind) => BARE.has(kind));
const BARE_STRUCTURE = STRUCTURE_KINDS.filter((kind) => BARE.has(kind));
/** A part of a key between colons. */
const PART = '(?:[^":\\\\\\n]|\\\\.)';
const NUMBER = "(?:\\d+(?:\\.\\d+)?|\\.\\d+)";

/** The alternatives in order, each with the kind of each of its groups. At one place the first that matches wins. */
const ALTERNATIVES: Array<[string, PlandlTokenKind[]]> = [
  // "note" and its text: what a line's comment was.
  [`("note"[ \\t]*:[ \\t]*"${INSIDE}*"?)`, ["comment"]],
  // A key of a part: "room:Living", "sofa:1", "bed:1:Bedroom:Kid" with the group:option pairs it is in the plan for.
  [`(")(?:(${either(STRUCTURE_KINDS)})|(${either(FURNITURE_KINDS)}))(:)(${PART}*)((?::${PART}*)*)(")([ \\t]*)(:)`, ["punctuation", "keyword", "furniture", "punctuation", "name", "option", "punctuation", "text", "punctuation"]],
  // "flowers":true is a table's parameter; "flowers":{...} below is a plot's flower bed.
  ['("flowers")([ \\t]*)(:)([ \\t]*)(true|false)', ["attribute", "text", "punctuation", "text", "constant"]],
  // A part keyed bare, the only one of its kind in its object: "bed", "window".
  [`(")(?:(${either(BARE_STRUCTURE)})|(${either(BARE_FURNITURE)}))(")([ \\t]*)(:)`, ["punctuation", "keyword", "furniture", "punctuation", "text", "punctuation"]],
  // What plandl infer wrote, which check holds the plan to.
  ['("inferred")([ \\t]*)(:)', ["infer", "text", "punctuation"]],
  // A plan's hash may start with a digit: it is read whole, after "hash".
  [`("hash"[ \\t]*:[ \\t]*)("[A-Za-z0-9]+")`, ["attribute", "hash"]],
  // Any other key: a parameter, or the building's grid and default.
  [`("${INSIDE}*")([ \\t]*)(:)`, ["attribute", "text", "punctuation"]],
  // Values: a length, a wall or corner of a space, one of the language's words, any other string.
  [`("[+-]?${NUMBER}(?:sqm|mm|cm|m)?")`, ["number"]],
  [`("${PART}*\\.(?:${either(SIDES)})")`, ["wall-side"]],
  [`("(?:${either(CONSTANTS)})")`, ["constant"]],
  [`("${INSIDE}*"?)`, ["string"]],
  [`(-?${NUMBER}(?:[eE][+-]?\\d+)?)`, ["number"]],
  ["\\b(true|false|null)\\b", ["constant"]],
  ["([{}\\[\\],:])", ["punctuation"]],
  ["([ \\t\\r]+|\\n)", ["text"]],
  ["(.)", ["text"]]
];

const PATTERN = ALTERNATIVES.map(([pattern]) => pattern).join("|");
const GROUP_KINDS = ALTERNATIVES.flatMap(([, kinds]) => kinds);

/**
 * The expression for Hugo: the pattern with Go's multi-line flag, and the Chroma class of each group in order ("" for
 * plain text). For each match, the template writes every group that matched, in a span of its class.
 */
export function highlightGrammar(): { pattern: string; classes: string[] } {
  return { pattern: `(?m)${PATTERN}`, classes: GROUP_KINDS.map((kind) => PLANDL_TOKEN_CLASSES[kind]) };
}

/** A plan's JSON as tokens, in order; their texts put together are the source. */
export function tokenizePlandl(source: string): PlandlToken[] {
  const tokens: PlandlToken[] = [];
  const push = (kind: PlandlTokenKind, text: string): void => {
    const last = tokens.at(-1);
    if (last && last.kind === kind && kind === "text") last.text += text;
    else tokens.push({ kind, text });
  };
  let position = 0;
  for (const match of source.matchAll(new RegExp(PATTERN, "gm"))) {
    // Nothing is left between matches, but JavaScript's . passes over a line or paragraph separator: keep it as text.
    if (match.index > position) push("text", source.slice(position, match.index));
    for (let group = 1; group < match.length; group += 1) {
      const text = match[group];
      if (text) push(GROUP_KINDS[group - 1]!, text);
    }
    position = match.index + match[0].length;
  }
  if (position < source.length) push("text", source.slice(position));
  return tokens;
}

/** Escaped for an element's text, which is all a token is written into. */
const escapeHtml = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** A plan's JSON as HTML: each token in a span of its Chroma class, plain text escaped. */
export function highlightPlandl(source: string): string {
  return tokenizePlandl(source)
    .map(({ kind, text }) => {
      const className = PLANDL_TOKEN_CLASSES[kind];
      return className ? `<span class="${className}">${escapeHtml(text)}</span>` : escapeHtml(text);
    })
    .join("");
}
