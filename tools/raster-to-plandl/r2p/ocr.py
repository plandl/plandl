"""Number labels: overall dimensions (e.g. 11875) and room areas (e.g. 15,5).

Tesseract misses small labels when it reads a whole plan, so we find glyph-sized blobs
ourselves, group them into words, and read each word on its own (psm 7) with a digit
whitelist. The same pass runs on the image rotated by 90 degrees for vertical dimension
labels.
"""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import tempfile
from dataclasses import dataclass

import cv2
import numpy as np

AREA_RE = re.compile(r"^(\d{1,3})[.,](\d{1,2})$")
DIM_RE = re.compile(r"^\d{4,6}$")


@dataclass
class Label:
    text: str
    value: float
    kind: str  # "area" or "dim"
    x0: int
    y0: int
    x1: int
    y1: int
    vertical: bool = False

    @property
    def cx(self) -> float:
        return (self.x0 + self.x1) / 2

    @property
    def cy(self) -> float:
        return (self.y0 + self.y1) / 2


def tesseract_available() -> bool:
    return shutil.which("tesseract") is not None


def _read(crop: np.ndarray, text_height: int | None = None) -> str:
    """Read one word. Tesseract is sensitive to glyph size, so the word is read at three
    normalised heights and the most common answer wins. The heights are small: scaled up past
    about 40 px, the 5 of plandl's drawings reads as 9 (5.77 as 9.77, 56.23 as 96.23)."""
    if text_height:
        votes: dict[str, int] = {}
        for target in (24, 30, 36):
            t = _read_once(crop, target / max(1, text_height))
            if t:
                votes[t] = votes.get(t, 0) + 1 + (0.5 if AREA_RE.match(t) or DIM_RE.match(t) else 0)
        return max(votes, key=votes.get) if votes else ""
    return _read_once(crop, 2.0)


def _read_once(crop: np.ndarray, factor: float) -> str:
    crop = cv2.copyMakeBorder(crop, 12, 12, 12, 12, cv2.BORDER_CONSTANT, value=255)
    crop = cv2.resize(crop, None, fx=factor, fy=factor, interpolation=cv2.INTER_CUBIC)
    fd, path = tempfile.mkstemp(suffix=".png")
    os.close(fd)
    try:
        cv2.imwrite(path, crop)
        out = subprocess.run(
            ["tesseract", path, "-", "--psm", "7", "-c", "tessedit_char_whitelist=0123456789.,"],
            capture_output=True,
            text=True,
            check=False,
        ).stdout
    finally:
        os.unlink(path)
    return out.strip().replace(" ", "")


def _words(gray: np.ndarray, walls: np.ndarray) -> list[tuple[int, int, int, int, bool]]:
    """Group glyph blobs into word boxes. Returns (x0, y0, x1, y1, has_point)."""
    ink = (gray < 128).astype(np.uint8)
    rest = ink & ~cv2.dilate(walls, np.ones((3, 3), np.uint8))
    n, _, st, _ = cv2.connectedComponentsWithStats(rest, connectivity=8)
    h_img = gray.shape[0]
    lo, hi = max(7, h_img // 100), max(30, h_img // 10)
    glyphs = [tuple(st[i]) for i in range(1, n) if lo <= st[i, 3] <= hi and 2 <= st[i, 2] <= hi and st[i, 4] >= 12]
    points = [tuple(st[i]) for i in range(1, n) if st[i, 3] < lo and st[i, 2] < lo and st[i, 4] >= 3]
    glyphs.sort(key=lambda g: g[0])
    groups: list[dict] = []
    for x, y, w, h, _ in glyphs:
        for gr in groups:
            gx0, gy0, gx1, gy1 = gr["box"]
            gh = gy1 - gy0
            overlap = min(y + h, gy1) - max(y, gy0)
            if 0 <= x - gx1 < 0.9 * max(h, gh) and overlap > 0.6 * min(h, gh) and abs(h - gh) < 0.35 * max(h, gh) + 3:
                gr["box"] = [gx0, min(gy0, y), max(gx1, x + w), max(gy1, y + h)]
                gr["n"] += 1
                break
        else:
            groups.append({"box": [x, y, x + w, y + h], "n": 1})
    words = []
    for gr in groups:
        x0, y0, x1, y1 = gr["box"]
        has_point = any(x0 < px and px + pw < x1 and y0 + 0.5 * (y1 - y0) < py + ph <= y1 + 4 for px, py, pw, ph, _ in points)
        words.append((x0, y0, x1, y1, has_point))
    return words


def _labels_in(gray: np.ndarray, walls: np.ndarray, vertical: bool) -> list[Label]:
    out = []
    for x0, y0, x1, y1, has_point in _words(gray, walls):
        h, w = gray.shape
        crop = gray[max(0, y0 - 4) : min(h, y1 + 4), max(0, x0 - 4) : min(w, x1 + 4)]
        text = _read(crop, y1 - y0)
        if not text:
            continue
        m = AREA_RE.match(text)
        if not m and has_point and re.fullmatch(r"\d{2,4}", text):
            # Tesseract sometimes drops a decimal point it can see; we saw the dot blob.
            text = text[:-1] + "," + text[-1]
            m = AREA_RE.match(text)
        if m:
            out.append(Label(text, float(f"{m.group(1)}.{m.group(2)}"), "area", x0, y0, x1, y1, vertical))
        elif DIM_RE.match(text):
            out.append(Label(text, float(text), "dim", x0, y0, x1, y1, vertical))
    return out


def find_labels(gray: np.ndarray, walls: np.ndarray) -> list[Label]:
    labels = _labels_in(gray, walls, vertical=False)
    h, w = gray.shape
    # Vertical text reads bottom-to-top on plans: rotate clockwise to make it horizontal.
    rot = cv2.rotate(gray, cv2.ROTATE_90_CLOCKWISE)
    rot_walls = cv2.rotate(walls, cv2.ROTATE_90_CLOCKWISE)
    for lab in _labels_in(rot, rot_walls, vertical=True):
        if lab.kind != "dim":
            continue
        # Map the rotated box back: rotated (xr, yr) came from original (x = yr, y = h - 1 - xr).
        x0, x1 = lab.y0, lab.y1
        y0, y1 = h - 1 - lab.x1, h - 1 - lab.x0
        labels.append(Label(lab.text, lab.value, "dim", x0, y0, x1, y1, True))
    return labels
