// Dev page for the roof prototype (roof.ts): the 3D model of a plan, its flat roof slabs as the scene builds them, and
// the pitched roof over them. Query: ?plan=<name>&type=HIP|GABLE|SHED|FLAT|NONE&pitch=35&overhang=400&view=front|back|top&shot=1
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from "three";
import type { Material as ThreeMaterial, Scene } from "three";
import { resolvePlan } from "@plandl/core";
import { parsePlan, placementOptions } from "@plandl/parser";
import { buildScene } from "../src/scene.js";
import { buildRoofs } from "../src/roof.js";
import type { RoofMaterial, RoofType } from "../src/roof.js";
import { PlanViewer3D } from "../src/viewer.js";
import data from "./out/plans.json";

const { plans, placed } = data as { plans: Array<{ name: string; source: string }>; placed: Record<string, string> };
const params = new URLSearchParams(location.search);
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const planSelect = $<HTMLSelectElement>("plan");
const typeSelect = $<HTMLSelectElement>("type");
const pitchInput = $<HTMLInputElement>("pitch");
const overhangInput = $<HTMLInputElement>("overhang");
const viewSelect = $<HTMLSelectElement>("view");
for (const plan of plans) planSelect.append(new Option(plan.name, plan.name));
planSelect.value = params.get("plan") ?? "dev/l-house";
typeSelect.value = params.get("type") ?? "HIP";
pitchInput.value = params.get("pitch") ?? "35";
overhangInput.value = params.get("overhang") ?? "400";
viewSelect.value = params.get("view") ?? "front";
if (params.has("shot")) document.body.classList.add("shot");
// ?fast=1: no ambient occlusion (the viewer asks matchMedia), so headless screenshots in software GL are quick.
if (params.has("fast")) {
  const original = window.matchMedia.bind(window);
  window.matchMedia = (query: string) => (query.includes("pointer: fine") ? { ...original(query), matches: false } : original(query));
}

/** Clay tiles: rows along the eaves (u along, v up the slope, in metres). */
function tileTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext("2d")!;
  const rows = 8;
  const h = 256 / rows;
  for (let row = 0; row < rows; row += 1) {
    const shift = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 9; col += 1) {
      const x = col * 32 + shift;
      // Deterministic tint per tile.
      const tint = ((row * 7 + col * 13) % 5) * 4;
      const gradient = g.createLinearGradient(0, row * h, 0, row * h + h);
      gradient.addColorStop(0, `rgb(${150 + tint},${72 + tint / 2},${52})`);
      gradient.addColorStop(1, `rgb(${112 + tint},${50 + tint / 2},${38})`);
      g.fillStyle = gradient;
      g.fillRect(x + 1, row * h, 30, h - 2);
    }
    g.fillStyle = "rgba(40,20,15,0.6)";
    g.fillRect(0, row * h + h - 2, 256, 2);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  // 256 px is 2.4 m along and 2.4 m up the slope: 30 cm a course.
  texture.repeat.set(1 / 2.4, 1 / 2.4);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const viewer = new PlanViewer3D($("stage"));
// The viewer keeps these private; the prototype reaches in rather than change viewer.ts, which other work is changing.
const inner = viewer as unknown as { scene: Scene; materials: Map<string, MeshStandardMaterial>; camera: { position: Vector3 }; controls: { target: Vector3; update(): void } };
const tiles = new MeshStandardMaterial({ map: tileTexture(), roughness: 0.8 });
const looks: Record<RoofMaterial, () => ThreeMaterial> = {
  tiles: () => tiles,
  soffit: () => new MeshStandardMaterial({ color: "#e8e2d6", roughness: 0.9 }),
  fascia: () => new MeshStandardMaterial({ color: "#f4f2ee", roughness: 0.6 }),
  gable: () => inner.materials.get("outer-wall") ?? new MeshStandardMaterial({ color: "#ffffff" }),
  flat: () => new MeshStandardMaterial({ color: "#6f747b", roughness: 0.95 }),
  parapet: () => inner.materials.get("outer-wall") ?? new MeshStandardMaterial({ color: "#ffffff" })
};
let meshes: Mesh[] = [];

function show(): void {
  const entry = plans.find((plan) => plan.name === planSelect.value) ?? plans[0]!;
  const parsed = parsePlan(entry.source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics, placementOptions((hash) => (placed[hash] ? { source: placed[hash]!, origin: hash } : { missing: "dev page" })));
  const scene = buildScene(plan);
  const type = typeSelect.value as RoofType | "NONE";
  const t0 = performance.now();
  const roof = type === "NONE" ? undefined : buildRoofs(plan, { type, pitch: Number(pitchInput.value), overhang: Number(overhangInput.value) });
  const ms = performance.now() - t0;
  for (const mesh of meshes) {
    inner.scene.remove(mesh);
    mesh.geometry.dispose();
  }
  meshes = [];
  // Room for the roof in the camera's and the sun's view.
  let top = scene.bounds.max.z;
  for (const surface of roof?.surfaces ?? []) for (let k = 2; k < surface.positions.length; k += 3) top = Math.max(top, surface.positions[k]!);
  scene.bounds.max.z = top;
  viewer.show(scene, { roof: true }, true);
  for (const surface of roof?.surfaces ?? []) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(surface.positions.map((value) => value / 1000)), 3));
    geometry.setAttribute("uv", new BufferAttribute(new Float32Array(surface.uvs), 2));
    geometry.computeVertexNormals();
    const material = looks[surface.material]();
    const mesh = new Mesh(geometry, material);
    if (surface.material === "fascia") (material as MeshStandardMaterial).side = DoubleSide;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    inner.scene.add(mesh);
    meshes.push(mesh);
  }
  const view = viewSelect.value;
  if (view === "top") viewer.topView();
  else if (view === "back") {
    // Round the model to the far side.
    const target = inner.controls.target;
    const position = inner.camera.position;
    position.set(2 * target.x - position.x, 2 * target.y - position.y, position.z);
    inner.controls.update();
  }
  viewer.render();
  const tris = roof?.surfaces.reduce((sum, surface) => sum + surface.positions.length / 9, 0) ?? 0;
  $("info").textContent = [
    `${entry.name}  ${type}  ${tris} triangles  ${ms.toFixed(1)} ms`,
    ...(roof?.regions.map((region) => `storey ${region.storey}: ${region.kinds.map((ring) => ring.map((kind) => kind[0]).join("")).join(" / ")}  pitch ${region.pitch}°  ridge ${(region.ridge / 1000).toFixed(2)} m${region.gables.length ? `  gables ${region.gables.length}` : ""}`) ?? []),
    ...(roof?.failures.map((failure) => `FAILED ${failure}`) ?? [])
  ].join("\n");
  document.title = `Roof prototype: ${entry.name}`;
  (window as unknown as { roofReady: boolean }).roofReady = true;
}

for (const control of [planSelect, typeSelect, pitchInput, overhangInput, viewSelect]) control.addEventListener("change", show);
show();
