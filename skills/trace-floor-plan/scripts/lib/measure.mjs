// Measures the walls of a floor plan: from the brightness of its pixels to lines of wall, the gaps in them (doors, windows,
// openings) and the rooms between. Only pixels here: no millimetres, and no meaning beyond "a door arc is drawn here".
//
// Along x a wall lies level and its faces are at y; along y it stands upright and its faces are at x. Both are done by
// the same code, which reads the picture through `at(along, across)`.

/** For each set pixel, the length of the run of set pixels it is in, along rows (level) or columns. */
function runs(mask, W, H, level) {
  const out = new Uint16Array(mask.length);
  const n = level ? W : H, m = level ? H : W, step = level ? 1 : W, jump = level ? W : 1;
  for (let j = 0; j < m; j++) {
    let start = -1;
    for (let i = 0, p = j * jump; i <= n; i++, p += step) {
      const on = i < n && mask[p];
      if (on && start < 0) start = i;
      if (!on && start >= 0) {
        for (let k = start, q = j * jump + start * step; k < i; k++, q += step) out[q] = i - start;
        start = -1;
      }
    }
  }
  return out;
}

/** Keeps runs of at least `length` along one direction, or (keep = false) fills gaps shorter than it. */
function opened(mask, W, H, length) {
  // A square opening, as an erosion and a dilation, each along rows and then along columns.
  const pass = (from, level, want) => {
    const out = new Uint8Array(from.length);
    const n = level ? W : H, m = level ? H : W, step = level ? 1 : W, jump = level ? W : 1;
    const before = Math.floor((length - 1) / 2), after = length - 1 - before;
    for (let j = 0; j < m; j++) {
      const base = j * jump;
      let count = 0;
      const lo = want ? before : after, hi = want ? after : before;
      for (let i = 0; i < Math.min(n, hi); i++) count += from[base + i * step];
      for (let i = 0; i < n; i++) {
        if (i + hi < n) count += from[base + (i + hi) * step];
        if (i - lo - 1 >= 0) count -= from[base + (i - lo - 1) * step];
        out[base + i * step] = want ? (count === length ? 1 : 0) : count > 0 ? 1 : 0;
      }
    }
    return out;
  };
  return pass(pass(pass(pass(mask, true, true), false, true), true, false), false, false);
}

/** Fills cuts up to `most` pixels wide between dark runs of `least` or more: an axis line drawn along a wall, not two lines of glass. */
function mended(mask, W, H, most, least) {
  const out = mask.slice();
  for (const level of [true, false]) {
    const n = level ? W : H, m = level ? H : W, step = level ? 1 : W, jump = level ? W : 1;
    for (let j = 0; j < m; j++) {
      let before = 0, end = -1, start = -1;
      for (let i = 0, p = j * jump; i <= n; i++, p += step) {
        const on = i < n && mask[p];
        if (on && start < 0) start = i;
        if (on || start < 0) continue;
        const cut = start - end;
        if (before && cut <= most && Math.min(before, i - start) >= Math.max(least, cut)) for (let k = end; k < start; k++) out[j * jump + k * step] = 1;
        before = i - start; end = i; start = -1;
      }
    }
  }
  return out;
}

const quantile = (values, q) => (values.length ? [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * q))] : 0);
const median = (values) => quantile(values, 0.5);

/** The flat greys of the picture: the brightnesses that fill areas, darkest first, each with its share of the picture. */
export function flatGreys(grey, W, H) {
  const count = new Float64Array(256);
  let total = 0;
  for (let y = 2; y < H - 2; y += 2)
    for (let x = 2; x < W - 2; x += 2) {
      const p = y * W + x;
      let lo = 255, hi = 0;
      for (const d of [0, -2, 2, -2 * W, 2 * W, -1 - W, 1 + W]) {
        const g = grey[p + d];
        if (g < lo) lo = g;
        if (g > hi) hi = g;
      }
      total++;
      if (hi - lo <= 14) count[grey[p]]++;
    }
  const smooth = count.map((_, i) => { let s = 0; for (let d = -3; d <= 3; d++) s += count[i + d] ?? 0; return s; });
  const peaks = [];
  for (let i = 0; i < 256; i++) {
    if (smooth[i] / total < 0.0008) continue;
    let top = true;
    for (let d = -8; d <= 8; d++) if ((smooth[i + d] ?? 0) > smooth[i] || (d < 0 && smooth[i + d] === smooth[i])) top = false;
    if (top) peaks.push({ grey: i, share: smooth[i] / total });
  }
  return peaks;
}

