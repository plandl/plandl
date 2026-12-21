"""Verification: compare any PlanDL plan (a .plandl.json) with the raster it came from.

Works for any plan, not just this converter's output, so the same metrics score a model's
direct transcription. The plan is aligned to the image by its outer envelope only (no
knowledge of how it was made), then:

  check      plandl check errors and warnings
  envelope   the plan's outer dimensions against the overall dimension labels
  walls      IoU, precision and recall of the plan's walls (rendered, openings cut out)
             against the wall mask measured on the raster
  areas      for every area label, the area of the room the label falls in
  truth      optional ground truth: room type per label and the door/opening graph
"""
from __future__ import annotations

import json
import math
from dataclasses import dataclass

import cv2
import numpy as np

from .emit import describe, run_plandl


@dataclass
class Frame:
    min_x: float
    max_x: float
    min_y: float
    max_y: float
    x0_px: float
    x1_px: float
    y0_px: float
    y1_px: float

    def px(self, x: float, y: float) -> tuple[float, float]:
        kx = (self.x1_px - self.x0_px) / (self.max_x - self.min_x)
        ky = (self.y1_px - self.y0_px) / (self.max_y - self.min_y)
        return self.x0_px + (x - self.min_x) * kx, self.y1_px - (y - self.min_y) * ky

    def mm(self, px: float, py: float) -> tuple[float, float]:
        kx = (self.x1_px - self.x0_px) / (self.max_x - self.min_x)
        ky = (self.y1_px - self.y0_px) / (self.max_y - self.min_y)
        return self.min_x + (px - self.x0_px) / kx, self.min_y + (self.y1_px - py) / ky


def wall_polygons(plan: dict) -> list[np.ndarray]:
    polys = []
    for w in plan.get("walls", []):
        sx, sy = w["start"]["x"], w["start"]["y"]
        ex, ey = w["end"]["x"], w["end"]["y"]
        length = math.hypot(ex - sx, ey - sy)
        if length == 0:
            continue
        dx, dy = (ex - sx) / length, (ey - sy) / length
        lx, ly = -dy, dx  # left normal
        side = w.get("interiorSide")
        if w.get("type") == "OUTER":
            # fill the outside corner where two outer walls meet
            ext = w.get("outside", 0)
            sx, sy, ex, ey = sx - dx * ext, sy - dy * ext, ex + dx * ext, ey + dy * ext
        a, b = w.get("inside", w["thickness"] / 2), w.get("outside", w["thickness"] / 2)
        if side == "RIGHT":
            lx, ly = -lx, -ly  # n points to the interior
        # interior gets `inside`, exterior gets `outside`; inner walls are symmetric
        pa, pb = (a, b) if side else (w["thickness"] / 2, w["thickness"] / 2)
        polys.append(np.array([
            (sx + lx * pa, sy + ly * pa), (ex + lx * pa, ey + ly * pa),
            (ex - lx * pb, ey - ly * pb), (sx - lx * pb, sy - ly * pb),
        ]))
    return polys


def opening_polygons(plan: dict) -> list[np.ndarray]:
    polys = []
    for o in plan.get("openings", []):
        if o.get("inferred"):
            continue
        sx, sy = o["start"]["x"], o["start"]["y"]
        ex, ey = o["end"]["x"], o["end"]["y"]
        length = math.hypot(ex - sx, ey - sy)
        if length == 0:
            continue
        dx, dy = (ex - sx) / length, (ey - sy) / length
        lx, ly = -dy, dx
        t = o.get("wallThickness", 400) + 50
        polys.append(np.array([
            (sx + lx * t, sy + ly * t), (ex + lx * t, ey + ly * t),
            (ex - lx * t, ey - ly * t), (sx - lx * t, sy - ly * t),
        ]))
    return polys


def plan_frame(plan: dict, footprint_box: tuple) -> Frame:
    pts = np.concatenate(wall_polygons(plan))
    x0, x1, y0, y1 = footprint_box
    return Frame(pts[:, 0].min(), pts[:, 0].max(), pts[:, 1].min(), pts[:, 1].max(), x0, x1 + 1, y0, y1 + 1)


