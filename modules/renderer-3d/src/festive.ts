import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  Points,
  PointsMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3
} from "three";
import type { Material as ThreeMaterial } from "three";
import { solidShown } from "./cut.js";
import type { FestiveString } from "./scene.js";

// The Christmas decorations in the 3D view (scene.ts FestiveString), shown from 25 November to 25 January
// (season.ts festive): bulbs under the eaves, a garland round the front door, lights winding up each conifer to a star,
// and on every other tree, warm-white lights up its trunk and through its crown.
// By day the bulbs are small coloured beads; as the house lights come on (daylight.ts lampsOn) they brighten and each
// glows with a soft halo, drawn additively so the glow adds up where bulbs crowd together.

/** A bulb's radius, and the size of its halo at night, m. */
const BULB_RADIUS = 0.03;
const HALO_SIZE = 0.55;
/** The star on a conifer: its radius and its halo, m. */
const STAR_RADIUS = 0.16;
const STAR_HALO = 1.4;
/** How bright a bulb is by day and at night, as a multiplier on its colour. */
const BULB_DAY = 0.7;
const BULB_NIGHT = 1.6;

/** Warm white along the eaves and on the garland; a conifer's lights in many colours, a star in gold. */
const WARM = "#ffc86e";
const TREE_COLOURS = ["#ff3b30", "#ffcc33", "#3d7bff", "#30d158", "#ff9f0a", "#bf5af2"];
const STAR_COLOUR = "#ffd54a";

/** A round halo, bright in the middle and fading to nothing at its edge; white, the bulb's colour tints it. */
function haloTexture(): CanvasTexture | undefined {
  if (typeof document === "undefined") return undefined;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d");
  if (!g) return undefined;
  const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.18, "rgba(255,255,255,0.75)");
  gradient.addColorStop(0.5, "rgba(255,255,255,0.18)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gradient;
  g.fillRect(0, 0, size, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Plan millimetres, three values a point, as three.js points in metres. */
function vectors(values: number[]): Vector3[] {
  const out: Vector3[] = [];
  for (let k = 0; k + 2 < values.length; k += 3) out.push(new Vector3(values[k]! / 1000, values[k + 1]! / 1000, values[k + 2]! / 1000));
  return out;
}

interface Shown {
  string: FestiveString;
  group: Group;
  halos: Points[];
}

export class FestiveLights {
  /** Everything the decorations draw, added once to the scene. */
  readonly group = new Group();
  private shown: Shown[] = [];
  private readonly bulbGeometry = new SphereGeometry(BULB_RADIUS, 8, 6);
  private readonly starGeometry = new OctahedronGeometry(STAR_RADIUS, 0);
  private readonly bulbMaterial = new MeshBasicMaterial({ toneMapped: false });
  private readonly starMaterial = new MeshBasicMaterial({ toneMapped: false });
  private readonly halo = haloTexture();
  private readonly haloMaterial: PointsMaterial;
  private readonly starHaloMaterial: PointsMaterial;

  /** `garland`: what the door's garland is made of, the evergreen needles of the scene. */
  constructor(private readonly garland: ThreeMaterial) {
    this.group.name = "festive";
    this.starMaterial.color.set(STAR_COLOUR);
    const halo = { map: this.halo, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, sizeAttenuation: true, toneMapped: false };
    this.haloMaterial = new PointsMaterial({ ...halo, size: HALO_SIZE });
    this.starHaloMaterial = new PointsMaterial({ ...halo, size: STAR_HALO });
  }

  /** Builds the decorations of a new model, hidden until `show` says it is their season. */
  build(festive: FestiveString[]): void {
    this.clear();
    const matrix = new Matrix4();
    const colour = new Color();
    for (const string of festive) {
      const group = new Group();
      group.visible = false;
      const halos: Points[] = [];
      const bulbs = vectors(string.bulbs);
      const colours = new Float32Array(bulbs.length * 3);
      if (bulbs.length > 0) {
        const mesh = new InstancedMesh(this.bulbGeometry, this.bulbMaterial, bulbs.length);
        bulbs.forEach((bulb, k) => {
          mesh.setMatrixAt(k, matrix.makeTranslation(bulb.x, bulb.y, bulb.z));
          colour.set(string.kind === "tree" ? TREE_COLOURS[k % TREE_COLOURS.length]! : WARM);
          mesh.setColorAt(k, colour);
          colours.set([colour.r, colour.g, colour.b], k * 3);
        });
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        group.add(mesh);
        halos.push(this.points(bulbs, colours, this.haloMaterial));
      }
      if (string.garland) {
        const curve = new CatmullRomCurve3(vectors(string.garland.path), false, "centripetal");
        const tube = new Mesh(new TubeGeometry(curve, 64, string.garland.radius / 1000, 8, false), this.garland);
        tube.castShadow = true;
        tube.receiveShadow = true;
        group.add(tube);
      }
      if (string.star) {
        const at = new Vector3(string.star.x / 1000, string.star.y / 1000, string.star.z / 1000);
        const star = new Mesh(this.starGeometry, this.starMaterial);
        star.position.copy(at);
        star.scale.set(1, 0.35, 1.3);
        group.add(star);
        halos.push(this.points([at], new Float32Array(new Color(STAR_COLOUR).toArray()), this.starHaloMaterial));
      }
      for (const points of halos) group.add(points);
      this.group.add(group);
      this.shown.push({ string, group, halos });
    }
  }

  /**
   * Shows the decorations in their season (`festive`) on the storeys shown (cut.ts), those under the eaves with the
   * roof; `glow` from 0 by day to 1 at night, as the house lights come on.
   */
  show(festive: boolean, glow: number, cut: number, roof: boolean): void {
    const bright = BULB_DAY + (BULB_NIGHT - BULB_DAY) * glow;
    this.bulbMaterial.color.setScalar(bright);
    this.starMaterial.color.set(STAR_COLOUR).multiplyScalar(bright);
    this.haloMaterial.opacity = glow;
    this.starHaloMaterial.opacity = glow;
    for (const { string, group, halos } of this.shown) {
      group.visible = festive && solidShown(string, cut, roof);
      for (const points of halos) points.visible = glow > 0.01;
    }
  }

  dispose(): void {
    this.clear();
    this.bulbGeometry.dispose();
    this.starGeometry.dispose();
    this.bulbMaterial.dispose();
    this.starMaterial.dispose();
    this.haloMaterial.dispose();
    this.starHaloMaterial.dispose();
    this.halo?.dispose();
  }

  private points(at: Vector3[], colours: Float32Array, material: PointsMaterial): Points {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(at.flatMap((point) => [point.x, point.y, point.z])), 3));
    geometry.setAttribute("color", new BufferAttribute(colours, 3));
    const points = new Points(geometry, material);
    points.renderOrder = 2;
    points.visible = false;
    return points;
  }

  private clear(): void {
    for (const { group } of this.shown) {
      this.group.remove(group);
      group.traverse((object) => {
        if (object instanceof InstancedMesh) object.dispose();
        else if (object instanceof Points || (object instanceof Mesh && object.geometry instanceof TubeGeometry)) object.geometry.dispose();
      });
    }
    this.shown = [];
  }
}