/** Straight bars of wall in a mask. L: the least length of a bar, kmin..kmax its thickness. */
function barsOf(mask, W, H, { L, kmin, kmax }) {
  const bars = [];
  const hrun = runs(mask, W, H, true), vrun = runs(mask, W, H, false);
  for (const level of [true, false]) {
    const along = level ? hrun : vrun;
    const n = level ? W : H, m = level ? H : W;
    const at = (i, j) => along[level ? j * W + i : i * W + j] >= L;
    let open = [];
    for (let i = 0; i <= n; i++) {
      const found = [];
      if (i < n) {
        let s = -1;
        for (let j = 0; j <= m; j++) {
          const on = j < m && at(i, j);
          if (on && s < 0) s = j;
          if (!on && s >= 0) { if (j - s >= kmin && j - s <= kmax) found.push([s, j]); s = -1; }
        }
      }
      const next = [];
      for (const bar of open) {
        const hit = found.findIndex(([a, b]) => Math.abs(a - bar.a) <= 2 && Math.abs(b - bar.b) <= 2);
        if (hit >= 0) { const [a, b] = found.splice(hit, 1)[0]; bar.end = i + 1; bar.as.push(a); bar.bs.push(b); next.push(bar); }
        else if (i - bar.end >= 3) bars.push(bar);
        else next.push(bar);
      }
      open = next;
      for (const [a, b] of found) open.push({ level, a, b, start: i, end: i + 1, as: [a], bs: [b] });
    }
    bars.push(...open);
  }
  for (const bar of bars) { bar.a = median(bar.as); bar.b = median(bar.bs); delete bar.as; delete bar.bs; }
  return bars.filter((bar) => bar.end - bar.start >= Math.max(kmin * 1.5, 6) && bar.end - bar.start >= (bar.b - bar.a) * 0.45);
}

/** The thickness of the heaviest walls: of the thick dark strokes, weighted by their area, near the top. */
function heaviest(mask, W, H, most) {
  const hrun = runs(mask, W, H, true), vrun = runs(mask, W, H, false);
  const count = new Float64Array(most + 1);
  let total = 0;
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue;
    const t = Math.min(hrun[p], vrun[p]), l = Math.max(hrun[p], vrun[p]);
    if (t >= 3 && t <= most && l >= 2.5 * t) { count[t]++; total++; }
  }
  if (!total) return 0;
  let sum = 0;
  for (let t = most; t > 0; t--) { sum += count[t]; if (sum >= total * 0.12) return t; }
  return 0;
}

/** How thick the lines of the drawing are: furniture, text and door leaves, by the length there is of each, up to 5 pixels. */
function stroke(mask, W, H) {
  const hrun = runs(mask, W, H, true), vrun = runs(mask, W, H, false);
  const length = new Float64Array(6);
  for (let p = 0; p < mask.length; p++) { const t = Math.min(hrun[p], vrun[p]); if (mask[p] && t <= 5 && Math.max(hrun[p], vrun[p]) >= 12) length[t] += 1 / t; }
  return length.indexOf(Math.max(...length));
}

/** Reads a mask of dark pixels as walls: how thick, and which bars. `score` tells how much of the darkness is walls. */
function read(grey, W, H, [lo, hi]) {
  const drawn = new Uint8Array(grey.length);
  for (let p = 0; p < drawn.length; p++) drawn[p] = grey[p] >= lo && grey[p] <= hi ? 1 : 0;
  const line = stroke(drawn, W, H), mask = mended(drawn, W, H, 5, line + 2);
  const most = Math.round(Math.max(W, H) * 0.07);
  const outer = heaviest(mask, W, H, most);
  if (!outer) return { score: -1, mask, bars: [], outer: 0 };
  const kmin = Math.max(3, Math.round(outer * 0.18), line + 2);
  const thick = opened(mask, W, H, kmin);
  const bars = barsOf(thick, W, H, { L: Math.max(Math.round(outer * 1.25), 12), kmin, kmax: Math.round(outer * 1.4) + 2 });
  const inBar = new Uint8Array(mask.length);
  let walls = 0, dark = 0;
  for (const bar of bars)
    for (let i = bar.start; i < bar.end; i++) for (let j = bar.a; j < bar.b; j++) inBar[bar.level ? j * W + i : i * W + j] = 1;
  for (let p = 0; p < mask.length; p++) { if (thick[p]) dark++; if (inBar[p] && thick[p]) walls++; }
  return { score: (walls - (dark - walls)) / (W * H), mask, thick, bars, outer, kmin, range: [lo, hi] };
}

/** Bars whose faces agree are one line of wall. Returns lines with their stretches in order. */
function linesOf(bars, tolerance) {
  const lines = [];
  for (const bar of [...bars].sort((p, q) => q.end - q.start - (p.end - p.start))) {
    const line = lines.find((l) => l.level === bar.level && Math.abs(l.a - bar.a) <= tolerance && Math.abs(l.b - bar.b) <= tolerance);
    if (line) line.bars.push(bar);
    else lines.push({ level: bar.level, a: bar.a, b: bar.b, bars: [bar] });
  }
  return lines;
}

/**
 * Lines with no bar of their own: a door between two corners leaves only two short ends of wall, facing each other. They
 * are what stands out from the bars, as thick as a wall and in line.
 */
