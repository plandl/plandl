"""Semantic stage: room types, names and fixtures.

Geometry is measured by computer vision; this stage only says what things are. It has
three interchangeable sources, all producing the same JSON:

  heuristic  no model. Types from area and shape only; no fixtures.
  file       a JSON file written by a person or by an agent that looked at the plan
             (`--semantics file.json`; `--write-template` writes one to fill in).
  claude     the Claude Code CLI (`claude -p`) looks at the plan and an annotated copy
             with the detected rooms numbered, and answers in JSON.

JSON shape (pixel boxes are in the ORIGINAL image):
  {"rooms": {"R0": {"type": "bedroom", "name": "Bedroom"}, ...},
   "fixtures": [{"room": "R0", "type": "bed", "box": [x0, y0, x1, y1], "wall": "top"}, ...]}

Types and walls are PlanDL's lowercase words.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess

import cv2
import numpy as np

from .analyze import Geometry

ROOM_TYPES = ["living", "kitchen", "dining", "bedroom", "bathroom", "wc", "circulation", "storage", "utility", "office"]
FIXTURE_TYPES = ["bed", "wardrobe", "sink", "oven", "fridge", "dishwasher", "washer", "toilet", "bidet", "shower",
                 "bathtub", "sofa", "table", "desk", "cabinet", "island"]
SIDES = ("top", "bottom", "right", "left")


def room_areas(geo: Geometry) -> dict[int, float]:
    """Approximate net area per room in sqm (grid cells minus half walls)."""
    out = {}
    for r in geo.rooms:
        a = 0.0
        for i, j in r.cells:
            w = geo.gx[i + 1] - geo.gx[i]
            h = geo.gy[j + 1] - geo.gy[j]
            a += w * h
        out[r.id] = a / 1e6
    return out


def heuristic(geo: Geometry) -> dict:
    """Types from size and shape only. Deliberately conservative: an untyped room gets only
    geometric checks, which is better than a wrong type."""
    areas = room_areas(geo)
    rooms = {}
    biggest = max(areas, key=areas.get) if areas else None
    for r in geo.rooms:
        width = (max(geo.gx[i + 1] for i, _ in r.cells) - min(geo.gx[i] for i, _ in r.cells))
        depth = (max(geo.gy[j + 1] for _, j in r.cells) - min(geo.gy[j] for _, j in r.cells))
        doors = sum(1 for g in geo.gaps if r.id in g.rooms and g.kind in ("door", "opening", "entrance"))
        t = None
        if r.id == biggest and areas[r.id] >= 14:
            t = "living"
        elif min(width, depth) < 1700 and doors >= 3:
            t = "circulation"
        rooms[f"R{r.id}"] = {"type": t}
    return {"rooms": rooms, "fixtures": [], "source": "heuristic"}


def template(geo: Geometry) -> dict:
    rooms = {}
    for r in geo.rooms:
        rooms[f"R{r.id}"] = {"type": None, "name": None, "label": r.label.text if r.label else None}
    return {"rooms": rooms, "fixtures": [], "source": "template"}


def annotate(geo: Geometry, path: str) -> None:
    """Write the plan with each detected room tinted and numbered, for a model or a person."""
    img = cv2.cvtColor(geo.gray, cv2.COLOR_GRAY2BGR)
    over = img.copy()
    palette = [(255, 179, 186), (186, 255, 201), (186, 225, 255), (255, 223, 186), (220, 190, 255), (255, 255, 186),
               (190, 255, 255), (255, 200, 240), (200, 230, 170), (230, 210, 180)]
    for (i, j), rid in np.ndenumerate(geo.cells):
        if rid < 0:
            continue
        x0, x1 = geo.x_px(geo.gx[i]), geo.x_px(geo.gx[i + 1])
        y0, y1 = geo.y_px(geo.gy[j + 1]), geo.y_px(geo.gy[j])
        cv2.rectangle(over, (int(x0), int(y0)), (int(x1), int(y1)), palette[rid % len(palette)], -1)
    img = cv2.addWeighted(img, 0.6, over, 0.4, 0)
    for r in geo.rooms:
        # put the tag in the room's largest rectangle, off the area label
        i0, i1, j0, j1 = r.rects[0]
        x = geo.x_px(geo.gx[i0]) + 6
        y = geo.y_px(geo.gy[j1]) + 22
        cv2.putText(img, f"R{r.id}", (int(x), int(y)), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (255, 255, 255), 4)
        cv2.putText(img, f"R{r.id}", (int(x), int(y)), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (180, 0, 0), 2)
    cv2.imwrite(path, img)


PROMPT = """You are labelling a residential floor plan for a converter that has already measured
the walls, rooms, doors and windows. Do not measure anything else; only say what things are.

