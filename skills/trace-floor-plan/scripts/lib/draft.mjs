// Writes a first trace from what was measured: grid lines from the walls, rooms from the spaces between, and the doors, windows
// and openings from the gaps. What it cannot know, what the rooms are and what stands in them, the agent fills in.
import { build } from "./build.mjs";
import { placeOf } from "./scale.mjs";

const letters = (i) => (i >= 26 ? letters(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
const r1 = (v) => Math.round(v * 10) / 10;

/** `pictures`: [{ name, file, measured, scale: {kx, ky}, names: { R1: { name, type, area } } }], the ground floor first. Returns { trace, notes }. */
export function draft(pictures) {
  const notes = [], several = pictures.length > 1;
  const { kx, ky } = pictures[0].scale, k = (kx + ky) / 2;
  const { outer: outerPx, inner: innerPx } = pictures[0].measured.thickness;
  const round = (mm) => Math.max(50, Math.round(mm / 10) * 10);
  // Furniture against a wall makes it seem thicker, never thinner. Walls are built to round sizes, so a near one is taken.
  const neat = (mm) => (Math.abs(mm - Math.round(mm / 50) * 50) <= 12 ? Math.round(mm / 50) * 50 : round(mm));
  const outers = pictures[0].measured.lines.filter((l) => l.outer).map((l) => l.faces[1] - l.faces[0]).sort((a, b) => a - b);
  const outer = Math.max(50, neat((outers.length ? outers[Math.floor((outers.length - 1) * 0.3)] : outerPx) * k)), inner = innerPx ? Math.min(outer, Math.max(50, neat(innerPx * k))) : outer;

  // The outside of a line: the side of its walls that no room is on.
  const all = [];
  for (const picture of pictures) {
    const { measured, scale } = picture, { labels, width: W, height: H, box } = measured;
    const room = new Map(measured.rooms.map((r) => [r.label, r.id]));
    picture.at = (x, y) => room.get(labels[Math.max(0, Math.min(H - 1, Math.round(y))) * W + Math.max(0, Math.min(W - 1, Math.round(x)))]);
    picture.place = { x: [[r1(box[0]), 0], [r1(box[2]), Math.round((box[2] - box[0]) * scale.kx)]], y: [[r1(box[3]), 0], [r1(box[1]), Math.round((box[3] - box[1]) * scale.ky)]] };
    picture.lines = measured.lines.map((line) => {
      const level = line.wall === "level", [a, b] = line.faces, count = { low: 0, high: 0, both: 0, length: 0 };
      const off = Math.max(4, measured.thickness.outer * 0.15);
      for (const [s, e] of line.walls) for (let i = s + 2; i < e; i += 3) {
        const low = level ? picture.at(i, a - off) : picture.at(a - off, i), high = level ? picture.at(i, b + off) : picture.at(b + off, i);
        count.length++;
        if (!low && high) count.low++; else if (low && !high) count.high++; else if (low && low === high) count.both++;
      }
      const side = count.low > count.high ? "low" : "high", isOuter = count[side] > count.length * 0.35 && b - a > measured.thickness.outer * 0.6;
      if (count.both > count.length * 0.6 && !isOuter) line.free = true;
      return { level, faces: line.faces, outside: isOuter ? (level ? (side === "low" ? "top" : "bottom") : side === "low" ? "left" : "right") : undefined, length: count.length * 3, free: line.free, walls: line.walls, picture };
    });
  }

  // The other floors are laid over the first where most of their walls fall on its walls.
  const position = (line, place) => {
    const half = inner / 2, mm = (px) => (line.level ? place.y(px) : place.x(px));
    if (line.outside === "left") return mm(line.faces[1]) - half;
    if (line.outside === "right") return mm(line.faces[0]) + half;
    if (line.outside === "top") return mm(line.faces[1]) + half;
    if (line.outside === "bottom") return mm(line.faces[0]) - half;
    return (mm(line.faces[0]) + mm(line.faces[1])) / 2;
  };
  for (const picture of pictures.slice(1)) {
    for (const axis of ["x", "y"]) {
      const own = picture.lines.filter((l) => l.level === (axis === "y") && !l.free), base = pictures[0].lines.filter((l) => l.level === (axis === "y") && !l.free);
      const p0 = placeOf(pictures[0].name, pictures[0].place), p1 = placeOf(picture.name, picture.place);
      const mine = own.map((l) => position(l, p1)), theirs = base.map((l) => position(l, p0));
      let best = { d: 0, hits: -1 };
      for (const d of [0, ...mine.flatMap((m) => theirs.map((t) => t - m))]) {
        const hits = mine.reduce((n, m, i) => n + (theirs.some((t) => Math.abs(t - m - d) < 70) ? own[i].length : 0), 0);
        if (hits > best.hits * 1.02 || (hits > best.hits * 0.98 && Math.abs(d) < Math.abs(best.d))) best = { d, hits };
      }
      if (Math.abs(best.d) > 30) { picture.place[axis] = picture.place[axis].map(([px, mm]) => [px, Math.round(mm + best.d)]); notes.push(`${picture.name} was moved ${Math.round(best.d)} mm ${axis === "x" ? "right" : "up"} so that its walls stand on those below: check the overlay, and the "${axis}" of its picture.`); }
    }
  }
  for (const picture of pictures) { picture.mm = placeOf(picture.name, picture.place); all.push(...picture.lines.filter((l) => !l.free)); }

  // Walls nearly in line share one grid line, that of the longest.
  const grid = { x: [], y: [] };
  for (const line of all.sort((p, q) => q.length - p.length)) {
    const list = grid[line.level ? "y" : "x"], at = position(line, line.picture.mm);
    const near = list.find((g) => Math.abs(g.at - at) < Math.max(inner * 0.85, 80));
    // The line along the inner face of an outer wall, a window's or a worktop's, may be longer than what is left of the wall itself.
    if (near && line.outside && !near.line.outside) Object.assign(near, { at, line });
    if (near) near.lines.push(line);
    else list.push({ at, line, lines: [line] });
  }
  for (const axis of ["x", "y"]) grid[axis].sort((p, q) => (axis === "x" ? p.at - q.at : q.at - p.at));

  // Each cell of the grid goes to the room most of it lies in.
  const cellsOf = () => pictures.map((picture) => {
    const cells = [];
    for (let j = 0; j + 1 < grid.y.length; j++) {
      cells.push([]);
      for (let i = 0; i + 1 < grid.x.length; i++) {
        const x0 = picture.mm.px(grid.x[i].at), x1 = picture.mm.px(grid.x[i + 1].at), y0 = picture.mm.py(grid.y[j].at), y1 = picture.mm.py(grid.y[j + 1].at);
        const count = new Map();
        for (let v = 0.06; v < 1; v += 0.08) for (let u = 0.06; u < 1; u += 0.08) { const id = picture.at(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v) ?? ""; count.set(id, (count.get(id) ?? 0) + 1); }
        cells[j].push([...count].sort((p, q) => q[1] - p[1])[0][0]);
      }
    }
    return cells;
  });
  let cells = cellsOf();
  for (const axis of ["x", "y"])
    for (let k = grid[axis].length - 2; k > 0; k--) {
      const same = cells.every((c) => (axis === "x" ? c.every((row) => row[k - 1] === row[k]) : c[k - 1].every((id, i) => id === c[k][i])));
      if (same) { grid[axis].splice(k, 1); cells = cellsOf(); }
    }

  const names = { x: grid.x.map((_, i) => letters(i)), y: grid.y.map((_, i) => String(i + 1)) };
  const lines = { x: {}, y: {} };
  for (const axis of ["x", "y"]) grid[axis].forEach(({ line }, i) => {
    // An outer wall read thicker than the others has furniture at its inner face: its outer face tells where it is.
    const [a, b] = line.faces, kAxis = axis === "x" ? line.picture.scale.kx : line.picture.scale.ky, wide = line.outside && (b - a) * kAxis > outer + Math.max(12, kAxis * 0.8);
    const value = !line.outside ? line.faces : wide ? { edge: ["left", "top"].includes(line.outside) ? a : b, outside: line.outside } : { faces: line.faces, outside: line.outside };
    lines[axis][names[axis][i]] = line.picture === pictures[0] ? value : { ...(line.outside ? value : { faces: line.faces }), picture: line.picture.name };
  });

  const plan = {};
  let number = 0;
  pictures.forEach((picture, p) => {
    const home = several ? (plan[`storey:${picture.name}`] = { level: p }) : plan, called = new Map();
    const { measured } = picture;
    for (const room of measured.rooms) {
      const left = new Set();
      cells[p].forEach((row, j) => row.forEach((id, i) => { if (id === room.id) left.add(`${i},${j}`); }));
      if (!left.size) { notes.push(`${picture.name} ${room.id} at ${room.box} fills no cell of the grid: it may be a shaft, a chimney or a piece of furniture.`); continue; }
      const parts = [];
      while (left.size) {
        let best = { n: 0 };
        for (const cell of left) {
          const [i0, j0] = cell.split(",").map(Number);
          let wide = Infinity;
          for (let j = j0; left.has(`${i0},${j}`); j++) {
            let i = i0;
            while (i - i0 < wide && left.has(`${i},${j}`)) i++;
            wide = i - i0;
            const size = (grid.x[i].at - grid.x[i0].at) * (grid.y[j0].at - grid.y[j + 1].at);
            if (size > best.n) best = { n: size, i0, j0, i1: i, j1: j + 1 };
          }
        }
        for (let j = best.j0; j < best.j1; j++) for (let i = best.i0; i < best.i1; i++) left.delete(`${i},${j}`);
        parts.push(best);
      }
      const known = picture.names?.[room.id] ?? {}, name = known.name ?? `Room${++number}`;
      called.set(room.id, name);
      parts.forEach((part, i) => {
        const o = { ...(i ? {} : { ...(known.type ? { type: known.type } : {}), ...(known.area ? { area: known.area } : {}), note: `${room.id}: ${((room.area * picture.scale.kx * picture.scale.ky) / 1e6).toFixed(1)} m² measured` }), x: [names.x[part.i0], names.x[part.i1]], y: [names.y[part.j0], names.y[part.j1]] };
        if (!i && parts.length > 1) o.merge = parts.slice(1).map((_, n) => `${name}${letters(n + 1)}`);
        home[`room:${name}${i ? letters(i) : ""}`] = o;
      });
    }
    const box = (gap) => gap.box.map((v) => Math.round(v));
    const named = (id) => (id === "outside" ? "outside" : called.get(id)), used = {};
    const key = (kind, a, b) => { const base = `${kind}:${a}-${b}`; used[base] = (used[base] ?? 0) + 1; return used[base] > 1 ? `${base}-${used[base]}` : base; };
    for (const gap of measured.gaps) {
      const sides = gap.kind === "door" ? [gap.from, gap.into] : gap.between, [a, b] = sides.map(named);
      if (!a || !b || a === b) continue;
      if (gap.kind === "window") {
        const room = home[`room:${a === "outside" ? b : a}`];
        room[`window:${Object.keys(room).filter((x) => x.startsWith("window:")).length + 1}`] = { box: box(gap) };
      } else if (gap.kind === "door") home[key("door", a, b)] = { between: [a, b], box: box(gap), ...(gap.leaves ? { leaves: 2 } : { hinge_side: gap.hinge_side }) };
      else home[key("opening", ...(b === "outside" ? [b, a] : [a, b]))] = { between: b === "outside" ? [b, a] : [a, b], box: box(gap) };
    }
    for (const line of picture.lines.filter((l) => l.free)) notes.push(`${picture.name}: a wall inside a room, ${line.level ? "y" : "x"} ${line.faces.join("-")}, ${line.walls.map(([s, e]) => `${s}-${e}`).join(" ")}: a "partition" if it is one.`);
  });

  const trace = {
    note: "Positions are pixels of the pictures. See SKILL.md.",
    pictures: Object.fromEntries(pictures.map(({ name, file, place }) => [name, { file, ...place }])),
    walls: { inner, outer },
    lines,
    "plan:House": plan
  };
  // What cannot be built is left out, and said: an opening longer than the side of a room is the open side of a porch, or
  // two rooms with no wall between.
  for (let left = 200; left > 0; left--) {
    const { problems } = build(trace);
    let changed = false;
    for (const home of several ? Object.values(plan) : [plan]) for (const text of problems) {
      const [, room, key, why] = /^(?:(\w+)\.)?((?:door|opening|window):\S+): (.+)/.exec(text) ?? [], where = room ? home[`room:${room}`] : home;
      if (!where?.[key]) continue;
      notes.push(`${room ? `${room}.` : ""}${key} at ${where[key].box} was left out: ${/mm wide/.test(why) ? "it is wider than the wall it is in. The open side of a covered terrace, or one room and not two?" : why}`);
      delete where[key];
      changed = true;
    }
    if (!changed) break;
  }
  // Lines that all but one fall near whole 50 mm were drawn on them: then sizes read to 10 mm are only noise.
  const steps = build(trace).plan?.["plan:House"].grid, all50 = steps ? [...steps.lines_x, ...steps.lines_y].map((v) => Math.abs(v - Math.round(v / 50) * 50)).sort((a, b) => a - b) : [];
  if (all50.length >= 5 && all50.at(-2) <= 10) { trace.snap = 50; notes.push('The grid lines come out within 10 mm of multiples of 50 mm, so "snap" is 50: every size is rounded to that. Set 10 if the areas say otherwise.'); }
  // "snap" before the plan, where it is seen.
  const { "plan:House": house, ...head } = trace;
  return { trace: { ...head, "plan:House": house }, notes };
}
