import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// PNG drawings of plans, as plandl png makes them: "@plandl/svg/png".

/** The PNG width when neither --width nor --scale is given: legible room labels, small enough for an agent to view. */
export const DEFAULT_PNG_WIDTH = 1600;
/** The widest PNG plandl png writes, to keep memory in check. */
export const MAX_PNG_WIDTH = 10000;

/** The font the PNG's text is set in: bundled, so labels render the same on any machine, fonts installed or not. */
const FONT_FAMILY = "Roboto";
const FONT_FILES = ["Roboto-Regular.ttf", "Roboto-Bold.ttf"];

/** Characters outside the bundled fonts' cmap (read from the subset files); text with any of them loads system fonts. */
const UNCOVERED = /[^\u0020-\u007E\u00A0-\u017F\u0192\u01A0-\u01A1\u01AF-\u01B0\u01F0\u01FA-\u01FF\u0218-\u021B\u0237\u0384-\u038A\u038C\u038E-\u03A1\u03A3-\u03CE\u03D1-\u03D2\u03D6\u0400-\u0486\u0488-\u04FF\u2000-\u200B\u2013-\u2015\u2017-\u201E\u2020-\u2022\u2025-\u2026\u2030\u2032-\u2033\u2039-\u203A\u203C\u2044\u2074\u207F\u20AC\u2116\u2122\u2212\u2264-\u2265\u25CA]/u;

/** Whether some text in the SVG needs a glyph the bundled fonts lack. */
function needsSystemFonts(svg: string): boolean {
  for (const match of svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)) {
    if (UNCOVERED.test(match[1]!)) return true;
  }
  return false;
}

export interface PngOptions {
  /** Output width in pixels; the height follows the drawing's aspect ratio. DEFAULT_PNG_WIDTH unless given. */
  width?: number;
  /** A factor on the SVG's own size (1200px wide), instead of width. */
  scale?: number;
  /**
   * The folder with Roboto-Regular.ttf and Roboto-Bold.ttf, for code bundled away from this package (a serverless
   * function, say). This package's own fonts/ unless given.
   */
  fontDirectory?: string;
  /**
   * Whether system fonts fill in glyphs Roboto lacks (CJK labels, for example): "auto", only when a label needs one
   * (scanning them takes a second or more), or false, never. "auto" unless given.
   */
  systemFonts?: "auto" | false;
}

interface ResvgModule {
  Resvg: new (svg: string, options: object) => { render(): { asPng(): Uint8Array; width: number; height: number } };
}

// @resvg/resvg-js is a native module with prebuilt binaries per platform. It is loaded only when a PNG is asked for,
// so every other command still runs where no binary could be installed.
function loadResvg(): ResvgModule {
  const requireModule = createRequire(import.meta.url);
  try {
    return requireModule("@resvg/resvg-js") as ResvgModule;
  } catch (error) {
    throw new Error(
      `PNG output needs @resvg/resvg-js, which could not be loaded on ${process.platform}-${process.arch} ` +
      `(${error instanceof Error ? error.message.split("\n")[0] : String(error)}). ` +
      "Use plandl compile to write an SVG instead."
    );
  }
}

/**
 * Rasterizes a PlanDL SVG (renderSvg's) to PNG bytes with resvg, setting its text in the Roboto this package ships.
 * Node only. Needs @resvg/resvg-js, a native module installed beside this package (an optional peer dependency).
 */
export function renderPng(svg: string, options: PngOptions = {}): { png: Uint8Array; width: number; height: number } {
  const { Resvg } = loadResvg();
  const fontFiles = FONT_FILES.map((file) => options.fontDirectory !== undefined ? `${options.fontDirectory}/${file}` : fileURLToPath(new URL(`../fonts/${file}`, import.meta.url)));
  const fitTo = options.scale !== undefined
    ? { mode: "zoom", value: options.scale }
    : { mode: "width", value: options.width ?? DEFAULT_PNG_WIDTH };
  const rendered = new Resvg(svg, {
    fitTo,
    font: {
      fontFiles,
      // System fonts only fill in glyphs the bundled fonts lack (CJK labels, for example). Scanning them takes
      // a second or more, so it happens only when a label needs it.
      loadSystemFonts: options.systemFonts !== false && needsSystemFonts(svg),
      defaultFontFamily: FONT_FAMILY,
      sansSerifFamily: FONT_FAMILY
    }
  }).render();
  return { png: rendered.asPng(), width: rendered.width, height: rendered.height };
}
