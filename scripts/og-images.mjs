// Social preview images (og:image, twitter:image) for plandl.org, 1200 × 630 PNGs written under docs/static/og/ on every
// site build (scripts/generate-site.mjs), so the deploy, which runs npm run site:build, always publishes current ones.
// - og/examples/<name>.png: an example's plan, drawn with plandl png and centred on white.
// - og/blog/<post>.png: a blog post's plate (the image its blog-index card shows), centred the same way, or for a raster
//   plate, over a blurred copy of itself.
// Pages name their image in `images:` front matter; pages without one fall back to params.images in docs/hugo.yaml
// (docs/static/og-image.jpg, committed). The partials docs/layouts/_partials/opengraph.html and twitter_cards.html
// write the tags. The output is deterministic: the same plans and plates give the same bytes.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
// The rasterizer behind plandl png (resvg with the bundled Roboto), for composing the card and for blog plates.
import { renderPng } from "@plandl/svg/png";

/** A PNG of an SVG, as a Buffer (resvg's bytes, which renderPng types as a Uint8Array). */
const svgToPng = (svg, options) => {
  const { png, width, height } = renderPng(svg, options);
  return { png: Buffer.from(png.buffer, png.byteOffset, png.byteLength), width, height };
};

export const WIDTH = 1200;
export const HEIGHT = 630;
const MARGIN = 40;
const cli = "modules/cli/dist/cli.js";
const outputDirectory = "docs/static/og";

/** The pixel size of PNG bytes, from the IHDR chunk. */
function pngSize(png) {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

/** The width that fits a drawing of this aspect ratio inside the card, less its margins. */
function fitWidth(aspect) {
  const boxWidth = WIDTH - 2 * MARGIN;
  const boxHeight = HEIGHT - 2 * MARGIN;
  return aspect >= boxWidth / boxHeight ? boxWidth : Math.round(boxHeight * aspect);
}

/** The aspect ratio of a plandl SVG, from its width and height attributes. */
function svgAspect(svg) {
  const tag = svg.match(/<svg\b[^>]*>/)?.[0] ?? "";
  const width = Number(tag.match(/\bwidth="([\d.]+)"/)?.[1]);
  const height = Number(tag.match(/\bheight="([\d.]+)"/)?.[1]);
  if (!(width > 0 && height > 0)) throw new Error("og-images: an SVG without a numeric width and height");
  return width / height;
}

const dataUrl = (png) => `data:image/png;base64,${png.toString("base64")}`;

/** A 1200 × 630 card: the drawing, already rasterized at its fitted size, centred on white. */
function drawingCard(png) {
  const { width, height } = pngSize(png);
  const x = Math.round((WIDTH - width) / 2);
  const y = Math.round((HEIGHT - height) / 2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="white"/>` +
    `<image x="${x}" y="${y}" width="${width}" height="${height}" href="${dataUrl(png)}"/></svg>`;
  return svgToPng(svg, { width: WIDTH }).png;
}

/** A 1200 × 630 card for a raster image: the whole image at full height, over a blurred copy that fills the card. */
function rasterCard(png) {
  const { width, height } = pngSize(png);
  const fittedWidth = Math.min(WIDTH, Math.round((HEIGHT * width) / height));
  const fittedHeight = Math.round((fittedWidth * height) / width);
  const x = Math.round((WIDTH - fittedWidth) / 2);
  const y = Math.round((HEIGHT - fittedHeight) / 2);
  const href = dataUrl(png);
  // The blurred copy overhangs the card so its edges do not fade to transparent.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
    `<filter id="blur" x="0" y="0" width="1" height="1"><feGaussianBlur stdDeviation="40"/></filter>` +
    `<image x="-80" y="-80" width="${WIDTH + 160}" height="${HEIGHT + 160}" preserveAspectRatio="xMidYMid slice" href="${href}" filter="url(#blur)"/>` +
    `<image x="${x}" y="${y}" width="${fittedWidth}" height="${fittedHeight}" href="${href}"/></svg>`;
  return svgToPng(svg, { width: WIDTH }).png;
}

/** og/examples/<name>.png for an example, from the plan (drawn by plandl png) and its compiled SVG (for the aspect ratio). */
export function writeExampleImage(name, planPath, svgPath) {
  const width = fitWidth(svgAspect(readFileSync(svgPath, "utf8")));
  const plan = execFileSync(process.execPath, [cli, "png", planPath, "--width", String(width), "-o", "-"], { maxBuffer: 64 * 1024 * 1024 });
  const path = `${outputDirectory}/examples/${name}.png`;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, drawingCard(plan));
}

/** og/blog/<post>.png for every post in docs/content/blog that sets a plate. */
export function writeBlogImages() {
  const blog = "docs/content/blog";
  mkdirSync(`${outputDirectory}/blog`, { recursive: true });
  for (const post of readdirSync(blog, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()) {
    const plate = frontMatter(readFileSync(`${blog}/${post}/index.md`, "utf8")).match(/^plate:\s*"?([^"\n]+?)"?\s*$/m)?.[1];
    if (!plate) continue;
    const path = `${blog}/${post}/${plate}`;
    let card;
    if (plate.endsWith(".svg")) {
      const svg = readFileSync(path, "utf8");
      card = drawingCard(svgToPng(svg, { width: fitWidth(svgAspect(svg)) }).png);
    } else if (plate.endsWith(".png")) {
      card = rasterCard(readFileSync(path));
    } else {
      throw new Error(`og-images: ${path}: a plate must be .svg or .png to make a social preview of it`);
    }
    writeFileSync(`${outputDirectory}/blog/${post}.png`, card);
  }
}

function frontMatter(text) {
  return text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
}

/** Fails the build if a page's `images:` front matter names a site path that is not in docs/static. */
export function checkImageReferences(directory = "docs/content") {
  const missing = [];
  const visit = (folder) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.name.endsWith(".md")) {
        const block = frontMatter(readFileSync(path, "utf8")).match(/^images:\s*\[([^\]]*)\]/m)?.[1];
        for (const image of block?.match(/"[^"]+"|[^,\s]+/g) ?? []) {
          const site = image.replace(/^"|"$/g, "");
          if (site.startsWith("/") && !existsSync(`docs/static${site}`)) missing.push(`${path}: images names ${site}, which is not in docs/static`);
        }
      }
    }
  };
  visit(directory);
  if (missing.length > 0) throw new Error(`og-images:\n${missing.join("\n")}`);
}

/** Generated output only (gitignored): start clean so removed examples and posts leave no image behind. */
export function resetImages() {
  rmSync(outputDirectory, { recursive: true, force: true });
  mkdirSync(outputDirectory, { recursive: true });
}
