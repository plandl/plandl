#!/usr/bin/env node
// node trace.mjs <command>: measures a picture of a floor plan, drafts a trace of it, and builds and checks the plan. SKILL.md says how.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { build } from "./lib/build.mjs";
import { annotate, compare, overlay } from "./lib/compare.mjs";
import { draft } from "./lib/draft.mjs";
import { measure, workingSize } from "./lib/measure.mjs";
import { draw, greyOf, openPicture, piece } from "./lib/picture.mjs";
import { ensurePlandl, InputError, loadCore, loadGeometry, readJsonFile } from "./lib/runtime.mjs";
import { scaleOf } from "./lib/scale.mjs";

const USAGE = `node trace.mjs measure <picture> [-o folder] [--crop x,y,w,h] [--walls lo-hi] [--close N1,N2]
    Finds the walls, gaps and rooms. Writes picture.png (every pixel position is in it), measured.png (look at it) and
    measured.json. --crop takes a part of the sheet, in the file's own pixels: one floor of two. --walls is the brightness
    of the walls, 0 black to 255 white, when they are not found by themselves. --close names missing walls, as the first
    run listed them, that part two rooms: each is then an opening.
node trace.mjs look <folder> <x,y,w,h or R1> [-o file.png]
    Enlarges a part of the picture, or a room, with a ruler of picture.png's pixels, and lists the boxes of what is drawn there.
node trace.mjs draft <folder>... -o <plan>.trace.json  and a scale
    Writes a first trace. For several floors, name them, lowest first: Ground=folder1 Upper=folder2.
    The scale: --width mm and --height mm, the building's outer faces across and up the picture; or --length x0,y0,x1,y1=mm,
    any length between two points; or --areas R1=12.4,R3=8.9, printed room areas in m²; or --door mm, a guess.
    --rooms R1=Living:living,R2=Hall:circulation names rooms and gives them types. With several floors, write Upper.R1=...
node trace.mjs build <plan>.trace.json [--quiet]
    Writes <plan>.plandl.json and <plan>.<floor>.overlay.png, checks the plan, and compares it with the picture.`;

const args = process.argv.slice(2), command = args.shift();
const option = (name) => { const i = args.indexOf(name); if (i < 0) return undefined; if (args[i + 1] === undefined) throw new InputError(`${name} needs a value.`); return args.splice(i, 2)[1]; };
const numbers = (text, n, what) => { const list = text.split(/[,x ]+/).map(Number); if (list.length !== n || !list.every(Number.isFinite)) throw new InputError(`${what}: ${n} numbers with commas between them, not "${text}".`); return list; };
const show = (file) => { const path = relative(process.cwd(), file); return path.startsWith("..") ? file : path; };
const number = (name) => { const value = option(name); if (value === undefined) return undefined; if (!(Number(value) > 0)) throw new InputError(`${name} is a number of millimetres, not "${value}".`); return Number(value); };

/** A folder that measure wrote: the picture, and what was measured in it. */
function opened(folder) {
  const file = join(folder, "measured.json");
  if (!existsSync(file)) throw new InputError(`${folder} has no measured.json: run "trace.mjs measure" on the picture first.`);
  return { ...readJsonFile(file), folder };
}

