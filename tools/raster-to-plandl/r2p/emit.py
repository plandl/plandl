"""Write PlanDL from geometry plus semantics, using the PlanDL compiler as an oracle.

Openings, windows and furniture are placed with the WALL form: OFFSET runs along a
room's inner wall face, whose start depends on wall thicknesses, merged members and
bearing lines. Rather than re-implementing those rules, we emit a first guess, ask
`plandl describe` where each item landed, shift every OFFSET by the difference to the
position measured on the raster, and emit again. Doors and openings that land where a
DOOR BETWEEN=[...] AT=... form would put them are then rewritten in that preferred form.
"""
from __future__ import annotations

import json
import math
import re
import os
import subprocess
import tempfile
from dataclasses import dataclass, field

from .analyze import Geometry, Gap

TYPE_NAMES = {
    "LIVING": "Living", "KITCHEN": "Kitchen", "DINING": "Dining", "BEDROOM": "Bedroom",
    "BATHROOM": "Bathroom", "WC": "WC", "CIRCULATION": "Hall", "STORAGE": "Storage",
    "UTILITY": "Utility", "OFFICE": "Office",
}
FURNITURE_DEPTH = {
    "BED": 2000, "DESK": 600, "CABINET": 600, "SINK": 600, "FRIDGE": 700, "OVEN": 600, "SOFA": 900,
    "TABLE": 900, "ISLAND": 900, "TOILET": 700, "BIDET": 540, "SHOWER": 900, "BATHTUB": 800, "WARDROBE": 700,
    "WASHER": 600, "DISHWASHER": 600, "ARMCHAIR": 850, "LOUNGER": 1900,
}


def fmt(mm: float) -> str:
    mm = round(mm / 5) * 5
    if mm % 1000 == 0:
        return f"{int(mm // 1000)}m"
    if mm % 10 == 0 and mm >= 1000:
        return f"{mm / 1000:g}m"
    return f"{int(mm)}mm"


def fmt_floor(mm: float) -> str:
    """Like fmt, but rounds down to 5mm so an item never creeps past its wall end."""
    return fmt(math.floor(mm / 5 + 1e-6) * 5)


def plandl_cmd() -> list[str]:
    here = os.path.dirname(os.path.abspath(__file__))
    cli = os.path.normpath(os.path.join(here, "..", "..", "..", "modules", "cli", "dist", "cli.js"))
    if os.environ.get("PLANDL_CLI"):
        return os.environ["PLANDL_CLI"].split()
    return ["node", cli]


def run_plandl(args: list[str], source: str) -> subprocess.CompletedProcess:
    fd, path = tempfile.mkstemp(suffix=".plandl")
    with os.fdopen(fd, "w") as f:
        f.write(source)
    try:
        return subprocess.run(plandl_cmd() + [args[0], path] + args[1:], capture_output=True, text=True, check=False)
    finally:
        os.unlink(path)


def describe(source: str) -> dict:
    res = run_plandl(["describe"], source)
    if res.returncode != 0 and not res.stdout.strip():
        raise RuntimeError(f"plandl describe failed: {res.stderr.strip()}")
    return json.loads(res.stdout)


@dataclass
class Item:
    kind: str  # DOOR, OPENING, WINDOW or a furniture type
    room: str
    side: str
    width: float
    target_lo: float  # measured start along the wall, grid mm
    params: dict = field(default_factory=dict)  # HINGE, OPENING, PADDING, DEPTH
    offset: float = 0.0
    between: tuple | None = None  # (from, into) for doors and openings
    at: str | None = None  # BETWEEN form chosen by the oracle
    source: str = ""  # what produced it (for the report)

    def line(self) -> str:
        if self.at is not None:
            head = f"{self.kind} BETWEEN=[{self.between[0]},{self.between[1]}] WIDTH={fmt(self.width)}"
            if self.at != "START":
                head += f" AT={self.at}"
            if self.between[0] == "OUTSIDE":
                head += f" SIDE={self.side}"
            if "HINGE" in self.params and self.kind == "DOOR":
                head += f" HINGE={self.params['HINGE']}"
            return head
        parts = [self.kind, f"WALL={self.room}_{self.side}", f"OFFSET={fmt_floor(max(0.0, self.offset))}"]
        if "PADDING" in self.params and self.params["PADDING"] > 0:
            parts.append(f"PADDING={fmt(self.params['PADDING'])}")
        parts.append(f"WIDTH={fmt(self.width)}")
        if "DEPTH" in self.params:
            parts.append(f"DEPTH={fmt(self.params['DEPTH'])}")
        for key in ("HINGE", "OPENING"):
            if key in self.params:
                parts.append(f"{key}={self.params[key]}")
        return " ".join(parts)