def render_walls(plan: dict, frame: Frame, shape: tuple) -> np.ndarray:
    mask = np.zeros(shape, np.uint8)
    for poly in wall_polygons(plan):
        pts = np.array([frame.px(x, y) for x, y in poly], np.float32)
        cv2.fillPoly(mask, [np.round(pts * 16).astype(np.int32)], 1, lineType=cv2.LINE_8, shift=4)
    for poly in opening_polygons(plan):
        pts = np.array([frame.px(x, y) for x, y in poly], np.float32)
        cv2.fillPoly(mask, [np.round(pts * 16).astype(np.int32)], 0, lineType=cv2.LINE_8, shift=4)
    return mask


def room_at(plan: dict, x: float, y: float) -> dict | None:
    for r in plan.get("rooms", []):
        b = r["bounds"]
        if b["minX"] <= x <= b["maxX"] and b["minY"] <= y <= b["maxY"]:
            return r
    return None


def compound_area(plan: dict, room: dict) -> float:
    """Area of the whole space a room belongs to (describe gives a parent its compound area)."""
    key = room.get("compound", room["name"])
    parent = next((r for r in plan.get("rooms", []) if r["name"] == key), room)
    return parent["area"] / 1e6


def verify(source: str, geo, truth: dict | None = None) -> tuple[dict, np.ndarray]:
    """Score a plan against the raster geometry `geo` (from analyze) and optional truth."""
    report: dict = {}
    check = run_plandl(["check", "--json"], source)
    try:
        cj = json.loads(check.stdout)
    except json.JSONDecodeError:
        cj = {"diagnostics": [{"severity": "error", "code": "UNPARSEABLE", "message": check.stdout[:200] + check.stderr[:200]}]}
    diags = cj.get("diagnostics", [])
    report["check"] = {
        "errors": [f"{d['code']}: {d['message']}" for d in diags if d.get("severity") == "error"],
        "warnings": [f"{d['code']}: {d['message']}" for d in diags if d.get("severity") != "error"],
    }
    if report["check"]["errors"]:
        report["ok"] = False
        return report, None
    plan = describe(source)
    ys, xs = np.nonzero(geo.footprint)
    fbox = (int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max()))
    frame = plan_frame(plan, fbox)
    outer = plan["grid"].get("outerDimensions") or [frame.max_x - frame.min_x, frame.max_y - frame.min_y]
    report["envelope"] = {
        "plan_mm": [round(outer[0]), round(outer[1])],
        "label_mm": [round(geo.width_mm), round(geo.height_mm)],
        "error": [round(outer[0] / geo.width_mm - 1, 4), round(outer[1] / geo.height_mm - 1, 4)],
    }
    # walls: rendered plan vs measured wall mask, both restricted to the footprint box
    rendered = render_walls(plan, frame, geo.walls.shape)
    src = geo.walls.astype(bool)
    ren = rendered.astype(bool)
    inter = (src & ren).sum()
    union = (src | ren).sum()
    report["walls"] = {
        "iou": round(inter / union, 4) if union else 0.0,
        "precision": round(inter / ren.sum(), 4) if ren.sum() else 0.0,
        "recall": round(inter / src.sum(), 4) if src.sum() else 0.0,
    }
    # areas per label
    areas = []
    for lab in [l for l in geo.labels if l.kind == "area"]:
        x, y = frame.mm(lab.cx, lab.cy)
        room = room_at(plan, x, y)
        if room is None:
            areas.append({"label": lab.text, "room": None, "area": None, "error": None})
            continue
        a = compound_area(plan, room)
        areas.append({"label": lab.text, "room": room.get("compound", room["name"]), "type": room.get("roomType"),
                      "area": round(a, 2), "error": round(a / lab.value - 1, 4), "at_px": [round(lab.cx), round(lab.cy)]})
    report["areas"] = areas
    errs = [abs(a["error"]) for a in areas if a["error"] is not None]
    report["area_summary"] = {
        "labels": len(areas), "matched": len(errs),
        "within_5pct": sum(e <= 0.05 for e in errs), "mean_abs_error": round(float(np.mean(errs)), 4) if errs else None,
        "max_abs_error": round(float(np.max(errs)), 4) if errs else None,
    }
    if truth:
        report["truth"] = score_truth(plan, frame, truth)
    report["ok"] = True
    overlay = make_overlay(geo, rendered)
    return report, overlay