function nibs(thick, W, H, bars, lines, { kmin, outer, tolerance }) {
  const rest = thick.slice();
  for (const bar of bars) for (let i = bar.start; i < bar.end; i++) for (let j = bar.a - 1; j <= bar.b; j++) { const p = bar.level ? j * W + i : i * W + j; if (p >= 0 && p < rest.length) rest[p] = 0; }
  const ends = groups(rest, W, H).found.filter((g) => g && g.area > (g.x1 - g.x0) * (g.y1 - g.y0) * 0.7);
  // Three pixels into the wall the end stands on, so that the two are joined.
  const reach = (end, other) => (end.start < other.start ? { start: end.start - 3, end: end.end } : { start: end.start, end: end.end + 3 });
  const out = [];
  for (const level of [true, false]) {
    const list = ends.map((g) => (level ? { a: g.y0, b: g.y1, start: g.x0, end: g.x1 } : { a: g.x0, b: g.x1, start: g.y0, end: g.y1 })).filter((g) => g.b - g.a >= kmin && g.b - g.a <= outer * 1.4 && g.end - g.start >= 2 && g.end - g.start <= outer * 1.5);
    // One of the two may be a bar's end, so bars count as partners too.
    const partners = [...list, ...bars.filter((bar) => bar.level === level)];
    for (const from of list) {
      const facing = partners.filter((to) => to !== from && Math.abs(to.a - from.a) <= tolerance && Math.abs(to.b - from.b) <= tolerance && to.start > from.end + outer * 0.8 && to.start - from.end < outer * 6 + 40);
      const before = partners.filter((to) => !list.includes(to) && Math.abs(to.a - from.a) <= tolerance && Math.abs(to.b - from.b) <= tolerance && from.start > to.end + outer * 0.8 && from.start - to.end < outer * 6 + 40);
      for (const to of [facing.sort((p, q) => p.start - q.start)[0], before.sort((p, q) => q.end - p.end)[0]]) {
        if (!to) continue;
        const [lo, hi] = [Math.min(from.end, to.end), Math.max(from.start, to.start)];
        let dark = 0;
        const middle = Math.round((from.a + from.b) / 2);
        for (let i = lo; i < hi; i++) dark += thick[level ? middle * W + i : i * W + middle];
        if (dark > 2) continue;
        if (lines.some((l) => l.level === level && Math.abs(l.a - from.a) <= tolerance && Math.abs(l.b - from.b) <= tolerance && l.bars.some((bar) => bar.start <= lo && bar.end >= lo - outer) && l.bars.some((bar) => bar.end >= hi && bar.start <= hi + outer))) continue;
        out.push({ level, a: from.a, b: from.b, short: true, bars: [{ level, a: from.a, b: from.b, ...reach(from, to) }, { level, a: from.a, b: from.b, ...reach(to, from) }] });
      }
    }
  }
  return out;
}

/** Joined groups of set pixels. Returns the label of each pixel (0 none) and each group's box and area. */
function groups(mask, W, H) {
  const label = new Int32Array(mask.length), found = [null], stack = new Int32Array(mask.length);
  for (let p0 = 0; p0 < mask.length; p0++) {
    if (!mask[p0] || label[p0]) continue;
    const id = found.length, group = { x0: W, y0: H, x1: 0, y1: 0, area: 0 };
    let top = 0;
    stack[top++] = p0; label[p0] = id;
    while (top) {
      const p = stack[--top], x = p % W, y = (p - x) / W;
      group.area++;
      if (x < group.x0) group.x0 = x;
      if (x >= group.x1) group.x1 = x + 1;
      if (y < group.y0) group.y0 = y;
      if (y >= group.y1) group.y1 = y + 1;
      if (x > 0 && mask[p - 1] && !label[p - 1]) { label[p - 1] = id; stack[top++] = p - 1; }
      if (x < W - 1 && mask[p + 1] && !label[p + 1]) { label[p + 1] = id; stack[top++] = p + 1; }
      if (y > 0 && mask[p - W] && !label[p - W]) { label[p - W] = id; stack[top++] = p - W; }
      if (y < H - 1 && mask[p + W] && !label[p + W]) { label[p + W] = id; stack[top++] = p + W; }
    }
    found.push(group);
  }
  return { label, found };
}

/** Thin strokes: pixels darker than the lightest close by, and not in a wall. */
function strokes(grey, W, H, walls) {
  const reach = 5, light = new Uint8Array(grey.length), row = new Uint8Array(grey.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let d = -reach; d <= reach; d++) { const g = x + d >= 0 && x + d < W ? grey[y * W + x + d] : 0; if (g > m) m = g; } row[y * W + x] = m; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let d = -reach; d <= reach; d++) { const g = y + d >= 0 && y + d < H ? row[(y + d) * W + x] : 0; if (g > m) m = g; } light[y * W + x] = m; }
  const out = new Uint8Array(grey.length);
  for (let p = 0; p < out.length; p++) out[p] = light[p] - grey[p] > 30 && !walls[p] ? 1 : 0;
  return out;
}

const ANGLES = Array.from({ length: 27 }, (_, k) => ((14 + (k * 62) / 26) * Math.PI) / 180).map((t) => [Math.cos(t), Math.sin(t)]);

/** The share of a quarter circle about `hinge` on a wall's face that is drawn, to within a pixel. */
function circleHits(ink, W, H, line, face, side, hinge, way, r) {
  let n = 0;
  for (const [cos, sin] of ANGLES) {
    const i = Math.round(hinge + way * r * cos), j = Math.round(face + side * r * sin);
    const x = line.level ? i : j, y = line.level ? j : i;
    if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
    const p = y * W + x;
    if (ink[p] || ink[p + 1] || ink[p - 1] || ink[p + W] || ink[p - W]) n++;
  }
  return n / ANGLES.length;
}

/**
 * The best quarter circle a door leaf draws from a gap: how much of it is there, the side it opens to (-1 the lower a, 1
 * the higher b) and the end its hinge is at. What a ring inside and outside the arc hits as well counts against it.
 */
