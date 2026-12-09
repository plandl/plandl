import { BufferAttribute, Color, DataTexture, FloatType, NearestFilter, RedFormat, SRGBColorSpace, Vector3, Vector4 } from "three";
import type { BufferGeometry, Material as ThreeMaterial, Mesh } from "three";
import { autumnColour, clumpGrowth, clumpTurn, COVER_CLEARANCE, COVER_NONE, grassTint, PLANT_KINDS, SUMMER } from "./season.js";
import type { Colour, CoverGrid, Season } from "./season.js";

// How the viewer shows a season (season.ts) without building anything again, so a day dragged on the Sun panel is
// cheap even on a phone:
// - Snow is a few lines added to the materials' shaders: up-facing surfaces open to the sky (the cover grid in season.ts,
//   a small texture of the roofs and floors over the model) whiten in patches as the snow deepens, the patches drawn
//   from the position in the world, so they lie still and look the same every time. The grass out to the horizon and
//   the lawn take the season's tint as well.
// - Plants' leaves, blossom, flowers and fallen leaves are moved, not rebuilt: each part grows from or shrinks back
//   to its own middle (its tag), and takes its colour as a vertex colour, rewritten when the season changes. Being
//   real geometry, they cast the right shadows and ambient occlusion: a bare tree's shadow is its branches'.

/** The uniforms a viewer's snowy materials share: the snow's depth, the grass's tint, and the cover grid (season.ts). */
export class SeasonUniforms {
  readonly snowDepth = { value: 0 };
  readonly grassTint = { value: new Vector3(1, 1, 1) };
  readonly coverMap: { value: DataTexture };
  /** The grid's corner (metres) and one over its size. */
  readonly coverBounds = { value: new Vector4(0, 0, 1, 1) };

  constructor() {
    this.coverMap = { value: SeasonUniforms.texture({ minX: 0, minY: 0, sizeX: 1, sizeY: 1, width: 1, height: 1, data: new Float32Array([COVER_NONE]) }) };
  }

  private static texture(grid: CoverGrid): DataTexture {
    const texture = new DataTexture(grid.data, grid.width, grid.height, RedFormat, FloatType);
    texture.magFilter = NearestFilter;
    texture.minFilter = NearestFilter;
    texture.needsUpdate = true;
    return texture;
  }

  /** Takes a model's cover grid. */
  setCovers(grid: CoverGrid): void {
    this.coverMap.value.dispose();
    this.coverMap.value = SeasonUniforms.texture(grid);
    this.coverBounds.value.set(grid.minX, grid.minY, 1 / grid.sizeX, 1 / grid.sizeY);
  }

  /** Sets the snow and the grass for a season. */
  setSeason(season: Season): void {
    this.snowDepth.value = season.snow;
    const tint = grassTint(season);
    this.grassTint.value.set(tint[0], tint[1], tint[2]);
  }

  dispose(): void {
    this.coverMap.value.dispose();
  }
}

/** The colour of lying snow, a cool white (linear). */
const SNOW = new Color("#eef3f8");

/** GLSL: where snow lies at a point (metres): patches, then all of it, as it deepens; none under cover. */
const SNOW_COVER = `
uniform float snowDepth;
uniform vec3 grassTint;
uniform sampler2D coverMap;
uniform vec4 coverBounds;
float snowHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float snowNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(snowHash(i), snowHash(i + vec2(1.0, 0.0)), u.x), mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float snowCover(vec3 p) {
  if (snowDepth <= 0.0) return 0.0;
  vec2 cell = (p.xy - coverBounds.xy) * coverBounds.zw;
  if (cell.x >= 0.0 && cell.y >= 0.0 && cell.x < 1.0 && cell.y < 1.0 && texture2D(coverMap, cell).r - ${COVER_CLEARANCE.toFixed(3)} >= p.z) return 0.0;
  float n = snowNoise(p.xy / 1.9) * 0.6 + snowNoise(p.xy / 0.43 + 7.0) * 0.4;
  float edge = 1.0 - snowDepth * 1.15;
  return smoothstep(edge - 0.07, edge + 0.07, n);
}`;

