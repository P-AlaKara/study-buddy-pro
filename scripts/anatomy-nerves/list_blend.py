# List datablock names without loading the file's contents.
import bpy, json, sys
args = sys.argv[sys.argv.index("--") + 1:]
src, out = args
with bpy.data.libraries.load(src, link=False) as (data_from, data_to):
    result = {"objects": list(data_from.objects), "collections": list(data_from.collections),
              "meshes": len(data_from.meshes)}
json.dump(result, open(out, "w"))
print("OK", len(result["objects"]), "objects", len(result["collections"]), "collections")
