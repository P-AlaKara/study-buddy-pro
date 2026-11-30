import type { TopicDef } from "../schema";
import { TISSUE_TOPICS } from "./topics-tissues";

const REFS = ["ross-pawlina", "junqueira-mescher", "wheater"];

/**
 * Epithelial pilot topics. General histology only — claims about what a particular image shows
 * belong in specimens.ts and annotations.ts. AI-drafted and published ahead of expert review
 * (reviewStatus stays "draft" until a reviewer signs off).
 */
export const TOPICS: TopicDef[] = [
  {
    id: "simple-squamous",
    groupId: "epithelium",
    title: "Simple squamous epithelium",
    aliases: ["simple squamous", "pavement epithelium", "squamous epithelium, simple"],
    status: "published",
    reviewStatus: "draft",
    summary:
      "One layer of flattened cells: so thin that in section it is often only visible where a nucleus bulges. It lines surfaces built for exchange and low friction.",
    objectives: [
      {
        id: "o1",
        text: "Recognise a single layer of flattened cells and flattened nuclei in section.",
      },
      {
        id: "o2",
        text: "Recognise squamous cells in surface view: broad polygons with central nuclei.",
      },
      { id: "o3", text: "Relate the thinness of the layer to diffusion and filtration." },
      {
        id: "o4",
        text: "Tell it apart from the flat surface cells of stratified squamous epithelium.",
      },
    ],
    tissue: {
      classification: "Simple (one cell layer) epithelium of squamous (flattened) cells.",
      organisation:
        "A single sheet of very thin cells on a basement membrane. In section it may be barely thicker than the basement membrane except where nuclei bulge.",
      cellMorphology:
        "Much wider than tall. In surface view the cells are broad polygons with interlocking borders.",
      nuclei:
        "Flattened, elongated nuclei parallel to the surface in section; oval and central in surface view.",
      characteristicFeatures: [
        "A very thin, single cell layer",
        "Flattened nuclei lying parallel to the basement membrane",
        "Broad polygonal outlines in surface view",
      ],
      locations: [
        "Parietal layer of Bowman's capsule",
        "Lung alveoli (type I pneumocytes)",
        "Endothelium of vessels",
        "Mesothelium of pleura, pericardium and peritoneum",
        "Thin limbs of the loop of Henle",
      ],
      function: "Diffusion, filtration and a smooth, lubricated lining.",
      structureFunction:
        "Diffusion time rises with distance, so exchange and filtration surfaces use the thinnest possible barrier: one layer of flattened cells.",
      confusedWith: [
        {
          topicId: "stratified-squamous",
          name: "Stratified squamous epithelium",
          clue: "Only its surface cells are flat; beneath them are many layers of plumper cells.",
        },
        {
          topicId: "simple-cuboidal",
          name: "Simple cuboidal epithelium",
          clue: "Cuboidal cells are as tall as they are wide, with round central nuclei.",
        },
        {
          name: "Flattened connective-tissue cells",
          clue: "Fibroblast nuclei are also flat, but they do not line a free surface or lumen.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-003",
    sourceIds: REFS,
  },
  {
    id: "simple-cuboidal",
    groupId: "epithelium",
    title: "Simple cuboidal epithelium",
    aliases: ["simple cuboidal", "cuboidal epithelium"],
    status: "published",
    reviewStatus: "draft",
    summary:
      "One layer of cells about as tall as they are wide, with round central nuclei — typically lining small tubules, ducts and follicles.",
    objectives: [
      { id: "o1", text: "Recognise cells whose height roughly equals their width." },
      { id: "o2", text: "Recognise round, central nuclei forming a single row." },
      { id: "o3", text: "Identify the lumen and the basal surface of a tubule." },
      {
        id: "o4",
        text: "Distinguish simple cuboidal from simple columnar and squamous epithelium.",
      },
    ],
    tissue: {
      classification: "Simple (one cell layer) epithelium of cuboidal cells.",
      organisation:
        "A single layer of cube-shaped cells on a basement membrane, often arranged around a small round or oval lumen.",
      cellMorphology: "Height about equal to width; lateral borders may show as fine lines.",
      nuclei:
        "Round, central and all at about the same level — a single row like a string of beads.",
      characteristicFeatures: [
        "Cells as tall as they are wide",
        "Round central nuclei in one row",
        "Often surrounds a lumen (tubules, ducts, follicles)",
      ],
      locations: [
        "Kidney tubules",
        "Small ducts of exocrine glands",
        "Thyroid follicles",
        "Surface of the ovary",
      ],
      function: "Secretion, absorption and lining small ducts.",
      structureFunction:
        "Enough cytoplasm for the organelles of transport and secretion, in a single layer that keeps exchange with the lumen direct.",
      confusedWith: [
        {
          topicId: "simple-columnar",
          name: "Simple columnar epithelium",
          clue: "Columnar cells are clearly taller than wide, with elongated nuclei near the base.",
        },
        {
          topicId: "simple-squamous",
          name: "Simple squamous epithelium",
          clue: "Squamous cells and their nuclei are flattened.",
        },
        {
          name: "Stratified cuboidal epithelium",
          clue: "Two or more layers of cuboidal cells, as in larger ducts of sweat and salivary glands.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-001",
    sourceIds: REFS,
  },
  {
    id: "simple-columnar",
    groupId: "epithelium",
    title: "Simple columnar epithelium",
    aliases: ["simple columnar", "columnar epithelium"],
    status: "published",
    reviewStatus: "draft",
    summary:
      "One layer of tall cells with elongated nuclei aligned near the base. In the intestine it carries a striated border and goblet cells.",
    objectives: [
      { id: "o1", text: "Recognise tall cells with elongated nuclei aligned near the base." },
      { id: "o2", text: "Identify goblet cells and the striated (brush) border." },
      {
        id: "o3",
        text: "Place the epithelium within the wall: lumen, lamina propria, deeper layers.",
      },
      { id: "o4", text: "Distinguish simple columnar from pseudostratified epithelium." },
    ],
    tissue: {
      classification: "Simple (one cell layer) epithelium of columnar cells.",
      organisation:
        "A single layer of tall cells, each touching both the basement membrane and the free surface.",
      cellMorphology:
        "Taller than wide; the apical surface may carry microvilli (a striated or brush border) or cilia.",
      nuclei: "Oval and elongated along the cell's long axis, usually lined up near the base.",
      characteristicFeatures: [
        "Cells clearly taller than wide",
        "Elongated nuclei in a single row near the base",
        "Striated (brush) border on intestinal absorptive cells",
        "Goblet cells scattered among absorptive cells (intestine)",
      ],
      locations: [
        "Stomach",
        "Small and large intestine",
        "Gallbladder",
        "Uterine tube and uterus (some ciliated)",
        "Larger ducts of some glands",
      ],
      function: "Absorption, secretion and protection by mucus.",
      structureFunction:
        "Tall cells hold more organelles for absorption and secretion; microvilli multiply the absorptive area and goblet cells keep it lubricated.",
      confusedWith: [
        {
          topicId: "pseudostratified",
          name: "Pseudostratified columnar epithelium",
          clue: "Nuclei sit at several levels and short basal cells are present.",
        },
        {
          topicId: "simple-cuboidal",
          name: "Simple cuboidal epithelium",
          clue: "Cells about as tall as wide, with round central nuclei.",
        },
        {
          name: "Obliquely cut simple columnar epithelium",
          clue: "A tangential cut stacks nuclei and can mimic layers — look where the epithelium is cut straight across.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-006",
    sourceIds: REFS,
  },
  {
    id: "pseudostratified",
    groupId: "epithelium",
    title: "Pseudostratified columnar epithelium",
    aliases: [
      "pseudostratified epithelium",
      "pseudostratified ciliated columnar epithelium",
      "respiratory epithelium",
    ],
    status: "published",
    reviewStatus: "draft",
    summary:
      "A single layer of cells of different heights: all rest on the basement membrane but not all reach the surface, so the nuclei appear at several levels.",
    objectives: [
      { id: "o1", text: "Recognise a tall epithelium whose nuclei crowd at several levels." },
      { id: "o2", text: "Identify the ciliated apical surface." },
      { id: "o3", text: "Use the wall's context — glands and cartilage — to recognise an airway." },
      { id: "o4", text: "Explain why it is classified as simple despite looking layered." },
    ],
    tissue: {
      classification:
        "A simple epithelium (every cell touches the basement membrane) that looks stratified.",
      organisation:
        "Tall ciliated and goblet cells reach the surface; short basal cells do not. In the trachea it rests on a thick basement membrane.",
      cellMorphology: "Columnar cells of varying height; basal cells are small and triangular.",
      nuclei:
        "At several different heights, giving a false impression of layers; basal-cell nuclei sit lowest.",
      characteristicFeatures: [
        "Nuclei at different levels",
        "Cilia on the apical surface (respiratory tract)",
        "Goblet cells",
        "Glands and cartilage nearby in the airway wall",
      ],
      locations: [
        "Trachea and bronchi",
        "Nasal cavity",
        "Epididymis and ductus deferens (with stereocilia, not cilia)",
      ],
      function: "Secretion and movement of mucus (mucociliary clearance).",
      structureFunction:
        "Goblet cells produce mucus that traps particles; cilia beat in coordinated waves that move the mucus toward the pharynx.",
      confusedWith: [
        {
          topicId: "simple-columnar",
          name: "Simple columnar epithelium",
          clue: "Its nuclei line up in one row near the base.",
        },
        {
          topicId: "stratified-squamous",
          name: "Stratified squamous epithelium",
          clue: "Truly multilayered, with flattened surface cells and no cilia.",
        },
        {
          name: "Stratified columnar epithelium",
          clue: "Truly multilayered and rare (conjunctiva, large ducts); only its surface cells are columnar.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-009",
    sourceIds: REFS,
  },
  {
    id: "stratified-squamous",
    groupId: "epithelium",
    title: "Stratified squamous epithelium",
    aliases: [
      "stratified squamous",
      "non-keratinised stratified squamous epithelium",
      "keratinised stratified squamous epithelium",
    ],
    status: "published",
    reviewStatus: "draft",
    summary:
      "Many layers of cells that flatten toward the surface. It protects surfaces exposed to abrasion; keratinised in skin, non-keratinised in moist linings.",
    objectives: [
      { id: "o1", text: "Recognise many layers with flattened surface cells." },
      { id: "o2", text: "Identify the basal layer, intermediate cells and superficial cells." },
      { id: "o3", text: "Recognise connective-tissue papillae at the undulating base." },
      {
        id: "o4",
        text: "Distinguish non-keratinised from keratinised, and from transitional epithelium.",
      },
    ],
    tissue: {
      classification:
        "Stratified epithelium named after its flattened surface cells; keratinised or non-keratinised.",
      organisation:
        "Dividing basal cells on the basement membrane, intermediate layers of larger polygonal cells, and flattened superficial cells. The base often undulates around connective-tissue papillae.",
      cellMorphology:
        "Small and crowded at the base, large and polygonal in the middle, flat at the surface.",
      nuclei:
        "Small and dark basally, round in intermediate cells, flattened at the surface — or absent if the surface is keratinised.",
      layers: "Basal layer · intermediate (spinous) layers · superficial layer.",
      characteristicFeatures: [
        "Many layers of cells",
        "Flattened surface cells",
        "Darker, crowded basal cells",
        "Undulating base with connective-tissue papillae",
        "Nucleated surface cells in non-keratinised epithelium",
      ],
      locations: [
        "Epidermis (keratinised)",
        "Oral cavity, pharynx and oesophagus (non-keratinised)",
        "Vagina and ectocervix",
        "Anterior surface of the cornea",
      ],
      function: "Protection against abrasion; keratinised forms also limit water loss.",
      structureFunction:
        "Cells made at the base move up and are shed from the surface, so wear is continuously repaired; many layers absorb mechanical stress.",
      confusedWith: [
        {
          topicId: "transitional",
          name: "Transitional epithelium",
          clue: "Its surface cells are large and dome-shaped, not flat, and it lines the urinary tract.",
        },
        {
          topicId: "simple-squamous",
          name: "Simple squamous epithelium",
          clue: "Only one layer of flattened cells.",
        },
        {
          topicId: "pseudostratified",
          name: "Pseudostratified columnar epithelium",
          clue: "Tall cells reaching a ciliated surface; nuclei at several levels but one cell layer.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-012",
    sourceIds: REFS,
  },
  {
    id: "transitional",
    groupId: "epithelium",
    title: "Transitional epithelium (urothelium)",
    aliases: ["transitional epithelium", "urothelium", "uroepithelium"],
    status: "published",
    reviewStatus: "draft",
    summary:
      "A stratified epithelium of the urinary tract whose large, dome-shaped surface (umbrella) cells let it stretch while staying urine-tight.",
    objectives: [
      {
        id: "o1",
        text: "Recognise many layers of rounded cells under large dome-shaped surface cells.",
      },
      {
        id: "o2",
        text: "Identify umbrella cells, the lamina propria and the bladder wall's muscle.",
      },
      { id: "o3", text: "Explain how the epithelium changes when the bladder is stretched." },
      { id: "o4", text: "Distinguish transitional from stratified squamous epithelium." },
    ],
    tissue: {
      classification:
        "Stratified epithelium unique to the urinary tract (calyces to proximal urethra).",
      organisation:
        "Basal cells, several layers of intermediate cells and large superficial (umbrella) cells. When the bladder is distended it looks only two or three cells thick and the surface cells flatten.",
      cellMorphology:
        "Rounded to polygonal cells; superficial cells large with domed apical surfaces.",
      nuclei: "Round to oval in many layers; superficial cells may have one large nucleus or two.",
      layers: "Basal · intermediate · superficial (umbrella) cells.",
      characteristicFeatures: [
        "Large, dome-shaped superficial (umbrella) cells",
        "Many layers when relaxed, fewer when stretched",
        "Surface cells not flattened in the relaxed state",
        "Lines a urinary-tract lumen with mucosal folds",
      ],
      locations: ["Renal calyces and pelvis", "Ureters", "Urinary bladder", "Proximal urethra"],
      function: "A stretchable, urine-tight barrier.",
      structureFunction:
        "Umbrella cells have rigid apical membrane plaques and tight junctions that resist urine; cells rearrange and flatten as the bladder fills.",
      confusedWith: [
        {
          topicId: "stratified-squamous",
          name: "Stratified squamous epithelium",
          clue: "Its surface cells are flat (scale-like), and its basal layer is distinct and dark.",
        },
        {
          topicId: "pseudostratified",
          name: "Pseudostratified columnar epithelium",
          clue: "Tall columnar cells and cilia; nuclei at several levels in one cell layer.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-015",
    sourceIds: REFS,
  },
  ...TISSUE_TOPICS,
];
