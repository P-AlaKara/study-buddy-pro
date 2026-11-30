#!/usr/bin/env python3
"""
Histology Lab — derivative builder (offline; run by an author, never at request time).

Reads scripts/histology/assets.json, takes each verified original (from --originals, or
downloads it), checks its SHA-1, applies the EXIF orientation and the asset's canonical crop,
and writes versioned WebP derivatives:

    public/histology/<asset-id>/v<version>/icon.webp      ~160 px wide (lists, drawers)
    public/histology/<asset-id>/v<version>/thumb.webp     ~480 px wide (cards)
    public/histology/<asset-id>/v<version>/preview.webp   <= 1600 px long edge (first paint)
    public/histology/<asset-id>/v<version>/full.webp      canonical frame at native size

It never upscales, sharpens, filters or colour-grades: pixels are only resized (Lanczos) and
re-encoded; an embedded ICC profile is kept. Asset ids are neutral (source ids / hashes), so a
file name never reveals a tissue. Finally it writes
src/features/anatomy-lab/histology/content/derivatives.gen.ts.

Usage:
    python3 scripts/histology/build_derivatives.py [--originals DIR] [--only ID ...]
Requires Pillow with WebP support.
"""
import argparse
import hashlib
import io
import json
import os
import sys
import time
import urllib.request

from PIL import Image, ImageOps

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MANIFEST = os.path.join(ROOT, "scripts", "histology", "assets.json")
PUBLIC = os.path.join(ROOT, "public", "histology")
GEN = os.path.join(ROOT, "src", "features", "anatomy-lab", "histology", "content", "derivatives.gen.ts")
UA = "MedleyHistologyLab/1.0 (derivative builder)"

ICON_W = 160
THUMB_W = 480
PREVIEW_LONG = 1600
QUALITY = {"icon": 76, "thumb": 80, "preview": 84, "full": 90}


def sha1(data: bytes) -> str:
    return hashlib.sha1(data).hexdigest()


def fetch(url: str) -> bytes:
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=180) as r:
                return r.read()
        except urllib.error.HTTPError as e:  # type: ignore[attr-defined]
            if e.code != 429 or attempt == 3:
                raise
            wait = int(e.headers.get("Retry-After") or 60)
            print(f"  rate limited, waiting {wait}s", file=sys.stderr)
            time.sleep(wait)
    raise RuntimeError("unreachable")


def original_bytes(asset: dict, originals: str | None) -> bytes:
    if originals:
        for name in os.listdir(originals):
            if os.path.splitext(name)[0] == asset["id"]:
                with open(os.path.join(originals, name), "rb") as f:
                    return f.read()
    print(f"  downloading {asset['originalUrl']}")
    return fetch(asset["originalUrl"])


def save(img: Image.Image, path: str, quality: int, icc: bytes | None) -> dict:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    kw = {"quality": quality, "method": 6}
    if icc:
        kw["icc_profile"] = icc
    img.save(path, "WEBP", **kw)
    return {"w": img.width, "h": img.height, "bytes": os.path.getsize(path)}


def build(asset: dict, originals: str | None) -> dict:
    data = original_bytes(asset, originals)
    digest = sha1(data)
    if digest != asset["sha1"]:
        raise SystemExit(f"{asset['id']}: SHA-1 {digest} does not match the manifest {asset['sha1']}")
    img = Image.open(io.BytesIO(data))
    icc = img.info.get("icc_profile")
    img = ImageOps.exif_transpose(img).convert("RGB")
    ow, oh = img.size
    if [ow, oh] != asset["originalSize"]:
        raise SystemExit(f"{asset['id']}: original is {ow}x{oh}, manifest says {asset['originalSize']}")
    crop = asset.get("crop")
    if crop:
        img = img.crop((crop["x"], crop["y"], crop["x"] + crop["w"], crop["y"] + crop["h"]))
    fw, fh = img.size
    out_dir = os.path.join(PUBLIC, asset["id"], f"v{asset['version']}")
    rel = f"/histology/{asset['id']}/v{asset['version']}"

    full = save(img, os.path.join(out_dir, "full.webp"), QUALITY["full"], icc)
    k = min(1.0, PREVIEW_LONG / max(fw, fh))
    preview_img = img if k >= 1 else img.resize((round(fw * k), round(fh * k)), Image.LANCZOS)
    preview = save(preview_img, os.path.join(out_dir, "preview.webp"), QUALITY["preview"], icc)
    kt = min(1.0, THUMB_W / fw)
    thumb_img = img.resize((round(fw * kt), round(fh * kt)), Image.LANCZOS)
    thumb = save(thumb_img, os.path.join(out_dir, "thumb.webp"), QUALITY["thumb"], icc)
    ki = min(1.0, ICON_W / fw)
    icon_img = img.resize((round(fw * ki), round(fh * ki)), Image.LANCZOS)
    icon = save(icon_img, os.path.join(out_dir, "icon.webp"), QUALITY["icon"], icc)
    return {
        "version": asset["version"],
        "frame": [fw, fh],
        "sha1": digest,
        "icon": {"path": f"{rel}/icon.webp", **icon},
        "thumb": {"path": f"{rel}/thumb.webp", **thumb},
        "preview": {"path": f"{rel}/preview.webp", **preview},
        "full": {"path": f"{rel}/full.webp", **full},
    }


def describe_existing(asset: dict) -> dict | None:
    """Metadata of derivatives already on disk (used with --only, so the generated TS file never
    has to be parsed back — it may have been reformatted)."""
    rel = f"/histology/{asset['id']}/v{asset['version']}"
    files = {}
    for k in ("icon", "thumb", "preview", "full"):
        path = os.path.join(ROOT, "public", rel.lstrip("/"), f"{k}.webp")
        if not os.path.exists(path):
            return None
        with Image.open(path) as im:
            files[k] = {"path": f"{rel}/{k}.webp", "w": im.width, "h": im.height, "bytes": os.path.getsize(path)}
    return {
        "version": asset["version"],
        "frame": [files["full"]["w"], files["full"]["h"]],
        "sha1": asset["sha1"],
        **files,
    }


def write_gen(sets: dict) -> None:
    lines = [
        "// GENERATED by scripts/histology/build_derivatives.py — do not edit by hand.",
        'import type { DerivativeSet } from "../schema";',
        "",
        "export const DERIVATIVES: Record<string, DerivativeSet> = " + json.dumps(sets, indent=2) + ";",
        "",
    ]
    with open(GEN, "w") as f:
        f.write("\n".join(lines))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--originals", help="directory with originals named <asset-id>.<ext>")
    ap.add_argument("--only", nargs="*", help="rebuild only these asset ids")
    args = ap.parse_args()
    with open(MANIFEST) as f:
        assets = json.load(f)["assets"]
    sets: dict = {}
    for a in assets:
        if args.only and a["id"] not in args.only:
            kept = describe_existing(a)
            if kept:
                sets[a["id"]] = kept
            continue
        print(f"{a['id']} v{a['version']}")
        sets[a["id"]] = build(a, args.originals)
    sets = {a["id"]: sets[a["id"]] for a in assets if a["id"] in sets}
    write_gen(sets)
    total = sum(s[k]["bytes"] for s in sets.values() for k in ("icon", "thumb", "preview", "full"))
    print(f"wrote {len(sets)} derivative sets, {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
