#!/usr/bin/env python3
"""
Histology Lab — derivative builder (offline; run by an author, never at request time).

Reads scripts/histology/assets.json, takes each verified original (from --originals, or
downloads it), checks its SHA-1, applies the EXIF orientation and the asset's canonical crop,
and writes versioned WebP derivatives to the local, git-ignored media folder:

    .histology-media/<asset-id>/v<version>/icon.webp      ~160 px wide (lists, drawers)
    .histology-media/<asset-id>/v<version>/thumb.webp     ~480 px wide (cards)
    .histology-media/<asset-id>/v<version>/preview.webp   <= 1600 px long edge (first paint)
    .histology-media/<asset-id>/v<version>/full.webp      canonical frame at native size

The images are served from the public Supabase Storage bucket "histology" (object key
"<asset-id>/v<version>/<size>.webp"); upload them with scripts/histology/upload-media.ts. The
repository never contains the images, only their metadata.

It never upscales, sharpens, filters or colour-grades: pixels are only resized (Lanczos) and
re-encoded; an embedded ICC profile is kept. Asset ids are neutral (source ids / hashes), so a
file name never reveals a tissue.

Outputs:
    scripts/histology/derivatives.json   machine-readable manifest (source of truth; --only
                                         merges into it, so other assets need no local files)
    src/features/anatomy-lab/histology/content/derivatives.gen.ts   generated from it

Usage:
    python3 scripts/histology/build_derivatives.py [--originals DIR] [--only ID ...]
    python3 scripts/histology/build_derivatives.py --gen-only [--media-base URL]

The public base URL comes from --media-base, else SUPABASE_URL (environment or .env):
    <SUPABASE_URL>/storage/v1/object/public/histology
Requires Pillow with WebP support.
"""
import argparse
import hashlib
import io
import json
import os
import subprocess
import sys
import time
import urllib.request

from PIL import Image, ImageOps

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MANIFEST = os.path.join(ROOT, "scripts", "histology", "assets.json")
SETS_JSON = os.path.join(ROOT, "scripts", "histology", "derivatives.json")
MEDIA = os.path.join(ROOT, ".histology-media")
GEN = os.path.join(ROOT, "src", "features", "anatomy-lab", "histology", "content", "derivatives.gen.ts")
BUCKET = "histology"
UA = "MedleyHistologyLab/1.0 (derivative builder)"
SIZES = ("icon", "thumb", "preview", "full")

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


def media_base(arg: str | None) -> str:
    if arg:
        return arg.rstrip("/")
    url = os.environ.get("SUPABASE_URL")
    if not url:
        env = os.path.join(ROOT, ".env")
        if os.path.exists(env):
            for line in open(env):
                key, _, value = line.strip().partition("=")
                if key == "SUPABASE_URL":
                    url = value.strip().strip('"').strip("'")
    if not url:
        raise SystemExit("Set SUPABASE_URL (or pass --media-base) to build the public image URLs.")
    return f"{url.rstrip('/')}/storage/v1/object/public/{BUCKET}"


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


def key_prefix(asset: dict) -> str:
    return f"{asset['id']}/v{asset['version']}"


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
    prefix = key_prefix(asset)
    out_dir = os.path.join(MEDIA, prefix)

    files = {"full": save(img, os.path.join(out_dir, "full.webp"), QUALITY["full"], icc)}
    k = min(1.0, PREVIEW_LONG / max(fw, fh))
    preview_img = img if k >= 1 else img.resize((round(fw * k), round(fh * k)), Image.LANCZOS)
    files["preview"] = save(preview_img, os.path.join(out_dir, "preview.webp"), QUALITY["preview"], icc)
    kt = min(1.0, THUMB_W / fw)
    thumb_img = img.resize((round(fw * kt), round(fh * kt)), Image.LANCZOS)
    files["thumb"] = save(thumb_img, os.path.join(out_dir, "thumb.webp"), QUALITY["thumb"], icc)
    ki = min(1.0, ICON_W / fw)
    icon_img = img.resize((round(fw * ki), round(fh * ki)), Image.LANCZOS)
    files["icon"] = save(icon_img, os.path.join(out_dir, "icon.webp"), QUALITY["icon"], icc)
    return {
        "version": asset["version"],
        "frame": [fw, fh],
        "sha1": digest,
        **{s: {"path": f"{prefix}/{s}.webp", **files[s]} for s in SIZES},
    }


