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

/** Edit distance between two strings (insertions, deletions and substitutions each count 1). */
/** Letters added, dropped, changed or swapped with the next one to make `b` of `a`. */
function editDistance(a: string, b: string): number {
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) current[j] = Math.min(current[j]!, before[j - 2]! + 1);
    }
    before = previous;
    previous = current;
  }
  return previous[b.length]!;
}

/**
 * " Did you mean X?" when one candidate is close to a misspelt name (same letters in another case, or a few edits
 * away), otherwise "". Diagnostics append it so a typo can be fixed without reading the whole plan.
 */
export function didYouMean(name: string, candidates: Iterable<string>): string {
  const lower = name.toLowerCase();
  let best: string | undefined;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    if (candidate === name) continue;
    const distance = candidate.toLowerCase() === lower ? 0 : editDistance(lower, candidate.toLowerCase());
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  const limit = Math.max(1, Math.min(3, Math.floor(name.length / 3)));
  return best !== undefined && bestDistance <= limit ? ` Did you mean ${best}?` : "";
}
