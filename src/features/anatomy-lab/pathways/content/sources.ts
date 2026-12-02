import { DATASET } from "../../config";
import type { SourceRecord } from "../schema";

/**
 * Source register for guided pathways. Review status is recorded honestly: textbook references
 * are the standard works the draft text was written to agree with, but no page-level check or
 * expert review has been done yet, so every record is "unreviewed". Editions are recorded at
 * review rather than guessed here.
 */
export const PATHWAY_SOURCES: Record<string, SourceRecord> = {
  bodyparts3d: {
    id: "bodyparts3d",
    title: "BodyParts3D 4.0",
    author: "Database Center for Life Science (DBCLS)",
    url: DATASET.datasetLicenseUrl,
    version: "4.0 (Medley region packs: medley-region-packs-1)",
    license: DATASET.license,
    attribution: `${DATASET.copyright}`,
    reviewStatus: "unreviewed",
    usage: "3D geometry, structure names and FMA groupings for every 3D lesson view.",
  },
  "z-anatomy": {
    id: "z-anatomy",
    title: "Z-Anatomy — Models of human anatomy",
    author: "Z-Anatomy project (Gauthier Kervyn and contributors)",
    url: "https://github.com/Z-Anatomy/Models-of-human-anatomy",
    version: "Nerve supplement registered onto BodyParts3D by Medley (see anatomy-lab/README.md)",
    license: "CC BY-SA 4.0",
    attribution: "Nerve geometry adapted from Z-Anatomy, CC BY-SA 4.0.",
    reviewStatus: "unreviewed",
    usage:
      "Lower limb nerves in 3D: femoral, obturator, sciatic, tibial, fibular, plantar, gluteal, pudendal and cutaneous nerves.",
  },
  fma: {
    id: "fma",
    title: "Foundational Model of Anatomy (FMA)",
    author: "Structural Informatics Group, University of Washington",
    url: "https://bioportal.bioontology.org/ontologies/FMA",
    license: "CC BY 3.0",
    reviewStatus: "unreviewed",
    usage: "Canonical structure identifiers.",
  },
  "moore-coa": {
    id: "moore-coa",
    title: "Clinically Oriented Anatomy",
    author: "Moore KL, Dalley AF, Agur AMR",
    bibliographic: "Wolters Kluwer. Edition and page references to be recorded at review.",
    license: "All rights reserved — cited as a reference only; no text or figures reproduced.",
    reviewStatus: "unreviewed",
    usage:
      "Reference for the regional, joint and clinical anatomy of the lower limb taught in the pathway.",
  },
  "gray-anatomy": {
    id: "gray-anatomy",
    title: "Gray's Anatomy: The Anatomical Basis of Clinical Practice",
    author: "Standring S (editor-in-chief)",
    bibliographic: "Elsevier. Edition and page references to be recorded at review.",
    license: "All rights reserved — cited as a reference only; no text or figures reproduced.",
    reviewStatus: "unreviewed",
    usage:
      "Reference for boundaries, relations, attachments and descriptions of anatomical variation.",
  },
  "medley-schematics": {
    id: "medley-schematics",
    title: "Medley anatomical schematics",
    author: "Medley",
    license: "Original work for Medley (no third-party artwork).",
    reviewStatus: "unreviewed",
    usage:
      "Simplified, not-to-scale diagrams of structures with no 3D geometry (ligaments, fasciae, septa, retinacula, menisci, foramina, the femoral sheath and canal, lymph nodes, cutaneous territories).",
  },
  "medley-pathway-notes": {
    id: "medley-pathway-notes",
    title: "Medley guided pathway text",
    author: "Medley (drafted with AI assistance from standard anatomical knowledge)",
    license: "Original work for Medley.",
    reviewStatus: "unreviewed",
    usage:
      "Explanations, questions, answers, hints and clinical cases — all pending medical review.",
  },
};
