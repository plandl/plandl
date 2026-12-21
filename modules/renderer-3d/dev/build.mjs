// Builds the roof prototype's dev page: node modules/renderer-3d/dev/build.mjs (after npm run build), then open
// modules/renderer-3d/dev/out/roofs.html in a browser (a file: URL works: one classic script, nothing fetched).
// Every plan in examples/ and in dev/plans/ is embedded, with the plans a site places, found by hash in their folders.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { hashOf } from "@plandl/cli";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const out = join(here, "out");
mkdirSync(out, { recursive: true });

const plans = [];
const placed = {};
const add = (folder, label) => {
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".plandl.json")).sort()) {
    plans.push({ name: `${label}${file.replace(/\.plandl\.json$/, "")}`, source: readFileSync(join(folder, file), "utf8") });
  }
};
add(join(root, "examples"), "");
add(join(here, "plans"), "dev/");
for (const folder of [join(root, "examples/site-three-houses")]) {
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".plandl.json"))) {
    const text = readFileSync(join(folder, file), "utf8");
    placed[hashOf(text)] = text;
  }
}
writeFileSync(join(out, "plans.json"), JSON.stringify({ plans, placed }));
await build({
  entryPoints: [join(here, "roofs.ts")],
  bundle: true,
  format: "iife",
  outfile: join(out, "roofs.js"),
  logLevel: "warning"
});
writeFileSync(join(out, "roofs.html"), readFileSync(join(here, "roofs.html"), "utf8"));
console.log(`Open file://${join(out, "roofs.html")}`);