Read two images with the Read tool:
1. {image} - the original plan ({w}x{h} pixels).
2. {annotated} - the same plan with each detected room tinted and tagged R0, R1, ...

Rooms detected: {rooms}

Answer with ONE JSON object and nothing else:
{{"rooms": {{"R0": {{"type": TYPE, "name": "ShortName"}}, ...}},
  "fixtures": [{{"room": "R0", "type": FIXTURE, "box": [x0, y0, x1, y1], "wall": SIDE}}, ...]}}

TYPE is one of {types} or null. Rules:
- a bed -> "bedroom"; a bathtub or shower -> "bathroom"; a toilet without tub or shower -> "wc".
- the main day room is "living", also when the kitchen is open to it (open-plan kitchen-living).
  A separate, enclosed room with the hob, sink and fridge is "kitchen".
- halls, corridors, vestibules -> "circulation"; a small room holding only wardrobes or shelves
  -> "storage"; laundry, boiler or technical room -> "utility". If you cannot tell, use null.
Names are short CamelCase words such as Living, Kitchen, Bedroom, Bathroom, Hall, Storage.
Never put a compass direction (North, West, ...) in a name: the plan may be rotated. Rooms
that share a name are numbered for you (Bedroom1, Bedroom2).

Fixtures: list every drawn fixture and piece of furniture. FIXTURE is one of {fixtures}.
A cooktop or cooker is "oven", a fridge (often a snowflake symbol) is "fridge", a plain kitchen
counter run is "cabinet", a washing machine is "washer". A bowl like a toilet's beside one, with a tap and
no cistern, is "bidet". Text such as a shower label marks a "shower".
box is the item's bounding box in pixels of image 1 (x right, y down), as tight as you can.
wall is the room side the item's back stands against, as drawn in image 1: "top", "bottom", "left",
"right", or null for free-standing items such as dining tables.
"""


def llm_claude(geo: Geometry, image: str, annotated: str, model: str | None = None, timeout: int = 600) -> dict:
    exe = shutil.which("claude")
    if exe is None:
        raise RuntimeError("the claude CLI is not on PATH")
    W, H = geo.image_size
    rooms = ", ".join(f"R{r.id}" + (f" (label {r.label.text} sqm)" if r.label else "") for r in geo.rooms)
    prompt = PROMPT.format(image=os.path.abspath(image), annotated=os.path.abspath(annotated), w=W, h=H, rooms=rooms,
                           types=", ".join(f'"{t}"' for t in ROOM_TYPES), fixtures=", ".join(f'"{t}"' for t in FIXTURE_TYPES))
    cmd = [exe, "-p", prompt, "--output-format", "json", "--allowedTools", "Read"]
    if model:
        cmd += ["--model", model]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, check=False, stdin=subprocess.DEVNULL)
    if res.returncode != 0:
        raise RuntimeError(f"claude -p failed ({res.returncode}): {res.stderr.strip()[:300]} {res.stdout.strip()[:500]}")
    envelope = json.loads(res.stdout)
    text = envelope.get("result", "")
    m = re.search(r"\{.*\}", text, re.S)
    if not m:
        raise RuntimeError(f"no JSON in model answer: {text[:300]}")
    data = json.loads(m.group(0))
    data["source"] = f"claude -p ({model or 'default model'})"
    data["cost_usd"] = envelope.get("total_cost_usd")
    return data


def _refine_box(geo: Geometry, box: list) -> tuple:
    """Tighten a model's pixel box to the ink inside it (models box loosely)."""
    x0, y0, x1, y1 = [int(round(v)) for v in box]
    W, H = geo.image_size
    pad_x, pad_y = max(2, int(0.08 * (x1 - x0))), max(2, int(0.08 * (y1 - y0)))
    ex0, ey0 = max(0, x0 - pad_x), max(0, y0 - pad_y)
    ex1, ey1 = min(W, x1 + pad_x), min(H, y1 + pad_y)
    thin = geo.ink & ~cv2.dilate(geo.walls, np.ones((5, 5), np.uint8))
    sub = thin[ey0:ey1, ex0:ex1]
    ys, xs = np.nonzero(sub)
    if len(xs) < 10:
        return (x0, y0, x1, y1)
    # trim sparse fringes: keep rows/cols holding the bulk of the ink
    return (ex0 + int(np.percentile(xs, 1)), ey0 + int(np.percentile(ys, 1)),
            ex0 + int(np.percentile(xs, 99)) + 1, ey0 + int(np.percentile(ys, 99)) + 1)


