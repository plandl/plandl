// Checks that every ```plandl block of the built site is highlighted as the playground highlights it: Hugo runs the
// expression of modules/core/src/parser/highlight.ts in Go (layouts/_markup/render-codeblock-plandl.html), the playground in
// JavaScript, and the two must agree token for token.
// Usage: node scripts/check-highlight.mjs [site dir]. Reads docs/public by default; npm run site:build runs it.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { highlightPlandl } from "@plandl/core/internal";

const root = process.argv[2] ?? "docs/public";

function htmlFiles(dir) {
  return readdirSync(dir).sort().flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return name.endsWith(".html") ? [path] : [];
  });
}

const decode = (text) =>
  text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

// The block as [class, text] pairs, plain text with class "" and runs of it joined, whatever the minifier did to quotes
// and entities.
function tokens(html) {
  const pairs = [];
  for (const [, className, inner, plain] of html.matchAll(/<span class="?([\w-]+)"?>([^<]*)<\/span>|([^<]+)/g)) {
    const pair = plain === undefined ? [className, decode(inner)] : ["", decode(plain)];
    const last = pairs.at(-1);
    if (last && last[0] === "" && pair[0] === "") last[1] += pair[1];
    else pairs.push(pair);
  }
  return pairs;
}

let blocks = 0;
const failures = [];
for (const file of htmlFiles(root)) {
  const html = readFileSync(file, "utf8");
  for (const [, inner] of html.matchAll(/<code class="?language-plandl"?[^>]*>([\s\S]*?)<\/code>/g)) {
    blocks += 1;
    const hugo = tokens(inner);
    const source = hugo.map(([, text]) => text).join("");
    const playground = tokens(highlightPlandl(source));
    const at = hugo.findIndex((pair, index) => pair[0] !== playground[index]?.[0] || pair[1] !== playground[index]?.[1]);
    if (at !== -1 || hugo.length !== playground.length) {
      const index = at === -1 ? Math.min(hugo.length, playground.length) : at;
      failures.push(`${relative(root, file)}: Hugo has ${JSON.stringify(hugo[index])} where the playground has ${JSON.stringify(playground[index])}`);
    }
  }
}
if (blocks === 0) failures.push("no ```plandl block found: is render-codeblock-plandl.html in use?");
for (const failure of failures) console.error(failure);
if (failures.length > 0) {
  console.error(`check-highlight: ${failures.length} PlanDL block(s) highlighted differently in Hugo and in modules/core/src/parser/highlight.ts.`);
  process.exit(1);
}
console.log(`check-highlight: ${blocks} PlanDL blocks highlighted alike in Hugo and the playground.`);
