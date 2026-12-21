"""raster-to-plandl command line.

  python -m r2p convert PLAN.png -o plan.plandl.json [--semantics heuristic|claude|FILE.json]
                        [--out-dir DIR] [--truth truth.json] [--width-mm N] [--height-mm N]
  python -m r2p verify PLAN.png plan.plandl.json [--truth truth.json] [--out-dir DIR]
"""
from __future__ import annotations

import argparse
import json
import os
import sys

import cv2

from .analyze import ConversionError, analyze
from .emit import describe, furniture_items, gap_items, name_rooms, place, prefer_between, resolve_overlaps, run_plandl
from . import semantics as sem_mod
from .verify import verify


def _item_at(items, pointer: str):
    """The item a diagnostic's JSON Pointer is about: the one at that pointer or holding it."""
    return next((it for it in items if it.pointer and (pointer == it.pointer or pointer.startswith(it.pointer + "/"))), None)


def _fix_errors(geo, rooms, items, header, notes):
    """Drop items the compiler rejects (a fixture that does not fit its wall), one at a time."""
    for _ in range(len(items) + 1):
        src = place(geo, rooms, items, header, notes)
        res = run_plandl(["check", "--json"], src)
        data = json.loads(res.stdout)
        errors = [d for d in data.get("diagnostics", []) if d.get("severity") == "error"]
        if not errors:
            return src
        bad = None
        for d in errors:
            pointer = (d.get("location") or {}).get("pointer")
            if pointer:
                bad = _item_at(items, pointer)
                if bad:
                    notes.append(f"dropped {bad.pointer} {json.dumps(bad.entry(), separators=(',', ':'))}: {d['code']}")
                    break
        if bad is None:
            return src
        items.remove(bad)
    return place(geo, rooms, items, header, notes)


def _stem(path: str) -> str:
    """plan.plandl.json -> plan"""
    name = os.path.basename(path)
    for ext in (".plandl.json", ".json"):
        if name.endswith(ext):
            return name[: -len(ext)]
    return os.path.splitext(name)[0]


def convert(args) -> int:
    out_dir = args.out_dir or os.path.dirname(os.path.abspath(args.output)) or "."
    os.makedirs(out_dir, exist_ok=True)
    stem = _stem(args.output)
    try:
        geo = analyze(args.image, args.width_mm, args.height_mm, snap=args.snap)
    except ConversionError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    annotated = os.path.join(out_dir, f"{stem}.rooms.png")
    sem_mod.annotate(geo, annotated)
    if args.write_template:
        with open(args.write_template, "w") as f:
            json.dump(sem_mod.template(geo), f, indent=2)
        print(f"wrote {args.write_template}; annotated rooms in {annotated}")
    if args.semantics == "heuristic":
        sem = sem_mod.heuristic(geo)
    elif args.semantics == "claude":
        sem = sem_mod.llm_claude(geo, args.image, annotated, model=args.model)
        with open(os.path.join(out_dir, f"{stem}.semantics.json"), "w") as f:
            json.dump(sem, f, indent=2)
    else:
        with open(args.semantics) as f:
            sem = json.load(f)
        sem.setdefault("source", os.path.basename(args.semantics))
    types, names, fixtures, notes = sem_mod.apply(geo, sem)
    rooms = name_rooms(geo, types, names)
    items, n1 = gap_items(geo, rooms)
    fitems, n2 = furniture_items(geo, rooms, fixtures)
    notes += geo.notes + n1 + n2
    header = [
        f"Converted from {os.path.basename(args.image)} by raster-to-plandl.",
        f"Scale {geo.sx:.5f} x {geo.sy:.5f} px/mm ({geo.dims_source}); semantics: {sem.get('source', '?')}.",
    ]
    all_items = items + fitems
    place(geo, rooms, all_items, header, notes)  # clip to wall pieces first
    all_items[:] = resolve_overlaps(geo, rooms, all_items, notes)
    src = _fix_errors(geo, rooms, all_items, header, notes)
    if not args.no_between:
        try:
            src = prefer_between(geo, rooms, all_items, header)
        except Exception as exc:  # keep every door on its room's wall if the oracle fails
            notes.append(f"\"between\" rewrite skipped: {exc}")
    with open(args.output, "w") as f:
        f.write(src)
    truth = None
    if args.truth:
        with open(args.truth) as f:
            truth = json.load(f)
    report, overlay = verify(src, geo, truth)
    report["notes"] = notes
    report["semantics"] = {"source": sem.get("source"), "cost_usd": sem.get("cost_usd")}
    report["geometry"] = {
        "outer_mm": geo.outer, "inner_mm": geo.inner, "bearing_mm": geo.bearing,
        "grid_x": geo.gx, "grid_y": geo.gy, "rooms": len(geo.rooms),
        "doors": sum(g.kind in ("door", "entrance") for g in geo.gaps),
        "openings": sum(g.kind == "opening" for g in geo.gaps), "windows": sum(g.kind == "window" for g in geo.gaps),
    }
    with open(os.path.join(out_dir, f"{stem}.report.json"), "w") as f:
        json.dump(report, f, indent=2, default=float)
    if overlay is not None:
        cv2.imwrite(os.path.join(out_dir, f"{stem}.overlay.png"), overlay)
    _summary(report)
    return 0 if report.get("ok") else 1


