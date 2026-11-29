import type { GuideDef } from "../schema";

/**
 * Optional guided discovery, one guide per reference specimen: observe → investigate → identify
 * → explain. Nothing is saved; students can leave, replay or jump between cards at any time.
 */
const C = "correct-or-solution" as const;

export const GUIDES: GuideDef[] = [
  {
    id: "guide-hs-001",
    specimenId: "hs-001",
    title: "Reading a kidney tubule",
    reviewStatus: "draft",
    cards: [
      {
        id: "overview",
        title: "Overall organisation",
        instruction: "Fit the whole image and pan around before zooming in.",
        explanation:
          "You are looking at several tubules cut at an angle. Each is a ring (or strip) of cells around a clear space.",
      },
      {
        id: "lumen",
        title: "Find the free surface",
        instruction: "Locate a lumen — it tells you which side of the cells is apical.",
        explanation:
          "Cells face the lumen with their apical surface and rest on a basement membrane at the base.",
        check: {
          template: "identify_image_region",
          specimenId: "hs-001",
          prompt: "Click the lumen of either large central tubule.",
          accepted: ["hs-001-lumen-a", "hs-001-lumen-b"],
          candidates: ["hs-001-lumen-a", "hs-001-epith", "hs-001-lumen-b"],
          wrongFeedback: {
            "hs-001-epith": "That's the cell layer; the lumen is the clear space it surrounds.",
          },
          explanation: "Both large clear spaces are tubule lumens.",
          completion: C,
        },
      },
      {
        id: "layers",
        title: "Count the layers",
        instruction: "Zoom to one wall. Count the cells between the lumen and the basal surface.",
        explanation: "There is always one: this is a simple epithelium.",
        focus: ["hs-001-epith", "hs-001-basal"],
      },
      {
        id: "shape",
        title: "Judge the cell shape",
        instruction: "Look at the outlined cell and its nucleus.",
        explanation:
          "Its height (lumen to base) roughly equals its width, and its nucleus is round and central — the cuboidal pattern.",
        focus: ["hs-001-cell", "hs-001-nucleus"],
        check: {
          template: "single_choice",
          prompt: "Compared with its width, how tall is the outlined cell?",
          options: [
            {
              id: "flat",
              text: "Much less tall — flattened",
              feedback: "Compare the cell's sides again: it is not flat.",
            },
            { id: "equal", text: "About the same" },
            {
              id: "tall",
              text: "Clearly taller",
              feedback: "Columnar cells would be clearly taller than wide.",
            },
          ],
          correct: "equal",
          explanation: "Height ≈ width: cuboidal.",
          completion: C,
        },
      },
      {
        id: "name",
        title: "Put it together",
        instruction: "Combine arrangement and shape.",
        explanation:
          "One layer (simple) of cells as tall as wide (cuboidal): simple cuboidal epithelium, suited to transport across the tubule wall.",
      },
    ],
  },
  {
    id: "guide-hs-003",
    specimenId: "hs-003",
    title: "Finding a squamous lining",
    reviewStatus: "draft",
    cards: [
      {
        id: "overview",
        title: "Overall organisation",
        instruction: "Find the round renal corpuscle in the middle of the field.",
        explanation:
          "A tuft of capillaries (glomerulus) sits inside a capsule; the clear crescent between them is the urinary space.",
        focus: ["hs-003-glomerulus", "hs-003-urinary-space"],
      },
      {
        id: "lining",
        title: "Look for the thinnest lining",
        instruction: "Follow the urinary space outward to the wall enclosing it.",
        explanation:
          "The wall is a thick magenta basement membrane lined on its inner side by one layer of extremely flat cells.",
        check: {
          template: "identify_image_region",
          specimenId: "hs-003",
          prompt: "Click the thin cellular lining of the capsule.",
          accepted: ["hs-003-parietal"],
          candidates: ["hs-003-parietal", "hs-003-urinary-space", "hs-003-glomerulus"],
          wrongFeedback: {
            "hs-003-urinary-space": "That's the space; move outward onto its wall.",
            "hs-003-glomerulus": "That's the capillary tuft inside.",
          },
          explanation: "The parietal layer: simple squamous epithelium.",
          completion: C,
        },
      },
      {
        id: "nuclei",
        title: "Nuclei reveal the cells",
        instruction: "Zoom in on the marked nucleus.",
        explanation:
          "Squamous cells are so thin that the flattened nucleus is often the only clearly visible part, lying parallel to the surface.",
        focus: ["hs-003-parietal-nucleus"],
      },
      {
        id: "contrast",
        title: "Compare with a neighbour",
        instruction: "Now look at the tubule to the left.",
        explanation:
          "Its cells are far taller with round nuclei — cuboidal. Two epithelia side by side make the squamous lining's thinness obvious.",
        focus: ["hs-003-tubule"],
        check: {
          template: "single_choice",
          prompt: "Why does the capsule wall need only such a thin epithelium?",
          options: [
            {
              id: "contain",
              text: "It only needs to contain the filtrate, not transport or absorb it",
            },
            {
              id: "abr",
              text: "It must resist abrasion",
              feedback: "Abrasion-resistant linings are thick and layered.",
            },
            {
              id: "secrete",
              text: "It secretes mucus",
              feedback: "No secretory cells are visible in the capsule wall.",
            },
          ],
          correct: "contain",
          explanation:
            "A thin lining suits a wall that only contains filtrate; exchange surfaces elsewhere use the same thinness for diffusion.",
          completion: C,
        },
      },
    ],
  },
  {
    id: "guide-hs-006",
    specimenId: "hs-006",
    title: "An absorptive surface",
    reviewStatus: "draft",
    cards: [
      {
        id: "overview",
        title: "Overall organisation",
        instruction: "Find the lumen (right), the epithelium and the pale core of the fold (left).",
        explanation:
          "This is the curved tip of a mucosal fold: epithelium outside, lamina propria inside.",
        focus: ["hs-006-lumen", "hs-006-lp"],
      },
      {
        id: "cells",
        title: "Tall cells, basal nuclei",
        instruction: "Zoom into the epithelium and follow one cell from lumen to base.",
        explanation:
          "Each absorptive cell is clearly taller than wide; its elongated nucleus lies toward the base.",
        focus: ["hs-006-epith"],
      },
      {
        id: "border",
        title: "The free surface",
        instruction: "Zoom on the edge facing the lumen.",
        explanation:
          "A sharp, uniform band caps the cells — the striated border of microvilli, too small to resolve one by one.",
        check: {
          template: "identify_image_region",
          specimenId: "hs-006",
          prompt: "Click the striated border.",
          accepted: ["hs-006-border"],
          candidates: ["hs-006-border", "hs-006-lumen", "hs-006-lp"],
          wrongFeedback: {
            "hs-006-lumen": "Move back onto the very edge of the cells.",
            "hs-006-lp": "That's the base side; the border is apical.",
          },
          explanation: "The striated border lines the apical surface.",
          completion: C,
        },
      },
      {
        id: "goblet",
        title: "Mucus makers",
        instruction: "Find the pale, cup-shaped cells.",
        explanation:
          "Goblet cells store mucin in their apical cytoplasm; their nuclei are squeezed to the base.",
        focus: ["hs-006-goblet", "hs-006-goblet-2"],
      },
      {
        id: "caution",
        title: "A trap to avoid",
        instruction: "Look where the fold curves: the nuclei seem stacked.",
        explanation:
          "That is an effect of the oblique cut. Where the epithelium is cut straight across, its nuclei form one row — it is simple, not pseudostratified.",
        check: {
          template: "single_choice",
          prompt:
            "Nuclei appear at more than one level at the curved tip. What is the best explanation?",
          options: [
            { id: "oblique", text: "The epithelium is cut obliquely there" },
            {
              id: "pseudo",
              text: "The epithelium is pseudostratified",
              feedback: "Check the straight parts: their nuclei form one row near the base.",
            },
            {
              id: "stratified",
              text: "The epithelium is stratified",
              feedback: "Every cell reaches the surface.",
            },
          ],
          correct: "oblique",
          explanation:
            "Oblique sections stack nuclei; judge the arrangement where the cut is straight.",
          completion: C,
        },
      },
    ],
  },
  {
    id: "guide-hs-009",
    specimenId: "hs-009",
    title: "An airway lining",
    reviewStatus: "draft",
    cards: [
      {
        id: "overview",
        title: "Overall organisation",
        instruction: "Find the empty lumen (upper right) and the cartilage (lower left).",
        explanation:
          "A lining epithelium faces the lumen; cartilage lies deep in the wall — an airway.",
        focus: ["hs-009-lumen", "hs-009-cartilage"],
      },
      {
        id: "surface",
        title: "The surface",
        instruction: "Zoom on the edge facing the lumen.",
        explanation: "A fringe of cilia caps the tall cells.",
        focus: ["hs-009-cilia"],
      },
      {
        id: "nuclei",
        title: "Where are the nuclei?",
        instruction: "Look below the tall pale cells.",
        explanation:
          "Nuclei crowd at different heights. All cells rest on the basement membrane, but only some reach the surface.",
        focus: ["hs-009-nuclear-zone"],
        check: {
          template: "single_choice",
          prompt: "Why is this epithelium called pseudo-stratified?",
          options: [
            {
              id: "one",
              text: "Every cell touches the basement membrane, although nuclei sit at several levels",
            },
            {
              id: "many",
              text: "It has several true layers of cells",
              feedback: "True layers would not all reach the base.",
            },
            {
              id: "flat",
              text: "Its surface cells are flattened",
              feedback: "The surface cells are tall and ciliated.",
            },
          ],
          correct: "one",
          explanation: "One layer of cells that only looks layered: pseudostratified.",
          completion: C,
        },
      },
      {
        id: "function",
        title: "Why it matters",
        instruction: "Think about what reaches the airway lumen.",
        explanation:
          "Mucus from goblet cells and glands traps inhaled particles; cilia sweep it toward the pharynx.",
      },
    ],
  },
  {
    id: "guide-hs-012",
    specimenId: "hs-012",
    title: "From base to surface",
    reviewStatus: "draft",
    cards: [
      {
        id: "orient",
        title: "Orientation",
        instruction:
          "Connective tissue is on the left; the free surface and lumen are on the right.",
        explanation: "Read stratified epithelia from the connective tissue toward the surface.",
        focus: ["hs-012-lp", "hs-012-lumen"],
      },
      {
        id: "basal",
        title: "Basal layer",
        instruction: "Find the smallest, darkest, most crowded cells.",
        explanation: "Basal cells divide to replace cells lost from the surface.",
        check: {
          template: "identify_image_region",
          specimenId: "hs-012",
          prompt: "Click the basal layer.",
          accepted: ["hs-012-basal"],
          candidates: ["hs-012-basal", "hs-012-superficial", "hs-012-lp"],
          wrongFeedback: {
            "hs-012-superficial": "Those are surface cells.",
            "hs-012-lp": "That's connective tissue.",
          },
          explanation: "The basal layer rests on the connective tissue.",
          completion: C,
        },
      },
      {
        id: "intermediate",
        title: "Intermediate cells",
        instruction: "Move toward the surface.",
        explanation: "Cells enlarge into polygons with round, central nuclei.",
        focus: ["hs-012-intermediate-nucleus"],
      },
      {
        id: "surface",
        title: "Surface cells",
        instruction: "Look at the cells at the free surface.",
        explanation:
          "They flatten parallel to the surface but keep their nuclei — non-keratinised stratified squamous epithelium.",
        focus: ["hs-012-superficial"],
        check: {
          template: "single_choice",
          prompt: "The surface cells still have nuclei. What does that tell you?",
          options: [
            { id: "nonk", text: "The epithelium is non-keratinised" },
            {
              id: "k",
              text: "The epithelium is keratinised",
              feedback: "Keratinised surfaces lose their nuclei.",
            },
            {
              id: "tr",
              text: "The epithelium is transitional",
              feedback: "Transitional surface cells are dome-shaped, not flat.",
            },
          ],
          correct: "nonk",
          explanation: "Nucleated flat surface cells and no keratin layer: non-keratinised.",
          completion: C,
        },
      },
    ],
  },
  {
    id: "guide-hs-015",
    specimenId: "hs-015",
    title: "A stretchable lining",
    reviewStatus: "draft",
    cards: [
      {
        id: "overview",
        title: "Overall organisation",
        instruction: "Find the connective-tissue core running across the fold.",
        explanation: "Epithelium covers the core on both sides; the lumen is at the top right.",
        focus: ["hs-015-core", "hs-015-lumen"],
      },
      {
        id: "layers",
        title: "Many layers",
        instruction: "Count roughly how many cells lie between the core and the surface.",
        explanation: "Many layers of rounded cells — a stratified epithelium.",
        focus: ["hs-015-epith"],
      },
      {
        id: "surface",
        title: "Umbrella cells",
        instruction: "Zoom on the upper surface.",
        explanation: "The surface cells are large with rounded, dome-shaped tops — umbrella cells.",
        focus: ["hs-015-superficial"],
        check: {
          template: "single_choice",
          prompt: "What happens to these surface cells when the bladder fills?",
          options: [
            { id: "flatten", text: "They flatten and the epithelium looks thinner" },
            {
              id: "divide",
              text: "They divide rapidly",
              feedback: "Filling stretches the cells; it doesn't make them divide.",
            },
            {
              id: "shed",
              text: "They are shed into the urine",
              feedback: "They stay to keep the barrier urine-tight.",
            },
          ],
          correct: "flatten",
          explanation:
            "Stretching flattens umbrella cells and the epithelium appears two or three cells thick. This specimen shows only the relaxed state.",
          completion: C,
        },
      },
      {
        id: "vessels",
        title: "Supply",
        instruction: "Find the capillary just beneath the epithelium.",
        explanation: "Epithelia have no vessels of their own; the lamina propria supplies them.",
        focus: ["hs-015-capillary"],
      },
    ],
  },
];
