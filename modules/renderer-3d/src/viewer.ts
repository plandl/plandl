import {
  NeutralToneMapping,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  HalfFloatType,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget
} from "three";
import type { Camera, Object3D, Texture } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { hash, planarUvs, prism, shaped } from "./mesh.js";
import type { MeshSink } from "./mesh.js";
import type { Material, Scene3D, Solid } from "./scene.js";
import { sunVector } from "./sun.js";
import { textureFor } from "./textures.js";

// The three.js view of a Scene3D: drag to orbit, right-drag (or two fingers) to pan, pinch to zoom, or scroll once the
// model has been clicked.
// It draws only when something changes. The world is in metres with Z up, the plan's X and Y as drawn.
// Ideas from @chanmeng666/archlang-3d (MIT): cut the building away above a chosen storey, and keep a view button that
// puts the camera back.
// The look: soft light from a studio environment (three.js RoomEnvironment) and the sun, neutral tone mapping, textures
// drawn in code (textures.ts), furniture drawn from its parts (furniture.ts, mesh.ts), and on a desktop ambient
// occlusion (GTAO) once the model stops moving.

/** How each material looks: its colour (white under a texture, which brings its own), and how rough or shiny it is. */
const LOOKS: Readonly<Record<Material, { colour: string; roughness: number; metalness?: number; opacity?: number }>> = {
  "wall-top": { colour: "#3d434d", roughness: 0.9 },
  "outer-wall": { colour: "#ffffff", roughness: 0.92 },
  "inner-wall": { colour: "#ffffff", roughness: 0.92 },
  floor: { colour: "#ffffff", roughness: 0.6 },
  tile: { colour: "#ffffff", roughness: 0.35 },
  concrete: { colour: "#ffffff", roughness: 0.85 },
  roof: { colour: "#ffffff", roughness: 0.9 },
  terrace: { colour: "#ffffff", roughness: 0.85 },
  carport: { colour: "#ffffff", roughness: 0.8 },
  glass: { colour: "#cfe6f5", roughness: 0.05, opacity: 0.25 },
  door: { colour: "#f1ede6", roughness: 0.55 },
  frame: { colour: "#f7f7f4", roughness: 0.5 },
  stair: { colour: "#ffffff", roughness: 0.6 },
  railing: { colour: "#9fb3c4", roughness: 0.2, opacity: 0.4 },
  post: { colour: "#4a5568", roughness: 0.6, metalness: 0.3 },
  wood: { colour: "#ffffff", roughness: 0.6 },
  soft: { colour: "#ffffff", roughness: 0.95 },
  linen: { colour: "#ffffff", roughness: 0.95 },
  sanitary: { colour: "#fbfcfd", roughness: 0.2 },
  appliance: { colour: "#d5dbe1", roughness: 0.35, metalness: 0.2 },
  lacquer: { colour: "#f3f1ec", roughness: 0.45 },
  stone: { colour: "#ffffff", roughness: 0.6 },
  metal: { colour: "#c9cdd2", roughness: 0.3, metalness: 0.85 },
  dark: { colour: "#2b2f35", roughness: 0.45, metalness: 0.1 },
  car: { colour: "#2f5d9a", roughness: 0.28, metalness: 0.55 },
  brake: { colour: "#b3261e", roughness: 0.4 },
  water: { colour: "#3f93c4", roughness: 0.05, opacity: 0.85 },
  foliage: { colour: "#5e8a46", roughness: 0.9 },
  leaf: { colour: "#76a052", roughness: 0.9 },
  bark: { colour: "#6b5340", roughness: 0.95 }
};

const SEE_THROUGH: ReadonlySet<Material> = new Set(["glass", "railing", "water"]);
/** Glass and guards let light through; a pool's water lies below the deck and shades nothing. */
const NO_SHADOW: ReadonlySet<Material> = new Set(SEE_THROUGH);

/** Ambient occlusion only on a wide screen with a mouse: on a phone it costs too much for what it adds. */
function wantsOcclusion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(min-width: 768px) and (pointer: fine)").matches;
}

/**
 * GTAO that leaves out what cannot be seen or is see-through: glass, water, and cut-away storeys, which are only there
 * to cast their shadows. Without this they would darken what lies behind them.
 */
class SolidOcclusion extends GTAOPass {
  constructor(private readonly root: Scene, camera: Camera, width: number, height: number, private readonly skip: (object: Object3D) => boolean) {
    super(root, camera, width, height);
  }

