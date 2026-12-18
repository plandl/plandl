import { Color, MeshStandardMaterial, Path, PlaneGeometry, Shape, ShapeGeometry } from "three";
import type { BufferGeometry, Texture } from "three";
import type { Point } from "@plandl/core/internal";

// The land round the model: grass (textures.ts) out to the horizon. Two things keep it from looking like a tiled
// carpet: broad patches of lighter, darker and yellower grass, tens of metres across, worked out in the shader from
// the position on the ground, so they never repeat; and haze, which fades the far grass into the colour of the sky at
// the horizon. Both are fixed functions of the position, so the same view always looks the same.

/** How far the ground reaches from the middle of the model, in metres: to just short of the camera's far plane. */
export const GROUND_REACH = 450;
/** How many metres one copy of the grass texture covers (its recipe in textures.ts). */
export const GRASS_SIZE = 2;
/** Where the haze starts and where it hides the ground, in metres from the camera. */
const HAZE = { near: 60, far: 440 };

/**
 * The ground's shape, a square one unit across that the viewer scales to 2 × GROUND_REACH and centres on `centre`
 * (metres): a plain square, or one with holes where it is dug away over a basement and its window wells (plan
 * millimetres). Its texture coordinates run from 0 to 1 across it either way.
 */
export function groundGeometry(holes: readonly (readonly Point[])[] = [], centre: { x: number; y: number } = { x: 0, y: 0 }): BufferGeometry {
  if (holes.length === 0) return new PlaneGeometry(1, 1);
  const unit = (point: Point): [number, number] => [(point.x / 1000 - centre.x) / (2 * GROUND_REACH), (point.y / 1000 - centre.y) / (2 * GROUND_REACH)];
  const shape = new Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(0.5, 0.5);
  shape.lineTo(-0.5, 0.5);
  shape.closePath();
  for (const ring of holes) {
    const path = new Path();
    ring.forEach((point, index) => (index === 0 ? path.moveTo(...unit(point)) : path.lineTo(...unit(point))));
    path.closePath();
    shape.holes.push(path);
  }
  const geometry = new ShapeGeometry(shape);
  const uv = geometry.getAttribute("uv");
  for (let index = 0; index < uv.count; index += 1) uv.setXY(index, uv.getX(index) + 0.5, uv.getY(index) + 0.5);
  geometry.computeVertexNormals();
  return geometry;
}

export class GroundMaterial extends MeshStandardMaterial {
  private readonly haze = { value: new Color("#dbe8f4") };

  constructor(map: Texture | undefined) {
    super({ color: map ? "#ffffff" : "#a7b98a", roughness: 1, ...(map ? { map } : {}) });
    map?.repeat.set((2 * GROUND_REACH) / GRASS_SIZE, (2 * GROUND_REACH) / GRASS_SIZE);
    this.onBeforeCompile = (shader) => {
      shader.uniforms["hazeColour"] = this.haze;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vGround;")
        .replace("#include <uv_vertex>", `#include <uv_vertex>\nvGround = position.xy * ${(2 * GROUND_REACH).toFixed(1)};`);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
uniform vec3 hazeColour;
varying vec2 vGround;
float groundHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float groundNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(groundHash(i), groundHash(i + vec2(1.0, 0.0)), u.x), mix(groundHash(i + vec2(0.0, 1.0)), groundHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
{
  float broad = groundNoise(vGround / 23.0) * 0.6 + groundNoise(vGround / 7.3 + 17.0) * 0.4;
  float dry = smoothstep(0.55, 0.9, groundNoise(vGround / 41.0 + 5.0));
  diffuseColor.rgb *= mix(0.8, 1.12, broad);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.08, 0.72), dry * 0.55);
}`
        )
        .replace(
          "#include <tonemapping_fragment>",
          `{
  float haze = smoothstep(${HAZE.near.toFixed(1)}, ${HAZE.far.toFixed(1)}, length(vViewPosition));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColour, haze * haze);
}
#include <tonemapping_fragment>`
        );
    };
  }

  /** The colour the far ground fades to: the sky's at the horizon. */
  setHaze(colour: string): void {
    this.haze.value.set(colour);
  }
}
