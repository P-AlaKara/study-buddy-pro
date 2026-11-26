# Nerve geometry — attribution and licence

The files in this folder (`nerves.json` and `*.bin.gz`) are an adaptation of the nerve models from
**Z-Anatomy — The libre 3D atlas of anatomy** (Gauthier Kervyn, Marcin Zielinski, Lluis Vinent et al.),
<https://github.com/Z-Anatomy/Models-of-human-anatomy>, which is itself derived from **BodyParts3D**
(© The Database Center for Life Science). Z-Anatomy credits its cranial nerve models as adapted in part
from "Cranial Nerves and Foramina" by the University of Dundee, CAHID (CC BY 4.0).

Licence: **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)** —
<https://creativecommons.org/licenses/by-sa/4.0/>. This adaptation is distributed under the same licence.

Changes made by Medley: selected nerve objects only; converted curves to triangle meshes at reduced
resolution; transformed from Blender to the dataset's axes; registered onto Medley's BodyParts3D model
with an affine fit and a smooth local warp; recomputed normals; renamed (e.g. "Femoral nerve.r" →
"Right femoral nerve", "(X)" → "(CN X)"); packed into gzip binary chunks. The pipeline is in
`scripts/anatomy-nerves/`.