  override render(...args: Parameters<GTAOPass["render"]>): void {
    const hidden: Object3D[] = [];
    this.root.traverse((object) => {
      if (object.visible && this.skip(object)) {
        object.visible = false;
        hidden.push(object);
      }
    });
    super.render(...args);
    for (const object of hidden) object.visible = true;
  }
}

/** Where the sun is, and which way north points on the drawing (degrees clockwise from its top). */
export interface ViewSun {
  azimuth: number;
  altitude: number;
  north: number;
}

export interface ViewOptions {
  /** Show the storeys up to this one (index, lowest first); higher storeys are cut away. Default: all. */
  storey?: number;
  /** Show the roof over the highest storey shown. Off by default, so its rooms can be seen from above. */
  roof?: boolean;
  /** Light the model by the sun from here; without it a soft fixed light. Below the horizon nothing is sunlit. */
  sun?: ViewSun;
}

interface Bucket extends MeshSink {
  material: Material;
  storey: number;
  ceiling: boolean;
  mesh?: Mesh;
}

/** A solid's triangles: its parts in their forms, or its block, with the floor finish on top. */
function draw(solid: Solid, index: number, bucket: (material: Material) => Bucket): void {
  if (solid.parts) {
    solid.parts.forEach((part, partIndex) => shaped(part.footprint, part.bottom, part.top, part.form, bucket(part.material), Math.floor(hash(index, partIndex) * 1e5)));
    return;
  }
  prism(solid.footprint, solid.bottom, solid.top, {
    caps: bucket(solid.material),
    ...(solid.finish ? { top: bucket(solid.finish) } : {}),
    sides: bucket(solid.sides ?? solid.material)
  });
}

