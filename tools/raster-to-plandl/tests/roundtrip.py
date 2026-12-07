#!/usr/bin/env python3
"""Round-trip test that needs no third-party plans: render tests/fixtures/roundtrip-house.plandl
to SVG with the PlanDL compiler, rasterise it with ImageMagick, convert the raster back
and check the result against the source plan.

  python3 tests/roundtrip.py   (from tools/raster-to-plandl, with the venv's python)

ImageMagick's built-in SVG renderer draws no door arcs, so doors come back as openings or
are missed; the test checks walls, rooms, areas and the envelope, which it does draw.
"""
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(TOOL, "..", ".."))
sys.path.insert(0, TOOL)

from r2p.analyze import analyze  # noqa: E402
from r2p.emit import describe  # noqa: E402
from r2p.verify import verify  # noqa: E402


def main() -> int:
    # A fixed hand-written ten-room house (the three-bedroom house before it was itself converted by this tool),
    # so the test does not change when the docs examples do.
    src_plan = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "roundtrip-house.plandl")
    cli = ["node", os.path.join(REPO, "modules", "cli", "dist", "cli.js")]
    with tempfile.TemporaryDirectory() as tmp:
        svg, png, out = (os.path.join(tmp, n) for n in ("ref.svg", "ref.png", "ref.plandl"))
        subprocess.run(cli + ["compile", src_plan, "-o", svg], check=True, capture_output=True)
        subprocess.run(["magick", "-density", "72", svg, "-background", "white", "-flatten", png], check=True)
        truth = describe(open(src_plan).read())
        w, h = truth["grid"]["outerDimensions"]
        res = subprocess.run([sys.executable, os.path.join(TOOL, "raster-to-plandl"), "convert", png, "-o", out,
                              "--out-dir", tmp, "--width-mm", str(w), "--height-mm", str(h)], capture_output=True, text=True)
        print(res.stdout)
        report = json.load(open(os.path.join(tmp, "ref.report.json")))
    failures = []
    if report["check"]["errors"]:
        failures.append(f"check errors: {report['check']['errors']}")
    if max(abs(e) for e in report["envelope"]["error"]) > 0.005:
        failures.append(f"envelope error {report['envelope']['error']}")
    if report["walls"]["iou"] < 0.8:
        failures.append(f"wall IoU {report['walls']['iou']}")
    a = report["area_summary"]
    if a["labels"] < 10 or a["within_5pct"] < 10:
        failures.append(f"areas: {a}")
    for f in failures:
        print("FAIL:", f)
    print("roundtrip:", "ok" if not failures else "failed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