def _summary(report: dict) -> None:
    c = report["check"]
    print(f"check: {len(c['errors'])} errors, {len(c['warnings'])} warnings")
    for w in c["errors"] + c["warnings"]:
        print(f"  {w}")
    if not report.get("ok"):
        return
    e = report["envelope"]
    print(f"envelope: plan {e['plan_mm']} vs label {e['label_mm']} (error {e['error'][0]:+.2%}, {e['error'][1]:+.2%})")
    w = report["walls"]
    print(f"walls: IoU {w['iou']:.3f}  precision {w['precision']:.3f}  recall {w['recall']:.3f}")
    a = report["area_summary"]
    print(f"areas: {a['within_5pct']}/{a['labels']} labels within 5%, mean |error| {a['mean_abs_error']}")
    for x in report["areas"]:
        err = "-" if x["error"] is None else f"{x['error']:+.1%}"
        print(f"  {x['label']:>6} -> {x['room']} {x.get('type') or ''} {x['area']} sqm ({err})")
    t = report.get("truth")
    if t:
        print(f"truth: rooms {t['rooms_present']}/{t['rooms_total']}, types {t['types_ok']}/{t['rooms_total']}, "
              f"links {t['links_found']}/{t['links_expected']} (+{t['links_extra']} extra), "
              f"door swings {t['swings_ok']}/{t['swings_total']}")
        for m in t["missing_links"]:
            print(f"  missing link: {m}")
        for m in t["extra_links"]:
            print(f"  extra link: {m}")


def verify_cmd(args) -> int:
    geo = analyze(args.image, args.width_mm, args.height_mm)
    with open(args.plan) as f:
        src = f.read()
    truth = None
    if args.truth:
        with open(args.truth) as f:
            truth = json.load(f)
    report, overlay = verify(src, geo, truth)
    stem = _stem(args.plan)
    out_dir = args.out_dir or os.path.dirname(os.path.abspath(args.plan))
    with open(os.path.join(out_dir, f"{stem}.report.json"), "w") as f:
        json.dump(report, f, indent=2, default=float)
    if overlay is not None:
        cv2.imwrite(os.path.join(out_dir, f"{stem}.overlay.png"), overlay)
    _summary(report)
    return 0 if report.get("ok") else 1


def main(argv=None) -> int:
    p = argparse.ArgumentParser(prog="r2p", description="Convert a raster floor plan to PlanDL.")
    sub = p.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("convert")
    c.add_argument("image")
    c.add_argument("-o", "--output", required=True)
    c.add_argument("--semantics", default="heuristic", help="heuristic, claude, or a JSON file")
    c.add_argument("--model", default=None, help="model for --semantics claude")
    c.add_argument("--out-dir", default=None)
    c.add_argument("--truth", default=None)
    c.add_argument("--width-mm", type=float, default=None)
    c.add_argument("--height-mm", type=float, default=None)
    c.add_argument("--snap", type=float, default=25.0)
    c.add_argument("--write-template", default=None)
    c.add_argument("--no-between", action="store_true", help="keep every door and opening on its room's wall instead of \"between\" two spaces")
    c.set_defaults(fn=convert)
    v = sub.add_parser("verify")
    v.add_argument("image")
    v.add_argument("plan")
    v.add_argument("--truth", default=None)
    v.add_argument("--out-dir", default=None)
    v.add_argument("--width-mm", type=float, default=None)
    v.add_argument("--height-mm", type=float, default=None)
    v.set_defaults(fn=verify_cmd)
    args = p.parse_args(argv)
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
