# Z-Anatomy nerve supplement — build pipeline

BodyParts3D has no peripheral nerves. These scripts import the nerves from
[Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) (CC BY-SA 4.0, itself derived from
BodyParts3D) and register them onto Medley's BodyParts3D model. Output:
`public/models/anatomy/nerves/` (`nerves.json` + gzip packs), loaded by the Anatomy Lab as a separately
licensed supplement (`SUPPLEMENT_MANIFEST_URLS` in `src/features/anatomy-lab/config.ts`).

Requirements: Blender 3.6 LTS (its bundled Python has numpy) and `Z-Anatomy.zip` from the repository
above (contains `Startup.blend`). Nothing in the .blend is executed: always pass `--disable-autoexec`.
Loading the whole .blend needs > 5 GB RAM, so the scripts read the index and append only what they
need (< 1 GB).

```sh
BL=/path/to/blender-3.6/blender            # official build
PY=/path/to/blender-3.6/3.6/python/bin/python3.10
BLEND=/path/to/Z-Anatomy/Startup.blend
W=/tmp/za                                 # any scratch directory

$BL -b --disable-autoexec --factory-startup --python list_blend.py -- $BLEND $W/index.json
python3 select_objects.py $W/index.json . $W
$BL -b --disable-autoexec --factory-startup --python extract_blend.py -- $BLEND $W/names.json $W/nerves-lod lod
$BL -b --disable-autoexec --factory-startup --python extract_blend.py -- $BLEND $W/refnames.json $W/refs
$PY -I register.py $W . $W/reg $W/pairs.json          # ~12 min: fits the warp, prints hold-out error
$PY -I build_supplement.py $W $W/reg public/models/anatomy/atlas.json public/models/anatomy/nerves
```

(Run from the repository root, with the scripts' paths prefixed by `scripts/anatomy-nerves/`.)

## Method

1. **Select**: nerve objects (left/right meshes and curves), skipping labels, bone grooves, brainstem
   nuclei and nerves BodyParts3D already models (the orbit). Curves are converted to meshes with at most
   4 segments per Bézier span and 8 sides per tube.
2. **Pair** 699 structures that exist once in both models by name (bones, muscles, vessels…).
3. **Register**: Blender axes → dataset axes (Y-up, +Z anterior, +X = subject's left), a robust global
   affine fit on paired centroids, then a smooth local warp (Gaussian-weighted displacements of
   slice centroids along each paired structure, σ = 25 mm). Validated by 5-fold hold-out on the pairs:
   median mean surface distance 8.1 mm (axes only) → 5.8 mm (affine) → 3.4 mm (warp); 90th percentile
   7.4 mm. Residuals include genuine shape differences between the two models.
4. **Build**: warp every nerve vertex, recompute normals, pack by zone and side, and write the manifest
   with `medley:` concept ids (`medley:right-femoral-nerve`, group `medley:femoral-nerve`).

Licence: the packs are an adaptation of Z-Anatomy and must stay under **CC BY-SA 4.0** with
attribution (see `public/models/anatomy/nerves/ATTRIBUTION.md`).
