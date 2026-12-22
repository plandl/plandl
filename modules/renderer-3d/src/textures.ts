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

/**
 * Brickwork in stretcher bond: `courses` courses up the texture, each brick three times as long as it is high, every
 * course half a brick along from the last, each brick a shade apart, in pale mortar.
 */
function bricks(courses: number): Paint {
  return (g, px, random) => {
    const h = px / courses;
    const w = h * 3.2;
    const across = Math.round(px / w);
    const length = px / across;
    g.fillStyle = "#c9c0b2";
    g.fillRect(0, 0, px, px);
    for (let row = 0; row < courses; row += 1) {
      const shift = row % 2 === 0 ? 0 : length / 2;
      for (let column = -1; column < across; column += 1) {
        const tint = (random() - 0.5) * 30;
        g.fillStyle = `rgb(${150 + tint},${72 + tint / 2},${52 + tint / 3})`;
        g.fillRect(column * length + shift + 1.5, row * h + 1.5, length - 3, h - 3);
      }
    }
    speckle("rgba(0,0,0,0)", px * 2, 0.1, [0.5, 1.5])(g, px, random);
  };
}

/**
 * Clay roof tiles in courses, each course half a tile along from the last, a shade apart, darker at its foot where the
 * next course overlaps it. Courses run along x (the eaves), and up the slope is y.
 */