@dataclass
class RoomOut:
    rid: int
    name: str
    type: str | None
    rects: list  # (x0, x1, y0, y1) grid indices
    member_names: list = field(default_factory=list)
    label: str | None = None


# A plan can be rotated or mirrored, so a name like BedroomNorth stops being true. Compass words are
# dropped from names; rooms left sharing a name are numbered instead (Bedroom1, Bedroom2).
_COMPASS = {a + b for a in ("", "north", "south") for b in ("", "east", "west")} - {""}


def _clean_name(raw: str) -> str:
    words = [w for w in "".join(ch if ch.isalnum() else " " for ch in raw).split() if w]
    parts = [p for w in words for p in re.split(r"(?<=[a-z0-9])(?=[A-Z])", w[0].upper() + w[1:])]
    name = "".join(p for p in parts if p.lower() not in _COMPASS)
    if not name:
        return ""
    return "Room" + name if name[0].isdigit() else name


def name_rooms(geo: Geometry, types: dict[int, str | None], names: dict[int, str] | None = None) -> list[RoomOut]:
    """Names from the semantics (or the type), numbered when several rooms share one:
    Bedroom1, Bedroom2. Untyped, unnamed rooms are Room1, Room2..."""
    names = names or {}
    base = {}
    for r in geo.rooms:
        t = types.get(r.id)
        base[r.id] = _clean_name(names.get(r.id) or "") or _clean_name(TYPE_NAMES.get(t or "", "Room")) or "Room"
    totals: dict[str, int] = {}
    for b in base.values():
        totals[b] = totals.get(b, 0) + 1
    seen: dict[str, int] = {}
    used: set = set()
    out = []
    for r in sorted(geo.rooms, key=lambda r: r.id):
        b = base[r.id]
        if totals[b] > 1 or b == "Room":
            seen[b] = seen.get(b, 0) + 1
            name = f"{b}{seen[b]}"
        else:
            name = b
        while name in used:
            name += "B"
        used.add(name)
        rects = sorted(r.rects, key=lambda q: -((geo.gx[q[1]] - geo.gx[q[0]]) * (geo.gy[q[3]] - geo.gy[q[2]])))
        members = [name] + [f"{name}Part{k}" if len(rects) > 2 else f"{name}Ext" for k in range(2, len(rects) + 1)]
        out.append(RoomOut(r.id, name, types.get(r.id), rects, members, r.label.text if r.label else None))
    return out


def _member_for(geo: Geometry, room: RoomOut, axis: str, line: int, along_mm: float, low_side: bool) -> tuple[str, int] | None:
    """Which member rectangle of `room` owns the wall on grid `line` at `along_mm`.
    axis "x": a vertical wall at gx[line]; the room lies on the high side when low_side
    is False. Returns (member name, rect index)."""
    for k, (x0, x1, y0, y1) in enumerate(room.rects):
        if axis == "x":
            edge = x1 if low_side else x0
            if edge == line and geo.gy[y0] - 1 <= along_mm <= geo.gy[y1] + 1:
                return room.member_names[k], k
        else:
            edge = y1 if low_side else y0
            if edge == line and geo.gx[x0] - 1 <= along_mm <= geo.gx[x1] + 1:
                return room.member_names[k], k
    return None


def _hinge(side: str, hinge_high: bool) -> str:
    left_at_end = side in ("BOTTOM", "RIGHT")
    return "LEFT" if hinge_high == left_at_end else "RIGHT"


