import { DATASET } from "../config";
import type { ContentSource } from "./schema";

export const SOURCES: Record<string, ContentSource> = {
  bodyparts3d: {
    id: "bodyparts3d",
    title: "BodyParts3D 4.0",
    detail: `${DATASET.copyright}. Structure names, mesh identifiers, geometry and the FMA groupings packaged with it.`,
    url: DATASET.datasetLicenseUrl,
    license: DATASET.license,
  },
  fma: {
    id: "fma",
    title: "Foundational Model of Anatomy (FMA)",
    detail:
      "Concept identifiers (FMA…) used as Jua's canonical structure ids, as referenced by BodyParts3D.",
    url: "https://bioportal.bioontology.org/ontologies/FMA",
  },
  "z-anatomy": {
    id: "z-anatomy",
    title: "Z-Anatomy",
    detail:
      "Nerve geometry from Z-Anatomy, the libre 3D atlas of anatomy (derived from BodyParts3D), registered onto this model by Jua.",
    url: "https://github.com/Z-Anatomy/Models-of-human-anatomy",
    license: "CC BY-SA 4.0",
  },
  "jua-notes": {
    id: "jua-notes",
    title: "Jua anatomy notes",
    detail:
      "Descriptions and related-anatomy links written for Jua from standard anatomical knowledge.",
  },
};
