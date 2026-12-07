import {
  NeutralToneMapping,
  AdditiveBlending,
  AmbientLight,
  CanvasTexture,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  HalfFloatType,
  FrontSide,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  PMREMGenerator,
  Quaternion,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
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
import { hash, planarUvs, prism, shaped, triangles } from "./mesh.js";
import type { MeshSink } from "./mesh.js";
import type { Point } from "@plandl/core";
import type { Material, Scene3D, Solid } from "./scene.js";
import { kelvinColour, LAMP_TEMPERATURE, lampsOn, skyLight, sunColour, sunStrength } from "./daylight.js";
import { normalizeDegrees, northVector, screenBearing, sunVector } from "./sun.js";
import { GROUND_REACH, GroundMaterial } from "./ground.js";
import { SkyDome } from "./sky.js";
import { textureFor } from "./textures.js";
import { EYE_HEIGHT, WalkWorld } from "./walk.js";
import type { Walker } from "./walk.js";

// The three.js view of a Scene3D: drag to orbit, right-drag (or two fingers) to pan, pinch to zoom, or scroll once the
// model has been clicked. Walk mode puts the camera at eye height inside the house instead (walk.ts moves it): drag
// to look round, W A S D or the arrow keys to walk, click the floor to walk there, Esc to stop.
// It draws only when something changes. The world is in metres with Z up, the plan's X and Y as drawn.
// Ideas from @chanmeng666/archlang-3d (MIT): cut the building away above a chosen storey, and keep a view button that
// puts the camera back.
// The look: soft light from a studio environment (three.js RoomEnvironment) and the sun, neutral tone mapping, textures
// drawn in code (textures.ts), furniture drawn from its parts (furniture.ts, mesh.ts), and on a desktop ambient
// occlusion (GTAO) in every frame: from outside as while walking, and while the model turns or the camera flies.
// Behind it, a sky lit by the same sun (sky.ts) over grass out to the horizon (ground.ts).

/**
 * At night: how many room lamps are lit at most (point lights cost every pixel a little, so fewer on a phone), and how
 * bright one is for a room of LAMP_ROOM mm from its middle to its far corner, in candela.
 */
const LAMP_LIMIT = { desktop: 12, phone: 8 };
const LAMP_CANDELA = 7;
const LAMP_ROOM = 4000;
/** A lit window pane's glow, and how much of the pane shows, by day and at night. */
const PANE_GLOW = 1.6;
/** How strong the window light on the ground is at night, at its brightest by the wall. */
const GLOW_STRENGTH = 0.65;
const PANE_OPACITY = { day: 0.25, night: 0.75 };

/** The field of view from outside and while walking, degrees; and how long the camera takes between views, ms. */
const VIEW_FOV = 40;
const WALK_FOV = 70;
const VIEW_FLIGHT = 700;
const WALK_FLIGHT = 1000;

/**
 * The exposure inside, while walking: under the roof the rooms get no sun, and the eye opens up to the dimmer light,
 * so white walls look white and not grey.
 */
const WALK_EXPOSURE = 1.3;

/** The sun light's intensity with the sun overhead; daylight.ts scales it down towards the horizon. */
const SUN_INTENSITY = 3.5;

/**
 * How each material looks: its colour (white under a texture, which brings its own), and how rough or shiny it is.
 * `bounce` strengthens the soft environment light on it: white paint indoors catches the light every white wall round
 * it throws back, which the renderer does not trace, so the room's walls and ceiling read white and not grey.
 */
const LOOKS: Readonly<Record<Material, { colour: string; roughness: number; metalness?: number; opacity?: number; bounce?: number }>> = {
  "wall-top": { colour: "#3d434d", roughness: 0.9 },
  "outer-wall": { colour: "#ffffff", roughness: 0.92 },
  "inner-wall": { colour: "#ffffff", roughness: 0.92, bounce: 2.4 },
  floor: { colour: "#ffffff", roughness: 0.6 },
  tile: { colour: "#ffffff", roughness: 0.35 },
  concrete: { colour: "#ffffff", roughness: 0.85 },
  roof: { colour: "#ffffff", roughness: 0.9 },
  "roof-tile": { colour: "#ffffff", roughness: 0.8 },
  fascia: { colour: "#f4f2ee", roughness: 0.6 },
  soffit: { colour: "#e8e2d6", roughness: 0.9 },
  terrace: { colour: "#ffffff", roughness: 0.85 },
  carport: { colour: "#ffffff", roughness: 0.8 },
  glass: { colour: "#cfe6f5", roughness: 0.05, opacity: 0.25 },
  pane: { colour: "#cfe6f5", roughness: 0.05, opacity: 0.25 },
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
  bark: { colour: "#6b5340", roughness: 0.95 },
  lawn: { colour: "#ffffff", roughness: 0.95 },
  ceiling: { colour: "#f6f5f1", roughness: 0.9, bounce: 2.6 },
  soil: { colour: "#5a4636", roughness: 1 },
  bloom: { colour: "#d9546e", roughness: 0.8 },
  petal: { colour: "#f2d65c", roughness: 0.8 }
};

const SEE_THROUGH: ReadonlySet<Material> = new Set(["glass", "pane", "railing", "water"]);
/** Glass and guards let light through; a pool's water lies below the deck and shades nothing. */
const NO_SHADOW: ReadonlySet<Material> = new Set(SEE_THROUGH);

/**
 * Window light on the ground: brightest at the middle of its edge by the wall (v = 0), fading out to the far side and
 * the ends. Drawn once on a canvas; white, so the material's colour gives it its warmth.
 */
function glowTexture(): CanvasTexture | undefined {
  if (typeof document === "undefined") return undefined;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d");
  if (!g) return undefined;
  // The canvas's bottom row is v = 0: the wall.
  g.translate(size / 2, size);
  g.scale(1, 1.6);
  const gradient = g.createRadialGradient(0, 0, 0, 0, 0, size * 0.55);
  gradient.addColorStop(0, "rgba(255,255,255,0.9)");
  gradient.addColorStop(0.4, "rgba(255,255,255,0.45)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gradient;
  g.fillRect(-size / 2, -size, size, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Ambient occlusion only on a wide screen with a mouse: on a phone it costs too much for what it adds. */
function wantsOcclusion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(min-width: 768px) and (pointer: fine)").matches;
}

/** Whether the reader's system asks for reduced motion: the camera then moves at once instead of gliding or turning. */
function reducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Walking to a clicked spot: how fast the walker turns to face it (radians a second), and the distance over which it slows to a stop (mm). */
const WALK_TURN_RATE = 4;
const WALK_EASE = 600;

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

/** Which state of the doors a bucket draws: shut, as from outside, or open, while walking; or both, for the rest. */
type DoorState = "shut" | "open" | undefined;

interface Bucket extends MeshSink {
  material: Material;
  storey: number;
  ceiling: boolean;
  doors: DoorState;
  mesh?: Mesh;
  /** Texture coordinates given with a surface, from its first corner on; the rest are laid flat (planarUvs). */
  uvs?: Array<{ at: number; uvs: number[] }>;
}

/**
 * A solid's triangles: its parts in their forms, or its block, with the floor finish on top. A door with an open
 * state is drawn twice, shut and open, into buckets for each, so walking in shows it open.
 */
function draw(solid: Solid, index: number, bucket: (material: Material, doors?: DoorState) => Bucket): void {
  if (solid.surfaces) {
    for (const surface of solid.surfaces) {
      const sink = bucket(surface.material);
      const at = sink.positions.length / 3;
      const uvs = triangles(sink, surface.positions, surface.uvs);
      if (surface.uvs) (sink.uvs ??= []).push({ at, uvs });
    }
    return;
  }
  if (solid.parts) {
    const shut: DoorState = solid.open ? "shut" : undefined;
    solid.parts.forEach((part, partIndex) => shaped(part.footprint, part.bottom, part.top, part.form, bucket(part.material, shut), Math.floor(hash(index, partIndex) * 1e5)));
    solid.open?.forEach((part, partIndex) => shaped(part.footprint, part.bottom, part.top, part.form, bucket(part.material, "open"), Math.floor(hash(index, partIndex) * 1e5)));
    return;
  }
  const sides = bucket(solid.sides ?? solid.material);
  const inside = solid.inside ? bucket(solid.inside) : undefined;
  const outdoors = solid.outdoors ?? [];
  prism(solid.footprint, solid.bottom, solid.top, {
    caps: bucket(solid.material),
    ...(solid.finish ? { top: bucket(solid.finish) } : {}),
    ...(solid.under ? { bottom: bucket(solid.under) } : {}),
    sides: inside ? (p, q) => (outdoors.some((m) => Math.hypot(m.x - (p.x + q.x) / 2, m.y - (p.y + q.y) / 2) < 1) ? sides : inside) : sides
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
  private readonly groundMaterial: GroundMaterial;
  private readonly environment: Texture;
  private readonly sky = new SkyDome();
  private readonly materials = new Map<Material, MeshStandardMaterial>();
  private composer?: EffectComposer;
  private readonly occlusion = wantsOcclusion();
  /**
   * Draws nothing but still casts shadows: cut-away storeys keep shading the ones below. Its shadows are cast from the
   * faces towards the light (three.js uses the far faces by default): the far faces of a hidden roof sit just above the
   * wall tops, and left patches of shadow on them wherever two pieces met, at the joins. From the near faces, every
   * wall top under the hidden roof is in its shade, as the floors are.
   */
  /** The room lamps, brightest rooms first, lit at night; and the window light on the ground outside. */
  private lamps: Array<{ light: PointLight; storey: number }> = [];
  private glow?: Mesh;
  private readonly glowMaterial: MeshBasicMaterial;
  private readonly lampLimit = wantsOcclusion() ? LAMP_LIMIT.desktop : LAMP_LIMIT.phone;
  private readonly ghost = new MeshStandardMaterial({ colorWrite: false, depthWrite: false, shadowSide: FrontSide });
  private buckets: Bucket[] = [];
  private model?: Scene3D;
  private options: ViewOptions = {};
  private frame = 0;
  private readonly resize: ResizeObserver;
  private walking?: {
    world: WalkWorld;
    walker: Walker;
    keys: Set<string>;
    target?: { x: number; y: number };
    last: number;
    loop: number;
    drag?: { x: number; y: number; moved: boolean };
    /** True while the camera flies in from outside: the model is shown as from outside until it lands. */
    arriving?: boolean;
  };
  /** The camera's move from one view to another, while it lasts. */
  private flight?: number;
  private readonly raycaster = new Raycaster();
  /** Called when walk mode starts or stops, so the host can show it. */
  onWalkChange?: (walking: boolean) => void;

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
    this.scene.add(this.hemisphere, this.ambient, this.light, this.light.target, this.sky.mesh);
    this.groundTexture = textureFor("ground");
    this.groundMaterial = new GroundMaterial(this.groundTexture);
    this.ground = new Mesh(new PlaneGeometry(1, 1), this.groundMaterial);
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
    // Three.js gives every material the scene's environment strength, so the white paint takes the environment as its own.
    for (const [name, look] of Object.entries(LOOKS) as Array<[Material, (typeof LOOKS)[Material]]>) {
      if (look.bounce === undefined) continue;
      const material = this.materials.get(name)!;
      material.envMap = this.environment;
      material.envMapRotation.copy(this.scene.environmentRotation);
    }
    const warm = kelvinColour(LAMP_TEMPERATURE);
    const pane = this.materials.get("pane")!;
    pane.emissive.setRGB(warm.r, warm.g, warm.b, SRGBColorSpace);
    pane.emissiveIntensity = 0;
    this.glowMaterial = new MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 });
    this.glowMaterial.color.setRGB(warm.r, warm.g, warm.b, SRGBColorSpace);
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(this.canvas);
    this.canvas.tabIndex = 0;
    this.canvas.addEventListener("pointerdown", (event) => this.walkPointerDown(event));
    this.canvas.addEventListener("pointermove", (event) => this.walkPointerMove(event));
    this.canvas.addEventListener("pointerup", (event) => this.walkPointerUp(event));
    this.canvas.addEventListener("keydown", (event) => this.walkKey(event, true));
    this.canvas.addEventListener("keyup", (event) => this.walkKey(event, false));
    this.canvas.addEventListener("blur", () => this.walking?.keys.clear());
  }

  /** Whether walk mode is on. */
  get isWalking(): boolean {
    return this.walking !== undefined;
  }

  /**
   * Walks into the model on a storey (index, lowest first): the camera goes to eye height in its biggest room, every
   * storey and the roof are shown, and doors stand open. False when there is no floor to stand on.
   */
  startWalk(storey = 0): boolean {
    if (!this.model) return false;
    const world = new WalkWorld(this.model);
    const walker = world.start(storey) ?? world.start(0);
    if (!walker) return false;
    const was = this.walking !== undefined;
    if (this.walking) cancelAnimationFrame(this.walking.loop);
    this.walking = { world, walker, keys: new Set(), last: 0, loop: 0, arriving: !was };
    this.controls.enabled = false;
    this.canvas.focus({ preventScroll: true });
    if (was) {
      // Already inside, on another storey: go straight there.
      this.cancelFlight();
      this.camera.fov = WALK_FOV;
      this.camera.updateProjectionMatrix();
      this.set(this.options);
      this.place();
      return true;
    }
    // From outside: fly down to the walker's eyes with the model as it was, then put the roof on and open the doors.
    const walking = this.walking;
    const eye = this.eye(walker);
    this.fly({ position: eye.position, target: eye.target, fov: WALK_FOV }, WALK_FLIGHT, () => {
      if (this.walking !== walking) return;
      walking.arriving = false;
      this.set(this.options);
      this.place();
    });
    this.onWalkChange?.(true);
    return true;
  }

  /** Leaves walk mode and flies back out: to the first view, or to the view from the top. */
  stopWalk(to: "home" | "top" = "home"): void {
    if (!this.walking) return;
    cancelAnimationFrame(this.walking.loop);
    this.walking = undefined;
    this.set(this.options);
    this.fly(to === "top" ? this.topCamera() : this.homeCamera(), WALK_FLIGHT);
    this.onWalkChange?.(false);
  }

  /** Where the camera is and what it looks at from the walker's eyes. */
  private eye(walker: Walker): { position: Vector3; target: Vector3 } {
    const { x, y, z, heading, pitch } = walker;
    const position = new Vector3(x / 1000, y / 1000, (z + EYE_HEIGHT) / 1000);
    const target = position.clone().add(new Vector3(Math.cos(heading) * Math.cos(pitch), Math.sin(heading) * Math.cos(pitch), Math.sin(pitch)));
    return { position, target };
  }

  /** Puts the camera at the walker's eyes, unless it is still flying there. */
  private place(): void {
    const walking = this.walking;
    if (!walking || walking.arriving) return;
    const { position, target } = this.eye(walking.walker);
    this.camera.position.copy(position);
    this.camera.lookAt(target);
    this.render();
  }

  /**
   * Moves the camera smoothly to a view: its position, the point it looks at and its field of view, eased in and out
   * over `duration` ms; at once for a reader who asks for reduced motion. `done` runs when it is there.
   * The camera turns from its own orientation to the end one along the shortest rotation. Aiming it at a point moving
   * between the two would leave its roll undefined when it looks almost straight down: the top view would spin round
   * in the last moments of the flight from the way the walker faced to the top of the drawing up.
   */
  private fly(to: { position: Vector3; target: Vector3; fov: number }, duration: number, done?: () => void): void {
    this.cancelFlight();
    const from = { position: this.camera.position.clone(), quaternion: this.camera.quaternion.clone(), fov: this.camera.fov };
    const turned = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(to.position, to.target, this.camera.up));
    const instant = duration <= 0 || reducedMotion();
    this.controls.enabled = false;
    const start = performance.now();
    const step = (now: number): void => {
      const t = instant ? 1 : Math.min(1, (now - start) / duration);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.camera.position.lerpVectors(from.position, to.position, eased);
      this.camera.quaternion.slerpQuaternions(from.quaternion, turned, eased);
      this.camera.fov = from.fov + (to.fov - from.fov) * eased;
      this.camera.updateProjectionMatrix();
      if (t < 1) {
        this.flight = requestAnimationFrame(step);
        this.render();
        return;
      }
      this.flight = undefined;
      if (!this.walking) {
        this.controls.target.copy(to.target);
        this.controls.enabled = true;
        this.controls.update();
      }
      this.render();
      done?.();
    };
    if (instant) step(start);
    else this.flight = requestAnimationFrame(step);
  }

  private cancelFlight(): void {
    if (this.flight === undefined) return;
    cancelAnimationFrame(this.flight);
    this.flight = undefined;
    if (!this.walking) this.controls.enabled = true;
  }

  private walkPointerDown(event: PointerEvent): void {
    if (!this.walking) return;
    this.walking.drag = { x: event.clientX, y: event.clientY, moved: false };
    this.canvas.setPointerCapture(event.pointerId);
    this.canvas.focus({ preventScroll: true });
  }

  private walkPointerMove(event: PointerEvent): void {
    const walking = this.walking;
    if (!walking?.drag) return;
    const dx = event.clientX - walking.drag.x;
    const dy = event.clientY - walking.drag.y;
    if (!walking.drag.moved && Math.hypot(dx, dy) < 4) return;
    walking.drag = { x: event.clientX, y: event.clientY, moved: true };
    // Drag the view: right turns left, as if pulling the scene round.
    walking.walker.heading += dx * 0.005;
    walking.walker.pitch = Math.max(-1.1, Math.min(1.1, walking.walker.pitch + dy * 0.004));
    walking.target = undefined;
    this.place();
  }

  /** A click without a drag on a floor walks there. */
  private walkPointerUp(event: PointerEvent): void {
    const walking = this.walking;
    if (!walking?.drag) return;
    const clicked = !walking.drag.moved;
    walking.drag = undefined;
    if (!clicked) return;
    const box = this.canvas.getBoundingClientRect();
    const pointer = new Vector2(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
    this.raycaster.setFromCamera(pointer, this.camera);
    const meshes = this.buckets.map((bucket) => bucket.mesh!).filter((mesh) => mesh.visible && mesh.material !== this.ghost);
    const hit = this.raycaster.intersectObjects([...meshes, this.ground], false)[0];
    if (!hit || !hit.face || hit.face.normal.z < 0.7) return;
    walking.target = { x: hit.point.x * 1000, y: hit.point.y * 1000 };
    this.walkLoop();
  }

  private walkKey(event: KeyboardEvent, down: boolean): void {
    const walking = this.walking;
    if (!walking || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Escape") {
      if (down) this.stopWalk();
      event.preventDefault();
      return;
    }
    const key = { ArrowUp: "forward", w: "forward", W: "forward", ArrowDown: "back", s: "back", S: "back", ArrowLeft: "left", ArrowRight: "right", a: "strafe-left", A: "strafe-left", d: "strafe-right", D: "strafe-right", Shift: "run" }[event.key];
    if (!key) return;
    event.preventDefault();
    if (down) walking.keys.add(key);
    else walking.keys.delete(key);
    if (down && key !== "run") walking.target = undefined;
    this.walkLoop();
  }

  /** Moves the walker every frame while a key is held or it walks to a clicked spot. */
  private walkLoop(): void {
    const walking = this.walking;
    if (!walking || walking.loop) return;
    walking.last = performance.now();
    const tick = (now: number): void => {
      if (this.walking !== walking) return;
      walking.loop = 0;
      const seconds = Math.min(0.1, (now - walking.last) / 1000);
      walking.last = now;
      const { keys } = walking;
      let walker = walking.walker;
      const speed = (keys.has("run") ? 3000 : 1400) * seconds;
      const turn = 1.8 * seconds;
      if (keys.has("left")) walker = { ...walker, heading: walker.heading + turn };
      if (keys.has("right")) walker = { ...walker, heading: walker.heading - turn };
      let forward = (keys.has("forward") ? 1 : 0) - (keys.has("back") ? 1 : 0);
      let side = (keys.has("strafe-left") ? 1 : 0) - (keys.has("strafe-right") ? 1 : 0);
      if (walking.target) {
        const dx = walking.target.x - walker.x;
        const dy = walking.target.y - walker.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 50) {
          walking.target = undefined;
        } else {
          // Turn towards the spot at a steady rate rather than snapping round in one frame, and walk only as fast as
          // the walker faces it: it turns on the spot first when the spot is to the side or behind. It slows down
          // over the last WALK_EASE so it does not stop dead. With reduced motion it faces the spot at once.
          const towards = Math.atan2(dy, dx);
          const off = Math.atan2(Math.sin(towards - walker.heading), Math.cos(towards - walker.heading));
          const turning = reducedMotion() ? off : Math.sign(off) * Math.min(Math.abs(off), WALK_TURN_RATE * seconds);
          const facing = Math.max(0, Math.cos(off - turning));
          const step = Math.min(distance, speed * facing * Math.max(0.3, Math.min(1, distance / WALK_EASE)));
          walker = { ...walker, heading: walker.heading + turning };
          if (step > 0) {
            const moved = walking.world.move(walker, (dx / distance) * step, (dy / distance) * step);
            // Stuck against something: give up rather than push at it.
            if (Math.hypot(moved.x - walker.x, moved.y - walker.y) < step * 0.2) walking.target = undefined;
            walker = { ...moved, heading: walker.heading };
          }
          forward = side = 0;
        }
      }
      if (forward || side) {
        const length = Math.hypot(forward, side);
        const cos = Math.cos(walker.heading);
        const sin = Math.sin(walker.heading);
        const dx = ((forward * cos - side * sin) / length) * speed;
        const dy = ((forward * sin + side * cos) / length) * speed;
        walker = walking.world.move(walker, dx, dy);
      }
      walking.walker = walker;
      this.place();
      const busy = walking.target !== undefined || [...keys].some((key) => key !== "run");
      if (busy) walking.loop = requestAnimationFrame(tick);
    };
    walking.loop = requestAnimationFrame(tick);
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
    const bucketFor = (material: Material, solid: Solid, doors?: DoorState): Bucket => {
      const name = `${material}|${solid.storey}|${solid.ceiling ? 1 : 0}|${doors ?? ""}`;
      let bucket = buckets.get(name);
      if (!bucket) {
        bucket = { material, storey: solid.storey, ceiling: solid.ceiling === true, doors, positions: [], normals: [] };
        buckets.set(name, bucket);
      }
      return bucket;
    };
    model.solids.forEach((solid, index) => draw(solid, index, (material, doors) => bucketFor(material, solid, doors)));
    this.buckets = [...buckets.values()];
    for (const bucket of this.buckets) {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(bucket.positions), 3));
      geometry.setAttribute("normal", new BufferAttribute(new Float32Array(bucket.normals), 3));
      const uvs = planarUvs(bucket.positions, bucket.normals);
      for (const given of bucket.uvs ?? []) uvs.set(given.uvs, given.at * 2);
      geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
      geometry.computeBoundingSphere();
      const mesh = new Mesh(geometry, this.materials.get(bucket.material)!);
      mesh.castShadow = !NO_SHADOW.has(bucket.material);
      mesh.receiveShadow = !SEE_THROUGH.has(bucket.material);
      bucket.mesh = mesh;
      bucket.positions = [];
      bucket.normals = [];
      delete bucket.uvs;
      this.scene.add(mesh);
    }
    this.buildLights(model);
    const { min, max } = model.bounds;
    // Grass out to the horizon (ground.ts), its texture repeated at its real size.
    this.ground.scale.set(2 * GROUND_REACH, 2 * GROUND_REACH, 1);
    this.ground.position.set((min.x + max.x) / 2000, (min.y + max.y) / 2000, model.ground / 1000 - 0.002);
    if (this.walking) {
      // The plan changed while walking: keep walking from the same spot if it is still free, else start again.
      const world = new WalkWorld(model);
      const { walker } = this.walking;
      const floor = world.floorAt(walker.x, walker.y, walker.z);
      if (Math.abs(floor - walker.z) <= 1 && !world.blocked(walker.x, walker.y, floor)) this.walking.world = world;
      else if (!this.startWalk(0)) this.stopWalk();
    } else if (first || resetCamera) this.fly(this.homeCamera(), 0);
    this.set(options);
  }

  /** Changes what is shown and how it is lit. */
  set(options: ViewOptions): void {
    this.options = options;
    const model = this.model;
    if (!model) return;
    const highest = model.storeys.length - 1;
    // Walking, the whole house stands round you, roofed, with its doors open.
    const walking = this.walking !== undefined && !this.walking.arriving;
    const cut = walking ? highest : Math.min(options.storey ?? highest, highest);
    for (const bucket of this.buckets) {
      // Doors stand open while walking and shut otherwise: the other state is not drawn at all, not even its shadow.
      const door = bucket.doors === undefined || bucket.doors === (walking ? "open" : "shut");
      const shown = bucket.storey < cut || (bucket.storey === cut && (!bucket.ceiling || options.roof === true || walking));
      // A cut-away solid still shades what is below it; those that cast no shadow simply go.
      bucket.mesh!.material = shown ? this.materials.get(bucket.material)! : this.ghost;
      bucket.mesh!.visible = door && (shown || !NO_SHADOW.has(bucket.material));
    }
    this.renderer.toneMappingExposure = walking ? WALK_EXPOSURE : 1;
    this.light.visible = true;
    const sun = options.sun;
    let direction: { x: number; y: number; z: number };
    // The sky's light follows the sun's altitude (daylight.ts): day, a warm low sun, dusk, then a dark blue night.
    const sky = skyLight(sun ? sun.altitude : 48);
    this.hemisphere.color.set(sky.sky);
    this.hemisphere.groundColor.set(sky.ground);
    this.hemisphere.intensity = sky.hemisphere;
    this.ambient.intensity = 0;
    this.scene.environmentIntensity = sky.environment;
    for (const [name, look] of Object.entries(LOOKS) as Array<[Material, (typeof LOOKS)[Material]]>) {
      if (look.bounce !== undefined) this.materials.get(name)!.envMapIntensity = sky.environment * look.bounce;
    }
    (this.scene.background as Color).set(sun ? sky.background : "#eef2f6");
    // The sky is lit by the same sun as the model, or by the fixed light's direction without one.
    this.groundMaterial.setHaze(sun ? sky.background : "#dbe8f4");
    this.sky.update(sunVector(sun ?? { azimuth: 215, altitude: 48 }, sun ? sun.north : 0), sun ? sun.altitude : 48, sky.background);
    if (!sun) {
      direction = sunVector({ azimuth: 215, altitude: 48 }, 0);
      this.light.color.set("#fff8ec");
      this.light.intensity = 3;
    } else if (sun.altitude <= 0) {
      direction = { x: 0, y: 0, z: 1 };
      this.light.visible = false;
    } else {
      direction = sunVector(sun, sun.north);
      // The sun's own colour and strength follow its altitude (daylight.ts): white high up, golden then orange-red
      // near the horizon, and weaker through the longer path in the air. A floor keeps its shadows readable at sunset.
      const colour = sunColour(sun.altitude);
      this.light.color.setRGB(colour.r, colour.g, colour.b, SRGBColorSpace);
      this.light.intensity = SUN_INTENSITY * (0.4 + 0.6 * sunStrength(sun.altitude));
    }
    this.lightHouse(sun ? lampsOn(sun.altitude) : 0, cut, walking);
    this.aimLight(direction);
    this.render();
  }

  /** The model's room lamps, brightest first, and one mesh of the window light on the ground outside. */
  private buildLights(model: Scene3D): void {
    for (const { light } of this.lamps) {
      this.scene.remove(light);
      light.dispose();
    }
    const order = model.lamps.map((lamp, index) => ({ lamp, index })).sort((a, b) => b.lamp.reach - a.lamp.reach || a.index - b.index);
    this.lamps = order.map(({ lamp }) => {
      const light = new PointLight("#ffffff", 0, (lamp.reach / 1000) * 1.2, 1.6);
      light.color.copy(this.glowMaterial.color);
      light.position.set(lamp.x / 1000, lamp.y / 1000, lamp.z / 1000);
      light.userData.strength = LAMP_CANDELA * Math.pow(lamp.reach / LAMP_ROOM, 1.6);
      light.visible = false;
      this.scene.add(light);
      return { light, storey: lamp.storey };
    });
    if (this.glow) {
      this.scene.remove(this.glow);
      this.glow.geometry.dispose();
      this.glow = undefined;
    }
    if (model.glows.length === 0) return;
    const positions: number[] = [];
    const uvs: number[] = [];
    for (const glow of model.glows) {
      const [a, b, c, d] = glow.footprint as [Point, Point, Point, Point];
      const z = glow.z / 1000 + 0.004;
      const corner = (point: Point, u: number, v: number): void => {
        positions.push(point.x / 1000, point.y / 1000, z);
        uvs.push(u, v);
      };
      // The first edge runs along the wall (v = 0), the opposite edge is the far side of the patch.
      corner(a, 0, 0); corner(b, 1, 0); corner(c, 1, 1);
      corner(a, 0, 0); corner(c, 1, 1); corner(d, 0, 1);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
    geometry.computeBoundingSphere();
    this.glow = new Mesh(geometry, this.glowMaterial);
    this.glow.renderOrder = 1;
    this.glow.visible = false;
    this.scene.add(this.glow);
  }

  /**
   * The house lit from inside, `on` from 0 by day to 1 at night: the window panes glow, light falls on the ground
   * outside them, and a lamp lights each room on the storeys shown, the largest rooms first up to the lamp limit.
   * The glow is the lamplight seen from outside. From inside, `walking`, a window at night shows the dark outside,
   * so its panes stay as clear as by day and do not glow: both faces of a pane share one material.
   */
  private lightHouse(on: number, cut: number, walking: boolean): void {
    const pane = this.materials.get("pane")!;
    const glow = walking ? 0 : on;
    pane.emissiveIntensity = glow * PANE_GLOW;
    pane.opacity = PANE_OPACITY.day + (PANE_OPACITY.night - PANE_OPACITY.day) * glow;
    if (this.glow) {
      this.glow.visible = on > 0.01;
      this.glowMaterial.opacity = on * GLOW_STRENGTH;
    }
    let lit = 0;
    for (const { light, storey } of this.lamps) {
      const shown = on > 0.01 && storey <= cut && lit < this.lampLimit;
      // Switching lights on or off recompiles the materials, so a lamp stays on, dimmed, until night is over.
      light.visible = shown;
      light.intensity = shown ? on * (light.userData.strength as number) : 0;
      if (shown) lit += 1;
    }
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

  /** Puts the camera back, smoothly: looking at the whole plan from the front left, above it. */
  resetView(): void {
    if (!this.model) return;
    if (this.walking) this.stopWalk("home");
    else this.fly(this.homeCamera(), VIEW_FLIGHT);
  }

  /** Looks straight down on the plan, top of the drawing up, moving there smoothly. */
  topView(): void {
    if (!this.model) return;
    if (this.walking) this.stopWalk("top");
    else this.fly(this.topCamera(), VIEW_FLIGHT);
  }

  /** The first view: the whole plan from the front left, above it. */
  private homeCamera(): { position: Vector3; target: Vector3; fov: number } {
    const { min, max } = this.model!.bounds;
    const centre = new Vector3((min.x + max.x) / 2000, (min.y + max.y) / 2000, (min.z + max.z) / 4000);
    const radius = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2000;
    const distance = radius / Math.sin((VIEW_FOV * Math.PI) / 360) * 1.05;
    return { position: centre.clone().addScaledVector(new Vector3(-0.45, -1, 1.05).normalize(), distance), target: centre, fov: VIEW_FOV };
  }

  /** Straight down on the plan, the top of the drawing up. */
  private topCamera(): { position: Vector3; target: Vector3; fov: number } {
    const { min, max } = this.model!.bounds;
    const centre = new Vector3((min.x + max.x) / 2000, (min.y + max.y) / 2000, 0);
    const radius = Math.max(max.x - min.x, (max.y - min.y) * this.camera.aspect) / 2000;
    const distance = radius / Math.tan((VIEW_FOV * Math.PI) / 360) / this.camera.aspect * 1.1 + max.z / 1000;
    return { position: new Vector3(centre.x, centre.y - 0.001, distance), target: centre, fov: VIEW_FOV };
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

  /** Called after each frame is drawn, for overlays that follow the camera (the compass). */
  onRender?: () => void;

  /** Draws on the next frame. */
  render(): void {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.sky.follow(this.camera.position);
      // The same shading in every frame, as while walking: dropping it while the model turns made it flicker on and off.
      if (this.occlusion) this.withOcclusion().render();
      else this.renderer.render(this.scene, this.camera);
      this.onRender?.();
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
      return material === this.ghost || material.transparent || object === this.sky.mesh;
    };
    const occlusion = new SolidOcclusion(this.scene, this.camera, width, height, skip);
    occlusion.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1, thickness: 1, scale: 1.4, samples: 16 });
    occlusion.blendIntensity = 1;
    composer.addPass(occlusion);
    composer.addPass(new OutputPass());
    this.composer = composer;
    return composer;
  }

  /**
   * Which way north points on screen, in degrees clockwise from straight up, when north is `north` degrees clockwise
   * from the top of the drawing: a step north on the ground at the point the camera looks at, projected to the screen.
   * While walking, the camera looks along the walker's heading, so straight up is ahead and north is turned from it.
   */
  northOnScreen(north: number): number {
    if (this.walking) return normalizeDegrees((this.walking.walker.heading * 180) / Math.PI - 90 + north);
    const target = this.controls.target;
    const step = Math.max(0.5, this.camera.position.distanceTo(target) * 0.05);
    const direction = northVector(north);
    const from = target.clone().project(this.camera);
    const to = target.clone().add(new Vector3(direction.x * step, direction.y * step, 0)).project(this.camera);
    return screenBearing((to.x - from.x) * this.camera.aspect, to.y - from.y);
  }

  dispose(): void {
    if (this.walking) cancelAnimationFrame(this.walking.loop);
    this.cancelFlight();
    this.resize.disconnect();
    cancelAnimationFrame(this.frame);
    this.controls.dispose();
    for (const bucket of this.buckets) bucket.mesh?.geometry.dispose();
    for (const material of this.materials.values()) {
      material.map?.dispose();
      material.dispose();
    }
    this.groundTexture?.dispose();
    this.groundMaterial.dispose();
    this.glow?.geometry.dispose();
    this.glowMaterial.map?.dispose();
    this.glowMaterial.dispose();
    for (const { light } of this.lamps) light.dispose();
    this.environment.dispose();
    this.sky.dispose();
    this.composer?.dispose();
    this.ghost.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
