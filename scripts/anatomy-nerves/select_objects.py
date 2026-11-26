"""Choose which Z-Anatomy objects to extract and pair shared structures with BodyParts3D meshes.

Usage: python3 select_objects.py <index.json from list_blend.py> <repo-root> <out-dir>
Writes names.json (nerves to import + a few reference meshes), refnames.json and pairs.json
(one-to-one Z-Anatomy ↔ BodyParts3D correspondences used to fit the registration warp).
"""
import json, os, re, sys

index_path, repo, out = sys.argv[1:4]
objs = json.load(open(index_path))["objects"]
atlas = json.load(open(os.path.join(repo, "public/models/anatomy/atlas.json")))

def suffix(n):
    m = re.search(r"\.([a-z]+)$", n)
    return m.group(1) if m else ""
def base(n):
    return re.sub(r"\.(r|l)$", "", n)
def norm(s):
    s = s.lower().replace("(", "").replace(")", "")
    return re.sub(r"\s+", " ", re.sub(r"\s+muscle\b", "", s)).strip()

# BodyParts3D structures already modelled (never import a duplicate).
bp_bases = {re.sub(r"\b(right|left) ", "", p["name"].lower()).strip() for p in atlas["parts"]}
NERVE = re.compile(r"nerve|plexus|ganglion|spinal cord|cauda equina|rami of|root of spinal|roots of brachial|"
                   r"trunk of brachial|division of .*trunk|cord of brachial|sympathetic", re.I)
# Not nerves (bone grooves, venous plexuses, brainstem nuclei) or already in BodyParts3D (orbit).
EXCLUDE = re.compile(r"groove|venous plexus|vascular plexus|choroid plexus|nucleus|arteries of|artery|vein|"
                     r"oblique cord|pubic ramus|ramus of ischium|ischiopubic|optic nerve|oculomotor|trochlear|"
                     r"ophthalmic|ophtalmic|frontal nerve|lacrimal nerve|nasociliary|supratrochlear|supra-?orbital|"
                     r"infratrochlear|ethmoidal nerve|ciliary|horn of spinal|zone of spinal|white matter|grey matter|"
                     r"central structures", re.I)
names = [n for n in objs if suffix(n) in ("r", "l", "") and NERVE.search(base(n))
         and not EXCLUDE.search(base(n)) and base(n).lower() not in bp_bases]
names.append("White matter of spinal cord")
refs = ["Femur.r", "Femur.l", "Humerus.r", "Humerus.l", "Hip bone.r", "Hip bone.l", "Radius.r", "Radius.l",
        "Ulna.r", "Ulna.l", "Clavicle.r", "Clavicle.l", "Calcaneus.r", "Calcaneus.l", "Patella.r", "Mandible",
        "Sacrum", "Femoral artery.r", "Femoral artery.l"]

bp = {}
for p in atlas["parts"]:
    n = p["name"].lower()
    side = "r" if re.search(r"\bright\b", n) else "l" if re.search(r"\bleft\b", n) else ""
    bp.setdefault((norm(re.sub(r"\b(right|left) ", "", n)), side), []).append(p["id"])
pairs = []
for n in objs:
    if suffix(n) not in ("r", "l", ""):
        continue
    b = norm(base(n))
    if re.search(r"nerve|plexus|ganglion|spinal cord", b):
        continue
    ids = bp.get((b, suffix(n)))
    if ids and len(ids) == 1:
        pairs.append([n, ids[0]])

os.makedirs(out, exist_ok=True)
json.dump(names + refs, open(os.path.join(out, "names.json"), "w"))
json.dump([a for a, _ in pairs], open(os.path.join(out, "refnames.json"), "w"))
json.dump(pairs, open(os.path.join(out, "pairs.json"), "w"))
print(len(names), "nerve objects,", len(pairs), "shared-structure pairs")
