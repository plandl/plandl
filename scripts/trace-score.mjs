// Scores what skills/trace-floor-plan measures against the plan a picture was drawn from.
//   node scripts/trace-score.mjs <plan.plandl.json or folder>... [--variant "grey walls"] [--part 0/4] [--each] [--save folder] [--trip]
// --trip goes on to the plan: every storey is drafted and built as it was measured, with nothing corrected by hand, given only
// the building's true width, and the plan is compared with the one drawn, in millimetres.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { resolveSource } from "@plandl/core";
import { greyOf } from "../skills/trace-floor-plan/scripts/lib/picture.mjs";
import { measure, workingSize } from "../skills/trace-floor-plan/scripts/lib/measure.mjs";
import { draw, piece, openPicture } from "../skills/trace-floor-plan/scripts/lib/picture.mjs";
import { build } from "../skills/trace-floor-plan/scripts/lib/build.mjs";
import { draft } from "../skills/trace-floor-plan/scripts/lib/draft.mjs";
import { pictureOf, pngOf, storeysOf, swingOf, truthOf, VARIANTS, wallBox } from "./trace-pictures.mjs";

/** Measures one picture and says how much of the plan was found. */
export function score(picture) {
  const { truth, storey } = picture;
  const href = `data:image/png;base64,${pngOf(picture).toString("base64")}`;
  const [W, H] = workingSize(picture.width, picture.height), k = W / picture.width;
  const found = measure(greyOf(draw(W, H, piece({ ...picture, href }, [0, 0, picture.width, picture.height], W, H))), W, H);
  const px = (x, y) => picture.px(x, y).map((v) => v * k);
  const boxPx = ([x0, y0, x1, y1]) => { const [a, d] = px(x0, y1), [b, c] = px(x1, y0); return [a, d, b, c]; };
  const mm = picture.mmPerPx / k;

  // Walls: how much of them is found, as the share of what either has (intersection over union).
  const want = new Uint8Array(W * H), got = new Uint8Array(W * H);
  const fill = (mask, [x0, y0, x1, y1], v) => { for (let y = Math.max(0, Math.round(y0)); y < Math.min(H, Math.round(y1)); y++) for (let x = Math.max(0, Math.round(x0)); x < Math.min(W, Math.round(x1)); x++) mask[y * W + x] = v; };
  for (const w of truth.walls) fill(want, boxPx(wallBox(w, w.type === "OUTER" ? 0 : 50)), 1);
  for (const o of [...truth.openings, ...truth.gone]) fill(want, boxPx(o.box), 0);
 
  for (const l of found.lines) for (const [s, e] of l.walls) fill(got, l.wall === "level" ? [s, l.faces[0], e, l.faces[1]] : [l.faces[0], s, l.faces[1], e], 1);
  if (process.env.DUMP) { const out = new Uint8Array(W * H * 4).fill(255); for (let p = 0; p < W * H; p++) { out[p * 4] = want[p] ? 0 : 255; out[p * 4 + 1] = got[p] ? 0 : 255; } writeFileSync(process.env.DUMP, pngOf({ width: W, height: H, pixels: out })); }
  let both = 0, either = 0;
  for (let p = 0; p < want.length; p++) { if (want[p] && got[p]) both++; if (want[p] || got[p]) either++; }

  // Rooms: found when one region covers it and little else.
  const rooms = { total: 0, found: 0, extra: 0, errors: [], missed: [] }, used = new Set();
  for (const [name, cells] of truth.rooms) {
    rooms.total++;
    const count = new Map();
    let inside = 0;
    for (const b of cells) { const [x0, y0, x1, y1] = boxPx([b.minX + 50, b.minY + 50, b.maxX - 50, b.maxY - 50]); for (let y = Math.ceil(y0); y < y1; y += 2) for (let x = Math.ceil(x0); x < x1; x += 2) { inside++; const id = found.labels?.[y * W + x]; count.set(id, (count.get(id) ?? 0) + 1); } }
    const [top, n] = [...count].sort((a, b) => b[1] - a[1])[0] ?? [];
    const region = found.rooms.find((r) => r.label === top);
    const area = storey.rooms.find((r) => r.name === name)?.area;
    if (region && n > inside * 0.85 && n * 4 > region.area * 0.8) { rooms.found++; used.add(region.id); if (area) rooms.errors.push((region.area * mm * mm) / area - 1); }
    else rooms.missed.push(name);
  }
  rooms.extra = found.rooms.length - used.size;

  const kinds = {}, taken = new Set(), notes = [];
  for (const o of truth.openings) {
    if (o.holdsDoor) continue;
    const kind = o.kind === "door" && o.sliding ? "sliding" : o.kind;
    const k0 = (kinds[kind] ??= { total: 0, found: 0, named: 0, swing: 0 });
    k0.total++;
    const [x0, y0, x1, y1] = boxPx(o.box), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const width = o.level ? x1 - x0 : y1 - y0;
    const gap = found.gaps.filter((g) => !taken.has(g) && (g.wall === "level") === o.level && cx > g.box[0] - 2 && cx < g.box[2] + 2 && cy > g.box[1] - 3 && cy < g.box[3] + 3 && Math.abs((o.level ? g.box[2] - g.box[0] : g.box[3] - g.box[1]) - width) < Math.max(6, width * (o.raw.inWindow ? 2 : 0.15))).sort((p, q) => Number(q.kind === kind) - Number(p.kind === kind))[0];
    if (!gap) { notes.push(`missed ${kind} ${o.raw.room}.${o.raw.side} ${[x0, y0, x1, y1].map(Math.round)}`); continue; }
    taken.add(gap); k0.found++;
    if (gap.kind === (kind === "sliding" ? "opening" : kind)) k0.named++; else notes.push(`${gap.id} is ${gap.kind}, not ${kind}`);
    if (kind === "door" && gap.kind === "door") {
      const s = swingOf(storey, o), names = o.level ? ["left", "right"] : ["bottom", "top"];
      const side = o.level ? (s.side > 0 ? 0 : 1) : s.side > 0 ? 1 : 0;
      if (gap.into === gap.between[side] && (s.pair ? gap.leaves === 2 : gap.hinge_side === names[s.low ? 0 : 1])) k0.swing++; else notes.push(`${gap.id} swings the wrong way`);
    }
  }
  // The glass a door is set into is no mistake.
  const holds = (g) => [...taken].some((t) => t.wall === g.wall && t.box[0] >= g.box[0] - 3 && t.box[1] >= g.box[1] - 3 && t.box[2] <= g.box[2] + 3 && t.box[3] <= g.box[3] + 3);
  const extra = found.gaps.filter((g) => !taken.has(g) && !holds(g));
  for (const g of extra) notes.push(`extra ${g.kind} ${g.id} ${g.box.map(Math.round)}`);
  return { problem: found.problem, walls: both / either, rooms, kinds, extra: extra.length, notes, found };
}