function measureCommand() {
  const out = option("-o"), crop = option("--crop"), walls = option("--walls"), close = option("--close")?.split(","), [file] = args;
  if (!file) throw new InputError(USAGE);
  const picture = openPicture(file), folder = out ?? join(dirname(file), `${basename(file).replace(/\.[^.]+$/, "")}-trace`);
  const box = crop ? numbers(crop, 4, "--crop") : [0, 0, picture.width, picture.height];
  if (box[0] < 0 || box[1] < 0 || box[2] < 1 || box[3] < 1 || box[0] + box[2] > picture.width || box[1] + box[3] > picture.height) throw new InputError(`--crop ${crop} lies outside the picture, which is ${picture.width} x ${picture.height}.`);
  const range = walls && /^(\d+)-(\d+)$/.exec(walls)?.slice(1).map(Number);
  if (walls && !(range?.[0] <= range?.[1])) throw new InputError('--walls is two brightnesses, such as 120-170.');
  const [W, H] = workingSize(box[2], box[3]), image = draw(W, H, piece(picture, box, W, H));
  const { labels, ...found } = measure(greyOf(image), W, H, { walls: range, close });
  const unknown = close?.filter((id) => !found.missing.some((m) => m.id === id && m.closed)) ?? [];
  if (unknown.length) throw new InputError(`--close: there is no missing wall ${unknown.join(", ")}; there are ${found.missing.map((m) => m.id).join(", ") || "none"}.`);
  mkdirSync(folder, { recursive: true });
  const png = image.asPng();
  writeFileSync(join(folder, "picture.png"), png);
  const own = { width: W, height: H, href: `data:image/png;base64,${png.toString("base64")}` };
  writeFileSync(join(folder, "measured.png"), annotate(found, own).asPng());
  writeFileSync(join(folder, "measured.json"), JSON.stringify({ source: resolve(file), crop: box, walls: range, close, ...found, rooms: found.rooms.map(({ label, ...room }) => room) }));

  console.log(`${show(join(folder, "picture.png"))}: ${W} x ${H}, from ${picture.width} x ${picture.height}${crop ? `, its part ${crop}` : ""}`);
  if (Math.max(box[2], box[3]) < 700) console.log("The picture is small: positions are good to a few pixels at best. A larger copy would help.");
  if (found.problem) {
    console.log(`\nThe walls could not be made out (${found.problem}).\nFlat greys in the picture, 0 black to 255 white, with their share of it: ${found.greys.map((g) => `${g.grey} (${(g.share * 100).toFixed(1)}%)`).join(", ") || "none"}.
If one of them is the fill of the walls, run measure again with --walls around it, such as --walls ${Math.max(0, (found.greys[0]?.grey ?? 120) - 15)}-${(found.greys[0]?.grey ?? 120) + 15}.
If the walls are drawn as two lines with nothing between, hatched, slanted or by hand, nothing here can measure them: read the wall lines yourself with "look" and write the trace by hand.`);
    process.exitCode = 3;
    return;
  }
  const f = (b) => b.map(Math.round).join(",");
  console.log(`Walls: brightness ${found.wallGrey.join("-")}, about ${found.thickness.outer} px thick outside${found.thickness.inner ? ` and ${found.thickness.inner} px inside` : ""}. The building: ${found.box.join(",")}.\n`);
  console.log("LINES OF WALL: their two faces, then where the wall stands");
  for (const l of found.lines) console.log(`${l.wall === "level" ? "y" : "x"} ${l.faces.join("-")}${l.outer ? " thick" : ""}: ${l.walls.map((w) => w.join("-")).join(" ")}`);
  console.log("\nGAPS: a door has a swing drawn; a window has lines along it; an opening has neither");
  for (const g of found.gaps) console.log(`${g.id} ${g.kind} ${f(g.box)} ${g.kind === "door" ? `${g.from} into ${g.into}, ${g.leaves ? "two leaves" : `hinge ${g.hinge_side}`}${g.sure < 0.6 ? ", unsure" : ""}` : g.between.join(" | ")}`);
  const open = found.missing.filter((m) => !m.closed);
  if (open.length) {
    console.log("\nNO WALL between these ends: one room, or two that are open to each other? If two, measure again with --close and the ids");
    for (const m of open) console.log(`${m.id} ${f(m.box)}`);
  }
  console.log("\nROOMS: enclosed by walls and gaps");
  for (const r of found.rooms) console.log(`${r.id} ${f(r.box)}, ${r.area} px²`);
  if (found.loose.length) console.log(`\nDark pieces joined to nothing (a column, a chimney, dark furniture): ${found.loose.map(f).join("; ")}`);
  if (found.slanted.length) console.log(`\nDark shapes neither level nor upright, not measured (slanted or curved walls?): ${found.slanted.map(f).join("; ")}`);
  console.log(`\nNow look at ${show(join(folder, "measured.png"))}.`);
}

