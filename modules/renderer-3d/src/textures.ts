import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import type { Material } from "./scene.js";

// Surface textures drawn in code on a canvas when the 3D view opens: floorboards, tiles, paving, plaster, grass, fabric
// and wood grain. Nothing is downloaded, and each is drawn from a fixed seed, so it looks the same every time. Texture
// coordinates are in metres (mesh.ts planarUvs), so `size` is how many metres one copy of the picture covers.

type Paint = (g: CanvasRenderingContext2D, px: number, random: () => number) => void;

interface TextureRecipe {
  px: number;
  size: number;
  paint: Paint;
}

/** A small fixed pseudo-random sequence (a linear congruential generator). */
function sequence(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Speckles of light and dark over a base colour: plaster, render, concrete, stone. */
function speckle(base: string, count: number, strength: number, sizes: [number, number]): Paint {
  return (g, px, random) => {
    g.fillStyle = base;
    g.fillRect(0, 0, px, px);
    for (let k = 0; k < count; k += 1) {
      const light = random() < 0.5;
      g.fillStyle = light ? `rgba(255,255,255,${strength * random()})` : `rgba(60,50,40,${strength * random()})`;
      const r = sizes[0] + random() * (sizes[1] - sizes[0]);
      // Wrap at the edges so the texture tiles without a seam.
      const x = random() * px;
      const y = random() * px;
      for (const [dx, dy] of [[0, 0], [-px, 0], [0, -px], [-px, -px]] as const) {
        g.beginPath();
        g.arc(x + dx, y + dy, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  };
}

/** Rows of boards, each a little lighter or darker, with grain along them and a dark joint round each. */
function boards(hue: number, saturation: number, lightness: number, rows: number): Paint {
  return (g, px, random) => {
    const h = px / rows;
    for (let row = 0; row < rows; row += 1) {
      let x = -random() * px * 0.6;
      while (x < px) {
        const length = px * (0.35 + random() * 0.45);
        g.fillStyle = `hsl(${hue + (random() - 0.5) * 4} ${saturation + (random() - 0.5) * 8}% ${lightness + (random() - 0.5) * 9}%)`;
        g.fillRect(x, row * h, length, h);
        for (let k = 0; k < 10; k += 1) {
          const y = row * h + random() * h;
          g.strokeStyle = `rgba(70,45,20,${0.04 + random() * 0.07})`;
          g.lineWidth = 0.6 + random();
          g.beginPath();
          g.moveTo(x, y);
          g.bezierCurveTo(x + length / 3, y + (random() - 0.5) * h * 0.3, x + (2 * length) / 3, y + (random() - 0.5) * h * 0.3, x + length, y);
          g.stroke();
        }
        g.fillStyle = "rgba(50,32,15,0.35)";
        g.fillRect(x, row * h, 1.5, h);
        x += length;
      }
      g.fillStyle = "rgba(50,32,15,0.4)";
      g.fillRect(0, row * h, px, 1.5);
    }
  };
}

/** Square tiles or paving slabs with joints, each a shade apart. */
function tiles(base: [number, number, number], across: number, joint: string, jointWidth: number, variation: number, staggered = false): Paint {
  return (g, px, random) => {
    g.fillStyle = joint;
    g.fillRect(0, 0, px, px);
    const size = px / across;
    for (let row = 0; row < across; row += 1) {
      const shift = staggered && row % 2 === 1 ? size / 2 : 0;
      for (let column = -1; column < across; column += 1) {
        const shade = (random() - 0.5) * variation;
        g.fillStyle = `hsl(${base[0]} ${base[1]}% ${base[2] + shade}%)`;
        g.fillRect(column * size + shift + jointWidth / 2, row * size + jointWidth / 2, size - jointWidth, size - jointWidth);
      }
    }
    speckle("rgba(0,0,0,0)", px * 2, 0.06, [0.5, 1.5])(g, px, random);
  };
}

/** A woven cloth: fine threads both ways over a base colour. */
function weave(base: string): Paint {
  return (g, px, random) => {
    g.fillStyle = base;
    g.fillRect(0, 0, px, px);
    for (let y = 0; y < px; y += 2) {
      g.fillStyle = `rgba(0,0,0,${0.03 + random() * 0.04})`;
      g.fillRect(0, y, px, 1);
    }
    for (let x = 0; x < px; x += 2) {
      g.fillStyle = `rgba(255,255,255,${0.03 + random() * 0.04})`;
      g.fillRect(x, 0, 1, px);
    }
  };
}

/** Long wood grain running along x. */
function grain(base: string): Paint {
  return (g, px, random) => {
    g.fillStyle = base;
    g.fillRect(0, 0, px, px);
    for (let k = 0; k < 70; k += 1) {
      const y = random() * px;
      g.strokeStyle = `rgba(80,50,25,${0.05 + random() * 0.08})`;
      g.lineWidth = 0.5 + random() * 1.5;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(px / 3, y + (random() - 0.5) * 8, (2 * px) / 3, y + (random() - 0.5) * 8, px, y);
      g.stroke();
    }
  };
}

/** Blades of grass over a green ground. */
const grass = (base: string): Paint => (g, px, random) => {
  g.fillStyle = base;
  g.fillRect(0, 0, px, px);
  for (let k = 0; k < px * px * 0.12; k += 1) {
    g.fillStyle = `hsla(${72 + random() * 30} ${18 + random() * 16}% ${38 + random() * 26}% / 0.5)`;
    g.fillRect(random() * px, random() * px, 1.2, 2.5 + random() * 2);
  }
};

const RECIPES: Partial<Record<Material | "ground", TextureRecipe>> = {
  floor: { px: 512, size: 2.4, paint: boards(33, 42, 66, 10) },
  stair: { px: 256, size: 1.2, paint: grain("#c9a57a") },
  tile: { px: 256, size: 0.9, paint: tiles([40, 8, 86], 3, "#b9b5ad", 3, 4) },
  concrete: { px: 256, size: 2.5, paint: speckle("#b9b7b2", 2500, 0.12, [0.6, 3]) },
  terrace: { px: 512, size: 2.4, paint: tiles([38, 9, 74], 4, "#8d8a83", 5, 8, true) },
  "outer-wall": { px: 256, size: 2, paint: speckle("#ece6da", 4000, 0.035, [0.8, 3]) },
  "inner-wall": { px: 256, size: 2, paint: speckle("#f6f3ec", 2000, 0.02, [1, 4]) },
  roof: { px: 256, size: 2, paint: speckle("#8b939c", 4000, 0.1, [0.6, 2.5]) },
  carport: { px: 256, size: 2, paint: speckle("#b4bbc3", 3000, 0.08, [0.6, 2.5]) },
  stone: { px: 256, size: 0.8, paint: speckle("#d8d3c9", 3500, 0.12, [0.5, 2]) },
  soft: { px: 128, size: 0.3, paint: weave("#9aa7b4") },
  linen: { px: 128, size: 0.25, paint: weave("#f3f0e9") },
  wood: { px: 256, size: 1, paint: grain("#b58c62") },
  lawn: { px: 256, size: 1.5, paint: grass("#9dbb7c") },
  ground: { px: 256, size: 1.5, paint: grass("#a3b486") }
};

/** The texture for a material, drawn now, or undefined for a plain colour. Each call draws a new one. */
export function textureFor(material: Material | "ground"): CanvasTexture | undefined {
  const recipe = RECIPES[material];
  if (!recipe || typeof document === "undefined") return undefined;
  const canvas = document.createElement("canvas");
  canvas.width = recipe.px;
  canvas.height = recipe.px;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  let seed = 7;
  for (const character of material) seed = Math.imul(seed, 31) + character.charCodeAt(0);
  recipe.paint(context, recipe.px, sequence(seed));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  texture.repeat.set(1 / recipe.size, 1 / recipe.size);
  return texture;
}
