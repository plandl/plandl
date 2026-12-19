/**
 * Syntax highlighting for PlanDL: one regular expression whose capturing groups each stand for one kind of token, built
 * from the parser's and core's own word lists so it keeps in step with the language.
 *
 * The same expression runs in two places. The playground and anything else in the browser call highlightPlandl. The
 * plandl.org pages highlight ```plandl blocks at build time in Hugo (docs/layouts/_markup/render-codeblock-plandl.html),
 * whose Go regular expressions read the pattern and classes that scripts/generate-site.mjs writes from
 * highlightGrammar(). So the pattern keeps to what both JavaScript and Go (RE2) accept: no lookarounds, no
 * backreferences. Its alternatives cover every character, so the tokens put back together are the source.
 *
 * The classes are Chroma's short names, as Hugo gives highlighted code, styled in docs/static/css/site.css.
 */
import { BEYOND_TYPES, BIDET_TYPES, BUSH_TYPES, DESK_TYPES, DOOR_TYPES, FENCE_TYPES, FURNITURE_TYPES, HALF_CORNERS, ROOF_TYPES, ROOM_TYPES, SHOWER_SHAPES, TABLE_SHAPES, TABLE_TYPES, TERRACE_TYPES, TOILET_TYPES, TREE_TYPES } from "../types.js";
import { CHANGE_COMMANDS } from "./changes.js";
import { COMMANDS, VALUE_WORDS } from "./parser.js";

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
  hash: "ss",
  "wall-side": "nb",
  text: ""
};

const WALL_SIDES = ["TOP", "BOTTOM", "LEFT", "RIGHT"];
/**
 * Furniture are commands too; the rest of COMMANDS are the plan's structure: GRID, ROOM, DOOR and so on, and a
 * changeset's DELETE, REPLACE and APPEND.
 */
const STATEMENTS = [...COMMANDS.filter((command) => !(FURNITURE_TYPES as readonly string[]).includes(command)), ...CHANGE_COMMANDS];
const CONSTANTS = [
  ...new Set<string>([...VALUE_WORDS, ...ROOM_TYPES, ...TERRACE_TYPES, ...DOOR_TYPES, ...FENCE_TYPES, ...ROOF_TYPES, ...HALF_CORNERS, ...BIDET_TYPES, ...SHOWER_SHAPES, ...TABLE_SHAPES, ...TABLE_TYPES, ...DESK_TYPES, ...TREE_TYPES, ...BUSH_TYPES, ...TOILET_TYPES, ...BEYOND_TYPES])
];

/** Longest first, so a word is never cut short by another it starts with. */
const either = (words: readonly string[]): string => [...words].sort((a, b) => b.length - a.length || a.localeCompare(b)).join("|");

const WORD = "[A-Za-z_][A-Za-z0-9_]*";
/** A name with dashes, such as En-suite: BARE_WORD in core, without its lookahead. */
const DASHED = `${WORD}(?:-[A-Za-z0-9_]+)+`;
const SIDE = `_(?:${either(WALL_SIDES)})`;
const NUMBER = "(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:sqm|mm|cm|m)?";
const SIGNED = `[ \\t]*[+-]?${NUMBER}[ \\t]*`;

/** The alternatives in order, each with the kind of each of its groups. At one place the first that matches wins. */
const ALTERNATIVES: Array<[string, PlandlTokenKind[]]> = [
  ["(#.*)", ["comment"]],
  ['("(?:[^"\\\\\\n]|\\\\.)*"?)', ["string"]],
  // The command starts the line.
  // A changeset's DELETE or REPLACE names the command of the line it picks out: DELETE SOFA IN=Living.
  [`^([ \\t]*)(?:(DELETE|REPLACE)([ \\t]+))?(?:(${either(STATEMENTS)})|(${either(FURNITURE_TYPES)}))\\b`, ["text", "keyword", "text", "keyword", "furniture"]],
  // A plan's hash may start with a digit, so it is read whole after HASH=.
  ["(HASH=)([A-Za-z0-9]+)", ["attribute", "hash"]],
  // A parameter with its = sign: KEY=.
  [`(${WORD}=)`, ["attribute"]],
  // A name with a dash is never a keyword, though it may start like one (BATH-2); one with a wall side is a wall.
  [`(${DASHED})(${SIDE})\\b`, ["name", "wall-side"]],
  [`(${DASHED})`, ["name"]],
  [`\\b(?:(INFER)|(${either(CONSTANTS)}))\\b`, ["infer", "constant"]],
  [`(${WORD})(${SIDE})\\b`, ["name", "wall-side"]],
  // A point of a plot spec, such as AT=(3m,4.5m), is one token; so is each point in a list of them.
  [`(\\(${SIGNED},${SIGNED}\\))`, ["range"]],
  // A range or list of lengths, such as X=[0,2] or LINES_X=[+3m,+2m], is one token; a list of names is not.
  [`(\\[${SIGNED}(?:,${SIGNED})*\\])`, ["range"]],
  [`(${NUMBER})`, ["number"]],
  [`(${WORD})`, ["name"]],
  ["([=+-])", ["operator"]],
  ["([\\[\\],])", ["punctuation"]],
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

/** PlanDL source as tokens, in order; their texts put together are the source. */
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

/** PlanDL source as HTML: each token in a span of its Chroma class, plain text escaped. */
export function highlightPlandl(source: string): string {
  return tokenizePlandl(source)
    .map(({ kind, text }) => {
      const className = PLANDL_TOKEN_CLASSES[kind];
      return className ? `<span class="${className}">${escapeHtml(text)}</span>` : escapeHtml(text);
    })
    .join("");
}
