import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

execFileSync(process.execPath, ["scripts/generate-site.mjs"], { stdio: "inherit" });
const localHugo = ".tools/hugo/hugo";
const hugo = process.env.HUGO_BIN ?? (existsSync(localHugo) ? localHugo : "hugo");
const args = ["--source", "docs", "--destination", "public", "--gc", "--minify", "--cleanDestinationDir"];
if (process.env.PLANDL_BASE_URL) {
  args.push("--baseURL", process.env.PLANDL_BASE_URL);
}
execFileSync(hugo, args, { stdio: "inherit" });
// Fail the build when a page's <title> is over 60 characters or its meta description over 160, or when Hugo highlights
// a ```plandl block otherwise than the playground does.
try {
  execFileSync(process.execPath, ["scripts/check-meta.mjs", "docs/public"], { stdio: "inherit" });
  execFileSync(process.execPath, ["scripts/check-highlight.mjs", "docs/public"], { stdio: "inherit" });
} catch {
  process.exit(1);
}