function lookCommand() {
  const out = option("-o"), [folder, ...rest] = args;
  if (!folder || !rest.length) throw new InputError(USAGE);
  const found = opened(folder), room = found.rooms.find((r) => r.id === rest[0]);
  if (/^R\d+$/.test(rest[0]) && !room) throw new InputError(`look: there is no room ${rest[0]}; the rooms are ${found.rooms.map((r) => r.id).join(", ")}.`);
  const [x, y, w, h] = room ? [Math.max(0, room.box[0] - 15), Math.max(0, room.box[1] - 15), room.box[2] - room.box[0] + 30, room.box[3] - room.box[1] + 30] : numbers(rest.join(","), 4, "look");
  if (w < 5 || h < 5) throw new InputError("look: x,y,w,h is the left top corner, the width and the height.");
  // From the file itself, which may be sharper than picture.png.
  const fine = existsSync(found.source), picture = openPicture(fine ? found.source : join(folder, "picture.png"));
  const [cx, cy, cw, ch] = fine ? found.crop : [0, 0, picture.width, picture.height], k = cw / found.width;
  const zoom = 1400 / Math.max(w, h), W = Math.round(w * zoom), H = Math.round(h * zoom), step = [5, 10, 20, 50, 100, 200].find((s) => s * zoom >= 60) ?? 200;
  let ruler = "";
  // No label where the picture's edge would cut it.
  const first = (from) => { let i = Math.ceil(from / step) * step; if ((i - from) * zoom < 22) i += step; return i; };
  const mark = (at, text, level) => (level ? `<path d="M0 ${at}H${W}" stroke="#0a50ff" stroke-opacity="0.35"/><text x="3" y="${at - 3}" font-size="15" fill="#0a50ff" stroke="#fff" stroke-width="3" paint-order="stroke">${text}</text>` : `<path d="M${at} 0V${H}" stroke="#e0003c" stroke-opacity="0.35"/><text x="${at + 3}" y="16" font-size="15" fill="#e0003c" stroke="#fff" stroke-width="3" paint-order="stroke">${text}</text>`);
  for (let i = first(x); i < x + w; i += step) ruler += mark((i - x) * zoom, i, false);
  for (let i = first(y); i < y + h; i += step) ruler += mark((i - y) * zoom, i, true);
  const file = out ?? join(folder, `look-${room?.id ?? [x, y, w, h].map(Math.round).join("-")}.png`);
  writeFileSync(file, draw(W, H, piece(picture, [cx + x * k, cy + (y * ch) / found.height, w * k, (h * ch) / found.height], W, H) + ruler).asPng());
  console.log(`${show(file)}: x ${x}-${x + w} (red), y ${y}-${y + h} (blue), a line every ${step} px, its number to the right of it or above`);
  const drawn = (found.pieces ?? []).filter((p) => (room ? p.room === room.id : p.box[0] < x + w && p.box[2] > x && p.box[1] < y + h && p.box[3] > y));
  if (drawn.length) console.log("Drawn there, each group of joined lines with the box round it, and the lines that divide it:");
  for (const p of drawn) console.log(`${p.box.join(",")}${p.x ? `, divided at x ${p.x.join(" ")}` : ""}${p.y ? `, at y ${p.y.join(" ")}` : ""}`);
}