export class PlanViewer3D {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(40, 4 / 3, 0.05, 500);
  private readonly controls: OrbitControls;
  private readonly hemisphere = new HemisphereLight("#eef4fb", "#a39a88", 0.9);
  private readonly ambient = new AmbientLight("#ffffff", 0.05);
  private readonly light = new DirectionalLight("#ffffff", 2.2);
  private readonly ground: Mesh;
  private readonly groundTexture?: Texture;
  private readonly environment: Texture;
  private readonly materials = new Map<Material, MeshStandardMaterial>();
  private composer?: EffectComposer;
  private readonly occlusion = wantsOcclusion();
  /** True while the reader turns, moves or zooms the model: it is drawn without ambient occlusion until they stop. */
  private moving = false;
  /** Draws nothing but still casts shadows: cut-away storeys keep shading the ones below. */
  private readonly ghost = new MeshStandardMaterial({ colorWrite: false, depthWrite: false });
  private buckets: Bucket[] = [];
  private model?: Scene3D;
  private options: ViewOptions = {};
  private frame = 0;
  private readonly resize: ResizeObserver;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "plandl-3d-canvas";
    container.append(this.canvas);
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    // Soft light from every side, as from a bright room: it gives shiny things something to reflect and fills the
    // shade. The environment is drawn with Y up; the model has Z up.
    const pmrem = new PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    this.scene.environment = this.environment;
    this.scene.environmentRotation.set(Math.PI / 2, 0, 0);
    this.scene.environmentIntensity = 0.5;
    this.scene.background = new Color("#eef2f6");
    this.camera.up.set(0, 0, 1);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.screenSpacePanning = true;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    this.controls.addEventListener("change", () => this.render());
    this.controls.addEventListener("start", () => {
      this.moving = true;
    });
    this.controls.addEventListener("end", () => {
      this.moving = false;
      this.render();
    });
    // The wheel scrolls the page until the reader starts using the model: then it zooms, while the pointer stays on it.
    this.controls.enableZoom = false;
    this.canvas.addEventListener("pointerdown", () => {
      this.controls.enableZoom = true;
    });
    this.canvas.addEventListener("pointerleave", () => {
      this.controls.enableZoom = false;
    });
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(4096, 4096);
    this.light.shadow.bias = -0.0004;
    this.light.shadow.normalBias = 0.02;
    this.light.shadow.radius = 3;
    this.scene.add(this.hemisphere, this.ambient, this.light, this.light.target);
    this.groundTexture = textureFor("ground");
    this.ground = new Mesh(new PlaneGeometry(1, 1), new MeshStandardMaterial({ color: this.groundTexture ? "#ffffff" : "#e4eadf", roughness: 1, ...(this.groundTexture ? { map: this.groundTexture } : {}) }));
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    for (const [name, look] of Object.entries(LOOKS) as Array<[Material, (typeof LOOKS)[Material]]>) {
      const seeThrough = SEE_THROUGH.has(name);
      const map = textureFor(name);
      this.materials.set(name, new MeshStandardMaterial({
        color: map ? "#ffffff" : look.colour,
        ...(map ? { map } : {}),
        roughness: look.roughness,
        metalness: look.metalness ?? 0,
        transparent: seeThrough,
        opacity: look.opacity ?? 1,
        depthWrite: !seeThrough,
        flatShading: name === "foliage" || name === "leaf"
      }));
    }
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(this.canvas);
  }

  /** Shows a new model. The camera stays where it is unless `resetCamera` or this is the first model. */
  show(model: Scene3D, options: ViewOptions = this.options, resetCamera = false): void {
    const first = !this.model;
    this.model = model;
    for (const bucket of this.buckets) {
      if (!bucket.mesh) continue;
      this.scene.remove(bucket.mesh);
      bucket.mesh.geometry.dispose();
    }
    const buckets = new Map<string, Bucket>();
    const bucketFor = (material: Material, solid: Solid): Bucket => {
      const name = `${material}|${solid.storey}|${solid.ceiling ? 1 : 0}`;
      let bucket = buckets.get(name);
      if (!bucket) {
        bucket = { material, storey: solid.storey, ceiling: solid.ceiling === true, positions: [], normals: [] };
        buckets.set(name, bucket);
      }
      return bucket;
    };
    model.solids.forEach((solid, index) => draw(solid, index, (material) => bucketFor(material, solid)));
    this.buckets = [...buckets.values()];
    for (const bucket of this.buckets) {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(bucket.positions), 3));
      geometry.setAttribute("normal", new BufferAttribute(new Float32Array(bucket.normals), 3));
      geometry.setAttribute("uv", new BufferAttribute(planarUvs(bucket.positions, bucket.normals), 2));
      geometry.computeBoundingSphere();
      const mesh = new Mesh(geometry, this.materials.get(bucket.material)!);
      mesh.castShadow = !NO_SHADOW.has(bucket.material);
      mesh.receiveShadow = !SEE_THROUGH.has(bucket.material);
      bucket.mesh = mesh;
      bucket.positions = [];
      bucket.normals = [];
      this.scene.add(mesh);
    }
    const { min, max } = model.bounds;
    const size = Math.max(max.x - min.x, max.y - min.y) / 1000;
    this.ground.scale.set(size * 6, size * 6, 1);
    // The grass keeps its real size however large the ground is.
    this.groundTexture?.repeat.set(size * 6 / 1.5, size * 6 / 1.5);
    this.ground.position.set((min.x + max.x) / 2000, (min.y + max.y) / 2000, model.ground / 1000 - 0.002);
    if (first || resetCamera) this.resetView();
    this.set(options);
  }

  /** Changes what is shown and how it is lit. */
  set(options: ViewOptions): void {
    this.options = options;
    const model = this.model;
    if (!model) return;
    const highest = model.storeys.length - 1;
    const cut = Math.min(options.storey ?? highest, highest);
    for (const bucket of this.buckets) {
      const shown = bucket.storey < cut || (bucket.storey === cut && (!bucket.ceiling || options.roof === true));
      // A cut-away solid still shades what is below it; those that cast no shadow simply go.
      bucket.mesh!.material = shown ? this.materials.get(bucket.material)! : this.ghost;
      bucket.mesh!.visible = shown || !NO_SHADOW.has(bucket.material);
    }
    this.light.visible = true;
    const sun = options.sun;
    let direction: { x: number; y: number; z: number };
    if (!sun) {
      direction = sunVector({ azimuth: 215, altitude: 48 }, 0);
      this.light.intensity = 3;
      this.hemisphere.intensity = 0.45;
      this.ambient.intensity = 0;
      this.scene.environmentIntensity = 0.35;
      (this.scene.background as Color).set("#eef2f6");
    } else if (sun.altitude <= 0) {
      direction = { x: 0, y: 0, z: 1 };
      this.light.visible = false;
      this.hemisphere.intensity = 0.35;
      this.ambient.intensity = 0.05;
      this.scene.environmentIntensity = 0.12;
      (this.scene.background as Color).set("#2b3442");
    } else {
      direction = sunVector(sun, sun.north);
      // Soft sky light, so the sun's patches stand out; warmer and weaker near the horizon.
      const low = Math.min(1, sun.altitude / 25);
      this.light.color.set(low < 1 ? new Color("#ffcf8a").lerp(new Color("#fff8ec"), low) : "#fff8ec");
      this.light.intensity = 2.8 + 0.6 * low;
      this.hemisphere.intensity = 0.3 + 0.15 * low;
      this.ambient.intensity = 0;
      this.scene.environmentIntensity = 0.25 + 0.1 * low;
      (this.scene.background as Color).set(low < 1 ? new Color("#f3d9b8").lerp(new Color("#dbe8f4"), low) : "#dbe8f4");
    }
    this.aimLight(direction);
    this.render();
  }

  /** Points the light at the model, its shadow camera wide enough for the longest shadow (capped for a sun near the horizon). */
  private aimLight(direction: { x: number; y: number; z: number }): void {
    const { min, max } = this.model!.bounds;
    const centre = new Vector3((min.x + max.x) / 2000, (min.y + max.y) / 2000, (min.z + max.z) / 2000);
    const flat = Math.hypot(direction.x, direction.y);
    const shadow = direction.z > 0 ? Math.min(((max.z - this.model!.ground) / 1000) * flat / direction.z, 60) : 0;
    const radius = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2000 + 0.5 + shadow;
    this.light.target.position.copy(centre);
    this.light.position.copy(centre).addScaledVector(new Vector3(direction.x, direction.y, direction.z).normalize(), radius * 2);
    const camera = this.light.shadow.camera;
    camera.left = -radius;
    camera.right = radius;
    camera.top = radius;
    camera.bottom = -radius;
    camera.near = 0.1;
    camera.far = radius * 4;
    camera.updateProjectionMatrix();
    this.light.target.updateMatrixWorld();
  }

  /** Puts the camera back: looking at the whole plan from the front left, above it. */
  resetView(): void {
    if (!this.model) return;
    const { min, max } = this.model.bounds;
    const centre = new Vector3((min.x + max.x) / 2000, (min.y + max.y) / 2000, (min.z + max.z) / 4000);
    const radius = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2000;
    const distance = radius / Math.sin((this.camera.fov * Math.PI) / 360) * 1.05;
    this.camera.position.copy(centre).addScaledVector(new Vector3(-0.45, -1, 1.05).normalize(), distance);
    this.controls.target.copy(centre);
    this.controls.update();
    this.render();
  }

  /** Looks straight down on the plan, top of the drawing up. */
  topView(): void {
    if (!this.model) return;
    const { min, max } = this.model.bounds;
    const centre = new Vector3((min.x + max.x) / 2000, (min.y + max.y) / 2000, 0);
    const radius = Math.max(max.x - min.x, (max.y - min.y) * this.camera.aspect) / 2000;
    const distance = radius / Math.tan((this.camera.fov * Math.PI) / 360) / this.camera.aspect * 1.1 + max.z / 1000;
    this.camera.position.set(centre.x, centre.y - 0.001, distance);
    this.controls.target.copy(centre);
    this.controls.update();
    this.render();
  }

  private fit(): void {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    this.composer?.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.render();
  }

  /** Draws on the next frame. */
  render(): void {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (this.occlusion && !this.moving) this.withOcclusion().render();
      else this.renderer.render(this.scene, this.camera);
    });
  }

  /** The passes that add ambient occlusion: the scene, GTAO over it, then tone mapping and colour space. */
  private withOcclusion(): EffectComposer {
    if (this.composer) return this.composer;
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    // Multisampled, so edges stay smooth as with the antialiased canvas.
    const target = new WebGLRenderTarget(width, height, { type: HalfFloatType, samples: 4 });
    const composer = new EffectComposer(this.renderer, target);
    composer.setPixelRatio(this.renderer.getPixelRatio());
    composer.setSize(width, height);
    composer.addPass(new RenderPass(this.scene, this.camera));
    const skip = (object: Object3D): boolean => {
      if (!(object instanceof Mesh)) return false;
      const material = object.material as MeshStandardMaterial;
      return material === this.ghost || material.transparent;
    };
    const occlusion = new SolidOcclusion(this.scene, this.camera, width, height, skip);
    occlusion.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1, thickness: 1, scale: 1.4, samples: 16 });
    occlusion.blendIntensity = 1;
    composer.addPass(occlusion);
    composer.addPass(new OutputPass());
    this.composer = composer;
    return composer;
  }

  dispose(): void {
    this.resize.disconnect();
    cancelAnimationFrame(this.frame);
    this.controls.dispose();
    for (const bucket of this.buckets) bucket.mesh?.geometry.dispose();
    for (const material of this.materials.values()) {
      material.map?.dispose();
      material.dispose();
    }
    this.groundTexture?.dispose();
    this.environment.dispose();
    this.composer?.dispose();
    this.ghost.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
