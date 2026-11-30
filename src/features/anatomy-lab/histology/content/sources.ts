import type { SourceRecord } from "../../pathways/schema";

/**
 * Source register for the Histology Lab. Textbooks are the standard works the draft text was
 * written to agree with; no page-level check or expert review has been done yet, so every record
 * is "unreviewed". Editions and pages are recorded at review rather than guessed. Image
 * collections are listed here for discovery; each image's own licence lives in assets.ts.
 */
export const HISTOLOGY_SOURCES: Record<string, SourceRecord> = {
  "ross-pawlina": {
    id: "ross-pawlina",
    title: "Histology: A Text and Atlas",
    author: "Pawlina W (Ross MH, Pawlina W)",
    bibliographic: "Wolters Kluwer. Edition and page references to be recorded at review.",
    license: "All rights reserved — cited as a reference only; no text or figures reproduced.",
    reviewStatus: "unreviewed",
    usage: "Epithelial classification, morphology, locations and structure–function relationships.",
  },
  "junqueira-mescher": {
    id: "junqueira-mescher",
    title: "Junqueira's Basic Histology: Text and Atlas",
    author: "Mescher AL",
    bibliographic: "McGraw Hill. Edition and page references to be recorded at review.",
    license: "All rights reserved — cited as a reference only; no text or figures reproduced.",
    reviewStatus: "unreviewed",
    usage: "Epithelial classification, specialised surfaces (microvilli, cilia) and urothelium.",
  },
  wheater: {
    id: "wheater",
    title: "Wheater's Functional Histology",
    author: "O'Dowd G, Bell S, Wright S",
    bibliographic: "Elsevier. Edition and page references to be recorded at review.",
    license: "All rights reserved — cited as a reference only; no text or figures reproduced.",
    reviewStatus: "unreviewed",
    usage: "Recognition clues and commonly confused epithelia.",
  },
  "bcc-library": {
    id: "bcc-library",
    title: "Berkshire Community College Bioscience Image Library",
    author: "Berkshire Community College (F. A. Reynolds and contributors)",
    url: "https://blogs.berkshirecc.edu/bccoer/",
    license: "CC0 1.0 (collection statement); every photo's licence checked on its Flickr page.",
    reviewStatus: "unreviewed",
    usage:
      "Primary source of micrographs: epithelia, connective tissues, cartilage, ground bone, blood smears, muscle, spinal cord smear and nerve.",
  },
  "wikimedia-commons": {
    id: "wikimedia-commons",
    title: "Wikimedia Commons",
    author: "Individual contributors (see each image)",
    url: "https://commons.wikimedia.org/wiki/Category:Histology",
    license: "Per file; only CC0, public domain, CC BY and CC BY-SA files are used.",
    reviewStatus: "unreviewed",
    usage: "Independent alternative specimens (different preparations, stains and sources).",
  },
};