def gap_items(geo: Geometry, rooms: list[RoomOut]) -> tuple[list[Item], list[str]]:
    by_id = {r.rid: r for r in rooms}
    items, notes = [], []
    for g in geo.gaps:
        lo_room, hi_room = g.rooms
        axis = "x" if g.orient == "V" else "y"
        mid = (g.lo_mm + g.hi_mm) / 2
        width = round(g.width_mm / 10) * 10
        if g.kind in ("door", "entrance"):
            into = hi_room if g.swing > 0 else lo_room
            other = lo_room if g.swing > 0 else hi_room
            if into == -1:
                # entrance door swinging out: name it from the room inside, opening outward
                owner, low_side = other, g.swing > 0
                opening = "OUTWARD"
            else:
                owner, low_side = into, g.swing < 0
                opening = "INWARD"
            room = by_id[owner]
            found = _member_for(geo, room, axis, g.line, mid, low_side)
            if not found:
                notes.append(f"door at {g.orient}{g.line} {g.lo_mm:.0f}-{g.hi_mm:.0f} has no owning wall")
                continue
            member, _ = found
            side = ("RIGHT" if low_side else "LEFT") if axis == "x" else ("TOP" if low_side else "BOTTOM")
            params = {"HINGE": _hinge(side, g.hinge_high)}
            if opening == "OUTWARD":
                params["OPENING"] = "OUTWARD"
            frm = "OUTSIDE" if other == -1 else by_id[other].name
            into_name = room.name if into != -1 else None
            between = (frm, into_name) if into_name else None
            items.append(Item("DOOR", member, side, width, g.lo_mm, params, between=between, source=f"arc {g.score:.2f}"))
        elif g.kind == "opening":
            owner, low_side = hi_room, False
            room = by_id[owner]
            found = _member_for(geo, room, axis, g.line, mid, low_side)
            if not found:
                continue
            member, _ = found
            side = "LEFT" if axis == "x" else "BOTTOM"
            items.append(Item("OPENING", member, side, width, g.lo_mm, {}, between=(by_id[lo_room].name, room.name), source="gap without arc"))
        elif g.kind == "window":
            owner = hi_room if lo_room == -1 else lo_room
            low_side = lo_room != -1
            room = by_id[owner]
            found = _member_for(geo, room, axis, g.line, mid, low_side)
            if not found:
                continue
            member, _ = found
            side = ("RIGHT" if low_side else "LEFT") if axis == "x" else ("TOP" if low_side else "BOTTOM")
            items.append(Item("WINDOW", member, side, width, g.lo_mm, {}, source="outer wall gap"))
    return items, notes


def furniture_items(geo: Geometry, rooms: list[RoomOut], fixtures: list[dict]) -> tuple[list[Item], list[str]]:
    """fixtures: {type, room (id), box_mm: (x0, x1, y0, y1)} -> wall-attached items."""
    by_id = {r.rid: r for r in rooms}
    items, notes = [], []
    for fx in fixtures:
        room = by_id.get(fx["room"])
        if room is None:
            continue
        x0, x1, y0, y1 = fx["box_mm"]
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        # the member rectangle that holds the fixture centre
        best = None
        for k, (i0, i1, j0, j1) in enumerate(room.rects):
            if geo.gx[i0] <= cx <= geo.gx[i1] and geo.gy[j0] <= cy <= geo.gy[j1]:
                best = k
        if best is None:
            notes.append(f"{fx['type']} centre is outside {room.name}")
            continue
        i0, i1, j0, j1 = room.rects[best]
        faces = {
            "LEFT": geo.gx[i0] + geo.half("x", i0),
            "RIGHT": geo.gx[i1] - geo.half("x", i1),
            "BOTTOM": geo.gy[j0] + geo.half("y", j0),
            "TOP": geo.gy[j1] - geo.half("y", j1),
        }
        dist = {
            "LEFT": x0 - faces["LEFT"], "RIGHT": faces["RIGHT"] - x1,
            "BOTTOM": y0 - faces["BOTTOM"], "TOP": faces["TOP"] - y1,
        }
        t = fx["type"]
        # long items (beds, tubs, wardrobes) stand on a short or long side by type
        side = fx.get("wall") or min(dist, key=lambda s: dist[s])
        along_lo, along_hi = (x0, x1) if side in ("TOP", "BOTTOM") else (y0, y1)
        across = (y1 - y0) if side in ("TOP", "BOTTOM") else (x1 - x0)
        pad = max(0.0, dist[side])
        if pad < 120:
            pad = 0.0
        width = max(300.0, along_hi - along_lo)
        # a wardrobe is never shallower than 600mm, however thin the drawing makes it
        depth = max(600.0, across) if t in ("TABLE", "WARDROBE") else max(250.0, across)
        params = {"DEPTH": round(depth / 10) * 10}
        if pad:
            params["PADDING"] = round(pad / 10) * 10
        items.append(Item(t, f"{room.member_names[best]}", side, round(width / 10) * 10, along_lo, params, source=fx.get("source", "")))
    return items, notes