function draftCommand() {
  const out = option("-o"), length = option("--length"), areas = option("--areas"), rooms = option("--rooms");
  const known = { width: number("--width"), height: number("--height"), door: number("--door") };
  if (length) known.length = numbers(length.replace("=", ","), 5, "--length x0,y0,x1,y1=mm");
  const said = {}, about = (floor, id) => ((said[floor ?? ""] ??= {})[id] ??= {});
  for (const part of areas?.split(",") ?? []) { const m = /^(?:([\w-]+)\.)?(R\d+)=([\d.]+)$/.exec(part.trim()); if (!m) throw new InputError(`--areas is R1=12.4,R2=9.8, not "${part}".`); about(m[1], m[2]).area = Number(m[3]); }
  for (const part of rooms?.split(",") ?? []) { const m = /^(?:([\w-]+)\.)?(R\d+)=([A-Z][A-Za-z0-9_]*)(?::([a-z_]+))?$/.exec(part.trim()); if (!m) throw new InputError(`--rooms is R1=Living:living,R2=Hall:circulation, each name with a capital and no spaces, not "${part}".`); Object.assign(about(m[1], m[2]), { name: m[3], ...(m[4] ? { type: m[4] } : {}) }); }
  if (!args.length || !out) throw new InputError(USAGE);
  if (existsSync(out)) throw new InputError(`${out} exists. Take another name, so that no work on it is lost.`);
  const notes = [];
  let scale;
  const pictures = args.map((arg, i) => {
    const [, name = args.length > 1 ? `Floor${i + 1}` : "Plan", folder] = /^(?:([A-Z][\w-]*)=)?(.+)$/.exec(arg);
    const { walls, close, crop } = opened(folder), picture = openPicture(join(folder, "picture.png"));
    const measured = measure(greyOf(draw(picture.width, picture.height, piece(picture, [0, 0, picture.width, picture.height], picture.width, picture.height))), picture.width, picture.height, { walls, close });
    if (measured.problem) throw new InputError(`${folder}: the walls were not made out, so there is nothing to draft. Write the trace by hand.`);
    // Floors on one sheet, or of one set, have one scale: so many millimetres to a pixel of the file.
    const zoom = crop[2] / picture.width;
    const names = { ...(i ? {} : said[""]), ...said[name] }, wrong = Object.keys(names).filter((id) => !measured.rooms.some((r) => r.id === id));
    if (wrong.length) throw new InputError(`${name} has no room ${wrong.join(", ")}; it has ${measured.rooms.map((r) => r.id).join(", ")}.`);
    if (!scale) { const printed = Object.entries(names).filter(([, room]) => room.area).map(([id, room]) => [id, room.area]), s = scaleOf(measured, { ...known, areas: Object.fromEntries(printed) }); scale = { kx: s.kx / zoom, ky: s.ky / zoom }; notes.push(...s.notes); }
    return { name, file: relative(dirname(resolve(out)), resolve(folder)) || ".", measured, scale: { kx: scale.kx * zoom, ky: scale.ky * zoom }, names };
  });
  for (const floor of Object.keys(said)) if (floor && !pictures.some((p) => p.name === floor)) throw new InputError(`there is no floor ${floor}; there are ${pictures.map((p) => p.name).join(", ")}.`);
  if (pictures.length > 1) notes.push("Every floor was given the first one's scale. If their pictures are of different scales, correct the pairs in \"pictures\".");
  const made = draft(pictures);
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, `${pretty(made.trace)}\n`);
  const [{ measured, scale: s }] = pictures;
  console.log(`${show(resolve(out))}: ${((measured.box[2] - measured.box[0]) * s.kx / 1000).toFixed(2)} x ${((measured.box[3] - measured.box[1]) * s.ky / 1000).toFixed(2)} m outside, ${s.kx.toFixed(2)} mm to a pixel, walls ${made.trace.walls.outer} and ${made.trace.walls.inner} mm`);
  for (const note of [...notes, ...made.notes]) console.log(`- ${note}`);
  console.log(`Now ${rooms ? "" : 'name the rooms, give them types and their printed "area", '}check the doors, add what stands in the rooms, and run build.`);
}

/** JSON with an object that holds no object, or little, on one line. */
function pretty(value, indent = "") {
  if (!value || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value) || JSON.stringify(value).length < 150 - indent.length && !Object.values(value).some((v) => v && typeof v === "object" && !Array.isArray(v))) return JSON.stringify(value);
  const inner = `${indent}  `;
  return `{\n${Object.entries(value).map(([key, v]) => `${inner}${JSON.stringify(key)}: ${pretty(v, inner)}`).join(",\n")}\n${indent}}`;
}

