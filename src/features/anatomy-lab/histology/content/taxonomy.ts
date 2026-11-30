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
    planned: ["Elastic connective tissue", "Mucous (embryonic) connective tissue"],
  },
  {
    id: "cartilage",
    kind: "fundamental",
    title: "Cartilage",
    description: "Firm, avascular matrix with chondrocytes in lacunae.",
    planned: ["Growth plate and endochondral ossification"],
  },
  {
    id: "bone",
    kind: "fundamental",
    title: "Bone",
    description: "Mineralised matrix organised into osteons and trabeculae.",
    planned: ["Spongy bone", "Bone cells", "Bone development"],
  },
  {
    id: "blood",
    kind: "fundamental",
    title: "Blood",
    description: "Cells and platelets in a peripheral blood smear.",
    planned: ["Leukocyte survey (eosinophils, basophils, monocytes)", "Platelets", "Bone marrow"],
  },
  {
    id: "muscle",
    kind: "fundamental",
    title: "Muscle",
    description: "Contractile tissue: skeletal, cardiac and smooth.",
    planned: ["Intercalated discs", "Neuromuscular junction"],
  },
  {
    id: "nervous-tissue",
    kind: "fundamental",
    title: "Nervous tissue",
    description: "Neurons, glia, peripheral nerves and introductory CNS histology.",
    planned: ["Glial cells", "Introductory CNS (cerebellum, spinal cord)", "Ganglia"],
  },
  {
    id: "organ-systems",
    kind: "organ",
    title: "Organ and system histology",
    description: "How fundamental tissues assemble into organs.",
    planned: [
      "Thick skin and skin appendages",
      "Cardiovascular",
      "Respiratory",
      "Digestive: oesophagus, stomach, small intestine",
      "Liver and associated digestive organs",
      "Urinary",
      "Endocrine",
      "Lymphatic and immune: lymph node, spleen, thymus",
      "Male reproductive: testis and ducts",
      "Female reproductive",
      "Special senses",
    ],
  },
];