def apply(geo: Geometry, sem: dict) -> tuple[dict, dict, list, list]:
    """Semantic JSON -> (types by room id, names by room id, fixtures with mm boxes, notes)."""
    types, names, fixtures, notes = {}, {}, [], []
    for key, v in (sem.get("rooms") or {}).items():
        m = re.fullmatch(r"R?(\d+)", str(key))
        if not m or not isinstance(v, dict):
            continue
        rid = int(m.group(1))
        t = v.get("type")
        if t and str(t).lower() in ROOM_TYPES:
            types[rid] = str(t).lower()
        elif t:
            notes.append(f"R{rid}: unknown type {t}")
        if v.get("name"):
            names[rid] = str(v["name"])
    for f in sem.get("fixtures") or []:
        t = str(f.get("type", "")).lower()
        if t not in FIXTURE_TYPES:
            notes.append(f"unknown fixture type {t}")
            continue
        box = f.get("box")
        if not box or len(box) != 4:
            continue
        bx0, by0, bx1, by1 = _refine_box(geo, box)
        mm = (geo.x_mm(bx0 - 0.5), geo.x_mm(bx1 - 0.5), geo.y_mm(by1 - 0.5), geo.y_mm(by0 - 0.5))
        cx, cy = (mm[0] + mm[1]) / 2, (mm[2] + mm[3]) / 2
        i = int(np.searchsorted(geo.gx, cx) - 1)
        j = int(np.searchsorted(geo.gy, cy) - 1)
        rid = None
        if 0 <= i < geo.cells.shape[0] and 0 <= j < geo.cells.shape[1] and geo.cells[i, j] >= 0:
            rid = int(geo.cells[i, j])
        if rid is None:
            notes.append(f"{t} box {box} is outside the building")
            continue
        claimed = f.get("room")
        if claimed is not None and str(claimed).lstrip("R") != str(rid):
            notes.append(f"{t}: model said {claimed}, box centre is in R{rid}; using R{rid}")
        wall = str(f.get("wall") or "").lower()
        # Some models answer with compass words; north is the top of the image.
        wall = {"north": "top", "south": "bottom", "west": "left", "east": "right"}.get(wall, wall)
        fixtures.append({"type": t, "room": rid, "box_mm": mm, "wall": wall if wall in SIDES else None,
                         "source": sem.get("source", "")})
    return types, names, fixtures, notes
