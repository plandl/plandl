// Names and other string values as they are written in plan source.

/**
 * A bare word: a letter or _, then letters, digits, _ and dashes, where every dash is followed by a letter, digit or _.
 * So Bed-2 and En-suite are single words, and -3m (a signed grid line) still starts with a sign.
 */
export const BARE_WORD = /^[A-Za-z_](?:[A-Za-z0-9_]|-(?=[A-Za-z0-9_]))*/;

/** Whether a string can be written without quotes. */
export function isBareWord(value: string): boolean {
  return BARE_WORD.exec(value)?.[0] === value;
}

/**
 * A string value as source text: bare when it is a bare word, otherwise double-quoted with \\ and \" escaped.
 * Tools that rewrite plans use it so quoted names and labels stay quoted.
 */
export function formatString(value: string): string {
  return isBareWord(value) ? value : `"${value.replace(/[\\"]/g, (char) => `\\${char}`)}"`;
}

/**
 * The line with the inside of every double-quoted string (escapes included) replaced by _, keeping its length and
 * its quotes. Tools that scan source for #, brackets, spaces or INFER scan this, so a label cannot confuse them.
 */
export function maskQuoted(line: string): string {
  let result = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]!;
    if (!quoted) {
      result += char;
      if (char === '"') quoted = true;
    } else if (char === "\\" && index + 1 < line.length) {
      result += "__";
      index += 1;
    } else if (char === '"') {
      result += char;
      quoted = false;
    } else {
      result += "_";
    }
  }
  return result;
}

/** Split a line into its content and a trailing comment (a # outside double quotes). */
export function splitComment(line: string): [string, string] {
  const at = maskQuoted(line).indexOf("#");
  return at < 0 ? [line, ""] : [line.slice(0, at), line.slice(at)];
}