def grid_line(geo: Geometry) -> str:
    def lines(vals):
        out, prev = [], 0.0
        for v in vals[1:]:
            out.append(fmt(v))
            prev = v
        return ",".join(out)

    return f"GRID LINES_X=[{lines(geo.gx)}] LINES_Y=[{lines(geo.gy)}]"


# The PlanDL spec version the converter writes plans against (modules/core/src/version.ts SPEC_VERSION).
SPEC_VERSION = "1.0"


def render(geo: Geometry, rooms: list[RoomOut], items: list[Item], header: list[str] | None = None) -> str:
    out = [f"VERSION {SPEC_VERSION}", *(header or [])]
    out.append(grid_line(geo))
    out.append(f"DEFAULT INNER_THICKNESS={fmt(geo.inner)} BEARING_THICKNESS={fmt(geo.bearing)} OUTER_THICKNESS={fmt(geo.outer)}")
    if geo.bearing_x or geo.bearing_y:
        parts = ["BEARING"]
        if geo.bearing_x:
            parts.append(f"X=[{','.join(map(str, geo.bearing_x))}]")
        if geo.bearing_y:
            parts.append(f"Y=[{','.join(map(str, geo.bearing_y))}]")
        out.append(" ".join(parts))
    # members first, so parents can MERGE them
    for r in rooms:
        if r.label:
            out.append(f"# {r.name}: plan label {r.label} sqm")
        for k in range(1, len(r.rects)):
            x0, x1, y0, y1 = r.rects[k]
            out.append(f"ROOM NAME={r.member_names[k]} X=[{x0},{x1}] Y=[{y0},{y1}]")
        x0, x1, y0, y1 = r.rects[0]
        t = f" TYPE={r.type}" if r.type else ""
        merge = f" MERGE=[{','.join(r.member_names[1:])}]" if len(r.rects) > 1 else ""
        out.append(f"ROOM NAME={r.name}{t} X=[{x0},{x1}] Y=[{y0},{y1}]{merge}")
    order = {"DOOR": 0, "OPENING": 1, "WINDOW": 2}
    for it in sorted(items, key=lambda i: order.get(i.kind, 3)):
        out.append(it.line())
    return "\n".join(out) + "\n"


def _resolved_lo(entry: dict, side: str) -> float | None:
    pts = entry.get("footprint") or [entry.get("start"), entry.get("end")]
    pts = [p for p in pts if p]
    if not pts:
        return None
    key = "x" if side in ("TOP", "BOTTOM") else "y"
    return min(p[key] for p in pts)


def wall_segments(geo: Geometry, rooms: list[RoomOut], member: str, side: str) -> list[tuple[float, float]]:
    """The compiler's usable wall pieces for `member`_`side`, in OFFSET order.

    Mirrors segmentsFor() in modules/core/src/resolve.ts: a wall named after a room covers
    that room and the members it merges; each member contributes the cells on that side
    whose neighbour is not the same compound, inset by half a wall where the next cell
    along the wall is closed. Pieces of different members are never joined, and OFFSET
    runs along the pieces laid end to end."""
    owner = next(r for r in rooms if member in r.member_names)
    k = owner.member_names.index(member)
    rects = [owner.rects[k]] + (owner.rects[1:] if k == 0 else [])
    cells = geo.cells

    def same(i, j):
        return 0 <= i < cells.shape[0] and 0 <= j < cells.shape[1] and cells[i, j] == owner.rid

    segs = []
    for (x0, x1, y0, y1) in rects:
        pieces = []
        if side in ("BOTTOM", "TOP"):
            j = y0 if side == "BOTTOM" else y1 - 1
            nj = j - 1 if side == "BOTTOM" else j + 1
            for i in range(x0, x1):
                if same(i, nj):
                    continue
                west = 0 if same(i - 1, j) else geo.half("x", i)
                east = 0 if same(i + 1, j) else geo.half("x", i + 1)
                pieces.append((geo.gx[i] + west, geo.gx[i + 1] - east))
        else:
            i = x0 if side == "LEFT" else x1 - 1
            ni = i - 1 if side == "LEFT" else i + 1
            for j in range(y0, y1):
                if same(ni, j):
                    continue
                south = 0 if same(i, j - 1) else geo.half("y", j)
                north = 0 if same(i, j + 1) else geo.half("y", j + 1)
                pieces.append((geo.gy[j] + south, geo.gy[j + 1] - north))
        for a, z in pieces:
            if pieces and segs and abs(segs[-1][1] - a) < 1e-6 and segs[-1][2] == (x0, x1, y0, y1):
                segs[-1] = (segs[-1][0], z, segs[-1][2])
            else:
                segs.append((a, z, (x0, x1, y0, y1)))
    return sorted((a, z) for a, z, _ in segs)


