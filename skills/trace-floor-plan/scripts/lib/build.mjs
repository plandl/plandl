// Turns a trace into a PlanDL plan. A trace is a plan whose grid lines have names and places in a picture, and whose doors, windows and
// furniture have a "box" of the picture's pixels in place of "offset", "width", "padding" and "depth".
import { InputError } from "./runtime.mjs";
import { placeOf } from "./scale.mjs";

const SPACES = /^(room|terrace|stair|void)(:|$)/;
const OPENINGS = /^(door|opening|window)(:|$)/;
const kindOf = (key) => key.split(":")[0];
const nameOf = (key) => key.split(":")[1];
const isObject = (v) => v && typeof v === "object" && !Array.isArray(v);

export function build(trace) {
  const problems = [], wanted = [], areas = [];
  const wrong = (text) => { problems.push(text); };
  const planKey = Object.keys(trace).find((key) => key.startsWith("plan:"));
  if (!planKey) throw new InputError('the trace has no "plan:House".');
  if (!isObject(trace.pictures) || !Object.keys(trace.pictures).length) throw new InputError('the trace has no "pictures".');
  const source = structuredClone(trace[planKey]);
  const pictures = Object.fromEntries(Object.entries(trace.pictures).map(([name, p]) => [name, placeOf(name, p)])), first = Object.keys(pictures)[0];
  const snap = trace.snap ?? 10, r = (v) => Math.round(v / snap) * snap;

  const { inner = 100, outer = 400 } = trace.walls ?? {}, bearing = trace.walls?.bearing ?? Math.min(Math.max(250, inner), outer);
  if (!(inner <= bearing && bearing <= outer)) throw new InputError(`"walls": inner (${inner}) must be at most bearing (${bearing}), and that at most outer (${outer}).`);
  const onBearing = { x: new Set(trace.bearing?.x), y: new Set(trace.bearing?.y) };
  const half = (axis, name) => (onBearing[axis].has(name) ? bearing : inner) / 2;

  // Grid lines: a number is the middle of a wall, [a, b] its faces; with "outside" the inner face counts, so that rooms keep their size.
  const at = { x: {}, y: {} }, order = {};
  for (const axis of ["x", "y"]) {
    for (const [name, value] of Object.entries(trace.lines?.[axis] ?? {})) {
      const o = isObject(value) ? value : { faces: value };
      const picture = pictures[o.picture ?? first];
      if (!picture) { wrong(`line ${name}: there is no picture ${o.picture}.`); continue; }
      const mm = picture[axis], low = axis === "x" ? "left" : "bottom", high = axis === "x" ? "right" : "top";
      if (o.outside && ![low, high].includes(o.outside)) { wrong(`line ${name}: "outside" is "${low}" or "${high}" for a line of ${axis}, not "${o.outside}".`); continue; }
      const faces = [o.faces].flat().filter(Number.isFinite).map(mm).sort((a, b) => a - b), h = half(axis, name);
      if (Number.isFinite(o.mm)) at[axis][name] = o.mm;
      else if (Number.isFinite(o.edge) && o.outside) at[axis][name] = o.outside === low ? mm(o.edge) + outer - h : mm(o.edge) - outer + h;
      else if (faces.length === 2 && o.outside) at[axis][name] = o.outside === low ? faces[1] - h : faces[0] + h;
      else if (faces.length) at[axis][name] = (faces[0] + faces.at(-1)) / 2;
      else wrong(`line ${name} has no place: write a pixel, the two faces [a, b], {"faces":[a,b],"outside":"${low}"}, {"edge":a,"outside":"${low}"} or {"mm":n}.`);
    }
    order[axis] = Object.keys(at[axis]).sort((a, b) => at[axis][a] - at[axis][b]);
    if (order[axis].length < 2) wrong(`"lines" needs at least two ${axis} lines.`);
    const zero = at[axis][order[axis][0]];
    for (const name of order[axis]) at[axis][name] = zero + r(at[axis][name] - zero);
    order[axis].slice(1).forEach((name, i) => { const gap = at[axis][name] - at[axis][order[axis][i]]; if (gap < 80) wrong(`${axis} lines ${order[axis][i]} and ${name} are ${gap} mm apart: use one line for walls nearly in line.`); });
  }
  if (problems.length) return { problems };

  const index = (axis, name, where) => { const i = order[axis].indexOf(String(name)); if (i < 0) wrong(`${where}: there is no ${axis} line ${name}; the lines are ${order[axis].join(", ")}.`); return i; };
  const storeys = Object.keys(source).filter((key) => key.startsWith("storey:"));
  const homes = storeys.length ? storeys.map((key) => ({ name: nameOf(key), home: source[key] })) : [{ name: first, home: source }];

  // A stair is written in the storey it starts in, and stands in the one above too.
  let below = {};
  for (const { name: storey, home } of homes) {
    const picture = pictures[storey] ?? pictures[first];
    if (storeys.length && !pictures[storey]) wrong(`storey:${storey} has no picture of its name; the pictures are ${Object.keys(pictures).join(", ")}.`);
    const spaces = {}, foreign = below;
    below = {};
    for (const [key, o] of Object.entries(home)) {
      if (!SPACES.test(key)) {
        if (kindOf(key) === "column") for (const axis of ["x", "y"]) o[axis] = index(axis, o[axis], key);
        continue;
      }
      if (!Array.isArray(o.x) || !Array.isArray(o.y) || o.x.length !== 2 || o.y.length !== 2) { wrong(`${key} needs "x" and "y", each two line names.`); continue; }
      for (const axis of ["x", "y"]) o[axis] = o[axis].map((n) => index(axis, n, key)).sort((a, b) => a - b);
      spaces[nameOf(key) ?? kindOf(key)] = o;
      if (o.area !== undefined) { areas.push({ storey, name: nameOf(key), area: o.area }); delete o.area; }
    }
    if (problems.length) continue;
    for (const key of Object.keys(home)) if (kindOf(key) === "stair") below[nameOf(key) ?? "stair"] = home[key];
    for (const [name, stair] of Object.entries(foreign)) if (!spaces[name]) spaces[name] = { ...stair, merge: undefined, foreign: true };

    const parent = (name) => Object.keys(spaces).find((n) => spaces[n].merge?.includes(name));
    const top = (name) => { const up = parent(name); return up ? top(up) : name; };
    const members = (name) => { const out = [name]; for (const n of out) for (const m of spaces[n]?.merge ?? []) if (spaces[m] && !out.includes(m)) out.push(m); return out; };
    const holder = (group, i, j) => group.find((n) => { const o = spaces[n]; return i >= o.x[0] && i < o.x[1] && j >= o.y[0] && j < o.y[1]; });
    /** The stretches of wall "offset" runs along on one side of a space, laid end to end as the compiler lays them. */
    const stretches = (name, wall) => {
      const level = wall === "top" || wall === "bottom", [along, across] = level ? ["x", "y"] : ["y", "x"], high = wall === "top" || wall === "right";
      const group = members(top(name)), cell = (i, j) => (level ? holder(group, i, j) : holder(group, j, i));
      const L = (axis, i) => at[axis][order[axis][i]], h = (axis, i) => half(axis, order[axis][i]), out = [];
      // How far inside its grid line the edge of a space lies. A room stops at the wall's inner face. The ground of a terrace goes on
      // to the line of the building's outer faces where it is open, stops at the outer face of a wall, and at the line beside another terrace.
      const terrace = (n) => Boolean(home[`terrace:${n}`]), ground = terrace(top(name));
      const all = Object.keys(spaces), inside = (axis, line, i, j) => {
        if (!ground) return h(axis, line);
        const beyond = level ? holder(all, i, j) : holder(all, j, i);
        return beyond && (terrace(beyond) || spaces[beyond].half) ? 0 : (beyond ? 1 : -1) * (outer - h(axis, line));
      };
      for (const n of members(name)) {
        const o = spaces[n];
        if (o.half && !o.half.includes(wall)) continue;
        const row = high ? o[across][1] - 1 : o[across][0], beyond = high ? row + 1 : row - 1, edge = high ? o[across][1] : o[across][0];
        for (let i = o[along][0]; i < o[along][1]; i++) {
          if (cell(i, beyond)) continue;
          const start = L(along, i) + (cell(i - 1, row) ? 0 : inside(along, i, i - 1, row)), end = L(along, i + 1) - (cell(i + 1, row) ? 0 : inside(along, i + 1, i + 1, row));
          const last = out.at(-1), face = L(across, edge) + (high ? -1 : 1) * inside(across, edge, i, beyond);
          const corner = [!cell(i - 1, row), !cell(i + 1, row)];
          if (last && last.n === n && Math.abs(last.end - start) < 1 && last.face === face) { last.end = end; last.corner[1] = corner[1]; }
          else out.push({ n, wall, level, start, end, face, high, corner });
        }
      }
      out.sort((p, q) => p.start - q.start);
      let cursor = 0;
      for (const s of out) { s.cursor = cursor; cursor += s.end - s.start; }
      return out;
    };
    const boxMm = (box, where) => {
      if (!Array.isArray(box) || box.length !== 4 || !box.every(Number.isFinite)) { wrong(`${where}: "box" is [left, top, right, bottom] in pixels of the picture.`); return undefined; }
      const [a, b, c, d] = box, xs = [picture.x(a), picture.x(c)].sort((p, q) => p - q), ys = [picture.y(b), picture.y(d)].sort((p, q) => p - q);
      return { x: xs, y: ys };
    };
    const px = (b) => `${b.map(Math.round).join(",")}`;

    /** The stretch of wall of these spaces that a hole in the wall lies in: the nearest whose line passes through it. */
    const wallAt = (names, box, asked) => {
      const found = [];
      for (const name of names) for (const wall of asked ? [asked] : ["top", "bottom", "left", "right"]) for (const s of stretches(name, wall)) {
        const [lo, hi] = s.level ? box.x : box.y, [near, far] = s.level ? box.y : box.x, mid = (lo + hi) / 2, middle = (near + far) / 2;
        if (mid < s.start - 50 || mid > s.end + 50) continue;
        const off = Math.abs(middle - (s.face + (s.high ? 1 : -1) * inner / 2)), slim = hi - lo >= far - near ? 0 : 200;
        if (off < outer + 150) found.push({ ...s, name, off: off + slim });
      }
      return found.sort((p, q) => p.off - q.off)[0];
    };
    const opening = (key, o, names, extra = {}) => {
      const box = boxMm(o.box, key);
      if (!box) return undefined;
      const asked = o.wall === undefined ? undefined : String(o.wall).split(".").at(-1), s = wallAt(names, box, asked);
      if (!s) { wrong(`${key}: no ${asked ? `${asked} ` : ""}wall of ${names.join(" or ")} passes through its box ${px(o.box)}.`); return undefined; }
      const [lo, hi] = s.level ? box.x : box.y;
      const width = o.width ?? r(hi - lo), length = s.end - s.start;
      let offset = r((lo + hi) / 2 - width / 2 - s.start);
      if (width > length + 60) wrong(`${key}: it is ${width} mm wide, and ${s.n}.${s.wall} is ${Math.round(length)} mm there. A door or window cannot cross into another part of a merged room or another room: move the line, or correct the box.`);
      offset = Math.max(0, Math.min(offset, Math.floor(length - width)));
      const { box: _, hinge_side: side, between: __, width: ___, wall: ____, ...rest } = o;
      const out = { wall: s.wall, offset: Math.round(s.cursor + offset), width: Math.min(width, Math.floor(length)), ...rest, ...extra };
      if (side) {
        const left = { top: "left", bottom: "right", left: "bottom", right: "top" }[s.wall], right = { top: "right", bottom: "left", left: "top", right: "bottom" }[s.wall];
        if (side !== left && side !== right) wrong(`${key}: "hinge_side" is ${[left, right].sort().join(" or ")} in ${s.name}.${s.wall}, not ${side}.`);
        out.hinge = side === left ? "left" : "right";
      }
      return { s, out, want: { lo, hi } };
    };
    const put = (name, kind, value, want) => {
      const o = spaces[name];
      let n = 1;
      while (o[`${kind}:${n}`] !== undefined) n++;
      const key = `${kind}:${n}`;
      o[key] = value;
      wanted.push({ storey, space: name, key, ...want });
    };

    for (const [key, o] of Object.entries(home)) {
      if (!/^(door|opening)(:|$)/.test(key) || !isObject(o)) continue;
      if (!o.box) { if (o.between) continue; wrong(`${key}: give "between" and "box".`); continue; }
      if (!Array.isArray(o.between) || o.between.length !== 2) { wrong(`${key}: "between" is the two spaces it joins, the one it opens into second.`); continue; }
      for (const name of o.between) if (name !== "outside" && !spaces[name]) wrong(`${key}: there is no space ${name}.`);
      const [from, into] = o.between, open = (n) => n === "outside" || !spaces[n] || spaces[n].foreign || Object.keys(home).includes(`terrace:${n}`);
      const host = open(into) ? from : into;
      if (open(host)) { wrong(`${key}: a door is in the wall of a room; "between" has none.`); continue; }
      const made = opening(key, o, [host], kindOf(key) === "door" && host === from && (o.type ?? "hinged") === "hinged" ? { opening: "outward" } : {});
      delete home[key];
      if (made) put(made.s.name, kindOf(key), made.out, { label: key, ...made.want, s: made.s });
    }

    // Upstairs, a window beside the stair is in the storey, on "Stair.right".
    for (const [key, o] of Object.entries(home)) {
      if (!/^window(:|$)/.test(key) || !o?.box) continue;
      const [name, wall] = String(o.wall).split(".");
      if (!spaces[name] || !["top", "bottom", "left", "right"].includes(wall)) { wrong(`${key}: in a storey, "wall" is a stair and its side, such as "Stair.right".`); continue; }
      const made = opening(key, o, [name]);
      if (made) home[key] = { ...made.out, wall: o.wall };
    }

    for (const [name, space] of Object.entries(spaces)) if (!space.foreign) for (const [key, o] of Object.entries(space)) {
      if (!isObject(o) || !o.box) continue;
      const where = `${name}.${key}`;
      if (OPENINGS.test(key)) {
        const made = opening(where, o, [name]);
        if (made) { space[key] = made.out; wanted.push({ storey, space: name, key, label: where, ...made.want, s: made.s }); }
        continue;
      }
      const box = boxMm(o.box, where);
      if (!box) continue;
      if (!["top", "bottom", "left", "right"].includes(o.wall)) { wrong(`${where}: say which "wall" its back is to: top, bottom, left or right.`); continue; }
      const level = o.wall === "top" || o.wall === "bottom", [lo, hi] = level ? box.x : box.y, [near, far] = level ? box.y : box.x, mid = (lo + hi) / 2;
      const s = stretches(name, o.wall).filter((q) => mid > q.start - 60 && mid < q.end + 60).sort((p, q) => Math.abs(p.face - (p.high ? far : near)) - Math.abs(q.face - (q.high ? far : near)))[0];
      if (!s) { wrong(`${where}: ${name} has no ${o.wall} wall beside its box ${px(o.box)}.${top(name) === name ? "" : ` If it reaches into another part of the merged room, write it in ${top(name)}.`}`); continue; }
      const { box: _, wall, width: w, depth: d, ...rest } = o, length = Math.floor(s.end - s.start);
      const partition = kindOf(key) === "partition";
      let width = w ?? r(hi - lo), offset = r(mid - width / 2 - s.start);
      // Drawn a hair from a corner or past it is meant to be in the corner.
      if (offset < 30 && s.corner[0] && !partition) offset = 0;
      if (s.corner[1] && offset + width > length - 30 && offset + width < length + 150 && !partition) { if (offset === 0) width = Math.min(width, length); else offset = length - width; }
      if (offset < 0 && offset > -100) offset = 0;
      const gap = Math.max(0, s.high ? s.face - far : near - s.face), padding = r(gap);
      const out = { wall, offset: Math.round(s.cursor + offset), ...(padding > 30 ? { padding } : {}), width, depth: d ?? r(far - near), ...rest };
      if (partition) { const slim = out.width < out.depth ? "width" : "depth"; if (o[slim] === undefined && Math.abs(out[slim] - inner) < 40) delete out[slim]; }
      if (["mirror", "hooks", "hood"].includes(kindOf(key)) && d === undefined) delete out.depth;
      if (kindOf(key) === "plant" || (kindOf(key) === "table" && o.shape === "round")) delete out.depth;
      space[key] = out;
    }
  }
  if (problems.length) return { problems };

  const grid = {};
  for (const axis of ["x", "y"]) grid[`lines_${axis}`] = order[axis].slice(1).map((name) => at[axis][name] - at[axis][order[axis][0]]);
  const { note, ...rest } = source;
  const marked = Object.fromEntries(["x", "y"].filter((axis) => onBearing[axis].size).map((axis) => [axis, [...onBearing[axis]].map((name) => index(axis, name, "bearing")).sort((a, b) => a - b)]));
  if (problems.length) return { problems };
  const plan = { version: "1.0", [planKey]: { ...(note ? { note } : {}), grid, default: { inner_thickness: inner, bearing_thickness: bearing, outer_thickness: outer }, ...(Object.keys(marked).length ? { bearing: marked } : {}), ...rest } };
  // Where the plan's own zero lies, in the pictures' millimetres.
  return { problems, plan, areas, wanted, pictures, origin: { x: at.x[order.x[0]], y: at.y[order.y[0]] }, storeys: homes.map(({ name }) => name) };
}