def _room_for_truth(plan: dict, frame: Frame, entry: dict) -> str | None:
    x, y = frame.mm(*entry["at"])
    r = room_at(plan, x, y)
    return r.get("compound", r["name"]) if r else None


def score_truth(plan: dict, frame: Frame, truth: dict) -> dict:
    """truth: {"rooms": [{"label", "at": [px, py], "types": [...]}],
               "links": [["A", "B", "door"|"opening"], ...]}  (names refer to labels; OUTSIDE)"""
    rooms = truth["rooms"]
    found = {}
    type_ok = 0
    distinct = set()
    details = []
    for r in rooms:
        name = _room_for_truth(plan, frame, r)
        found[r["id"]] = name
        compound = next((x for x in plan["rooms"] if x.get("compound", x["name"]) == name and x["name"] == name), None)
        rtype = compound.get("roomType") if compound else None
        ok = rtype in r["types"] or (rtype is None and None in r["types"])
        type_ok += ok
        if name:
            distinct.add(name)
        details.append({"id": r["id"], "room": name, "type": rtype, "expected": r["types"], "type_ok": ok})
    # each labelled room should map to its own plan room
    present = sum(1 for r in rooms if found[r["id"]]) if len(distinct) == len([1 for r in rooms if found[r['id']]]) else len(distinct)
    links = set()
    for c in plan.get("connections", []):
        a, b = c["rooms"]
        ca = next((x.get("compound", x["name"]) for x in plan["rooms"] if x["name"] == a), a)
        cb = next((x.get("compound", x["name"]) for x in plan["rooms"] if x["name"] == b), b)
        if ca != cb:
            links.add(frozenset((ca, cb)))
    expected = set()
    for a, b, *_ in truth["links"]:
        na = "OUTSIDE" if a == "OUTSIDE" else found.get(a)
        nb = "OUTSIDE" if b == "OUTSIDE" else found.get(b)
        expected.add(frozenset((na, nb)))
    hit = len(expected & links)
    # door swings: which space each door leaf opens into
    def comp(name):
        if name == "OUTSIDE":
            return "OUTSIDE"
        return next((x.get("compound", x["name"]) for x in plan["rooms"] if x["name"] == name), name)

    swings = {}
    for c in plan.get("connections", []):
        if c["type"] == "DOOR" and c.get("swingsInto"):
            swings[frozenset(map(comp, c["rooms"]))] = comp(c["swingsInto"])
    swing_total = swing_ok = 0
    for link in truth["links"]:
        if len(link) < 4:
            continue
        a, b, _, into = link
        key = frozenset(("OUTSIDE" if x == "OUTSIDE" else found.get(x)) for x in (a, b))
        want = "OUTSIDE" if into == "OUTSIDE" else found.get(into)
        swing_total += 1
        swing_ok += swings.get(key) == want
    return {
        "rooms_present": present, "rooms_total": len(rooms), "types_ok": type_ok,
        "links_expected": len(expected), "links_found": hit, "links_extra": len(links - expected),
        "swings_ok": swing_ok, "swings_total": swing_total,
        "missing_links": sorted(" - ".join(sorted(map(str, l))) for l in expected - links),
        "extra_links": sorted(" - ".join(sorted(map(str, l))) for l in links - expected),
        "rooms": details,
    }


def make_overlay(geo, rendered: np.ndarray) -> np.ndarray:
    """Self-rendered comparison image: measured walls vs plan walls. No source pixels are
    reused, only the binary wall mask measured from them."""
    src = geo.walls.astype(bool)
    ren = rendered.astype(bool)
    img = np.full(src.shape + (3,), 255, np.uint8)
    img[src & ren] = (60, 60, 60)
    img[src & ~ren] = (40, 40, 220)  # measured only: red (BGR)
    img[~src & ren] = (220, 120, 30)  # plan only: blue
    return img