def place(geo: Geometry, rooms: list[RoomOut], items: list[Item], header: list[str] | None = None, notes: list | None = None) -> str:
    """Turn each item's measured start along its wall into an OFFSET, clipping it to one
    usable wall piece (an opening or a fixture cannot span two)."""
    keep = []
    for it in items:
        segs = wall_segments(geo, rooms, it.room, it.side)
        lo, hi = it.target_lo, it.target_lo + it.width
        best, cursor, best_cursor = None, 0.0, 0.0
        for a, z in segs:
            ov = min(hi, z) - max(lo, a)
            if best is None or ov > best[0]:
                best, best_cursor = (ov, a, z), cursor
            cursor += z - a
        if best is None:
            if notes is not None:
                notes.append(f"dropped {it.kind} on {it.room}_{it.side}: no wall there")
            continue
        _, a, z = best
        nlo, nhi = max(lo, a), min(hi, z)
        if nhi - nlo < 0.6 * (hi - lo) or nhi - nlo < 250:
            if notes is not None:
                notes.append(f"dropped {it.kind} on {it.room}_{it.side}: only {max(0, nhi - nlo):.0f} of {hi - lo:.0f}mm fits one wall piece")
            continue
        if abs((nhi - nlo) - (hi - lo)) > 5 and notes is not None:
            notes.append(f"clipped {it.kind} on {it.room}_{it.side} from {hi - lo:.0f} to {nhi - nlo:.0f}mm to fit one wall piece")
        it.target_lo = nlo
        it.width = max(10.0, math.floor((nhi - nlo) / 10) * 10)
        it.offset = best_cursor + (nlo - a)
        keep.append(it)
    items[:] = keep
    return render(geo, rooms, items, header)


def prefer_between(geo: Geometry, rooms: list[RoomOut], items: list[Item], header: list[str] | None, tol: float = 60.0) -> str:
    """Rewrite doors and openings as BETWEEN=[a,b] AT=... where that lands within `tol`
    of the measured position and keeps the measured hinge."""
    base = render(geo, rooms, items, header)
    base_plan = describe(base)
    base_lines = base.splitlines()
    measured = {}
    for e in base_plan.get("openings", []):
        if e.get("inferred"):
            continue
        measured[e["location"]["line"]] = e
    for it in items:
        if it.kind not in ("DOOR", "OPENING") or not it.between:
            continue
        ln = base_lines.index(it.line()) + 1
        target = measured.get(ln)
        if target is None:
            continue
        for at in ("START", "CENTER", "END"):
            trial = Item(it.kind, it.room, it.side, it.width, it.target_lo, dict(it.params), it.offset, it.between, at)
            trial.params.pop("HINGE", None)
            trial_src = base.replace(it.line(), trial.line(), 1)
            try:
                plan = describe(trial_src)
            except Exception:
                continue
            tl = trial_src.splitlines().index(trial.line()) + 1
            got = next((e for e in plan.get("openings", []) if not e.get("inferred") and e["location"]["line"] == tl), None)
            if got is None or any(d.get("severity") == "error" for d in plan.get("diagnostics", [])):
                continue
            same_wall = got["room"] == target["room"] and got["side"] == target["side"]
            close = abs(got["offset"] - target["offset"]) <= tol
            hinge_ok = it.kind != "DOOR" or got.get("hinge") == target.get("hinge")
            swing_ok = it.kind != "DOOR" or got.get("swing") == target.get("swing")
            if same_wall and close and hinge_ok and swing_ok:
                it.at = at
                base = trial_src
                break
    return base


PRIORITY = {"TOILET": 3, "BIDET": 3, "SHOWER": 3, "BATHTUB": 3, "SINK": 3, "OVEN": 3, "FRIDGE": 3, "BED": 3,
            "WASHER": 2, "DISHWASHER": 2, "WARDROBE": 2, "DESK": 2, "SOFA": 2, "TABLE": 2, "ISLAND": 2, "CABINET": 1}