/** Drafts and builds a plan from pictures of all its storeys, and compares it with the plan they were drawn from. */
export function trip(shots) {
  const out = { plans: 1, built: 0, clean: 0, rooms: [0, 0], errors: [], openings: [0, 0], off: [], notes: [] };
  const found = shots.map((picture) => score(picture).found), mm = (i) => (shots[i].mmPerPx * shots[i].width) / found[i].width;
  for (const { truth } of shots) { out.rooms[1] += truth.rooms.size; out.openings[1] += truth.openings.filter((o) => !o.holdsDoor).length; }
  if (found.some((f) => f.problem)) { out.notes.push("not measured"); return out; }
  const names = shots.map((_, i) => `Floor${i + 1}`);
  const { trace, notes } = draft(shots.map((_, i) => ({ name: names[i], file: ".", measured: found[i], scale: { kx: mm(i), ky: mm(i) } })));
  out.notes.push(...notes);
  const made = build(trace);
  if (made.problems.length) { out.notes.push(...made.problems); return out; }
  out.built = 1;
  const { plan } = resolveSource(JSON.stringify(made.plan)), errors = plan.diagnostics.filter((d) => d.severity === "error");
  if (!errors.length) out.clean = 1; else { out.notes.push(...errors.map((d) => d.message)); if (!plan.rooms.length) return out; }
  storeysOf(plan).forEach((storey, i) => {
    const place = made.pictures[names[i]], k = found[i].width / shots[i].width;
    // The place of a point of the true plan in the one traced.
    const to = (x, y) => { const [px, py] = shots[i].px(x, y); return [place.x(px * k) - made.origin.x, place.y(py * k) - made.origin.y]; };
    const mine = truthOf(storey);
    for (const [name, cells] of shots[i].truth.rooms) {
      const own = (b) => { const [x, y] = to((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2); return storey.rooms.find((r) => x > r.bounds.minX && x < r.bounds.maxX && y > r.bounds.minY && y < r.bounds.maxY); };
      const whole = new Set(cells.map((b) => { const r = own(b); return r?.compound ?? r?.name; }));
      const room = storey.rooms.find((r) => r.name === [...whole][0]), area = shots[i].storey.rooms.find((r) => r.name === name)?.area;
      if (whole.size !== 1 || !room || (area && Math.abs(room.area / area - 1) > 0.1)) { out.notes.push(`${names[i]} ${name} is ${[...whole].join("+")}${area && room ? `, ${(room.area / 1e6).toFixed(1)} for ${(area / 1e6).toFixed(1)} m²` : ""}`); continue; }
      out.rooms[0]++;
      if (area) out.errors.push(Math.abs(room.area / area - 1));
    }
    for (const o of shots[i].truth.openings) {
      if (o.holdsDoor) continue;
      const [x0, y0] = to(o.box[0], o.box[1]), [x1, y1] = to(o.box[2], o.box[3]);
      const same = [...mine.openings, ...mine.gone].filter((q) => q.level === o.level && q.kind === (o.sliding ? "opening" : o.kind)).map((q) => (o.level ? [Math.abs((q.box[1] + q.box[3] - y0 - y1) / 2), Math.max(Math.abs(q.box[0] - x0), Math.abs(q.box[2] - x1))] : [Math.abs((q.box[0] + q.box[2] - x0 - x1) / 2), Math.max(Math.abs(q.box[1] - y0), Math.abs(q.box[3] - y1))])).filter(([across]) => across < 150).map(([, along]) => along).sort((a, b) => a - b)[0];
      if (same < 100) { out.openings[0]++; out.off.push(same); } else out.notes.push(`${names[i]} ${o.kind} ${o.raw.room}.${o.raw.side}: ${same === undefined ? "none there" : `${Math.round(same)} mm off`}`);
    }
  });
  return out;
}
const tripTotal = (trips) => trips.reduce((sum, t) => ({ plans: sum.plans + 1, built: sum.built + t.built, clean: sum.clean + t.clean, rooms: [sum.rooms[0] + t.rooms[0], sum.rooms[1] + t.rooms[1]], errors: [...sum.errors, ...t.errors].sort((a, b) => a - b), openings: [sum.openings[0] + t.openings[0], sum.openings[1] + t.openings[1]], off: [...sum.off, ...t.off].sort((a, b) => a - b) }), { plans: 0, built: 0, clean: 0, rooms: [0, 0], errors: [], openings: [0, 0], off: [] });
const tripLine = (name, t) => `${name.padEnd(20)} ${String(t.plans).padStart(3)} plans, ${t.built} built, ${t.clean} without errors  rooms ${t.rooms[0]}/${t.rooms[1]}, area off ${pct(at(t.errors, 0.5))}, 9 in 10 within ${pct(at(t.errors, 0.9))}  doors, windows and openings ${t.openings[0]}/${t.openings[1]}, off ${Math.round(at(t.off, 0.5))} mm, 9 in 10 within ${Math.round(at(t.off, 0.9))} mm`;

export const total = (scores) => {
  const sum = { pictures: 0, walls: [], rooms: [0, 0, 0], errors: [], extra: 0, kinds: {}, none: 0 };
  for (const s of scores) {
    sum.pictures++; sum.walls.push(s.walls); sum.rooms[0] += s.rooms.found; sum.rooms[1] += s.rooms.total; sum.rooms[2] += s.rooms.extra; sum.errors.push(...s.rooms.errors.map(Math.abs)); sum.extra += s.extra; if (s.problem) sum.none++;
    for (const [kind, k] of Object.entries(s.kinds)) for (const key in k) ((sum.kinds[kind] ??= {})[key] = (sum.kinds[kind][key] ?? 0) + k[key]);
  }
  sum.errors.sort((a, b) => a - b); sum.walls.sort((a, b) => a - b);
  return sum;
};
const at = (list, q) => list[Math.min(list.length - 1, Math.floor(list.length * q))] ?? 0;
const pct = (x) => `${(x * 100).toFixed(1)}%`;
export const line = (name, t) => `${name.padEnd(20)} ${String(t.pictures).padStart(3)}  walls ${pct(at(t.walls, 0.5))} (worst ${pct(t.walls[0] ?? 0)})  rooms ${t.rooms[0]}/${t.rooms[1]} +${t.rooms[2]}  area off ${pct(at(t.errors, 0.5))}, 9 in 10 within ${pct(at(t.errors, 0.9))}  ${["door", "window", "opening", "sliding"].map((k) => { const v = t.kinds[k] ?? { total: 0, found: 0, named: 0, swing: 0 }; return `${k}s ${v.found}/${v.total} (${v.named} named${k === "door" ? `, ${v.swing} swing` : ""})`; }).join("  ")}  extra ${t.extra}${t.none ? `  NOT READ ${t.none}` : ""}`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), files = [];
  const option = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args.splice(i, 2)[1]; };
  const [part, parts] = (option("--part") ?? "0/1").split("/").map(Number), only = option("--variant"), save = option("--save"), each = args.includes("--each"), trips = args.includes("--trip");
  for (const path of args.filter((a) => !a.startsWith("--"))) files.push(...(statSync(path).isDirectory() ? readdirSync(path).filter((f) => f.endsWith(".plandl.json")).map((f) => join(path, f)) : [path]));
  if (parts > 1) files.splice(0, files.length, ...files.filter((_, i) => i % parts === part));
  for (const [name, variant] of Object.entries(VARIANTS)) {
    if (only && only !== name) continue;
    const scores = [], made = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      if (!/"plan:/.test(text) || /"plot:/.test(text)) continue;
      const { plan } = resolveSource(text);
      if (trips) {
        const shots = storeysOf(plan).map((_, i) => pictureOf(file, i, variant));
        if (shots.some((shot) => !shot || shot.truth.rooms.size < 3)) continue;
        made.push(trip(shots));
        if (each) console.log(tripLine(basename(file, ".plandl.json"), tripTotal(made.slice(-1))), `\n   ${made.at(-1).notes.join("\n   ")}`);
        continue;
      }
      for (let i = 0; i < storeysOf(plan).length; i++) {
        const picture = pictureOf(file, i, variant);
        if (!picture || picture.truth.rooms.size < 3) continue;
        const s = score(picture);
        scores.push(s);
        if (save) { mkdirSync(save, { recursive: true }); writeFileSync(join(save, `${basename(file, ".plandl.json")}-${i}-${name.replace(/\W+/g, "-")}.png`), pngOf(picture)); }
        if (each) console.log(line(`${basename(file, ".plandl.json")} ${i}`, total([s])), `\n   ${s.problem ?? ""} missed ${s.rooms.missed}; ${s.notes.join("; ")}`);
      }
    }
    console.log(trips ? tripLine(name, tripTotal(made)) : line(name, total(scores)));
  }
}
