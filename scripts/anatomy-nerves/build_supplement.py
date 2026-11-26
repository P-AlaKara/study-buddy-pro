"""Warp extracted Z-Anatomy nerves onto the BodyParts3D model and write Medley's supplement packs.

Usage: python3 -I build_supplement.py <za-out-dir> <registration-dir> <atlas.json> <out-dir>
"""
import gzip, json, os, re, sys
import numpy as np

za_dir, reg_dir, atlas_path, out_dir = sys.argv[1:5]
meta = json.load(open(os.path.join(za_dir, "nerves-lod.json")))
blob = open(os.path.join(za_dir, "nerves-lod.bin"), "rb").read()
reg = np.load(os.path.join(reg_dir, "registration.npz"))
reg_info = json.load(open(os.path.join(reg_dir, "registration.json")))
atlas = json.load(open(atlas_path))
M, S_pts, S_disp = reg["M"], reg["pts"], reg["disp"]
SIGMA, PRIOR = reg_info["sigma"], reg_info["prior"]

REFERENCE_ONLY = {"Femur.r", "Femur.l", "Humerus.r", "Humerus.l", "Hip bone.r", "Hip bone.l", "Radius.r",
                  "Radius.l", "Ulna.r", "Ulna.l", "Clavicle.r", "Clavicle.l", "Calcaneus.r", "Calcaneus.l",
                  "Patella.r", "Mandible", "Sacrum", "Femoral artery.r", "Femoral artery.l"}
CRANIAL = re.compile(r"\(CN [IVX]+\)|olfactory|trigeminal|abducens|facial nerve|vestibul|cochlear|glossopharyngeal|"
                     r"vagus|accessory nerve|hypoglossal|maxillary nerve|mandibular nerve|lingual nerve|alveolar|"
                     r"mental nerve|buccal nerve|mylohyoid", re.I)
ROMAN = re.compile(r"\((I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)\)$")

def to_model_axes(v):
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], axis=1)
def warp(v):
    g = np.hstack([v, np.ones((len(v), 1))]) @ M
    out = np.empty_like(g)
    for s in range(0, len(g), 2000):
        q = g[s : s + 2000]
        w = np.exp(-((q[:, None, :] - S_pts[None, :, :]) ** 2).sum(-1) / (2 * SIGMA**2))
        out[s : s + 2000] = q + (w @ S_disp) / (w.sum(1, keepdims=True) + PRIOR)
    return out
def normals(v, t):
    n = np.zeros_like(v)
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for k in range(3):
        np.add.at(n, t[:, k], fn)
    ln = np.linalg.norm(n, axis=1, keepdims=True)
    ln[ln == 0] = 1
    return n / ln
def slug(s):
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s.lower())).strip("-")

def clean_base(name):
    b = re.sub(r"\.(r|l)$", "", name).strip()
    if b.startswith("(") and b.endswith(")"):
        b = b[1:-1]
    b = ROMAN.sub(lambda m: f"(CN {m.group(1)})", b)
    return b

items = []
for e in meta:
    if "verts" not in e or e["name"] in REFERENCE_ONLY:
        continue
    v = np.frombuffer(blob, "<f4", e["verts"] * 3, e["offset"]).reshape(-1, 3).astype(np.float64)
    t = np.frombuffer(blob, "<u4", e["tris"] * 3, e["offset"] + e["verts"] * 12).reshape(-1, 3).copy()
    v = warp(to_model_axes(v))
    base = clean_base(e["name"])
    m = re.search(r"\.(r|l)$", e["name"])
    cx = float(v[:, 0].mean())
    side = {"r": "right", "l": "left"}[m.group(1)] if m else ("right" if cx < -0.02 else "left" if cx > 0.02 else None)
    items.append({"src": e["name"], "base": base, "side": side, "v": v, "t": t})

# Positional sanity: +X is the subject's left, so right-sided meshes must sit at x < 0.
bad = [i["src"] for i in items if i["side"] and abs(i["v"][:, 0].mean()) > 0.02 and
       (i["v"][:, 0].mean() < 0) != (i["side"] == "right")]
print("side/position disagreements:", bad)

def zone(i):
    v = i["v"]; cx, cy = float(v[:, 0].mean()), float(v[:, 1].mean()); ax = abs(cx)
    s = "r" if cx < 0 else "l"
    if CRANIAL.search(i["base"]) or cy > 1.45:
        return "head-neck"
    if "brachial plexus" in i["base"].lower() or (ax > 0.12 and 0.75 < cy < 1.47):
        return f"upper-limb-{s}"
    if cy < 0.92 and ax > 0.03:
        return f"lower-limb-{s}"
    return "trunk"