def _footprint(geo: Geometry, rooms: list[RoomOut], it: Item) -> tuple[float, float, float, float]:
    """Axis-aligned footprint (x0, x1, y0, y1) in grid mm, from the item's wall face."""
    owner = next(r for r in rooms if it.room in r.member_names)
    x0, x1, y0, y1 = owner.rects[owner.member_names.index(it.room)]
    pad = it.params.get("PADDING", 0)
    depth = it.params.get("DEPTH", FURNITURE_DEPTH.get(it.kind, 600))
    lo, hi = it.target_lo, it.target_lo + it.width
    if it.side == "BOTTOM":
        f = geo.gy[y0] + geo.half("y", y0) + pad
        return lo, hi, f, f + depth
    if it.side == "TOP":
        f = geo.gy[y1] - geo.half("y", y1) - pad
        return lo, hi, f - depth, f
    if it.side == "LEFT":
        f = geo.gx[x0] + geo.half("x", x0) + pad
        return f, f + depth, lo, hi
    f = geo.gx[x1] - geo.half("x", x1) - pad
    return f - depth, f, lo, hi


def resolve_overlaps(geo: Geometry, rooms: list[RoomOut], items: list[Item], notes: list) -> list[Item]:
    """Drawings overlap symbols freely (a hob drawn on a counter, bedside tables tucked
    against a bed). PlanDL warns on overlaps, so the lower-priority item gives way: it is
    trimmed along its wall, made shallower, or split around the other item; if too little
    is left it is dropped. Fixtures the checker requires always win over cabinets."""
    furn = [it for it in items if it.kind not in ("DOOR", "OPENING", "WINDOW")]
    rest = [it for it in items if it.kind in ("DOOR", "OPENING", "WINDOW")]
    changed = True
    guard = 0
    while changed and guard < 200:
        changed = False
        guard += 1
        for a in furn:
            for b in furn:
                if a is b:
                    continue
                fa, fb = _footprint(geo, rooms, a), _footprint(geo, rooms, b)
                ox = min(fa[1], fb[1]) - max(fa[0], fb[0])
                oy = min(fa[3], fb[3]) - max(fa[2], fb[2])
                if ox <= 1 or oy <= 1:
                    continue
                # the loser: lower priority, then the smaller footprint
                pa, pb = PRIORITY.get(a.kind, 2), PRIORITY.get(b.kind, 2)
                area_a = (fa[1] - fa[0]) * (fa[3] - fa[2])
                area_b = (fb[1] - fb[0]) * (fb[3] - fb[2])
                loser, winner, fl, fw = (a, b, fa, fb) if (pa, area_a) < (pb, area_b) else (b, a, fb, fa)
                along_x = loser.side in ("TOP", "BOTTOM")
                l_lo, l_hi = (fl[0], fl[1]) if along_x else (fl[2], fl[3])
                w_lo, w_hi = (fw[0], fw[1]) if along_x else (fw[2], fw[3])
                left = (l_lo, min(l_hi, w_lo))
                right = (max(l_lo, w_hi), l_hi)
                keep = [p for p in (left, right) if p[1] - p[0] >= 300]
                # depth fix: the winner stands in front of the loser's wall face
                d_lo, d_hi = (fl[2], fl[3]) if along_x else (fl[0], fl[1])
                e_lo, e_hi = (fw[2], fw[3]) if along_x else (fw[0], fw[1])
                face_low = loser.side in ("BOTTOM", "LEFT")
                room_depth = (e_lo - d_lo) if face_low else (d_hi - e_hi)
                if keep and (keep[0][1] - keep[0][0]) + (keep[-1][1] - keep[-1][0] if len(keep) > 1 else 0) >= 0.5 * (l_hi - l_lo) or (keep and loser.kind == "CABINET"):
                    pieces = []
                    for lo, hi in keep:
                        piece = Item(loser.kind, loser.room, loser.side, math.floor((hi - lo) / 10) * 10, lo, dict(loser.params), source=loser.source)
                        pieces.append(piece)
                    furn.remove(loser)
                    furn.extend(pieces)
                    notes.append(f"{loser.kind} on {loser.room}_{loser.side} trimmed around {winner.kind}")
                elif room_depth >= 250:
                    loser.params["DEPTH"] = math.floor(room_depth / 10) * 10 - 10
                    notes.append(f"{loser.kind} on {loser.room}_{loser.side} made {loser.params['DEPTH']:.0f}mm deep to clear {winner.kind}")
                else:
                    furn.remove(loser)
                    notes.append(f"dropped {loser.kind} on {loser.room}_{loser.side}: overlaps {winner.kind}")
                changed = True
                break
            if changed:
                break
    return rest + furn
