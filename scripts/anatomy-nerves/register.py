"""Register Z-Anatomy meshes onto Medley's BodyParts3D model and report fit statistics.

Usage: python3 -I register.py <za-out-dir> <repo-root> <out-dir> <pairs.json>
Reads <za-out-dir>/{refs,nerves-lod}.{json,bin} (from extract_blend.py) and the name pairs written by
select_objects.py. Writes registration.npz/.json (the warp) and prints hold-out fit statistics.
"""
import gzip, json, os, sys
import numpy as np

za_dir, repo, out_dir, pairs_path = sys.argv[1:5]
pairs = json.load(open(pairs_path))
atlas = json.load(open(os.path.join(repo, "public/models/anatomy/atlas.json")))
parts = {p["id"]: p for p in atlas["parts"]}

def load_za(prefix):
    meta = json.load(open(prefix + ".json"))
    blob = open(prefix + ".bin", "rb").read()
    out = {}
    for e in meta:
        if "verts" not in e:
            continue
        v = np.frombuffer(blob, "<f4", e["verts"] * 3, e["offset"]).reshape(-1, 3).astype(np.float64)
        t = np.frombuffer(blob, "<u4", e["tris"] * 3, e["offset"] + e["verts"] * 12).reshape(-1, 3)
        out[e["name"]] = (v, t.copy(), e)
    return out

def to_model_axes(v):
    # Blender Z-up / -Y front  ->  dataset Y-up / +Z anterior (X unchanged: +X is the subject's left).
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], axis=1)

chunk_cache = {}
def bp_vertices(pid):
    p = parts[pid]
    c = atlas["chunks"][p["chunk"]]
    if p["chunk"] not in chunk_cache:
        chunk_cache[p["chunk"]] = gzip.decompress(open(os.path.join(repo, "public" + c["gzip"]), "rb").read())
    buf = chunk_cache[p["chunk"]]
    return np.frombuffer(buf, "<f4", p["vertexCount"] * 3, p["positions"]).reshape(-1, 3).astype(np.float64)

refs = load_za(os.path.join(za_dir, "refs"))
nerves = load_za(os.path.join(za_dir, "nerves-lod"))

matched = []
for za_name, pid in pairs:
    if za_name in refs:
        matched.append((za_name, pid, to_model_axes(refs[za_name][0]), bp_vertices(pid)))
print("matched meshes", len(matched))

# 1. Global affine from centroids (robust: drop outliers, refit).
def fit_affine(src, dst):
    X = np.hstack([src, np.ones((len(src), 1))])
    M, *_ = np.linalg.lstsq(X, dst, rcond=None)
    return M
def apply_affine(M, v):
    return np.hstack([v, np.ones((len(v), 1))]) @ M
cz = np.array([m[2].mean(0) for m in matched]); cb = np.array([m[3].mean(0) for m in matched])
keep = np.ones(len(matched), bool)
for _ in range(3):
    M = fit_affine(cz[keep], cb[keep])
    r = np.linalg.norm(apply_affine(M, cz) - cb, axis=1)
    keep = r < max(0.01, 3 * np.median(r[keep]))
print("affine inliers", keep.sum(), "median centroid residual (mm)", round(1000 * np.median(r[keep]), 1))

# 2. Displacement samples: slice centroids along each structure's principal axis.
def samples_for(za_v, bp_v):
    c = bp_v.mean(0)
    _, _, vt = np.linalg.svd(bp_v[:: max(1, len(bp_v) // 4000)] - c, full_matrices=False)
    axis = vt[0]
    pz, pb = (za_v - za_v.mean(0)) @ axis, (bp_v - c) @ axis
    length = pb.max() - pb.min()
    k = int(np.clip(round(length / 0.025), 1, 16))
    tz = (pz - pz.min()) / max(1e-9, pz.max() - pz.min())
    tb = (pb - pb.min()) / max(1e-9, pb.max() - pb.min())
    pts, disp = [], []
    for i in range(k):
        lo, hi = i / k, (i + 1) / k + (1e-9 if i == k - 1 else 0)
        a = za_v[(tz >= lo) & (tz < hi)]; b = bp_v[(tb >= lo) & (tb < hi)]
        if len(a) >= 3 and len(b) >= 3:
            pts.append(a.mean(0)); disp.append(b.mean(0) - a.mean(0))
    return pts, disp

S_pts, S_disp, S_owner = [], [], []
for j, (zn, pid, zv, bv) in enumerate(matched):
    if not keep[j]:
        continue
    pts, disp = samples_for(apply_affine(M, zv), bv)
    for p_, d_ in zip(pts, disp):
        if np.linalg.norm(d_) < 0.04:  # ignore slices whose shapes clearly differ
            S_pts.append(p_); S_disp.append(d_); S_owner.append(j)
S_pts, S_disp, S_owner = np.array(S_pts), np.array(S_disp), np.array(S_owner)
print("displacement samples", len(S_pts))

SIGMA, PRIOR = 0.025, 0.05
def field(v, pts, disp):
    out = np.zeros_like(v)
    for s in range(0, len(v), 2000):
        q = v[s : s + 2000]
        d2 = ((q[:, None, :] - pts[None, :, :]) ** 2).sum(-1)
        w = np.exp(-d2 / (2 * SIGMA**2))
        out[s : s + 2000] = (w @ disp) / (w.sum(1, keepdims=True) + PRIOR)
    return out

# 3. Validation: 5-fold hold-out by structure; mean distance from each transformed Z-Anatomy mesh
#    to the corresponding BodyParts3D mesh (sampled nearest vertex).
def mean_nearest(a, b):
    a = a[:: max(1, len(a) // 600)]; b = b[:: max(1, len(b) // 3000)]
    d = np.sqrt(((a[:, None, :] - b[None, :, :]) ** 2).sum(-1)).min(1)
    return d.mean()
rng = np.random.default_rng(7)
idx = np.where(keep)[0]; folds = rng.permutation(len(idx)) % 5
errs = {"axes only": [], "global affine": [], "local warp": []}
by_system = {}
sysof = {p["id"]: p["system"] for p in atlas["parts"]}
for f in range(5):
    test = idx[folds == f]
    train = ~np.isin(S_owner, test)
    for j in test:
        zn, pid, zv, bv = matched[j]
        g = apply_affine(M, zv)
        w = g + field(g, S_pts[train], S_disp[train])
        e = (mean_nearest(zv, bv), mean_nearest(g, bv), mean_nearest(w, bv))
        for k_, v_ in zip(errs, e):
            errs[k_].append(v_)
        by_system.setdefault(sysof[pid], []).append(e)
stats = {k: {"median_mm": round(1000 * float(np.median(v)), 1), "p90_mm": round(1000 * float(np.percentile(v, 90)), 1)} for k, v in errs.items()}
print("hold-out mean surface distance:", json.dumps(stats))
for s_, e in sorted(by_system.items()):
    e = np.array(e)
    print(f"  {s_:12s} n={len(e):3d}  affine {1000*np.median(e[:,1]):5.1f} mm  warp {1000*np.median(e[:,2]):5.1f} mm")

os.makedirs(out_dir, exist_ok=True)
np.savez(os.path.join(out_dir, "registration.npz"), M=M, pts=S_pts, disp=S_disp)
json.dump({"sigma": SIGMA, "prior": PRIOR, "samples": int(len(S_pts)), "matched": int(keep.sum()), "holdout": stats},
          open(os.path.join(out_dir, "registration.json"), "w"), indent=1)
