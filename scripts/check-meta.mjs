// Checks the <title> and meta description of every page in the built site against search-result limits.
// Usage: node scripts/check-meta.mjs [site dir] [--all]
// Reads docs/public by default; run it after `npm run site:build`. Lists the pages over a limit (every page
// with --all) and exits 1 if any title is over 60 characters or any description over 160.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const TITLE_MAX = 60;
const DESCRIPTION_MAX = 160;

const args = process.argv.slice(2);
const showAll = args.includes("--all");
const root = args.find((a) => !a.startsWith("--")) ?? "docs/public";

function htmlFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...htmlFiles(path));
    else if (name === "index.html") out.push(path);
  }
  return out;
}

function decode(text) {
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function clean(text) {
  return decode(text).replace(/\s+/g, " ").trim();
}

// Characters as a reader counts them, so an en dash counts as one.
const length = (text) => [...text].length;

const rows = [];
for (const file of htmlFiles(root)) {
  const html = readFileSync(file, "utf8");
  if (/<meta[^>]+http-equiv=["']?refresh/i.test(html)) continue; // alias redirect
  const title = clean(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const description = clean(
    html.match(/<meta\s+name=["']?description["']?\s+content=("([^"]*)"|'([^']*)'|([^\s>]*))/i)?.slice(2).find((v) => v !== undefined) ?? "",
  );
  const page = "/" + relative(root, file).split(sep).slice(0, -1).join("/");
  rows.push({ page: page === "/" ? "/" : page + "/", title, description });
}

let failures = 0;
for (const { page, title, description } of rows) {
  const problems = [];
  if (length(title) > TITLE_MAX) problems.push(`title is ${length(title)} characters, over ${TITLE_MAX}: shorten seoTitle or title`);
  if (length(description) > DESCRIPTION_MAX) problems.push(`description is ${length(description)} characters, over ${DESCRIPTION_MAX}: shorten description`);
  if (!description) problems.push("description is empty: add description to the front matter");
  failures += problems.length ? 1 : 0;
  if (showAll || problems.length) {
    console.log(`${page}  title ${length(title)}  description ${length(description)}`);
    for (const problem of problems) console.log(`  ${problem}`);
  }
}

console.log(`check-meta: ${rows.length} pages, ${failures} over the limits (title ${TITLE_MAX}, description ${DESCRIPTION_MAX})`);
process.exit(failures ? 1 : 0);