bp_names = {c["name"].lower() for c in atlas["concepts"]}
packs = {}
for i in items:
    packs.setdefault(zone(i), []).append(i)
os.makedirs(out_dir, exist_ok=True)
parts, concepts, chunks, sides_of = [], [], [], {}
triangles = 0
align = lambda n: (n + 3) & ~3
for ci, key in enumerate(sorted(packs)):
    buf = bytearray()
    for i in packs[key]:
        v32 = i["v"].astype("<f4"); n16 = np.round(normals(i["v"], i["t"]) * 32767).astype("<i2")
        t32 = i["t"].astype("<u4")
        pos = len(buf); buf += v32.tobytes(); buf += b"\0" * (align(len(buf)) - len(buf))
        nor = len(buf); buf += n16.tobytes(); buf += b"\0" * (align(len(buf)) - len(buf))
        ind = len(buf); buf += t32.tobytes(); buf += b"\0" * (align(len(buf)) - len(buf))
        sl = slug(i["base"])
        sid = f"medley:{i['side']}-{sl}" if i["side"] else f"medley:{sl}"
        side_suffix = {"right": "r", "left": "l", None: "m"}[i["side"]]
        lower_base = i["base"][0].lower() + i["base"][1:]
        name = f"{i['side'].capitalize()} {lower_base}" if i["side"] else i["base"]
        parts.append({
            "id": f"ZA-{sl}-{side_suffix}", "name": name, "conceptId": sid, "system": "nervous", "chunk": ci,
            "positions": pos, "normals": nor, "indices": ind, "vertexCount": int(len(v32)),
            "indexCount": int(t32.size),
            "bounds": [[round(float(x), 6) for x in i["v"].min(0)], [round(float(x), 6) for x in i["v"].max(0)]],
        })
        concepts.append({"id": sid, "name": name.lower(), "elements": [parts[-1]["id"]]})
        sides_of.setdefault(sl, {"name": i["base"][0].lower() + i["base"][1:], "parts": []})["parts"].append(parts[-1]["id"])
        triangles += len(i["t"])
    raw = bytes(buf); gz = gzip.compress(raw, 9)
    open(os.path.join(out_dir, f"{key}.bin.gz"), "wb").write(gz)
    chunks.append({"url": f"/models/anatomy/nerves/{key}.bin", "bytes": len(raw),
                   "gzip": f"/models/anatomy/nerves/{key}.bin.gz", "gzipBytes": len(gz)})
    print(f"  {key:16s} {len(packs[key]):3d} meshes {len(gz)/1024:7.0f} KB")
# Side-less groups for left/right pairs (e.g. "femoral nerve" = both femoral nerves).
for sl, g in sides_of.items():
    if len(g["parts"]) == 2:
        concepts.append({"id": f"medley:{sl}", "name": g["name"].lower(), "elements": g["parts"]})
collisions = sorted({c["name"] for c in concepts} & bp_names)
# Existing BodyParts3D groups that should also contain supplement meshes.
extends = []
cord = [p["id"] for p in parts if p["name"] == "White matter of spinal cord"]
if cord and "spinal cord" in bp_names:
    extends.append({"conceptName": "spinal cord", "parts": cord})
print("concept-name collisions with BodyParts3D:", collisions)
holdout = reg_info["holdout"]["local warp"]
manifest = {
    "id": "z-anatomy-nerves",
    "version": "Z-Anatomy nerves · Medley registration 1",
    "title": "Z-Anatomy",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "sourceUrl": "https://github.com/Z-Anatomy/Models-of-human-anatomy",
    "attribution": "Z-Anatomy — The libre 3D atlas of anatomy (Gauthier Kervyn et al.), derived from BodyParts3D (Database Center for Life Science); its cranial nerves adapt in part “Cranial Nerves and Foramina” (University of Dundee, CAHID, CC BY 4.0). Adapted by Medley: extracted, simplified and registered onto Medley's BodyParts3D model.",
    "registration": {"method": "Axis mapping, global affine fit and a smooth local warp from 635 shared structures",
                     "holdoutMedianMm": holdout["median_mm"], "holdoutP90Mm": holdout["p90_mm"]},
    "parts": parts, "concepts": concepts, "chunks": chunks, "triangles": int(triangles),
    "extends": extends,
}
json.dump(manifest, open(os.path.join(out_dir, "nerves.json"), "w"))
print(len(parts), "meshes,", len(concepts), "concepts,", triangles, "triangles,",
      round(sum(c["gzipBytes"] for c in chunks) / 1048576, 2), "MB gzip")
