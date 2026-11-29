import type { TaxonomyGroup } from "../schema";

/**
 * Curriculum-independent taxonomy. `planned` lists topics that have no reviewed specimens yet;
 * the landing page names them as planned without buttons.
 */
export const GROUPS: TaxonomyGroup[] = [
  {
    id: "epithelium",
    kind: "fundamental",
    title: "Epithelium",
    description:
      "Sheets of closely packed cells covering surfaces and lining cavities, classified by layers and cell shape.",
    planned: [
      "Stratified cuboidal epithelium",
      "Stratified columnar epithelium",
      "Glandular epithelium",
      "Specialised epithelial surfaces",
    ],
  },
  {
    id: "connective-tissue",
    kind: "fundamental",
    title: "Connective tissue",
    description: "Cells in an extracellular matrix of fibres and ground substance.",
    planned: [
      "Loose (areolar)",
      "Dense regular",
      "Dense irregular",
      "Reticular",
      "Adipose",
      "Elastic",
    ],
  },
  {
    id: "cartilage",
    kind: "fundamental",
    title: "Cartilage",
    description: "Firm, avascular matrix with chondrocytes in lacunae.",
    planned: ["Hyaline cartilage", "Elastic cartilage", "Fibrocartilage"],
  },
  {
    id: "bone",
    kind: "fundamental",
    title: "Bone",
    description: "Mineralised matrix organised into osteons and trabeculae.",
    planned: ["Compact bone", "Spongy bone", "Bone cells"],
  },
  {
    id: "blood",
    kind: "fundamental",
    title: "Blood",
    description: "Cells and platelets in a peripheral blood smear.",
    planned: ["Erythrocytes", "Leukocytes", "Platelets"],
  },
  {
    id: "muscle",
    kind: "fundamental",
    title: "Muscle",
    description: "Contractile tissue: skeletal, cardiac and smooth.",
    planned: ["Skeletal muscle", "Cardiac muscle", "Smooth muscle"],
  },
  {
    id: "nervous-tissue",
    kind: "fundamental",
    title: "Nervous tissue",
    description: "Neurons, glia, peripheral nerves and introductory CNS histology.",
    planned: ["Neurons", "Glial cells", "Peripheral nerve", "Introductory CNS"],
  },
  {
    id: "organ-systems",
    kind: "organ",
    title: "Organ and system histology",
    description: "How fundamental tissues assemble into organs.",
    planned: [
      "Integumentary",
      "Cardiovascular",
      "Respiratory",
      "Digestive",
      "Liver and associated digestive organs",
      "Urinary",
      "Endocrine",
      "Lymphatic and immune",
      "Male reproductive",
      "Female reproductive",
      "Special senses",
    ],
  },
];