def describe_local(asset: dict) -> dict | None:
    """Metadata of derivatives already in the local media folder (bootstraps the manifest)."""
    prefix = key_prefix(asset)
    files = {}
    for s in SIZES:
        path = os.path.join(MEDIA, prefix, f"{s}.webp")
        if not os.path.exists(path):
            return None
        with Image.open(path) as im:
            files[s] = {"path": f"{prefix}/{s}.webp", "w": im.width, "h": im.height, "bytes": os.path.getsize(path)}
    return {"version": asset["version"], "frame": [files["full"]["w"], files["full"]["h"]], "sha1": asset["sha1"], **files}


def with_urls(entry: dict, base: str) -> dict:
    return {**entry, **{s: {**entry[s], "url": f"{base}/{entry[s]['path']}"} for s in SIZES}}


def write_outputs(sets: dict, base: str) -> None:
    sets = {k: with_urls(v, base) for k, v in sets.items()}
    with open(SETS_JSON, "w") as f:
        json.dump({"bucket": BUCKET, "mediaBase": base, "sets": sets}, f, indent=2)
        f.write("\n")
    lines = [
        "// GENERATED by scripts/histology/build_derivatives.py from scripts/histology/derivatives.json",
        "// — do not edit by hand. Images are served from the public Supabase Storage bucket",
        f'// "{BUCKET}" (upload with scripts/histology/upload-media.ts).',
        'import type { DerivativeSet } from "../schema";',
        "",
        f"export const HISTOLOGY_MEDIA_BASE = {json.dumps(base)};",
        "",
        "export const DERIVATIVES: Record<string, DerivativeSet> = " + json.dumps(sets, indent=2) + ";",
        "",
    ]
    with open(GEN, "w") as f:
        f.write("\n".join(lines))
    # Keep the outputs in the repository's formatting (best effort; JSON stays machine-readable).
    subprocess.run(["npx", "prettier", "--write", GEN, SETS_JSON], cwd=ROOT, check=False, capture_output=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--originals", help="directory with originals named <asset-id>.<ext>")
    ap.add_argument("--only", nargs="*", help="rebuild only these asset ids")
    ap.add_argument("--gen-only", action="store_true", help="rewrite the outputs (e.g. a new media base) without building")
    ap.add_argument("--media-base", help="public base URL of the histology bucket")
    args = ap.parse_args()
    base = media_base(args.media_base)
    with open(MANIFEST) as f:
        assets = json.load(f)["assets"]
    existing: dict = {}
    if os.path.exists(SETS_JSON):
        with open(SETS_JSON) as f:
            existing = json.load(f)["sets"]
    sets: dict = {}
    for a in assets:
        known = existing.get(a["id"])
        if known and known["version"] != a["version"]:
            known = None
        if args.gen_only or (args.only and a["id"] not in args.only):
            kept = known or describe_local(a)
            if kept:
                sets[a["id"]] = kept
            continue
        print(f"{a['id']} v{a['version']}")
        sets[a["id"]] = build(a, args.originals)
    sets = {a["id"]: sets[a["id"]] for a in assets if a["id"] in sets}
    write_outputs(sets, base)
    total = sum(s[k]["bytes"] for s in sets.values() for k in SIZES)
    print(f"wrote {len(sets)} derivative sets, {total / 1e6:.1f} MB, served from {base}")


if __name__ == "__main__":
    main()