function arc(ink, W, H, line, lo, hi) {
  const hits = (...where) => circleHits(ink, W, H, line, ...where);
  const mid = (line.a + line.b) / 2, width = hi - lo;
  let best = { score: 0 };
  for (const side of [-1, 1])
    for (const face of [side < 0 ? line.a : line.b, mid, side < 0 ? line.b : line.a])
      for (const hingeAt of ["low", "high"])
        for (let r = width * 0.78; r <= width * 1.08; r += Math.max(1, width * 0.012))
          for (const inset of [0, width * 0.05]) {
            const hinge = hingeAt === "low" ? lo + inset : hi - inset, way = hingeAt === "low" ? 1 : -1;
            const on = hits(face, side, hinge, way, r);
            if (on - 0.1 <= best.score) continue;
            const score = on - Math.max(hits(face, side, hinge, way, r * 0.75), hits(face, side, hinge, way, r * 1.25));
            if (score > best.score) best = { score, side, hinge: hingeAt, leaves: 1 };
          }
  // A pair of leaves: two arcs of half the width that meet in the middle.
  for (const side of [-1, 1])
    for (const face of [side < 0 ? line.a : line.b, mid, side < 0 ? line.b : line.a])
      for (let r = width * 0.4; r <= width * 0.52; r += Math.max(1, width * 0.01)) {
        const inset = Math.max(0, width / 2 - r) * 0.9;
        const pair = (k) => Math.min(hits(face, side, lo + inset, 1, r * k), hits(face, side, hi - inset, -1, r * k));
        const on = pair(1);
        if (on - 0.05 <= best.score) continue;
        const score = on - Math.max(pair(0.75), pair(1.25));
        if (score > best.score) best = { score, side, leaves: 2 };
      }
  return best;
}

/** A door set into a wider hole, such as one with glass beside it: the best single arc anywhere in the hole, about `door` wide. */
function arcWithin(ink, W, H, line, lo, hi, door) {
  let best = { score: 0 };
  const step = Math.max(1, Math.round(door * 0.03));
  for (let p = lo; p <= hi; p += step)
    for (const way of [1, -1])
      for (const side of [-1, 1])
        for (const face of [line.a, line.b])
          for (let r = door * 0.75; r <= door * 1.15; r += Math.max(1, door * 0.015)) {
            const end = p + way * r;
            if (end < lo - 3 || end > hi + 3) continue;
            const on = circleHits(ink, W, H, line, face, side, p, way, r);
            if (on - 0.1 <= best.score) continue;
            const score = on - Math.max(circleHits(ink, W, H, line, face, side, p, way, r * 0.75), circleHits(ink, W, H, line, face, side, p, way, r * 1.25));
            if (score > best.score) best = { score, side, hinge: way > 0 ? "low" : "high", leaves: 1, lo: Math.min(p, end), hi: Math.max(p, end) };
          }
  return best;
}

/** How many thin lines run along the wall across a gap, as the glass of a window does. */
function glassLines(ink, W, line, lo, hi) {
  let count = 0, was = false;
  const margin = Math.max(2, (hi - lo) * 0.08);
  for (let j = Math.floor(line.a) - 3; j <= line.b + 3; j++) {
    let on = 0, n = 0;
    for (let i = Math.ceil(lo + margin); i < hi - margin; i++, n++) { const p = (d) => (line.level ? (j + d) * W + i : i * W + j + d); if (ink[p(0)]) on++; }
    const is = n > 0 && on / n > 0.8;
    if (is && !was) count++;
    was = is;
  }
  return count;
}

/**
 * What is drawn in the rooms: the box round each group of joined lines, with the lines that divide it from side to side, as in a row of
 * kitchen units. Letters are too small to count, and a door's own swing is left out.
 */
