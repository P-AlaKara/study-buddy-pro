# Append selected objects from the Z-Anatomy blend and export world-space triangle meshes.
# Usage: blender -b --disable-autoexec --factory-startup --python extract.py -- <blend> <names.json> <out-prefix>
import bpy, json, sys, struct
args = sys.argv[sys.argv.index("--") + 1:]
src, names_path, out = args[:3]
lod = len(args) > 3 and args[3] == "lod"
wanted = set(json.load(open(names_path)))
with bpy.data.libraries.load(src, link=False) as (data_from, data_to):
    data_to.objects = [n for n in data_from.objects if n in wanted]
scene = bpy.context.scene
for o in data_to.objects:
    if o is not None and o.name not in scene.collection.objects:
        scene.collection.objects.link(o)
curve_info = {}
for o in data_to.objects:
    if o is not None and o.type == "CURVE":
        c = o.data
        curve_info[o.name] = {"res_u": c.resolution_u, "bevel_res": c.bevel_resolution,
                              "bevel_depth": c.bevel_depth, "bevel_mode": c.bevel_mode,
                              "splines": len(c.splines)}
        if lod:
            # Fewer segments along each spline and around each tube (8 sides).
            c.resolution_u = min(c.resolution_u, 4)
            c.bevel_resolution = min(c.bevel_resolution, 1)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
meta, blob = [], bytearray()
for o in data_to.objects:
    if o is None:
        continue
    entry = {"name": o.name, "type": o.type}
    if o.type in ("MESH", "CURVE", "SURFACE", "META", "FONT"):
        ev = o.evaluated_get(dg)
        try:
            me = ev.to_mesh()
        except RuntimeError:
            me = None
        if me is not None and len(me.polygons):
            me.calc_loop_triangles()
            mw = o.matrix_world
            verts = [mw @ v.co for v in me.vertices]
            tris = [t.vertices[:] for t in me.loop_triangles]
            entry.update({"verts": len(verts), "tris": len(tris), "offset": len(blob)})
            for v in verts:
                blob += struct.pack("<fff", v.x, v.y, v.z)
            for t in tris:
                blob += struct.pack("<III", *t)
            xs = [v.x for v in verts]; ys = [v.y for v in verts]; zs = [v.z for v in verts]
            entry["bounds"] = [[min(xs), min(ys), min(zs)], [max(xs), max(ys), max(zs)]]
            mats = [m.name for m in o.material_slots if m.material] if hasattr(o, "material_slots") else []
            entry["materials"] = mats[:3]
            ev.to_mesh_clear()
    entry["parent"] = o.parent.name if o.parent else None
    if o.name in curve_info:
        entry["curve"] = curve_info[o.name]
    entry["collections"] = [c.name for c in o.users_collection if c.name != scene.collection.name][:4]
    meta.append(entry)
open(out + ".bin", "wb").write(blob)
json.dump(meta, open(out + ".json", "w"))
print("OK", len(meta), "objects", len(blob), "bytes")
