import type { ComparisonDef } from "../schema";

/**
 * Comparison pairs. Digital zoom can be synchronised, but the specimens were photographed at
 * different (uncalibrated) magnifications, so equal zoom never means equal physical scale.
 */
export const COMPARISONS: ComparisonDef[] = [
  {
    id: "cuboidal-vs-columnar",
    title: "Simple cuboidal vs simple columnar",
    summary: "Same arrangement, different cell height and nuclear position.",
    topicA: "simple-cuboidal",
    topicB: "simple-columnar",
    specimenA: "hs-001",
    specimenB: "hs-006",
    prompts: [
      {
        id: "p1",
        text: "Compare cell height with width.",
        focusA: ["hs-001-cell"],
        focusB: ["hs-006-epith"],
        significance: "Equal height and width is cuboidal; clearly taller is columnar.",
      },
      {
        id: "p2",
        text: "Compare nuclear shape and position.",
        focusA: ["hs-001-nucleus"],
        focusB: ["hs-006-epith"],
        significance: "Round and central (cuboidal) versus elongated and basal (columnar).",
      },
      {
        id: "p3",
        text: "Look at the free surface.",
        focusA: ["hs-001-lumen-a"],
        focusB: ["hs-006-border", "hs-006-goblet"],
        significance:
          "A striated border and goblet cells mark the absorptive columnar epithelium of the gut.",
      },
    ],
    activityId: "cmp-cub-col",
    reviewStatus: "draft",
  },
  {
    id: "simple-vs-stratified-squamous",
    title: "Simple vs stratified squamous",
    summary: "Both end in flat cells — but one is a single layer, the other many.",
    topicA: "simple-squamous",
    topicB: "stratified-squamous",
    specimenA: "hs-003",
    specimenB: "hs-012",
    prompts: [
      {
        id: "p1",
        text: "Count the layers of each lining.",
        focusA: ["hs-003-parietal"],
        focusB: ["hs-012-epith"],
        significance: "One layer suits exchange; many layers resist abrasion.",
      },
      {
        id: "p2",
        text: "Find the flattened cells in each.",
        focusA: ["hs-003-parietal-nucleus"],
        focusB: ["hs-012-superficial"],
        significance:
          "In simple squamous every cell is flat; in stratified squamous only the surface cells are.",
      },
      {
        id: "p3",
        text: "Look for a dividing basal layer.",
        focusB: ["hs-012-basal"],
        significance:
          "Only stratified epithelia have a basal layer that renews the layers above it.",
      },
    ],
    activityId: "cmp-sq-ss",
    reviewStatus: "draft",
  },
  {
    id: "columnar-vs-pseudostratified",
    title: "Simple columnar vs pseudostratified",
    summary: "Both are one layer of tall cells — where are the nuclei?",
    topicA: "simple-columnar",
    topicB: "pseudostratified",
    specimenA: "hs-008",
    specimenB: "hs-009",
    prompts: [
      {
        id: "p1",
        text: "Where do the nuclei sit?",
        focusA: ["hs-008-nuclei"],
        focusB: ["hs-009-nuclear-zone"],
        significance: "One basal row (simple columnar) versus several levels (pseudostratified).",
      },
      {
        id: "p2",
        text: "Compare the free surfaces.",
        focusA: ["hs-008-lumen"],
        focusB: ["hs-009-cilia"],
        significance: "Cilia and goblet cells clear mucus in the airways.",
      },
    ],
    activityId: "cmp-col-ps",
    reviewStatus: "draft",
  },
  {
    id: "transitional-vs-stratified-squamous",
    title: "Transitional vs stratified squamous",
    summary: "Two stratified epithelia told apart by their surface cells.",
    topicA: "transitional",
    topicB: "stratified-squamous",
    specimenA: "hs-015",
    specimenB: "hs-012",
    prompts: [
      {
        id: "p1",
        text: "Compare the surface cells.",
        focusA: ["hs-015-superficial"],
        focusB: ["hs-012-superficial"],
        significance: "Dome-shaped umbrella cells stretch; flat squames are shed as they wear.",
      },
      {
        id: "p2",
        text: "Compare the deepest layers.",
        focusA: ["hs-015-epith"],
        focusB: ["hs-012-basal"],
        significance:
          "Stratified squamous has a distinct, dark basal layer; urothelium's layers are more uniform.",
      },
    ],
    activityId: "cmp-tr-ss",
    reviewStatus: "draft",
  },
];