/**
 * Adds snow to a material: on faces that look up (fully from about 45° up), where nothing covers them (the cover
 * grid). `grass` also tints it by the season, for the lawn, and lays snow on its edges too, so a plot's lawn is white
 * to the ground; `ground` is the grass out to the horizon. Keeps any onBeforeCompile the material had.
 */
export function addSnow(material: ThreeMaterial, uniforms: SeasonUniforms, options: { grass?: boolean; ground?: boolean } = {}): void {
  const before = material.onBeforeCompile.bind(material);
  const grassy = options.grass || options.ground;
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.uniforms["snowDepth"] = uniforms.snowDepth;
    shader.uniforms["grassTint"] = uniforms.grassTint;
    shader.uniforms["coverMap"] = uniforms.coverMap;
    shader.uniforms["coverBounds"] = uniforms.coverBounds;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSnowWorld;\nvarying float vSnowUp;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSnowWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSnowUp = normalize(mat3(modelMatrix) * objectNormal).z;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vSnowWorld;\nvarying float vSnowUp;\n${SNOW_COVER}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${grassy ? "diffuseColor.rgb *= grassTint;" : ""}`)
      .replace("#include <emissivemap_fragment>", `{
  float snowy = snowCover(vSnowWorld) * ${grassy ? "step(-0.5, vSnowUp)" : "smoothstep(0.25, 0.75, vSnowUp)"};
  vec3 snow = vec3(${SNOW.r.toFixed(4)}, ${SNOW.g.toFixed(4)}, ${SNOW.b.toFixed(4)}) * (0.92 + 0.08 * snowNoise(vSnowWorld.xy / 0.35 + 3.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, snow, snowy * 0.97);
}
#include <emissivemap_fragment>`);
  };
  // The shader's text depends on the options, so three.js must not share a program between different ones.
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|snow${grassy ? "+grass" : ""}`;
  material.needsUpdate = true;
}

/** What a plant material's parts are, for how they change: leaves, blossom or flowers, a flower bed's blooms, fallen leaves. */
export type PlantRole = "leaves" | "blossom" | "bloom" | "fallen";

const linear = (colour: Colour): Color => new Color().setRGB(colour[0], colour[1], colour[2], SRGBColorSpace);
const FRESH = linear([0.62, 0.78, 0.3]);
const BLOSSOM = [linear([1, 0.93, 0.95]), linear([0.98, 0.78, 0.86]), linear([1, 0.97, 0.97])];
const FRUIT = linear([0.78, 0.12, 0.1]);
const FLOWERS = [linear([0.75, 0.6, 0.9]), linear([0.95, 0.55, 0.75]), linear([0.98, 0.96, 0.98]), linear([0.86, 0.32, 0.55])];
const AUTUMN_LINEAR = new Map<string, Color>();

/**
 * A mesh of plant parts that changes with the season: its positions as built, its tags (four values a vertex: the
 * point its part grows from, in metres, and its kind plus its seed; -1 for a vertex of no plant), its role, and its
 * summer colour.
 */
export class PlantMesh {
  private readonly base: Float32Array;
  private readonly colours: Float32Array;
  private shown?: Season;

  constructor(readonly mesh: Mesh, private readonly tags: Float32Array, private readonly role: PlantRole, private readonly summer: Color) {
    const geometry = mesh.geometry as BufferGeometry;
    this.base = (geometry.getAttribute("position").array as Float32Array).slice();
    this.colours = new Float32Array(this.base.length);
    geometry.setAttribute("color", new BufferAttribute(this.colours, 3));
  }

  /** Grows, shrinks and colours the parts for a season; nothing to do if it is the season shown. */
  apply(season: Season): void {
    if (this.shown && SAME.every((key) => this.shown![key] === season[key])) return;
    this.shown = season;
    const geometry = this.mesh.geometry as BufferGeometry;
    const position = geometry.getAttribute("position") as BufferAttribute;
    const positions = position.array as Float32Array;
    const count = this.base.length / 3;
    let lastTag = NaN;
    let grow = 1;
    const colour = new Color();
    for (let v = 0; v < count; v += 1) {
      const w = this.tags[v * 4 + 3]!;
      const cx = this.tags[v * 4]!, cy = this.tags[v * 4 + 1]!, cz = this.tags[v * 4 + 2]!;
      // The parts' vertices come together, so work a part's growth and colour out once.
      if (w !== lastTag) {
        lastTag = w;
        if (w < 0) {
          grow = 1;
          colour.copy(this.role === "leaves" ? this.summer : WHITE);
        } else {
          const kind = Math.floor(w);
          const seed = w - kind;
          grow = this.grow(season, kind, seed);
          this.colour(season, kind, seed, colour);
        }
      }
      for (let k = 0; k < 3; k += 1) {
        const at = [cx, cy, cz][k]!;
        const index = v * 3 + k;
        positions[index] = w < 0 ? this.base[index]! : at + (this.base[index]! - at) * grow;
      }
      this.colours[v * 3] = colour.r;
      this.colours[v * 3 + 1] = colour.g;
      this.colours[v * 3 + 2] = colour.b;
    }
    position.needsUpdate = true;
    (geometry.getAttribute("color") as BufferAttribute).needsUpdate = true;
  }

  private grow(season: Season, kind: number, seed: number): number {
    switch (this.role) {
      // A fruit tree flowers before it leafs: its leaves hold back while the blossom is out.
      case "leaves": return clumpGrowth(kind === PLANT_KINDS.fruit ? season.leaves * (1 - 0.7 * season.blossom) : season.leaves, seed);
      case "bloom": return clumpGrowth(season.bloom, seed);
      case "fallen": return clumpGrowth(season.fallen, seed);
      default: return clumpGrowth(kind === 0 ? Math.max(season.blossom, season.fruit * 0.6) : season.flowering, seed);
    }
  }

  private colour(season: Season, kind: number, seed: number, into: Color): void {
    const variation = 0.9 + 0.2 * ((seed * 13.7) % 1);
    switch (this.role) {
      case "leaves": {
        into.copy(this.summer).lerp(FRESH, season.fresh * (0.6 + 0.4 * seed));
        into.lerp(autumn(kind, seed), clumpTurn(season.turn, seed));
        into.multiplyScalar(variation);
        return;
      }
      case "fallen": {
        into.copy(autumn(kind, seed)).multiplyScalar(0.75);
        return;
      }
      case "bloom": {
        into.copy(WHITE);
        return;
      }
      default: {
        if (kind === 0) {
          const ripe = season.fruit > season.blossom ? 1 : 0;
          into.copy(BLOSSOM[Math.floor(seed * BLOSSOM.length) % BLOSSOM.length]!).lerp(FRUIT, ripe);
        } else into.copy(FLOWERS[Math.floor(seed * FLOWERS.length) % FLOWERS.length]!);
      }
    }
  }
}

const WHITE = new Color(1, 1, 1);
const SAME: ReadonlyArray<keyof Season> = ["leaves", "turn", "fresh", "blossom", "flowering", "fruit", "bloom", "fallen"];

function autumn(kind: number, seed: number): Color {
  const key = `${kind}:${Math.floor(((seed * 7.31) % 1) * 4)}`;
  let found = AUTUMN_LINEAR.get(key);
  if (!found) AUTUMN_LINEAR.set(key, (found = linear(autumnColour(kind, seed))));
  return found;
}

/** The season the view shows without one given: summer. */
export const DEFAULT_SEASON = SUMMER;