function rooftiles(courses: number, across: number): Paint {
  return (g, px, random) => {
    const h = px / courses;
    const w = px / across;
    g.fillStyle = "#4a2a20";
    g.fillRect(0, 0, px, px);
    for (let row = 0; row < courses; row += 1) {
      const shift = row % 2 === 0 ? 0 : w / 2;
      for (let column = -1; column < across; column += 1) {
        const tint = (random() - 0.5) * 18;
        const y = px - (row + 1) * h;
        const shade = g.createLinearGradient(0, y, 0, y + h);
        shade.addColorStop(0, `rgb(${142 + tint},${70 + tint / 2},${50 + tint / 4})`);
        shade.addColorStop(1, `rgb(${110 + tint},${50 + tint / 2},${38 + tint / 4})`);
        g.fillStyle = shade;
        g.fillRect(column * w + shift + 1, y, w - 2, h - 2);
      }
    }
    speckle("rgba(0,0,0,0)", px * 2, 0.08, [0.5, 1.5])(g, px, random);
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

/**
 * Tongue-and-groove softwood boards standing side by side, as a sauna is lined: `boards` columns across, each a shade
 * apart, with fine grain up them, a few small knots, and at each joint the dark V of the groove and a light edge
 * beside it. Everything wraps at the edges, so it tiles without a seam.
 */
function panelling(hue: number, saturation: number, lightness: number, boards: number): Paint {
  return (g, px, random) => {
    const w = px / boards;
    for (let board = 0; board < boards; board += 1) {
      const x0 = board * w;
      g.fillStyle = `hsl(${hue + (random() - 0.5) * 5} ${saturation + (random() - 0.5) * 10}% ${lightness + (random() - 0.5) * 6}%)`;
      g.fillRect(x0, 0, w, px);
      // Grain: fine lines up the board, wavering a little, meeting themselves at the top and bottom.
      for (let k = 0; k < 9; k += 1) {
        const x = x0 + 2 + random() * (w - 4);
        const sway = (random() - 0.5) * w * 0.25;
        g.strokeStyle = `rgba(150,105,55,${0.05 + random() * 0.08})`;
        g.lineWidth = 0.5 + random() * 1.2;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + sway, px / 3, x - sway, (2 * px) / 3, x, px);
        g.stroke();
      }
      // Now and then a small knot, kept off the board's edges.
      if (random() < 0.2) {
        const x = x0 + w * (0.3 + random() * 0.4);
        const y = px * (0.1 + random() * 0.8);
        const r = w * (0.05 + random() * 0.05);
        for (const [scale, alpha] of [[2.6, 0.05], [1.7, 0.08], [1, 0.28]] as const) {
          g.fillStyle = `rgba(120,75,35,${alpha})`;
          g.beginPath();
          g.ellipse(x, y, r * scale * 0.8, r * scale * 1.3, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
      // The joint: the groove's shadow, and the next board's edge catching the light.
      g.fillStyle = "rgba(90,60,30,0.45)";
      g.fillRect(x0, 0, 2, px);
      g.fillStyle = "rgba(255,250,240,0.3)";
      g.fillRect(x0 + 2, 0, 1, px);
    }
  };
}

/**
 * Duckboards: slats of wood along x with dark gaps between them, where the tiled floor shows in their shadow. Each slat
 * is a shade apart, with grain along it and its ends staggered.
 */
function duckboards(hue: number, saturation: number, lightness: number, slats: number, gap: number): Paint {
  return (g, px, random) => {
    const h = px / slats;
    g.fillStyle = "#5a5650";
    g.fillRect(0, 0, px, px);
    for (let slat = 0; slat < slats; slat += 1) {
      const y = slat * h + gap / 2;
      g.fillStyle = `hsl(${hue + (random() - 0.5) * 5} ${saturation + (random() - 0.5) * 10}% ${lightness + (random() - 0.5) * 8}%)`;
      g.fillRect(0, y, px, h - gap);
      for (let k = 0; k < 6; k += 1) {
        const at = y + 1 + random() * (h - gap - 2);
        g.strokeStyle = `rgba(110,75,40,${0.06 + random() * 0.08})`;
        g.lineWidth = 0.5 + random();
        g.beginPath();
        g.moveTo(0, at);
        g.bezierCurveTo(px / 3, at + (random() - 0.5) * 3, (2 * px) / 3, at + (random() - 0.5) * 3, px, at);
        g.stroke();
      }
      // Rounded edges: a lighter top edge and a darker bottom one.
      g.fillStyle = "rgba(255,245,230,0.25)";
      g.fillRect(0, y, px, 1.5);
      g.fillStyle = "rgba(60,40,20,0.3)";
      g.fillRect(0, y + h - gap - 1.5, px, 1.5);
    }
  };
}

/**
 * A lawn: soft patches of lighter, darker and yellower green, then thousands of short blades leaning a little either
 * way, a few dry ones and a few shadows between the clumps. Everything wraps at the edges, so it tiles without a seam.
 */
const grass = (hue: number, saturation: number, lightness: number): Paint => (g, px, random) => {
  const wrapped = (x: number, y: number, reach: number, draw: (x: number, y: number) => void): void => {
    for (const dx of [0, -px, px]) {
      for (const dy of [0, -px, px]) {
        if (x + dx < -reach || x + dx > px + reach || y + dy < -reach || y + dy > px + reach) continue;
        draw(x + dx, y + dy);
      }
    }
  };
  g.fillStyle = `hsl(${hue} ${saturation}% ${lightness}%)`;
  g.fillRect(0, 0, px, px);
  // Patches a few blades across.
  for (let k = 0; k < 90; k += 1) {
    const r = px * (0.04 + random() * 0.1);
    const shade = `hsla(${hue + (random() - 0.5) * 24} ${saturation + (random() - 0.3) * 20}% ${lightness + (random() - 0.5) * 18}%`;
    wrapped(random() * px, random() * px, r, (x, y) => {
      const patch = g.createRadialGradient(x, y, 0, x, y, r);
      patch.addColorStop(0, `${shade} / 0.35)`);
      patch.addColorStop(1, `${shade} / 0)`);
      g.fillStyle = patch;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    });
  }
  // Blades in a few dozen shades, drawn darkest first so the light tips lie on top; each shade is one stroke.
  const shades = Array.from({ length: 40 }, (_, k) => {
    const dry = k % 20 === 19;
    const l = dry ? 58 : lightness - 16 + (k / 40) * 26 + (random() - 0.5) * 8;
    return {
      l,
      style: dry
        ? `hsla(${48 + random() * 10} ${30 + random() * 15}% ${l}% / 0.8)`
        : `hsla(${hue - 10 + random() * 26} ${saturation - 6 + random() * 22}% ${l}% / ${0.55 + random() * 0.4})`,
      width: 0.7 + random() * 0.8,
      blades: [] as number[]
    };
  });
  const blades = Math.round(px * px * 0.09);
  for (let k = 0; k < blades; k += 1) {
    const shade = shades[Math.floor(random() * shades.length)]!;
    shade.blades.push(random() * px, random() * px, (random() - 0.5) * 2.4, 2.5 + random() * 4);
  }
  for (const shade of [...shades].sort((p, q) => p.l - q.l)) {
    g.strokeStyle = shade.style;
    g.lineWidth = shade.width;
    g.beginPath();
    for (let k = 0; k < shade.blades.length; k += 4) {
      const [x0, y0, lean, length] = shade.blades.slice(k, k + 4) as [number, number, number, number];
      wrapped(x0, y0, 8, (x, y) => {
        g.moveTo(x, y);
        g.lineTo(x + lean, y - length);
      });
    }
    g.stroke();
  }
  // Specks of shade down among the blades.
  for (let k = 0; k < px * 1.5; k += 1) {
    g.fillStyle = `hsla(${hue + 10} 40% 14% / ${0.15 + random() * 0.2})`;
    g.fillRect(random() * px, random() * px, 1 + random() * 1.5, 1 + random() * 1.5);
  }
};

const RECIPES: Partial<Record<Material | "ground", TextureRecipe>> = {
  floor: { px: 512, size: 2.4, paint: boards(33, 42, 66, 10) },
  stair: { px: 256, size: 1.2, paint: grain("#c9a57a") },
  tile: { px: 256, size: 0.9, paint: tiles([40, 8, 86], 3, "#b9b5ad", 3, 4) },
  concrete: { px: 256, size: 2.5, paint: speckle("#b9b7b2", 2500, 0.12, [0.6, 3]) },
  terrace: { px: 512, size: 2.4, paint: tiles([38, 9, 74], 4, "#8d8a83", 5, 8, true) },
  "outer-wall": { px: 256, size: 2, paint: speckle("#ece6da", 4000, 0.035, [0.8, 3]) },
  "inner-wall": { px: 512, size: 1.5, paint: speckle("#efeeea", 9000, 0.03, [0.5, 1.4]) },
  roof: { px: 256, size: 2, paint: speckle("#8b939c", 4000, 0.1, [0.6, 2.5]) },
  "roof-tile": { px: 256, size: 2.4, paint: rooftiles(8, 8) },
  brick: { px: 256, size: 0.6, paint: bricks(8) },
  carport: { px: 256, size: 2, paint: speckle("#b4bbc3", 3000, 0.08, [0.6, 2.5]) },
  stone: { px: 256, size: 0.8, paint: speckle("#d8d3c9", 3500, 0.12, [0.5, 2]) },
  soft: { px: 128, size: 0.3, paint: weave("#9aa7b4") },
  linen: { px: 128, size: 0.25, paint: weave("#f3f0e9") },
  wood: { px: 256, size: 1, paint: grain("#b58c62") },
  // Pale spruce or aspen, ten boards of 96mm to a copy.
  panel: { px: 512, size: 0.96, paint: panelling(36, 50, 77, 10) },
  // Slats of 72mm with 13mm gaps.
  duckboard: { px: 512, size: 0.85, paint: duckboards(32, 40, 64, 10, 8) },
  coir: { px: 256, size: 0.3, paint: speckle("#a47c4c", 9000, 0.3, [0.5, 1.6]) },
  lawn: { px: 512, size: 2, paint: grass(88, 34, 44) },
  ground: { px: 512, size: 2, paint: grass(84, 30, 45) }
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
