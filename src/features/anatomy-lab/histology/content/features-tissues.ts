import type { FeatureDef } from "../schema";

/**
 * Features for the connective tissue, cartilage, bone, blood, muscle, nervous tissue and organ
 * topics (added 2026-11-29). General descriptions only; what a particular image shows belongs in
 * its annotations.
 */
export const TISSUE_FEATURES: FeatureDef[] = [
  // ---------------------------------------------------------------- connective tissue proper
  {
    id: "collagen-fibres",
    name: "Collagen fibres",
    aliases: ["collagen", "collagen bundles", "collagen fibers", "white fibres"],
    kind: "structure",
    scale: "tissue",
    description:
      "Thick, wavy, unbranched fibres or bundles that stain pink with eosin (red with van Gieson, blue or green with trichromes).",
    function: "Resist pulling (tensile) forces.",
  },
  {
    id: "elastic-fibres",
    name: "Elastic fibres",
    aliases: ["elastin", "elastic fibers", "yellow fibres"],
    kind: "structure",
    scale: "tissue",
    description:
      "Thin, branching fibres that are hard to see with H&E but stain dark purple to black with elastic stains (orcein, resorcin-fuchsin, Verhoeff).",
    function: "Let tissue stretch and recoil.",
  },
  {
    id: "fibroblast",
    name: "Fibroblast",
    aliases: ["fibroblast nucleus", "fibrocyte", "tenocyte"],
    kind: "cell",
    scale: "cellular",
    description:
      "The resident cell of connective tissue. Usually only its nucleus is seen: oval to spindle-shaped and dark, lying among the fibres.",
    function: "Makes collagen, elastic fibres and ground substance.",
  },
  {
    id: "ground-substance",
    name: "Ground substance",
    aliases: ["matrix", "amorphous matrix"],
    kind: "region",
    scale: "tissue",
    description:
      "The gel of proteoglycans and water between fibres and cells. It is largely extracted during processing, so it looks empty or pale.",
    function: "Lets nutrients and cells move through the tissue.",
  },
  {
    id: "adipocyte",
    name: "Adipocyte",
    aliases: ["fat cell", "unilocular adipocyte"],
    kind: "cell",
    scale: "tissue",
    description:
      "A large, round to polygonal cell filled by one lipid droplet. Processing dissolves the lipid, so each cell looks like an empty space framed by a thin rim.",
    function: "Stores energy as fat; insulates and cushions.",
  },
  {
    id: "adipocyte-nucleus",
    name: "Adipocyte nucleus",
    aliases: ["signet-ring nucleus", "flattened nucleus"],
    kind: "structure",
    scale: "cellular",
    description:
      "Pushed to the edge of the cell by the lipid droplet and flattened against the membrane (the 'signet ring' appearance).",
  },
  {
    id: "cytoplasm-rim",
    name: "Rim of cytoplasm",
    aliases: ["cell rim", "cell membrane"],
    kind: "structure",
    scale: "cellular",
    description:
      "In adipocytes, the thin shell of cytoplasm and membrane left around the dissolved lipid droplet.",
  },
  {
    id: "reticular-fibres",
    name: "Reticular fibres",
    aliases: ["reticulin", "type III collagen", "argyrophilic fibres", "reticular fibers"],
    kind: "structure",
    scale: "tissue",
    description:
      "Fine, branching fibres of type III collagen forming a mesh. Invisible with H&E, black with silver impregnation (argyrophilic).",
    function: "Support cells in lymphoid organs, bone marrow, liver and around many cells.",
  },
  {
    id: "reticular-space",
    name: "Space in the meshwork",
    aliases: ["mesh space"],
    kind: "region",
    scale: "tissue",
    description:
      "An opening in a reticular meshwork where free cells (in lymphoid organs, mostly lymphocytes) and fluid lie.",
  },
  {
    id: "crimp",
    name: "Crimp",
    aliases: ["waviness", "crimp pattern"],
    kind: "feature",
    scale: "tissue",
    description:
      "The regular, in-phase waviness of relaxed collagen bundles in tendon and ligament; it straightens first when the tissue is loaded.",
  },
  {
    id: "ct-septum",
    name: "Connective-tissue septum",
    aliases: ["septum", "endotendineum"],
    kind: "region",
    scale: "tissue",
    description:
      "A band of looser, more cellular connective tissue dividing a tissue into bundles and carrying vessels and nerves.",
  },
  {
    id: "interstitial-space",
    name: "Interstitial space",
    aliases: ["space between fibres", "interstitium"],
    kind: "region",
    scale: "tissue",
    description:
      "The space between cells or fibres. In life it holds thin connective tissue, capillaries and nerves; in sections it often widens through shrinkage.",
  },
  // ---------------------------------------------------------------- cartilage and bone
  {
    id: "chondrocyte",
    name: "Chondrocyte",
    aliases: ["cartilage cell"],
    kind: "cell",
    scale: "cellular",
    description:
      "A cartilage cell sitting in a lacuna. It often shrinks during processing, leaving a clear crescent between cell and matrix.",
    function: "Makes and maintains the cartilage matrix.",
  },
  {
    id: "lacuna",
    name: "Lacuna",
    aliases: ["lacunae", "osteocyte lacuna"],
    kind: "structure",
    scale: "cellular",
    description:
      "A small space in cartilage or bone matrix that houses one cell (chondrocyte or osteocyte).",
  },
  {
    id: "cartilage-matrix",
    name: "Cartilage matrix",
    aliases: ["matrix", "interterritorial matrix"],
    kind: "region",
    scale: "tissue",
    description:
      "Firm, avascular matrix of collagen and proteoglycans between the lacunae. Glassy in hyaline cartilage, fibre-rich in elastic cartilage and fibrocartilage.",
  },
  {
    id: "perichondrium",
    name: "Perichondrium",
    aliases: [],
    kind: "region",
    scale: "tissue",
    description:
      "Dense connective tissue wrapping hyaline and elastic cartilage; its inner layer holds cells that can become chondrocytes. Fibrocartilage has none.",
    function: "Carries the vessels that nourish the avascular cartilage by diffusion.",
  },
  {
    id: "central-canal",
    name: "Central (Haversian) canal",
    aliases: ["Haversian canal", "osteonal canal"],
    kind: "structure",
    scale: "tissue",
    description:
      "The canal at the centre of an osteon carrying vessels and nerves. In ground sections it is empty or filled with debris.",
  },
  {
    id: "concentric-lamellae",
    name: "Concentric lamellae",
    aliases: ["osteon lamellae", "Haversian lamellae"],
    kind: "region",
    scale: "tissue",
    description:
      "Rings of mineralised matrix around a central canal; together with the canal they form an osteon.",
  },
  // ---------------------------------------------------------------- blood
  {
    id: "erythrocyte",
    name: "Erythrocyte",
    aliases: ["red blood cell", "RBC", "red cell"],
    kind: "cell",
    scale: "cellular",
    description:
      "A small, round, anucleate cell that stains pink-red, often with a paler centre (the biconcave disc seen face-on).",
    function: "Carries oxygen bound to haemoglobin.",
  },
  {
    id: "neutrophil",
    name: "Neutrophil",
    aliases: ["polymorph", "segmented neutrophil", "PMN"],
    kind: "cell",
    scale: "cellular",
    description:
      "The commonest leukocyte: a nucleus of 2–5 lobes joined by thin strands, in pale, finely granular cytoplasm.",
    function: "Phagocytoses bacteria; first responder in acute inflammation.",
  },
  {
    id: "lymphocyte",
    name: "Lymphocyte",
    aliases: ["small lymphocyte"],
    kind: "cell",
    scale: "cellular",
    description:
      "A small round cell with a dense, round nucleus that nearly fills it and a thin rim of blue cytoplasm.",
    function: "Adaptive immunity (B cells, T cells) and NK-cell killing.",
  },
  // ---------------------------------------------------------------- muscle
  {
    id: "skeletal-muscle-fibre",
    name: "Skeletal muscle fibre",
    aliases: ["muscle fibre", "myofibre", "skeletal muscle cell", "muscle fiber"],
    kind: "cell",
    scale: "tissue",
    description:
      "A long, unbranched, cylindrical multinucleate cell with cross-striations and nuclei at its periphery.",
  },
  {
    id: "cross-striations",
    name: "Cross-striations",
    aliases: ["striations", "A and I bands", "banding"],
    kind: "feature",
    scale: "cellular",
    description:
      "Alternating dark (A) and light (I) bands across skeletal and cardiac muscle cells, made by the regular arrangement of myofilaments.",
  },
  {
    id: "peripheral-nucleus",
    name: "Peripheral nucleus",
    aliases: ["subsarcolemmal nucleus"],
    kind: "structure",
    scale: "cellular",
    description:
      "In skeletal muscle the many flattened nuclei lie just under the cell membrane, at the edge of the fibre.",
  },
  {
    id: "cardiac-muscle-cell",
    name: "Cardiac muscle cell",
    aliases: ["cardiomyocyte", "cardiac myocyte", "cardiac fibre"],
    kind: "cell",
    scale: "tissue",
    description:
      "A branched, striated cell with one or two central nuclei, joined end to end with neighbours at intercalated discs.",
  },
  {
    id: "central-nucleus",
    name: "Central nucleus",
    aliases: ["centrally placed nucleus"],
    kind: "structure",
    scale: "cellular",
    description:
      "A nucleus in the middle of the cell, as in cardiac and smooth muscle (skeletal muscle nuclei are peripheral).",
  },
  {
    id: "smooth-muscle-nucleus",
    name: "Smooth muscle nucleus",
    aliases: ["cigar-shaped nucleus", "elongated nucleus"],
    kind: "structure",
    scale: "cellular",
    description:
      "A single, central, elongated nucleus with rounded ends ('cigar-shaped'); it may look corkscrewed in contracted cells.",
  },
  // ---------------------------------------------------------------- nervous tissue
  {
    id: "neuron-cell-body",
    name: "Neuron cell body",
    aliases: ["perikaryon", "soma", "cell body"],
    kind: "cell",
    scale: "tissue",
    description:
      "The part of a neuron around its nucleus. Motor neuron cell bodies are large, with basophilic Nissl substance and several tapering processes.",
  },
  {
    id: "nucleolus",
    name: "Nucleolus",
    aliases: ["nucleoli"],
    kind: "structure",
    scale: "cellular",
    description:
      "A dense, dark spot inside the nucleus where ribosomes are assembled; very prominent in large, active neurons.",
  },
  {
    id: "dendrite",
    name: "Dendrite",
    aliases: ["dendrites", "neuronal process"],
    kind: "structure",
    scale: "cellular",
    description:
      "A branching process that receives signals; near the cell body it is thick, tapers and contains Nissl substance (unlike the axon hillock).",
  },
  {
    id: "glial-nucleus",
    name: "Glial cell nucleus",
    aliases: ["glia", "neuroglia", "glial cells"],
    kind: "structure",
    scale: "cellular",
    description:
      "Small round or oval nuclei of supporting cells (astrocytes, oligodendrocytes, microglia) scattered around neurons; their cytoplasm is rarely visible.",
  },
  {
    id: "nerve-fascicle",
    name: "Nerve fascicle",
    aliases: ["fascicle", "nerve bundle"],
    kind: "region",
    scale: "tissue",
    description:
      "A bundle of nerve fibres (axons with their Schwann cells) in endoneurium, wrapped by perineurium.",
  },
  {
    id: "myelinated-axon",
    name: "Myelinated nerve fibre",
    aliases: ["myelinated axon", "myelin sheath", "nerve fibre"],
    kind: "structure",
    scale: "cellular",
    description:
      "An axon wrapped in myelin by a Schwann cell. In routine sections the myelin dissolves, leaving a small axon in a clear ring; osmium tetroxide preserves it and stains it black.",
    function: "Myelin speeds conduction (impulses jump between nodes of Ranvier).",
  },
  {
    id: "perineurium",
    name: "Perineurium",
    aliases: [],
    kind: "region",
    scale: "tissue",
    description:
      "A thin sheath of flattened cells in layers around each fascicle; its tight junctions form the blood–nerve barrier.",
  },
  {
    id: "epineurium",
    name: "Epineurium",
    aliases: [],
    kind: "region",
    scale: "tissue",
    description:
      "The outer connective tissue of a nerve, binding fascicles together and carrying vessels and fat.",
  },
  {
    id: "blood-vessel",
    name: "Blood vessel",
    aliases: ["vessel", "arteriole", "venule"],
    kind: "structure",
    scale: "tissue",
    description:
      "A tube lined by endothelium; larger vessels have a muscular wall and may contain blood cells.",
  },
  {
    id: "corpuscle-lamellae",
    name: "Lamellae of the corpuscle",
    aliases: ["capsular lamellae", "onion-skin lamellae"],
    kind: "region",
    scale: "tissue",
    description:
      "Concentric layers of flattened cells with fluid between them, arranged like the layers of an onion around the nerve ending.",
    function: "Filter out slow pressure so that the ending responds to vibration.",
  },
  {
    id: "inner-core",
    name: "Inner core",
    aliases: ["central core", "nerve ending"],
    kind: "structure",
    scale: "tissue",
    description:
      "The centre of a lamellar corpuscle, where the unmyelinated nerve ending lies within closely packed inner lamellae.",
  },
  {
    id: "corpuscle-capsule",
    name: "Outer capsule",
    aliases: ["capsule"],
    kind: "region",
    scale: "tissue",
    description:
      "The denser outermost lamellae of a corpuscle, continuous with the perineurium of its nerve.",
  },
  // ---------------------------------------------------------------- organs
  {
    id: "epidermis",
    name: "Epidermis",
    aliases: ["keratinised stratified squamous epithelium"],
    kind: "region",
    scale: "tissue",
    description:
      "The keratinised stratified squamous epithelium of skin, with basal, spinous, granular and cornified layers.",
  },
  {
    id: "stratum-corneum",
    name: "Stratum corneum",
    aliases: ["keratin layer", "cornified layer", "keratin"],
    kind: "region",
    scale: "tissue",
    description:
      "Layers of dead, flattened, anucleate cells filled with keratin; often looks flaky ('basket-weave') in thin skin.",
    function: "Waterproof, abrasion-resistant barrier.",
  },
  {
    id: "reticular-dermis",
    name: "Reticular dermis",
    aliases: ["deep dermis"],
    kind: "region",
    scale: "tissue",
    description:
      "The thick, deep layer of the dermis: dense irregular connective tissue with coarse collagen bundles running in many directions.",
  },
  {
    id: "fibromuscular-stroma",
    name: "Fibromuscular stroma",
    aliases: ["stroma"],
    kind: "region",
    scale: "tissue",
    description:
      "Supporting tissue of interwoven smooth muscle and collagen around glands, characteristic of the prostate.",
    function: "Contracts to expel secretions.",
  },
  {
    id: "intestinal-crypt",
    name: "Intestinal crypt",
    aliases: ["crypt", "crypt of Lieberkühn", "intestinal gland"],
    kind: "structure",
    scale: "tissue",
    description:
      "A straight tubular gland opening onto the intestinal surface, lined by simple columnar epithelium rich in goblet cells. Cut across it looks like a ring around a small lumen.",
  },
  {
    id: "lymphoid-aggregate",
    name: "Lymphoid aggregate",
    aliases: ["lymphoid follicle", "lymphoid nodule", "GALT", "MALT"],
    kind: "region",
    scale: "tissue",
    description:
      "A dense, unencapsulated collection of lymphocytes in a mucosa, part of mucosa-associated lymphoid tissue.",
    function: "Samples antigens from the lumen and starts local immune responses.",
  },
];