async function buildCommand() {
  const quiet = args.includes("--quiet") && args.splice(args.indexOf("--quiet"), 1), [file] = args;
  if (!file) throw new InputError(USAGE);
  const trace = readJsonFile(file), base = resolve(file).replace(/(\.trace)?\.json$/, ""), made = build(trace);
  if (made.problems.length) {
    for (const problem of made.problems) console.log(`error: ${problem}`);
    console.log(`\n${made.problems.length} to correct in ${show(resolve(file))}. No plan was written.`);
    process.exitCode = 1;
    return;
  }
  const core = await loadCore(), geometry = await loadGeometry(), target = `${base}.plandl.json`;
  const text = core.formatPlan(made.plan);
  writeFileSync(target, text);
  const { plan } = core.resolveSource(text), errors = plan.diagnostics.filter((d) => d.severity === "error");
  const said = core.diagnosticsByLine(plan.diagnostics).filter((d) => d.severity !== "advice" || !quiet);
  console.log(`${show(target)}: ${errors.length} error${errors.length === 1 ? "" : "s"}, ${core.countWarnings(plan.diagnostics)}`);
  for (const d of said) console.log(core.formatDiagnostic(basename(target), d));
  if (errors.length) { console.log("\nCorrect the errors in the trace, not in the plan: build writes the plan anew."); process.exitCode = 1; return; }

  // Areas against the printed ones.
  if (made.areas.length) {
    console.log("\nAREAS, m²: the plan's, the printed, the difference");
    for (const { name, area } of made.areas) {
      const room = [...plan.rooms, ...plan.stairs, ...plan.terraces, ...plan.voids].find((r) => r.name === name), own = room.area / 1e6, off = own - area;
      console.log(`${name} ${own.toFixed(2)}, ${area}, ${off >= 0 ? "+" : ""}${off.toFixed(2)}${Math.abs(off) > Math.max(0.12, area * 0.03) ? "  <- look here" : ""}`);
    }
  }
  const folderOf = (name) => { const p = trace.pictures[name]?.file; return p === undefined ? undefined : isAbsolute(p) ? p : join(dirname(resolve(file)), p); };
  for (const name of made.storeys) {
    const picked = trace.pictures[name] ? name : Object.keys(trace.pictures)[0], folder = folderOf(picked), place = made.pictures[picked];
    if (!folder || !existsSync(join(folder, "picture.png"))) { console.log(`\n${picked}: no picture.png in ${folder}, so nothing to compare with.`); continue; }
    const storey = plan.storeys?.length ? { ...core.storeyPlan(plan, name), partitions: plan.partitions?.filter((p) => p.storey === name) } : plan, picture = openPicture(join(folder, "picture.png"));
    const toPx = (x, y) => [place.px(x + made.origin.x), place.py(y + made.origin.y)];
    const over = `${base}.${picked}.overlay.png`;
    writeFileSync(over, overlay(storey, picture, [picture.width, picture.height], toPx, geometry).asPng());
    const measured = existsSync(join(folder, "measured.json")) ? opened(folder) : undefined;
    console.log(`\n${picked}: look at ${show(over)}`);
    if (!measured || measured.problem) { console.log("The walls of this picture were not measured, so only your eyes can compare."); continue; }
    const seen = compare(storey, measured, toPx, place.perPx, geometry);
    console.log(`Walls agree ${(seen.agree * 100).toFixed(0)}% (above 85% is usual for a plan that fits)${seen.slanted ? ", slanted walls not counted" : ""}`);
    if (place.uneven > 0.02) console.log(`- The picture's scale differs by ${(place.uneven * 100).toFixed(1)}% between across and up: check "x" and "y" in "pictures".`);
    for (const text of [...seen.places.slice(0, 8), ...seen.missing, ...seen.shifted]) console.log(`- ${text}`);
  }
}

try {
  ensurePlandl();
  const run = { measure: measureCommand, look: lookCommand, draft: draftCommand, build: buildCommand }[command];
  if (!run) { console.log(USAGE); process.exitCode = command && !/^(-h|--help|help)$/.test(command) ? 2 : 0; }
  else await run();
} catch (error) {
  if (!(error instanceof InputError)) throw error;
  console.error(error.message);
  process.exitCode = 2;
}
