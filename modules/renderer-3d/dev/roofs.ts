// Dev page for the pitched roofs (roof.ts): the 3D model of a plan as the viewer shows it, with a roof of any type.
// Query: ?plan=<name>&type=PLAN|HIP|GABLE|SHED|FLAT|NONE&pitch=35&overhang=400&view=front|back|top&roof=0&sun=200,35&shot=1&fast=1
import type { Vector3 } from "three";
import { resolvePlan } from "@plandl/core/internal";
import { parsePlan, placementOptions } from "@plandl/core/internal";
import { buildScene } from "../src/scene.js";
import { buildRoofs } from "../src/roof.js";
import type { RoofType } from "../src/roof.js";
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
const shownInput = $<HTMLInputElement>("shown");
for (const plan of plans) planSelect.append(new Option(plan.name, plan.name));
planSelect.value = params.get("plan") ?? "dev/l-house";
typeSelect.value = params.get("type") ?? "PLAN";
pitchInput.value = params.get("pitch") ?? "35";
overhangInput.value = params.get("overhang") ?? "400";
viewSelect.value = params.get("view") ?? "front";
shownInput.checked = params.get("roof") !== "0";
if (params.has("shot")) document.body.classList.add("shot");
// ?fast=1: no ambient occlusion (the viewer asks matchMedia), so headless screenshots in software GL are quick.
if (params.has("fast")) {
  const original = window.matchMedia.bind(window);
  window.matchMedia = (query: string) => (query.includes("pointer: fine") ? { ...original(query), matches: false } : original(query));
}

const viewer = new PlanViewer3D($("stage"));
// Only to look from the back: the viewer keeps its camera to itself.
const inner = viewer as unknown as { camera: { position: Vector3 }; controls: { target: Vector3; update(): void } };
// ?sun=<azimuth>,<altitude>: light the model by the sun there, to see the roof's shadows.
const [azimuth, altitude] = (params.get("sun") ?? "").split(",").map(Number);
const sun = azimuth !== undefined && altitude !== undefined && Number.isFinite(azimuth) && Number.isFinite(altitude) ? { azimuth, altitude, north: 0 } : undefined;

function show(): void {
  const entry = plans.find((plan) => plan.name === planSelect.value) ?? plans[0]!;
  const parsed = parsePlan(entry.source);
  const plan = resolvePlan(parsed.document, parsed.diagnostics, placementOptions((hash) => (placed[hash] ? { source: placed[hash]!, origin: hash } : { missing: "dev page" })));
  // PLAN: each storey's roof as its ROOF line says (pitch and overhang as written too); NONE: the flat slabs alone.
  const type = typeSelect.value as RoofType | "PLAN" | "NONE";
  const options = type === "PLAN" || type === "NONE" ? {} : { type, pitch: Number(pitchInput.value), overhang: Number(overhangInput.value) };
  const t0 = performance.now();
  const scene = buildScene(plan, { roof: type === "NONE" ? false : options });
  const ms = performance.now() - t0;
  const roof = type === "NONE" ? undefined : buildRoofs(plan, options);
  viewer.show(scene, { roof: shownInput.checked, ...(sun ? { sun } : {}) }, true);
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
    `${entry.name}  ${type}  ${tris} triangles  scene ${ms.toFixed(1)} ms`,
    ...(roof?.regions.map((region) => `storey ${region.storey}: ${region.kinds.map((ring) => ring.map((kind) => kind[0]).join("")).join(" / ")}  pitch ${region.pitch}°  ridge ${(region.ridge / 1000).toFixed(2)} m${region.gables.length ? `  gables ${region.gables.length}` : ""}`) ?? []),
    ...(roof?.failures.map((failure) => `FAILED ${failure}`) ?? [])
  ].join("\n");
  document.title = `Roofs: ${entry.name}`;
  (window as unknown as { roofReady: boolean }).roofReady = true;
}

for (const control of [planSelect, typeSelect, pitchInput, overhangInput, viewSelect, shownInput]) control.addEventListener("change", show);
show();
