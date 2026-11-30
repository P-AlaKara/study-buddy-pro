import type { FeatureDef } from "../schema";
import { TISSUE_FEATURES } from "./features-tissues";

/** Canonical microscopic structures and features (general descriptions, not specimen claims). */
export const FEATURES: FeatureDef[] = [
  {
    id: "epithelium",
    name: "Epithelium",
    aliases: ["epithelial lining", "lining epithelium"],
    kind: "region",
    scale: "tissue",
    description:
      "Closely packed cells with little intercellular material, resting on a basement membrane and facing a free surface or lumen.",
    function: "Covers surfaces and lines cavities: protection, absorption, secretion and exchange.",
  },
  {
    id: "lumen",
    name: "Lumen",
    aliases: ["cavity", "free surface"],
    kind: "region",
    scale: "tissue",
    description:
      "The space enclosed by an epithelium-lined tube, duct, follicle or hollow organ. In sections it looks empty or holds secretions or debris.",
  },
  {
    id: "epithelial-cell",
    name: "Epithelial cell",
    aliases: ["cell outline"],
    kind: "cell",
    scale: "cellular",
    description:
      "One cell of an epithelium. Its height relative to its width (in section) or its outline (in surface view) gives the cell-shape name.",
  },
  {
    id: "nucleus",
    name: "Nucleus",
    aliases: ["nuclei"],
    kind: "structure",
    scale: "cellular",
    description:
      "Stains dark with haematoxylin. Its shape usually mirrors the cell's: flattened in squamous, round in cuboidal, elongated in columnar cells.",
  },
  {
    id: "basal-surface",
    name: "Basal surface",
    aliases: ["basement membrane", "basal lamina"],
    kind: "structure",
    scale: "cellular",
    description:
      "The side of an epithelium that rests on the basement membrane, opposite the free (apical) surface.",
    function: "Anchors the epithelium and separates it from the underlying connective tissue.",
  },
  {
    id: "lamina-propria",
    name: "Lamina propria",
    aliases: ["connective tissue core"],
    kind: "region",
    scale: "tissue",
    description:
      "Loose connective tissue directly beneath the epithelium of a mucosa, carrying vessels, nerves and immune cells.",
    function: "Supports and nourishes the avascular epithelium.",
  },
  {
    id: "connective-tissue",
    name: "Connective tissue",
    aliases: [],
    kind: "region",
    scale: "tissue",
    description: "Cells scattered in a matrix of fibres and ground substance.",
  },
  {
    id: "bowman-parietal-layer",
    name: "Parietal layer of Bowman's capsule",
    aliases: ["Bowman's capsule", "parietal epithelium"],
    kind: "structure",
    scale: "cellular",
    description:
      "Simple squamous epithelium forming the outer wall of the renal corpuscle, on a thick basement membrane.",
  },
  {
    id: "urinary-space",
    name: "Urinary (Bowman's) space",
    aliases: ["Bowman's space", "capsular space"],
    kind: "region",
    scale: "tissue",
    description:
      "The space between the glomerulus and the parietal layer, receiving glomerular filtrate.",
  },
  {
    id: "glomerulus",
    name: "Glomerulus",
    aliases: ["glomerular capillaries", "capillary tuft"],
    kind: "structure",
    scale: "tissue",
    description: "A tuft of capillary loops inside the renal corpuscle, covered by podocytes.",
    function: "Filters blood plasma into the urinary space.",
  },
  {
    id: "renal-tubule",
    name: "Renal tubule",
    aliases: ["tubule"],
    kind: "structure",
    scale: "tissue",
    description: "A kidney tubule cut in section: epithelial cells around a central lumen.",
  },
  {
    id: "goblet-cell",
    name: "Goblet cell",
    aliases: ["mucous cell", "goblet cells"],
    kind: "cell",
    scale: "cellular",
    description:
      "A mucus-secreting cell whose apical cytoplasm swells with pale mucin granules, compressing the nucleus toward the base.",
    function: "Secretes mucus that lubricates and protects the surface.",
  },
  {
    id: "striated-border",
    name: "Striated (brush) border",
    aliases: ["brush border", "microvilli"],
    kind: "feature",
    scale: "cellular",
    description:
      "A thin, sharply defined apical band formed by densely packed microvilli; individual microvilli are below light-microscope resolution.",
    function: "Multiplies the absorptive surface area.",
  },
  {
    id: "basal-nuclei-row",
    name: "Row of basal nuclei",
    aliases: ["basal nuclei", "nuclear row"],
    kind: "region",
    scale: "cellular",
    description:
      "In simple columnar epithelium the elongated nuclei line up at one level near the base of the cells.",
  },
  {
    id: "multilevel-nuclei",
    name: "Nuclei at several levels",
    aliases: ["nuclear zone"],
    kind: "region",
    scale: "cellular",
    description:
      "In pseudostratified epithelium nuclei of tall and short (basal) cells sit at different heights, mimicking layers.",
  },
  {
    id: "cilia",
    name: "Cilia",
    aliases: ["ciliated border", "kinocilia"],
    kind: "feature",
    scale: "cellular",
    description:
      "Motile hair-like projections on the apical surface, longer and more distinct than microvilli.",
    function: "Beat in coordinated waves to move mucus or fluid over the surface.",
  },
  {
    id: "hyaline-cartilage",
    name: "Hyaline cartilage",
    aliases: ["cartilage"],
    kind: "region",
    scale: "tissue",
    description:
      "Glassy, homogeneous matrix with chondrocytes in lacunae, surrounded by perichondrium.",
  },
  {
    id: "seromucous-glands",
    name: "Submucosal glands",
    aliases: ["seromucous glands", "glands"],
    kind: "region",
    scale: "tissue",
    description:
      "Clusters of secretory acini beneath an epithelium, opening onto the surface by ducts.",
  },
  {
    id: "submucosa",
    name: "Submucosa",
    aliases: [],
    kind: "region",
    scale: "tissue",
    description:
      "Connective-tissue layer between the mucosa and the muscle layer of a hollow organ.",
  },
  {
    id: "smooth-muscle",
    name: "Smooth muscle",
    aliases: ["muscularis", "detrusor"],
    kind: "region",
    scale: "tissue",
    description:
      "Spindle-shaped muscle cells without striations, in sheets or interlacing bundles.",
  },
  {
    id: "muscle-bundles",
    name: "Muscle bundles",
    aliases: ["muscularis externa"],
    kind: "region",
    scale: "tissue",
    description: "Bundles of muscle fibres in the wall of a hollow organ.",
  },
  {
    id: "adipose-tissue",
    name: "Adipose tissue",
    aliases: ["fat"],
    kind: "region",
    scale: "tissue",
    description:
      "Large fat cells whose lipid is dissolved during processing, leaving empty-looking spaces.",
  },
  {
    id: "basal-layer",
    name: "Basal layer",
    aliases: ["stratum basale", "germinal layer", "basal cells"],
    kind: "region",
    scale: "cellular",
    description:
      "The deepest cells of a stratified epithelium: small, crowded and dark, resting on the basement membrane.",
    function: "Divides to replace cells lost from the surface.",
  },
  {
    id: "superficial-squamous-cells",
    name: "Flattened superficial cells",
    aliases: ["surface cells", "squames"],
    kind: "region",
    scale: "cellular",
    description:
      "Surface cells of stratified squamous epithelium, flattened parallel to the surface. Nucleated if non-keratinised.",
  },
  {
    id: "umbrella-cells",
    name: "Superficial (umbrella) cells",
    aliases: ["umbrella cells", "dome cells", "facet cells"],
    kind: "region",
    scale: "cellular",
    description:
      "Large surface cells of urothelium with dome-shaped apical surfaces; some are binucleate. They flatten as the bladder stretches.",
    function: "Form the urine-tight barrier of the urinary tract.",
  },
  {
    id: "capillary",
    name: "Capillary",
    aliases: ["blood vessel"],
    kind: "structure",
    scale: "cellular",
    description:
      "A small vessel lined by endothelium, often containing red blood cells in section.",
  },
  {
    id: "ct-papilla",
    name: "Connective-tissue papilla",
    aliases: ["dermal papilla", "papilla"],
    kind: "structure",
    scale: "tissue",
    description:
      "A finger of connective tissue projecting into the base of a stratified epithelium, ringed by basal cells.",
    function: "Increases the anchoring surface and brings capillaries close to the deep layers.",
  },
  {
    id: "mucosal-fold",
    name: "Mucosal fold",
    aliases: ["fold", "villus"],
    kind: "region",
    scale: "tissue",
    description: "A fold of epithelium over a connective-tissue core projecting into a lumen.",
  },
  ...TISSUE_FEATURES,
];