function pieces(ink, W, H, { rooms, gaps, door }, labels, outside) {
  const out = [], swings = gaps.filter((g) => g.kind === "door").map(({ box: [x0, y0, x1, y1], wall }) => { const r = wall === "level" ? x1 - x0 : y1 - y0; return wall === "level" ? [x0 - 4, y0 - r - 4, x1 + 4, y1 + r + 4] : [x0 - r - 4, y0 - 4, x1 + r + 4, y1 + 4]; });
  // Only what lies in the rooms, or outside on a terrace, clear of the walls' own soft edges: furniture against a wall is stretched back to it below.
  const rim = 3, named = new Set([...rooms.map((r) => r.label), outside]), own = new Uint8Array(ink.length);
  for (let y = rim; y < H - rim; y++) for (let x = rim; x < W - rim; x++) { const p = y * W + x, id = labels[p]; if (ink[p] && named.has(id) && labels[p - rim] === id && labels[p + rim] === id && labels[p - rim * W] === id && labels[p + rim * W] === id) own[p] = 1; }
  ink = own;
  const { found, label } = groups(ink, W, H);
  found.forEach((g, id) => {
    if (!g) return;
    const w = g.x1 - g.x0, h = g.y1 - g.y0;
    if (Math.max(w, h) < door * 0.35 || Math.min(w, h) < door * 0.12) return;
    if (swings.some((s) => g.x0 >= s[0] && g.y0 >= s[1] && g.x1 <= s[2] && g.y1 <= s[3])) return;
    const count = new Map();
    for (let y = g.y0; y < g.y1; y++) for (let x = g.x0; x < g.x1; x++) { const p = y * W + x; if (label[p] === id) count.set(labels[p], (count.get(labels[p]) ?? 0) + 1); }
    const place = [...count].sort((a, b) => b[1] - a[1])[0][0], room = rooms.find((r) => r.label === place) ?? { id: "outside", label: outside };
    // Outside, what is large is the terrace's own edge, or a dimension.
    if (room.id === "outside" && Math.max(w, h) > door * 4) return;
    const cuts = (n, m, at) => {
      const list = [], margin = Math.max(5, Math.round(door * 0.1));
      for (let i = margin, last = -9; i < n - margin; i++) { let on = 0; for (let j = 0; j < m; j++) on += ink[at(i, j)] || ink[at(i + 1, j)] ? 1 : 0; if (on < m * 0.85) continue; if (i - last > 3) list.push(i); last = i; }
      return list;
    };
    const x = cuts(w, h, (i, j) => (g.y0 + j) * W + g.x0 + i).map((i) => g.x0 + i), y = cuts(h, w, (i, j) => (g.y0 + i) * W + g.x0 + j).map((i) => g.y0 + i);
    const [mx, my] = [Math.floor((g.x0 + g.x1) / 2), Math.floor((g.y0 + g.y1) / 2)], wall = (x, y) => labels[y * W + x] !== room.label;
    const back = [[-1, 0, g.x0, my], [0, -1, mx, g.y0], [1, 0, g.x1 - 1, my], [0, 1, mx, g.y1 - 1]].map(([dx, dy, x, y]) => { for (let k = 1; k <= rim + 2; k++) if (wall(x + dx * k, y + dy * k)) return k - 1; return 0; });
    out.push({ room: room.id, box: [g.x0 - back[0], g.y0 - back[1], g.x1 + back[2], g.y1 + back[3]], ...(x.length ? { x } : {}), ...(y.length ? { y } : {}) });
  });
  return out.filter((p) => !out.some((q) => q !== p && q.box[0] <= p.box[0] && q.box[1] <= p.box[1] && q.box[2] >= p.box[2] && q.box[3] >= p.box[3]));
}

/** A face to a fraction of a pixel: where the brightness across the wall passes half way between wall and floor. */
function sharpen(grey, W, H, line) {
  const profile = (j) => {
    const values = [];
    for (const [s, e] of line.walls) for (let i = s + 2; i < e - 2; i += 2) { const x = line.level ? i : j, y = line.level ? j : i; if (x >= 0 && y >= 0 && x < W && y < H) values.push(grey[y * W + x]); }
    return values;
  };
  // Furniture often stands against a wall, so the lighter part of what lies beside it is taken for floor.
  const level = (j) => { const values = profile(j); return values.length ? quantile(values, 0.7) : 255; };
  const inside = median(profile(Math.round((line.a + line.b) / 2)));
  const edge = (from, way) => {
    const outside = Math.max(level(from + way * 3), level(from + way * 5));
    const half = (inside + outside) / 2;
    let last = level(from - way * 3);
    for (let d = -2; d <= 4; d++) {
      const value = level(from + way * d);
      if (last < half && value >= half) return from + way * (d - 1 + (half - last) / (value - last || 1)) + 0.5;
      last = value;
    }
    return undefined;
  };
  const a = edge(line.a, -1), b = edge(line.b - 1, 1);
  if (a !== undefined && Math.abs(a - line.a) < 2.5) line.a = Math.round(a * 10) / 10;
  if (b !== undefined && Math.abs(b - line.b) < 2.5) line.b = Math.round(b * 10) / 10;
}

/**
 * Measures a picture of `W` x `H` pixels, `grey` their brightness. `walls` [lo, hi] is the brightness of the walls, when the
 * caller knows it; `close` the ids of missing walls ("N1") to count as openings between two rooms. The result's `problem` says why, when no plan could be made out.
 */
