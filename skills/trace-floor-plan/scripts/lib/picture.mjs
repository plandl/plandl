// Reading pictures into pixels and drawing on them, all through resvg, which plandl brings along.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { InputError, loadResvg } from "./runtime.mjs";

/** The kind and size of a picture, from its first bytes; undefined when it is not one these scripts know. */
export function pictureInfo(bytes) {
  const text = (from, to) => bytes.toString("latin1", from, to);
  if (text(1, 4) === "PNG") return { type: "png", width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (text(0, 3) === "GIF") return { type: "gif", width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) };
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return { type: "webp" };
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let at = 2; at + 9 < bytes.length; ) {
      if (bytes[at] !== 0xff) { at++; continue; }
      const marker = bytes[at + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { type: "jpeg", width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
      at += marker === 0xff || (marker >= 0xd0 && marker <= 0xd8) || marker === 1 ? (marker === 0xff ? 1 : 2) : 2 + bytes.readUInt16BE(at + 2);
    }
  }
  return undefined;
}

/** A WebP as PNG: by a converter the computer has, or by the npm package sharp, fetched by npx. */
function fromWebp(file) {
  const folder = mkdtempSync(join(tmpdir(), "trace-"));
  const png = join(folder, "picture.png");
  try {
    for (const [command, ...args] of [
      ["sips", "-s", "format", "png", file, "--out", png],
      ["dwebp", "-quiet", file, "-o", png],
      ["magick", file, png],
      ["npx", "-y", "-p", "sharp@0.35.6", "node", join(import.meta.dirname, "webp.mjs"), file, png]
    ]) {
      if (spawnSync(command, args, { stdio: "ignore" }).status !== 0) continue;
      try {
        return readFileSync(png);
      } catch {
        // It reported success and wrote nothing: try the next one.
      }
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
  throw new InputError(`${file} is WebP, and nothing here could convert it. Save it as PNG or JPEG and try again.`);
}

const TYPES = { png: "image/png", jpeg: "image/jpeg", gif: "image/gif" };

/** Opens a picture file: its bytes, kind and size. */
export function openPicture(file) {
  let bytes;
  try {
    bytes = readFileSync(resolve(file));
  } catch (error) {
    throw new InputError(error.code === "ENOENT" ? `${file}: no such file.` : `cannot read ${file}: ${error.message}`);
  }
  let info = pictureInfo(bytes);
  if (info?.type === "webp") info = pictureInfo((bytes = fromWebp(resolve(file))));
  if (!info) throw new InputError(`${file} is not a PNG, JPEG, WebP or GIF picture. Turn a page of a PDF into a PNG first (on a Mac: sips -s format png plan.pdf --out plan.png).`);
  return { ...info, bytes, href: `data:${TYPES[info.type]};base64,${bytes.toString("base64")}` };
}

const FONT = "Arial, Helvetica, 'DejaVu Sans', 'Liberation Sans', sans-serif";

/** Draws SVG markup `width` x `height` on white. Returns resvg's image: .pixels (RGBA), .asPng(). */
export function draw(width, height, markup) {
  const Resvg = loadResvg();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" font-family="${FONT}">${markup}</svg>`;
  return new Resvg(svg, { background: "#fff", font: { loadSystemFonts: markup.includes("<text"), defaultFontFamily: "Arial" } }).render();
}

/** The markup that shows the piece `box` [x, y, width, height] of a picture, in its own pixels, at `width` x `height`. */
export function piece(picture, [x, y, w, h], width, height) {
  const kx = width / w, ky = height / h;
  return `<image x="${-x * kx}" y="${-y * ky}" width="${picture.width * kx}" height="${picture.height * ky}" preserveAspectRatio="none" href="${picture.href}"/>`;
}

/** The brightness, 0 black to 255 white, of each pixel of a drawn image. */
export function greyOf(image) {
  const { pixels } = image;
  const grey = new Uint8Array(pixels.length / 4);
  for (let i = 0; i < grey.length; i++) grey[i] = Math.round(0.299 * pixels[i * 4] + 0.587 * pixels[i * 4 + 1] + 0.114 * pixels[i * 4 + 2]);
  return grey;
}

export const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
