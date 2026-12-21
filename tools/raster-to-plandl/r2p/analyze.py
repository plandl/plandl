"""Geometry stage: from a raster plan to a grid, rooms, doors, openings and windows.

Pipeline (all deterministic, no model):
  1. Ink and wall masks; drop furniture that survives the opening (sofa arms, TV bars).
  2. Footprint (orthogonal hull) and scale from the overall dimension labels.
  3. Wall bars -> thickness classes (outer, inner, bearing) -> grid lines in mm.
  4. Cells between grid lines; wall coverage on every cell edge.
  5. Gaps along grid lines; a gap with a quarter-circle arc is a door (side and hinge come
     from the arc), an interior gap without one is an opening, an outer one a window.
  6. Rooms: union cells across edges without walls, never joining two area labels.
  7. Prune grid lines that separate nothing, then cover each room with rectangles.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

import cv2
import numpy as np

from .ocr import Label, find_labels
from .raster import Bar, binarize, wall_kernel, clean_walls, extract_bars, footprint_mask, load_gray, wall_mask


class ConversionError(RuntimeError):
    pass


@dataclass
class Gap:
    orient: str  # orientation of the wall the gap is in: "V" (wall along y) or "H"
    line: int  # grid line index on the perpendicular axis (x index for V, y index for H)
    lo_px: float  # along-wall extent in pixels (y for V, x for H)
    hi_px: float
    lo_mm: float = 0.0  # along-wall extent in grid mm (y for V, x for H)
    hi_mm: float = 0.0
    kind: str = "opening"  # door, opening, window, entrance
    swing: int = 0  # door swings to: -1 low-coordinate side (west/south), +1 high side
    hinge_high: bool = False  # hinge at the high-coordinate end of the gap
    score: float = 0.0
    rooms: tuple = ()  # (room on low side, room on high side); -1 = outside
    pos_mm: float = 0.0  # grid position of the wall line the gap is in

    @property
    def width_mm(self) -> float:
        return self.hi_mm - self.lo_mm


@dataclass
class Room:
    id: int
    cells: list  # (i, j)
    label: Label | None = None
    rects: list = field(default_factory=list)  # (x0, x1, y0, y1) grid indices
    name: str = ""
    type: str | None = None


@dataclass
class Geometry:
    image_size: tuple
    sx: float  # px per mm along x
    sy: float
    x0_px: int  # outer face west (first footprint column)
    y1_px: int  # outer face south (last footprint row)
    width_mm: float
    height_mm: float
    dims_source: str
    outer: float
    inner: float
    bearing: float
    gx: list  # grid line positions, mm from grid origin
    gy: list
    off_x: float  # mm from outer face to grid line 0
    off_y: float
    bearing_x: list
    bearing_y: list
    cells: np.ndarray  # room id per cell, -1 outside the building, indexed [i, j]
    rooms: list
    gaps: list
    labels: list
    walls: np.ndarray = field(repr=False, default=None)
    ink: np.ndarray = field(repr=False, default=None)
    footprint: np.ndarray = field(repr=False, default=None)
    gray: np.ndarray = field(repr=False, default=None)
    notes: list = field(default_factory=list)

    # --- coordinate transforms: grid mm (x east, y north) <-> image px ---
    def x_mm(self, px: float) -> float:
        return (px + 0.5 - self.x0_px) / self.sx - self.off_x

    def y_mm(self, py: float) -> float:
        return (self.y1_px + 0.5 - py) / self.sy - self.off_y

    def x_px(self, mm: float) -> float:
        return (mm + self.off_x) * self.sx + self.x0_px - 0.5

    def y_px(self, mm: float) -> float:
        return self.y1_px + 0.5 - (mm + self.off_y) * self.sy

    def half(self, axis: str, index: int) -> float:
        """How far the wall on a grid line reaches into a room on either side."""
        bearing = index in (self.bearing_x if axis == "x" else self.bearing_y)
        return (self.bearing if bearing else self.inner) / 2


# ---------------------------------------------------------------------------------------
# wall filtering


def _filter_furniture_bars(walls: np.ndarray, bars: list[Bar], footprint: np.ndarray, px_per_mm: float) -> np.ndarray:
    """Remove wall-mask components that are furniture drawn with heavy strokes.

    - A bar running parallel to a longer wall within 300 mm, alongside it for most of its
      length, is a TV, a panel or a counter edge.
    - A component that touches no other wall and no footprint edge must be one straight bar
      whose ends meet walls or leave door-sized gaps; sofas and chairs fail this.
    """
    n, lab, st, _ = cv2.connectedComponentsWithStats(walls, connectivity=8)
    drop = np.zeros(n, bool)
    mm = lambda v: v / px_per_mm  # noqa: E731

    def comp_of(bar: Bar) -> int:
        if bar.orient == "V":
            ys = np.arange(bar.lo, bar.hi + 1)
            xs = np.full_like(ys, int(round(bar.pos)))
        else:
            xs = np.arange(bar.lo, bar.hi + 1)
            ys = np.full_like(xs, int(round(bar.pos)))
        ids = lab[ys.clip(0, lab.shape[0] - 1), xs.clip(0, lab.shape[1] - 1)]
        ids = ids[ids > 0]
        return int(np.bincount(ids).argmax()) if len(ids) else 0

    comp_ids = [comp_of(b) for b in bars]
    for b, cb in zip(bars, comp_ids):
        for o, co in zip(bars, comp_ids):
            if o is b or o.orient != b.orient or co == cb or o.length < b.length * 1.2:
                continue
            face_gap = max(o.near - b.far, b.near - o.far)
            overlap = min(b.hi, o.hi) - max(b.lo, o.lo)
            if 0 <= mm(face_gap) <= 300 and overlap >= 0.7 * b.length:
                bars_in_comp = [x for x, c in zip(bars, comp_ids) if c == cb]
                if len(bars_in_comp) == 1:
                    drop[cb] = True

    # isolation rule
    grown = cv2.dilate(walls, np.ones((3, 3), np.uint8))
    edge = footprint - cv2.erode(footprint, np.ones((5, 5), np.uint8))
    # Pieces closer than a couple of pixels belong to one object (a sofa outline can break
    # into touching parts that would otherwise vouch for each other as "connected" walls).
    gn, glab = cv2.connectedComponents(cv2.dilate(walls, np.ones((5, 5), np.uint8)), connectivity=8)
    group_of = np.zeros(n, int)
    for c in range(1, n):
        ys_c, xs_c = np.nonzero(lab == c)
        group_of[c] = glab[ys_c[0], xs_c[0]]
    for g in range(1, gn):
        members = [c for c in range(1, n) if group_of[c] == g and not drop[c]]
        if not members:
            continue
        comp = np.isin(lab, members)
        if (comp & (edge > 0)).any():
            continue  # part of the building's wall network
        cb = [b for b, ci in zip(bars, comp_ids) if ci in members]
        orients = {b.orient for b in cb}
        c = members[0]
        if len(orients) != 1 or len(cb) == 0:
            drop[members] = True
            continue
        if len(members) > 1:
            drop[members[1:]] = False

        b = max(cb, key=lambda b: b.length)
        # a free bar running alongside another wall within 450 mm is a sofa back, a TV or
        # a counter edge: walls meet walls, they do not stand just in front of them
        others_mask = (lab > 0) & ~comp
        reach = int(450 * px_per_mm)
        q0, q1 = int(b.near), int(math.ceil(b.far))
        if b.orient == "V":
            left = others_mask[b.lo : b.hi + 1, max(0, q0 - reach) : q0]
            right = others_mask[b.lo : b.hi + 1, q1 : q1 + reach]
            beside = left.any(axis=0).any() or right.any(axis=0).any()
        else:
            above = others_mask[max(0, q0 - reach) : q0, b.lo : b.hi + 1]
            below = others_mask[q1 : q1 + reach, b.lo : b.hi + 1]
            beside = above.any() or below.any()
        if beside:
            drop[members] = True
            continue
        # look along the bar from both ends for the next wall pixel
        ok = True
        for direction in (-1, 1):
            start = b.lo if direction < 0 else b.hi
            dist = None
            for step in range(1, int(2600 * px_per_mm)):
                p = start + direction * step
                q = int(round(b.pos))
                y, x = (p, q) if b.orient == "V" else (q, p)
                if not (0 <= y < walls.shape[0] and 0 <= x < walls.shape[1]):
                    break
                if walls[y, x] and lab[y, x] not in members:
                    dist = mm(step)
                    break
            if dist is None or 60 < dist < 450:
                ok = False
        if not ok:
            drop[members] = True
    drop[0] = False
    return np.where(drop[lab], 0, walls).astype(np.uint8)


# ---------------------------------------------------------------------------------------
# scale


def _scale(labels: list[Label], fp_box: tuple, width_mm: float | None, height_mm: float | None):
    x0, x1, y0, y1 = fp_box
    wpx, hpx = x1 - x0 + 1, y1 - y0 + 1
    source = []
    if width_mm is None:
        horiz = [l for l in labels if l.kind == "dim" and not l.vertical and (l.cy < y0 or l.cy > y1)]
        if horiz:
            width_mm = max(horiz, key=lambda l: l.value).value
            source.append(f"width {width_mm:.0f} from label")
    else:
        source.append(f"width {width_mm:.0f} given")
    if height_mm is None:
        vert = [l for l in labels if l.kind == "dim" and l.vertical and (l.cx < x0 or l.cx > x1)]
        if vert:
            height_mm = max(vert, key=lambda l: l.value).value
            source.append(f"height {height_mm:.0f} from label")
    else:
        source.append(f"height {height_mm:.0f} given")
    if width_mm is None and height_mm is None:
        raise ConversionError("no overall dimension label found; pass --width-mm or --height-mm")
    sx = wpx / width_mm if width_mm else None
    sy = hpx / height_mm if height_mm else None
    if sx is None:
        sx = sy
        width_mm = wpx / sx
        source.append("width derived from height scale")
    if sy is None:
        sy = sx
        height_mm = hpx / sy
        source.append("height derived from width scale")
    return sx, sy, width_mm, height_mm, "; ".join(source)


# ---------------------------------------------------------------------------------------
# grid


def _cluster(cands: list[tuple[float, float, float]], tol: float) -> list[tuple[float, float]]:
    """cands: (position, weight, thickness). Returns (position, thickness) weighted means."""
    cands = sorted(cands)
    clusters: list[list] = []
    for c in cands:
        if clusters and c[0] - clusters[-1][-1][0] <= tol:
            clusters[-1].append(c)
        else:
            clusters.append([c])
    out = []
    for cl in clusters:
        w = sum(c[1] for c in cl)
        pos = sum(c[0] * c[1] for c in cl) / w
        thick = sum(c[2] * c[1] for c in cl) / w
        out.append((pos, thick, w))
    return out


def _round(v: float, step: float) -> float:
    return round(v / step) * step


# ---------------------------------------------------------------------------------------
# doors


def _ring_hits(thin, orient, line_px, side, face, hinge, along_dir, r, thetas, tol=1):
    h, w = thin.shape
    perp = line_px + side * face + side * r * np.sin(thetas)
    along = hinge + along_dir * r * np.cos(thetas)
    xs, ys = (perp, along) if orient == "V" else (along, perp)
    xs = np.round(xs).astype(int)
    ys = np.round(ys).astype(int)
    ok = (xs >= tol) & (xs < w - tol) & (ys >= tol) & (ys < h - tol)
    if ok.sum() < len(xs) * 0.8:
        return None
    hits = sum(bool(thin[y - tol : y + tol + 1, x - tol : x + tol + 1].any()) for x, y in zip(xs[ok], ys[ok]))
    return hits / len(xs)


def _arc_score(thin: np.ndarray, orient: str, line_px: float, half_px: float, lo: float, hi: float):
    """Best quarter-circle door swing over a gap. Returns (score, side, hinge_high).

    The score is the share of points on the arc that hit thin ink, minus the share on two
    control rings inside and outside it: a drawn arc hits only its own radius, while
    hatching or furniture next to a gap hits every ring."""
    width = hi - lo
    best = (0.0, 0, False)
    thetas = np.radians(np.linspace(12, 78, 23))
    for side in (-1, 1):
        for hinge_high in (False, True):
            hinge = hi if hinge_high else lo
            along_dir = -1 if hinge_high else 1
            for face in (half_px, 0.0):
                for rf in (0.8, 0.88, 0.95, 1.0, 1.05):
                    r = rf * width
                    arc = _ring_hits(thin, orient, line_px, side, face, hinge, along_dir, r, thetas)
                    if arc is None or arc <= best[0]:
                        continue
                    inner = _ring_hits(thin, orient, line_px, side, face, hinge, along_dir, r * 0.72, thetas) or 0.0
                    outer = _ring_hits(thin, orient, line_px, side, face, hinge, along_dir, r * 1.3, thetas) or 0.0
                    score = arc - max(inner, outer)
                    if score > best[0]:
                        best = (score, side, hinge_high)
    return best


# ---------------------------------------------------------------------------------------


def analyze(path: str, width_mm: float | None = None, height_mm: float | None = None, snap: float = 25.0) -> Geometry:
    gray = load_gray(path)
    ink = binarize(gray)
    H, W = gray.shape
    min_len = max(12, int(0.025 * max(H, W)))
    kernel = wall_kernel(ink)
    walls0 = clean_walls(wall_mask(ink, kernel), min_len)
    footprint = footprint_mask(walls0)
    ys, xs = np.nonzero(footprint)
    if len(xs) == 0:
        raise ConversionError("no walls found")
    fp_box = (int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max()))
    labels = find_labels(gray, walls0)
    sx, sy, width_mm, height_mm, dims_source = _scale(labels, fp_box, width_mm, height_mm)
    px_per_mm = (sx + sy) / 2
    notes = []
    if abs(sx - sy) / px_per_mm > 0.03:
        notes.append(f"x and y scales differ by {abs(sx - sy) / px_per_mm:.1%}; check the dimension labels")

    bars0, _, _ = extract_bars(walls0, min_len)
    walls = _filter_furniture_bars(walls0, bars0, footprint, px_per_mm)
    bars, _, _ = extract_bars(walls, min_len)

    # outer bars and thickness classes
    x0p, x1p, y0p, y1p = fp_box
    edge_tol = 3
    for b in bars:
        if b.orient == "V":
            if b.near <= x0p + edge_tol or footprint[(b.lo + b.hi) // 2, max(0, int(b.near) - 3)] == 0:
                b.outer, b.exterior_side = True, -1
            elif b.far >= x1p - edge_tol or footprint[(b.lo + b.hi) // 2, min(W - 1, int(b.far) + 2)] == 0:
                b.outer, b.exterior_side = True, 1
        else:
            if b.near <= y0p + edge_tol or footprint[max(0, int(b.near) - 3), (b.lo + b.hi) // 2] == 0:
                b.outer, b.exterior_side = True, -1
            elif b.far >= y1p - edge_tol or footprint[min(H - 1, int(b.far) + 2), (b.lo + b.hi) // 2] == 0:
                b.outer, b.exterior_side = True, 1
    def tmm(b: Bar) -> float:
        return b.thickness / (sx if b.orient == "V" else sy)

    outer_bars = [b for b in bars if b.outer]
    inner_bars = [b for b in bars if not b.outer and b.length >= 2 * b.thickness]
    if not outer_bars:
        raise ConversionError("no outer walls found")
    outer = _round(float(np.average([tmm(b) for b in outer_bars], weights=[b.length for b in outer_bars])), 10)
    th = sorted((tmm(b), b.length) for b in inner_bars)
    inner, bearing = 100.0, 250.0
    if th:
        vals = np.array([t for t, _ in th])
        ratios = vals[1:] / vals[:-1] if len(vals) > 1 else np.array([])
        split = int(np.argmax(ratios)) + 1 if len(ratios) and ratios.max() > 1.5 else len(vals)
        thin_part = th[:split]
        thick_part = th[split:]
        inner = _round(float(np.average([t for t, _ in thin_part], weights=[l for _, l in thin_part])), 10)
        if thick_part:
            bearing = _round(float(np.average([t for t, _ in thick_part], weights=[l for _, l in thick_part])), 10)
        else:
            bearing = max(250.0, inner * 2)
    bearing_cut = math.sqrt(inner * bearing) if bearing > inner * 1.5 else float("inf")

    # grid candidates in face coordinates (mm from the west / south outer face)
    def fx(px: float) -> float:
        return (px + 0.5 - x0p) / sx

    def fy(py: float) -> float:
        return (y1p + 0.5 - py) / sy

    cx, cy = [], []
    for b in bars:
        weight = b.length
        if b.orient == "V":
            if b.outer:
                pos = fx(b.far) - inner / 2 if b.exterior_side < 0 else fx(b.near) + inner / 2
                cx.append((pos, weight * 3, 0.0))
            elif b.length >= 2 * b.thickness:
                cx.append((fx(b.pos), weight, tmm(b)))
        else:
            if b.outer:
                # image y grows south: exterior above (low y) means a north wall
                pos = fy(b.far) + inner / 2 if b.exterior_side < 0 else fy(b.near) - inner / 2
                cy.append((pos, weight * 3, 0.0))
            elif b.length >= 2 * b.thickness:
                cy.append((fy(b.pos), weight, tmm(b)))
    tol = max(80.0, 0.8 * inner)
    # Door jambs: a door may sit in a wall that is only two short stubs either side of
    # the leaf, too short to count as bars. Pair stubs that face each other across a
    # door-sized gap with a swing arc, and let that pair add a wall line.
    stubs, _, _ = extract_bars(walls, max(3, int(round(60 * px_per_mm))))
    thin = (ink & ~cv2.dilate(walls, np.ones((3, 3), np.uint8))).astype(np.uint8)
    for orient in ("V", "H"):
        same = sorted((b for b in stubs if b.orient == orient and not b.outer), key=lambda b: b.lo)
        scale = sy if orient == "V" else sx
        for a in same:
            for b in same:
                if b.lo <= a.hi or abs(a.pos - b.pos) * 1.0 / scale > tol:
                    continue
                gap_mm = (b.lo - a.hi - 1) / scale
                if not 500 <= gap_mm <= 1300:
                    continue
                if a.length >= min_len and b.length >= min_len:
                    continue  # two real bars: the line exists already
                line_px = (a.pos + b.pos) / 2
                half_px = (a.thickness + b.thickness) / 4
                score, _, _ = _arc_score(thin, orient, line_px, half_px, a.hi + 1, b.lo)
                if score >= 0.45:
                    t = (a.thickness + b.thickness) / 2 / (sx if orient == "V" else sy)
                    if orient == "V":
                        cx.append((fx(line_px), gap_mm * scale * 0.5, t))
                    else:
                        cy.append((fy(line_px), gap_mm * scale * 0.5, t))
    lines_x = _cluster(cx, tol)
    lines_y = _cluster(cy, tol)
    off_x = outer - inner / 2
    off_y = outer - inner / 2
    # pin the envelope lines so the plan's outer dimensions reproduce the labels exactly
    def pin(lines, total, off):
        out = []
        for pos, thick, w in lines:
            if abs(pos - off) < tol * 1.5:
                pos = off
            elif abs(pos - (total - off)) < tol * 1.5:
                pos = total - off
            else:
                pos = off + _round(pos - off, snap)
            out.append((pos - off, thick, w))
        merged = []
        for p in sorted(out):
            if merged and abs(p[0] - merged[-1][0]) < 1:
                continue
            merged.append(p)
        if not merged or merged[0][0] > 1:
            merged.insert(0, (0.0, 0.0, 0.0))
        if abs(merged[-1][0] - (total - 2 * off)) > 1:
            merged.append((total - 2 * off, 0.0, 0.0))
        return merged

    lx = pin(lines_x, width_mm, off_x)
    ly = pin(lines_y, height_mm, off_y)
    gx = [p for p, _, _ in lx]
    gy = [p for p, _, _ in ly]
    bearing_x = [i for i, (_, t, _) in enumerate(lx) if t > bearing_cut]
    bearing_y = [i for i, (_, t, _) in enumerate(ly) if t > bearing_cut]
    if not bearing_x and not bearing_y:
        # No bearing walls, so "bearing_thickness" draws nothing: keep it within inner <= bearing <= outer, as PlanDL requires.
        bearing = min(max(bearing, inner), max(outer, inner))

    geo = Geometry(
        image_size=(W, H), sx=sx, sy=sy, x0_px=x0p, y1_px=y1p, width_mm=width_mm, height_mm=height_mm,
        dims_source=dims_source, outer=outer, inner=inner, bearing=bearing, gx=gx, gy=gy, off_x=off_x,
        off_y=off_y, bearing_x=bearing_x, bearing_y=bearing_y, cells=None, rooms=[], gaps=[], labels=labels,
        walls=walls, ink=ink, footprint=footprint, gray=gray, notes=notes,
    )
    _rooms_and_gaps(geo)
    return geo


# ---------------------------------------------------------------------------------------
# cells, coverage, gaps, rooms


def _line_profiles(geo: Geometry):
    """Covered/uncovered profile along every grid line, in pixels."""
    W, H = geo.image_size
    walls = geo.walls
    prof_v, prof_h = [], []
    for i, x in enumerate(geo.gx):
        xp = geo.x_px(x) if i not in (0, len(geo.gx) - 1) else None
        if xp is None:
            # outer line: sample the middle of the outer wall
            mid_face = -(geo.outer / 2 - geo.inner / 2) if i == 0 else (geo.outer / 2 - geo.inner / 2)
            xp = geo.x_px(x + mid_face)
            half = max(2, int(0.3 * geo.outer * geo.sx))
            need = half
        else:
            half = max(2, int(round((geo.half("x", i) + 40) * geo.sx)))
            need = 0.6 * 2 * geo.half("x", i) * geo.sx
        xi = int(round(xp))
        band = walls[:, max(0, xi - half) : min(W, xi + half + 1)]
        # covered when the band holds most of a wall's thickness; the band itself is
        # wider than the wall to absorb snapping, so its mean would undercount thin walls
        prof_v.append(band.sum(axis=1) >= max(1.0, min(need, band.shape[1] * 0.5)))
    for j, y in enumerate(geo.gy):
        if j in (0, len(geo.gy) - 1):
            mid_face = -(geo.outer / 2 - geo.inner / 2) if j == 0 else (geo.outer / 2 - geo.inner / 2)
            yp = geo.y_px(y + mid_face)
            half = max(2, int(0.3 * geo.outer * geo.sy))
            need = half
        else:
            yp = geo.y_px(y)
            half = max(2, int(round((geo.half("y", j) + 40) * geo.sy)))
            need = 0.6 * 2 * geo.half("y", j) * geo.sy
        yi = int(round(yp))
        band = walls[max(0, yi - half) : min(H, yi + half + 1), :]
        prof_h.append(band.sum(axis=0) >= max(1.0, min(need, band.shape[0] * 0.5)))
    return prof_v, prof_h


def _rooms_and_gaps(geo: Geometry) -> None:
    nx, ny = len(geo.gx) - 1, len(geo.gy) - 1
    inside = np.zeros((nx, ny), bool)
    for i in range(nx):
        for j in range(ny):
            cxp = int(round(geo.x_px((geo.gx[i] + geo.gx[i + 1]) / 2)))
            cyp = int(round(geo.y_px((geo.gy[j] + geo.gy[j + 1]) / 2)))
            inside[i, j] = geo.footprint[cyp, cxp] > 0
    prof_v, prof_h = _line_profiles(geo)

    # -- gaps along every line, classified by arcs --
    thin = (geo.ink & ~cv2.dilate(geo.walls, np.ones((3, 3), np.uint8))).astype(np.uint8)
    gaps: list[Gap] = []
    min_gap = 350.0
    for orient, lines, profs, other in (("V", geo.gx, prof_v, geo.gy), ("H", geo.gy, prof_h, geo.gx)):
        for k, pos in enumerate(lines):
            prof = profs[k]
            if orient == "V":
                lo_px = int(round(geo.y_px(other[-1])))
                hi_px = int(round(geo.y_px(other[0])))
                line_px = geo.x_px(pos)
                scale = geo.sy
            else:
                lo_px = int(round(geo.x_px(other[0])))
                hi_px = int(round(geo.x_px(other[-1])))
                line_px = geo.y_px(pos)
                scale = geo.sx
            seg = prof[lo_px : hi_px + 1]
            d = np.diff(np.concatenate([[1], seg.astype(np.int8), [1]]))
            starts = np.flatnonzero(d == -1)
            ends = np.flatnonzero(d == 1)
            for s, e in zip(starts, ends):
                if s == 0 or e >= len(seg):
                    continue  # not bounded by wall on both sides
                a, b = lo_px + s, lo_px + e  # pixel range [a, b)
                if (b - a) / scale < min_gap:
                    continue
                outer_line = k in (0, len(lines) - 1)
                if orient == "V":
                    lo_mm, hi_mm = sorted((geo.y_mm(b - 0.5), geo.y_mm(a - 0.5)))
                else:
                    lo_mm, hi_mm = sorted((geo.x_mm(a - 0.5), geo.x_mm(b - 0.5)))
                gap = Gap(orient, k, a, b, lo_mm, hi_mm, pos_mm=pos)
                half_px = (geo.outer - geo.inner / 2 if outer_line else geo.half("x" if orient == "V" else "y", k)) * scale
                if outer_line:
                    # outer line: measure from the wall's inner/outer faces
                    sign = -1 if k == 0 else 1  # exterior direction in grid mm
                    if orient == "V":
                        face_in = geo.x_px(pos - sign * geo.inner / 2)
                        face_out = geo.x_px(pos + sign * (geo.outer - geo.inner / 2))
                    else:
                        face_in = geo.y_px(pos - sign * geo.inner / 2)
                        face_out = geo.y_px(pos + sign * (geo.outer - geo.inner / 2))
                    mid = (face_in + face_out) / 2
                    half_px = abs(face_in - face_out) / 2
                    score, side, hinge_hi = _arc_score(thin, orient, mid, half_px, a, b)
                else:
                    score, side, hinge_hi = _arc_score(thin, orient, line_px, half_px, a, b)
                gap.score = score
                if score >= 0.45 and (b - a) / scale <= 1300:
                    gap.kind = "entrance" if outer_line else "door"
                    # side is in pixel direction; convert to grid direction (y flips)
                    gap.swing = side if orient == "V" else -side
                    hinge_high_px = hinge_hi
                    gap.hinge_high = hinge_high_px if orient == "H" else not hinge_high_px
                else:
                    gap.kind = "window" if outer_line else "opening"
                gaps.append(gap)

    # -- edge weights between neighbouring cells --
    def coverage(orient: str, k: int, cell: int) -> float:
        if orient == "V":
            lo = geo.y_px(geo.gy[cell + 1]) + geo.half("y", cell + 1) * geo.sy + 2
            hi = geo.y_px(geo.gy[cell]) - geo.half("y", cell) * geo.sy - 2
            prof = prof_v[k]
        else:
            lo = geo.x_px(geo.gx[cell]) + geo.half("x", cell) * geo.sx + 2
            hi = geo.x_px(geo.gx[cell + 1]) - geo.half("x", cell + 1) * geo.sx - 2
            prof = prof_h[k]
        lo, hi = int(round(lo)), int(round(hi))
        if hi <= lo:
            return 1.0 if prof[int((lo + hi) / 2)] else 0.0
        return float(prof[lo : hi + 1].mean())

    def door_on(orient: str, k: int, cell: int) -> bool:
        lines = geo.gy if orient == "V" else geo.gx
        lo, hi = lines[cell], lines[cell + 1]
        for g in gaps:
            if g.orient == orient and g.line == k and g.kind == "door":
                if min(hi, g.hi_mm) - max(lo, g.lo_mm) > 0.5 * g.width_mm:
                    return True
        return False

    edges = []  # (weight, cellA, cellB)
    for i in range(1, nx):
        for j in range(ny):
            if inside[i - 1, j] and inside[i, j]:
                w = 1.01 if door_on("V", i, j) else coverage("V", i, j)
                edges.append((w, (i - 1, j), (i, j)))
    for j in range(1, ny):
        for i in range(nx):
            if inside[i, j - 1] and inside[i, j]:
                w = 1.01 if door_on("H", j, i) else coverage("H", j, i)
                edges.append((w, (i, j - 1), (i, j)))

    # -- labels to cells --
    def cell_at(xp: float, yp: float):
        xm, ym = geo.x_mm(xp), geo.y_mm(yp)
        i = int(np.searchsorted(geo.gx, xm) - 1)
        j = int(np.searchsorted(geo.gy, ym) - 1)
        if 0 <= i < nx and 0 <= j < ny and inside[i, j]:
            return (i, j)
        return None

    area_labels = [l for l in geo.labels if l.kind == "area"]
    label_at: dict = {}
    for lab in area_labels:
        c = cell_at(lab.cx, lab.cy)
        if c is None:
            geo.notes.append(f"area label {lab.text} is outside the building")
            continue
        if c in label_at:
            geo.notes.append(f"two area labels in one grid cell: {label_at[c].text} and {lab.text}")
            continue
        label_at[c] = lab

    # -- union-find with the label constraint --
    parent = {}
    lab_of = {}
    for i in range(nx):
        for j in range(ny):
            if inside[i, j]:
                parent[(i, j)] = (i, j)
                lab_of[(i, j)] = 1 if (i, j) in label_at else 0

    def find(c):
        while parent[c] != c:
            parent[c] = parent[parent[c]]
            c = parent[c]
        return c

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra == rb:
            return
        parent[rb] = ra
        lab_of[ra] += lab_of[rb]

    for w, a, b in sorted(edges, key=lambda e: e[0]):
        if w > 0.2:
            break
        if lab_of[find(a)] and lab_of[find(b)] and find(a) != find(b):
            continue
        union(a, b)
    # unlabelled leftovers join the neighbour behind the weakest non-door boundary
    changed = True
    while changed:
        changed = False
        for w, a, b in sorted(edges, key=lambda e: e[0]):
            if w >= 0.75:
                break
            ra, rb = find(a), find(b)
            if ra == rb:
                continue
            if lab_of[ra] == 0 or lab_of[rb] == 0:
                union(a, b) if lab_of[ra] else union(b, a)
                changed = True
                break
    # Slivers no person could stand in (furniture outlines that survived as walls) join a
    # neighbour whatever their boundary, unless a door leads into them.
    def extent(root):
        members = [c for c in parent if find(c) == root]
        xs = [geo.gx[i] for i, _ in members] + [geo.gx[i + 1] for i, _ in members]
        ys = [geo.gy[j] for _, j in members] + [geo.gy[j + 1] for _, j in members]
        area = sum((geo.gx[i + 1] - geo.gx[i]) * (geo.gy[j + 1] - geo.gy[j]) for i, j in members)
        return min(max(xs) - min(xs), max(ys) - min(ys)), area

    changed = True
    while changed:
        changed = False
        for w, a, b in sorted(edges, key=lambda e: e[0]):
            ra, rb = find(a), find(b)
            if ra == rb or w > 1.0:
                continue
            for small, big, sa in ((ra, rb, a), (rb, ra, b)):
                if lab_of[small]:
                    continue
                side, area = extent(small)
                if side < 700 or area < 1.2e6:
                    parent[small] = big
                    lab_of[big] += lab_of[small]
                    changed = True
                    break
            if changed:
                break

    comps: dict = {}
    for c in parent:
        comps.setdefault(find(c), []).append(c)
    cells = -np.ones((nx, ny), int)
    rooms = []
    for rid, (root, members) in enumerate(sorted(comps.items(), key=lambda kv: (-max(m[1] for m in kv[1]), min(m[0] for m in kv[1])))):
        lab = next((label_at[m] for m in members if m in label_at), None)
        rooms.append(Room(rid, sorted(members), lab))
        for m in members:
            cells[m] = rid
    geo.cells = cells
    geo.rooms = rooms

    _prune_grid(geo)

    # -- gaps to rooms --
    for g in gaps:
        lines = geo.gx if g.orient == "V" else geo.gy
        idx = [k for k, v in enumerate(lines) if abs(v - g.pos_mm) < 1]
        if not idx:
            continue  # its wall line was pruned: the gap is inside one room
        g.line = idx[0]
        g.rooms = _rooms_across(geo, g)
    geo.all_gaps = gaps
    geo.gaps = [g for g in gaps if g.rooms and g.rooms[0] != g.rooms[1]]
    for room in geo.rooms:
        room.rects = _rectangles(geo.cells, room.id, geo.gx, geo.gy)


def _rooms_across(geo: Geometry, g: Gap):
    """Room ids on the low and high sides of a gap (-1 = outside), at the gap centre."""
    mid = (g.lo_mm + g.hi_mm) / 2
    nx, ny = geo.cells.shape
    if g.orient == "V":
        k = g.line
        j = int(np.searchsorted(geo.gy, mid) - 1)
        if not 0 <= j < ny:
            return ()
        lo = geo.cells[k - 1, j] if k - 1 >= 0 else -1
        hi = geo.cells[k, j] if k < nx else -1
    else:
        k = g.line
        i = int(np.searchsorted(geo.gx, mid) - 1)
        if not 0 <= i < nx:
            return ()
        lo = geo.cells[i, k - 1] if k - 1 >= 0 else -1
        hi = geo.cells[i, k] if k < ny else -1
    return (int(lo), int(hi))


def _prune_grid(geo: Geometry) -> None:
    """Drop grid lines that separate no rooms (furniture remnants, wall stubs inside a room)."""
    changed = True
    while changed:
        changed = False
        for axis in ("x", "y"):
            lines = geo.gx if axis == "x" else geo.gy
            for k in range(1, len(lines) - 1):
                c = geo.cells
                a = c[k - 1, :] if axis == "x" else c[:, k - 1]
                b = c[k, :] if axis == "x" else c[:, k]
                if np.array_equal(a, b):
                    if axis == "x":
                        geo.cells = np.delete(c, k, axis=0)
                        geo.gx = lines[:k] + lines[k + 1 :]
                        geo.bearing_x = [i if i < k else i - 1 for i in geo.bearing_x if i != k]
                    else:
                        geo.cells = np.delete(c, k, axis=1)
                        geo.gy = lines[:k] + lines[k + 1 :]
                        geo.bearing_y = [i if i < k else i - 1 for i in geo.bearing_y if i != k]
                    changed = True
                    break
            if changed:
                break
    for room in geo.rooms:
        room.cells = [tuple(map(int, c)) for c in np.argwhere(geo.cells == room.id)]


def _rectangles(cells: np.ndarray, rid: int, gx: list, gy: list) -> list[tuple[int, int, int, int]]:
    """Cover a room's cells with few rectangles: repeatedly take the largest (in mm²)
    all-room rectangle among the cells not yet covered."""
    todo = cells == rid
    rects = []
    nx, ny = cells.shape
    while todo.any():
        best = None
        for i0 in range(nx):
            for j0 in range(ny):
                if not todo[i0, j0]:
                    continue
                for i1 in range(i0 + 1, nx + 1):
                    if not todo[i0:i1, j0].all():
                        break
                    for j1 in range(j0 + 1, ny + 1):
                        if not todo[i0:i1, j0:j1].all():
                            break
                        area = (gx[i1] - gx[i0]) * (gy[j1] - gy[j0])
                        if best is None or area > best[0]:
                            best = (area, i0, i1, j0, j1)
        _, i0, i1, j0, j1 = best
        todo[i0:i1, j0:j1] = False
        rects.append((i0, i1, j0, j1))
    return rects