export function measure(grey, W, H, { walls: given, close = [] } = {}) {
  const greys = flatGreys(grey, W, H);
  // Which darkness is wall: each step between two flat greys is tried, and the one that reads most as straight bars is
  // taken. A lighter step has to add to it, and one light enough to be the fill of furniture a good deal.
  let best;
  if (given) best = read(grey, W, H, given);
  else {
    const levels = [...new Set([60, 100, 140, ...greys.slice(0, -1).map((g, i) => Math.round((g.grey + greys[i + 1].grey) / 2))])].filter((t) => t >= 20 && t <= 215).sort((a, b) => a - b);
    for (const level of levels) {
      const tried = read(grey, W, H, [0, level]);
      if (!best || tried.score > best.score * (level > 130 ? 1.12 : 1.02)) best = tried;
    }
  }
  const result = { width: W, height: H, greys, wallGrey: best?.range, lines: [], gaps: [], missing: [], rooms: [], loose: [], slanted: [] };
  if (!best || best.bars.length < 4) return { ...result, problem: "no straight walls" };
  const { mask, thick, outer, kmin } = best;
  const tolerance = Math.max(2, Math.round(outer * 0.08));
  let lines = linesOf(best.bars, tolerance);
  lines.push(...nibs(thick, W, H, best.bars, lines, { kmin, outer, tolerance }));

  const paint = (into, line, lo, hi, value = 1) => { for (let i = Math.max(0, Math.round(lo)); i < hi; i++) for (let j = Math.round(line.a); j < Math.round(line.b); j++) { const p = line.level ? j * W + i : i * W + j; if (p >= 0 && p < into.length) into[p] = value; } };
  const barMask = new Uint8Array(W * H);
  for (const line of lines) for (const bar of line.bars) paint(barMask, line, bar.start, bar.end);

  // Is a stretch of a line no more than a wall that crosses it?
  const crossed = (line, [s, e]) => best.bars.some((bar) => bar.level !== line.level && Math.min(bar.b, e) - Math.max(bar.a, s) > (e - s) * 0.75 && bar.start < line.b && bar.end > line.a);

  // Along each line, what is dark from face to face: walls, the walls that cross it, and stubs too short to be a bar.
  for (const line of lines) {
    if (line.short) { line.walls = line.bars.map((bar) => [bar.start, bar.end]).sort((p, q) => p[0] - q[0]); continue; }
    const n = line.level ? W : H, solid = new Uint8Array(n);
    const lo = Math.round(line.a), hi = Math.round(line.b), t = hi - lo;
    for (let i = 0; i < n; i++) {
      let dark = 0;
      for (let j = lo + 1; j < hi - 1; j++) dark += mask[line.level ? j * W + i : i * W + j];
      solid[i] = dark >= Math.max(1, t - 2) * 0.7 ? 1 : 0;
    }
    const pieces = [];
    for (let i = 0, s = -1; i <= n; i++) { const on = i < n && solid[i]; if (on && s < 0) s = i; if (!on && s >= 0) { pieces.push([s, i]); s = -1; } }
    const joined = [];
    for (const piece of pieces) { if (joined.length && piece[0] - joined.at(-1)[1] <= 3) joined.at(-1)[1] = piece[1]; else joined.push(piece); }
    line.walls = joined.filter(([s, e]) => {
      if (line.bars.some((bar) => bar.start < e && bar.end > s)) return true;
      if (e - s < kmin) return false;
      // A stub or a crossing wall: solid in the opened mask too, so not text or the outline of a cupboard.
      let on = 0; for (let i = s; i < e; i++) on += thick[line.level ? Math.round((line.a + line.b) / 2) * W + i : i * W + Math.round((line.a + line.b) / 2)];
      return on >= (e - s) * 0.7;
    });
    // Only as far as the walls that belong to it, the stubs between doors next to them, and the wall it ends in.
    const own = line.walls.map(([s, e]) => line.bars.some((bar) => bar.start < e && bar.end > s));
    const crosses = line.walls.map((stretch) => crossed(line, stretch));
    let first = own.indexOf(true), last = own.lastIndexOf(true);
    while (first > 0) { first--; if (crosses[first] || line.walls[first + 1][0] - line.walls[first][1] > outer * 6) break; }
    while (last < own.length - 1) { last++; if (crosses[last] || line.walls[last][0] - line.walls[last - 1][1] > outer * 6) break; }
    line.walls = line.walls.slice(first, last + 1);
  }
  lines = lines.filter((line) => line.walls.length);

  // Is the end of a stretch flush with a wall that crosses the line there, so that nothing of this line shows?
  const flush = (line, stretch, end) => {
    const own = line.bars.some((bar) => bar.start < stretch[1] - 2 && bar.end > stretch[0] + 2) || (stretch[1] - stretch[0] > outer * 0.5 && !crossed(line, stretch));
    const crossing = lines.find((other) => other.level !== line.level && (end === "end" ? Math.abs(other.b - stretch[1]) <= 3 : Math.abs(other.a - stretch[0]) <= 3) && other.walls.some(([s, e]) => s < line.b && e > line.a));
    return crossing ? true : !own;
  };
  // Seen from a gap, is there no wall at all on one side? The gaps of outer walls count as wall.
  const sky = barMask.slice();
  const openSky = (line, lo, hi) => {
    for (const side of [-1, 1]) {
      let clear = 0, n = 0;
      for (let i = Math.ceil(lo); i < hi; i += 2, n++) {
        let hit = false;
        for (let j = side < 0 ? Math.round(line.a) - 3 : Math.round(line.b) + 3; j >= 0 && j < (line.level ? H : W); j += side) if (sky[line.level ? j * W + i : i * W + j]) { hit = true; break; }
        if (!hit) clear++;
      }
      if (clear > n * 0.6) return true;
    }
    return false;
  };

  const ink = strokes(grey, W, H, thick);
  const gaps = [];
  for (const line of lines)
    for (let k = 0; k + 1 < line.walls.length; k++) {
      const lo = line.walls[k][1], hi = line.walls[k + 1][0], width = hi - lo;
      if (width < Math.max(6, kmin)) continue;
      const swing = arc(ink, W, H, line, lo, hi);
      const glass = glassLines(ink, W, line, lo, hi);
      const ends = Number(flush(line, line.walls[k], "end")) + Number(flush(line, line.walls[k + 1], "start"));
      const between = ends === 2;
      gaps.push({ line, lo, hi, swing, glass, between, ends });
      if (!between && (line.b - line.a >= outer * 0.75 || glass >= 2 || swing.score > 0.5)) paint(sky, line, lo, hi);
    }
  for (const gap of gaps) gap.outside = openSky(gap.line, gap.lo, gap.hi);
  // Lines a pixel or two apart, or found twice, see the same hole: it is kept once, for the longer line.
  // A hole in the thicker wall is the whole hole. What another line fills with wall is none.
  const seen = [], overlaps = (l, m) => l !== m && l.level === m.level && l.a < m.b && l.b > m.a;
  const filled = (gap) => lines.some((line) => overlaps(line, gap.line) && line.walls.reduce((sum, [s, e]) => sum + Math.max(0, Math.min(e, gap.hi) - Math.max(s, gap.lo)), 0) > 0.4 * (gap.hi - gap.lo));
  const thickness = (gap) => Math.round((gap.line.b - gap.line.a) / (outer * 0.3));
  for (const gap of gaps.splice(0).filter((g) => !filled(g)).sort((p, q) => Number(p.line.short ?? 0) - Number(q.line.short ?? 0) || thickness(q) - thickness(p) || q.line.bars.length - p.line.bars.length)) {
    const twin = seen.find((other) => other.line.level === gap.line.level && other.line.a < gap.line.b && other.line.b > gap.line.a && Math.min(other.hi, gap.hi) - Math.max(other.lo, gap.lo) > 0.6 * Math.min(other.hi - other.lo, gap.hi - gap.lo));
    if (!twin) seen.push(gap);
  }
  gaps.push(...seen);
  const doors = gaps.filter((g) => g.swing.score > 0.45 && g.swing.leaves === 1 && !g.between).map((g) => g.hi - g.lo);
  const door = doors.length ? median(doors) : outer * 2.6;
  for (const gap of gaps) {
    const width = gap.hi - gap.lo, thin = gap.line.b - gap.line.a < outer * 0.6;
    const swings = gap.swing.score >= 0.38 && width > door * 0.55 && width < door * (gap.swing.leaves === 2 ? 3 : 1.6);
    if (swings && !(gap.between && gap.swing.score < 0.55)) gap.kind = "door";
    else if (gap.outside && !gap.between) gap.kind = gap.glass >= 1 ? "window" : "opening";
    else if (gap.glass >= 2 && (gap.outside || !thin)) gap.kind = "window";
    else if (gap.between || (thin && width > door * (gap.ends ? 2.6 : 5))) gap.kind = "none";
    else gap.kind = "opening";
  }
  // Where a wall stops at both ends in another and none is drawn between: two rooms open to each other, or one with a
  // corner in it. Only the caller can tell.
  const missing = gaps.filter((g) => g.kind === "none" && g.hi - g.lo > door * 0.5 && g.hi - g.lo < door * 3).sort((p, q) => Number(q.line.level) - Number(p.line.level) || p.line.a - q.line.a || p.lo - q.lo);
  missing.forEach((gap, i) => { gap.id = `N${i + 1}`; if (close.includes(gap.id)) gap.kind = "opening"; });
  // A door that is only part of a hole: the hole stays what it is, and the door is one more gap in it.
  for (const gap of [...gaps]) {
    if (gap.kind === "door" || gap.kind === "none" || gap.hi - gap.lo < door * 1.15) continue;
    const swing = arcWithin(ink, W, H, gap.line, gap.lo, gap.hi, door);
    if (swing.score > 0.6) gaps.push({ ...gap, lo: swing.lo, hi: swing.hi, swing, kind: "door", within: true });
  }

  lines = lines.filter((line) => !line.short || gaps.some((gap) => gap.line === line && gap.kind !== "none"));

  // Walls and closed gaps in one mask: what is joined to the largest group is the building, the rest stands loose.
  const build = () => {
    const shut = new Uint8Array(W * H);
    for (const line of lines) {
      for (const [s, e] of line.walls) if (line.bars.some((bar) => bar.start < e && bar.end > s) || e - s < outer * 2) paint(shut, line, s, e);
      for (const gap of gaps) if (gap.line === line && gap.kind !== "none") paint(shut, line, gap.lo - 1, gap.hi + 1);
    }
    return shut;
  };
  let shut = build();
  const { label, found } = groups(shut, W, H);
  const main = found.reduce((top, group, id) => (id && (!top || group.area > found[top].area) ? id : top), 0);
  const belongs = (line) => { const bar = line.bars[0]; return label[line.level ? Math.round((line.a + line.b) / 2) * W + Math.round((bar.start + bar.end) / 2) : Math.round((bar.start + bar.end) / 2) * W + Math.round((line.a + line.b) / 2)]; };
  const loose = new Set();
  for (const line of lines) { const id = belongs(line); if (id !== main && found[id] && found[id].area < found[main].area * 0.2) { line.loose = true; loose.add(id); } }
  result.loose = [...loose].map((id) => [found[id].x0, found[id].y0, found[id].x1, found[id].y1]);
  lines = lines.filter((line) => !line.loose);
  for (let i = gaps.length - 1; i >= 0; i--) if (gaps[i].line.loose) gaps.splice(i, 1);
  shut = build();

  // The rooms: what is left inside. The outside is what the picture's edge reaches.
  const free = shut.map((on) => (on ? 0 : 1));
  const spaces = groups(free, W, H);
  const outsideIds = new Set();
  for (let x = 0; x < W; x++) { outsideIds.add(spaces.label[x]); outsideIds.add(spaces.label[(H - 1) * W + x]); }
  for (let y = 0; y < H; y++) { outsideIds.add(spaces.label[y * W]); outsideIds.add(spaces.label[y * W + W - 1]); }
  // The building ends at its thick walls: furniture outside may have been taken for a thin one.
  const thickLines = lines.filter((l) => l.b - l.a >= outer * 0.75);
  const box = (thickLines.some((l) => l.level) && thickLines.some((l) => !l.level) ? thickLines : lines).reduce((b, l) => { const s = l.walls[0][0], e = l.walls.at(-1)[1]; const [x0, y0, x1, y1] = l.level ? [s, l.a, e, l.b] : [l.a, s, l.b, e]; return [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)]; }, [W, H, 0, 0]);
  const least = Math.max(door * door * 0.5, (box[2] - box[0]) * (box[3] - box[1]) * 0.002);
  spaces.found.forEach((group, id) => {
    if (!id || outsideIds.has(id) || group.area < least) return;
    result.rooms.push({ id: "", box: [group.x0, group.y0, group.x1, group.y1], area: group.area, label: id });
  });
  result.rooms.sort((p, q) => Math.round((p.box[1] - q.box[1]) / door) || p.box[0] - q.box[0]);
  result.rooms.forEach((room, i) => (room.id = `R${i + 1}`));
  const roomAt = (x, y) => result.rooms.find((room) => room.label === spaces.label[Math.round(y) * W + Math.round(x)])?.id ?? "outside";

  for (const line of lines) sharpen(grey, W, H, line);
  lines.sort((p, q) => Number(q.level) - Number(p.level) || p.a - q.a);
  let count = 0;
  for (const line of lines)
    for (const gap of gaps.filter((g) => g.line === line && g.kind !== "none")) {
      const mid = (gap.lo + gap.hi) / 2, off = Math.max(4, outer * 0.15);
      const sides = line.level ? [roomAt(mid, line.a - off), roomAt(mid, Math.min(H - 1, line.b + off))] : [roomAt(line.a - off, mid), roomAt(Math.min(W - 1, line.b + off), mid)];
      if (sides[0] === sides[1] && gap.kind !== "door" && gap.kind !== "window") continue;
      const names = line.level ? ["left", "right"] : ["top", "bottom"];
      const out = { id: `G${++count}`, kind: gap.kind, wall: line.level ? "level" : "upright", box: line.level ? [gap.lo, line.a, gap.hi, line.b] : [line.a, gap.lo, line.b, gap.hi], between: sides };
      // A hole in an outer wall with no arc is a window unless nothing at all is drawn in it.
      if (gap.kind === "door") {
        out.into = sides[gap.swing.side < 0 ? 0 : 1];
        out.from = sides[gap.swing.side < 0 ? 1 : 0];
        if (gap.swing.leaves === 2) out.leaves = 2;
        else out.hinge_side = names[gap.swing.hinge === "low" ? 0 : 1];
        out.sure = Math.round(gap.swing.score * 100) / 100;
      } else if (gap.glass) out.lines = gap.glass;
      result.gaps.push(out);
    }
  result.missing = missing.filter((g) => !g.line.loose).map((g) => ({ id: g.id, box: g.line.level ? [g.lo, g.line.a, g.hi, g.line.b] : [g.line.a, g.lo, g.line.b, g.hi], closed: g.kind !== "none" }))
    .filter((g) => g.closed || roomAt((g.box[0] + g.box[2]) / 2, (g.box[1] + g.box[3]) / 2) !== "outside");
  result.lines = lines.map((line) => ({ wall: line.level ? "level" : "upright", faces: [line.a, line.b], walls: line.walls.map(([s, e]) => [s, e]), outer: line.b - line.a >= outer * 0.75 }));
  result.box = box.map((v) => Math.round(v * 10) / 10);
  result.thickness = { outer: Math.round(outer) };
  const inner = lines.filter((l) => l.b - l.a < outer * 0.75).flatMap((l) => l.walls.map(([s, e]) => [l.b - l.a, e - s])).sort((p, q) => p[0] - q[0]);
  if (inner.length) { const half = inner.reduce((s, [, n]) => s + n, 0) / 2; let sum = 0; result.thickness.inner = Math.round(inner.find(([, n]) => (sum += n) >= half)[0]); }
  result.door = Math.round(door);

  // Dark, thick, long and in no bar: walls at an angle, or curved.
  const rest = new Uint8Array(W * H);
  const cover = new Uint8Array(W * H);
  for (const line of lines) for (const [s, e] of line.walls) { const wide = { ...line, a: line.a - 4, b: line.b + 4 }; paint(cover, wide, s - 4, e + 4); }
  for (let p = 0; p < rest.length; p++) rest[p] = thick[p] && !cover[p] ? 1 : 0;
  for (const group of groups(rest, W, H).found) {
    if (!group) continue;
    const w = group.x1 - group.x0, h = group.y1 - group.y0;
    if (Math.min(w, h) > outer * 1.5 && group.area < w * h * 0.5 && Math.max(w, h) > door) result.slanted.push([group.x0, group.y0, group.x1, group.y1]);
  }
  result.pieces = pieces(ink, W, H, result, spaces.label, spaces.label[W + 1]);
  result.labels = spaces.label;
  if (!result.rooms.length) return { ...result, problem: "no closed rooms" };
  return result;
}

/** The size a picture is measured at: its longer side 1600 px, whatever it came in, so that a wall is some pixels thick. */
export function workingSize(width, height) {
  const k = 1600 / Math.max(width, height);
  return [Math.round(width * k), Math.round(height * k)];
}
