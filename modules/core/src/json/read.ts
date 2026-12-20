// Reading a plan's JSON as JSON.parse does, and also the line and column of every value by its JSON Pointer, and an
// error for a key written twice in one object, of which JSON.parse silently keeps the last.

import type { Diagnostic, SourceLocation } from "../types.js";
import { pointer } from "./keys.js";

export interface ReadJson {
  /** The JSON, or undefined when it is not JSON. */
  json: unknown;
  /** Where each value starts, by its JSON Pointer ("" for the whole); an object's member where its key starts. */
  positions: Map<string, SourceLocation>;
  /** JSON_SYNTAX (the JSON stops there) and DUPLICATE_KEY. */
  diagnostics: Diagnostic[];
}

class JsonSyntax extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly column: number
  ) {
    super(message);
  }
}

export function readJson(text: string): ReadJson {
  const source = text.replace(/^\uFEFF/, "");
  const positions = new Map<string, SourceLocation>();
  const diagnostics: Diagnostic[] = [];
  let index = 0;
  let line = 1;
  let column = 1;
  const advance = (count = 1): void => {
    for (let n = 0; n < count && index < source.length; n += 1) {
      if (source[index] === "\n") {
        line += 1;
        column = 1;
      } else column += 1;
      index += 1;
    }
  };
  const space = (): void => {
    while (index < source.length && /\s/.test(source[index]!)) advance();
  };
  const fail = (message: string): never => {
    throw new JsonSyntax(message, line, column);
  };
  const string = (): string => {
    const start = index;
    advance();
    while (index < source.length && source[index] !== '"' && source[index] !== "\n") advance(source[index] === "\\" ? 2 : 1);
    if (source[index] !== '"') fail("A string is not closed: end it with a quote on the same line.");
    advance();
    try {
      return JSON.parse(source.slice(start, index)) as string;
    } catch {
      return fail("A string has a backslash that JSON does not know: write \\\\ for a backslash, \\\" for a quote.");
    }
  };
  const value = (at: string): unknown => {
    space();
    positions.set(at, { line, column, pointer: at });
    const char = source[index];
    if (char === "{") {
      advance();
      const object: Record<string, unknown> = {};
      space();
      if (source[index] === "}") {
        advance();
        return object;
      }
      for (;;) {
        space();
        if (source[index] !== '"') fail(source[index] === "}" ? "A comma before } is not JSON: remove the last comma." : "Expected a key in double quotes.");
        const keyAt = { line, column };
        const key = string();
        const here = `${at}${pointer(key)}`;
        if (Object.hasOwn(object, key)) {
          diagnostics.push({
            code: "DUPLICATE_KEY",
            message: `"${key}" is written twice in ${at || "the plan"}, on line ${positions.get(here)?.line ?? "?"} and here, and only one can stay. Give each its own name, such as "${key.replace(/:[^:]*$/, ":2")}".`,
            severity: "error",
            location: { line: keyAt.line, column: keyAt.column, pointer: here }
          });
        }
        space();
        if (source[index] !== ":") fail(`Expected : after "${key}".`);
        advance();
        object[key] = value(here);
        // A member is where its key is: what an editor marks.
        positions.set(here, { line: keyAt.line, column: keyAt.column, pointer: here });
        space();
        if (source[index] === ",") {
          advance();
          continue;
        }
        if (source[index] === "}") {
          advance();
          return object;
        }
        fail(`Expected , or } after "${key}".`);
      }
    }
    if (char === "[") {
      advance();
      const array: unknown[] = [];
      space();
      if (source[index] === "]") {
        advance();
        return array;
      }
      for (;;) {
        array.push(value(`${at}/${array.length}`));
        space();
        if (source[index] === ",") {
          advance();
          continue;
        }
        if (source[index] === "]") {
          advance();
          return array;
        }
        fail("Expected , or ] in a list.");
      }
    }
    if (char === '"') return string();
    const literal = /^(-?\d+(\.\d+)?([eE][+-]?\d+)?|true|false|null)/.exec(source.slice(index));
    if (!literal) return fail(char === undefined ? "The plan ends too soon: a { or [ is not closed." : `Expected a value, not ${JSON.stringify(char)}: write a string in double quotes, a number, true, false, a list or an object.`);
    advance(literal[0].length);
    return JSON.parse(literal[0]) as unknown;
  };
  try {
    const json = value("");
    space();
    if (index < source.length) fail("There is text after the plan's closing }.");
    return { json, positions, diagnostics };
  } catch (error) {
    if (!(error instanceof JsonSyntax)) throw error;
    diagnostics.push({ code: "JSON_SYNTAX", message: error.message, severity: "error", location: { line: error.line, column: error.column } });
    return { json: undefined, positions, diagnostics };
  }
}
