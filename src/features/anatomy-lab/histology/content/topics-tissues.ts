import type { TopicDef } from "../schema";

const REFS = ["ross-pawlina", "junqueira-mescher", "wheater"];

/**
 * Connective tissue, cartilage, bone, blood, muscle, nervous tissue and first organ topics
 * (added 2026-11-29). General histology only — claims about a particular image belong in
 * specimens and annotations. AI-drafted, published ahead of expert review (reviewStatus "draft").
 */
const topic = (t: Omit<TopicDef, "status" | "reviewStatus" | "sourceIds">): TopicDef => ({
  status: "published",
  reviewStatus: "draft",
  sourceIds: REFS,
  ...t,
});

export const TISSUE_TOPICS: TopicDef[] = [
  // ================================================================ connective tissue proper
  topic({
    id: "loose-areolar",
    groupId: "connective-tissue",
    title: "Loose (areolar) connective tissue",
    aliases: ["areolar tissue", "loose connective tissue", "areolar connective tissue"],
    summary:
      "A loose weave of collagen and elastic fibres with scattered cells in plenty of ground substance. It fills spaces, binds tissues together and lies under most epithelia.",
    objectives: [
      { id: "o1", text: "Tell broad wavy collagen fibres from thin branching elastic fibres." },
      { id: "o2", text: "Recognise fibroblast nuclei lying among the fibres." },
      { id: "o3", text: "Explain why loose connective tissue has so much 'empty' space." },
      { id: "o4", text: "Distinguish it from dense irregular connective tissue." },
    ],
    tissue: {
      classification: "Connective tissue proper, loose type.",
      organisation:
        "Fibres run in all directions with wide spaces between them; cells are scattered rather than packed.",
      cellMorphology:
        "Mostly fibroblasts (spindle-shaped, usually only the nucleus is visible), with macrophages, mast cells, plasma cells and other immune cells.",
      nuclei: "Oval to elongated fibroblast nuclei, spread thinly through the field.",
      extracellularMatrix:
        "Collagen fibres (thick, wavy, eosinophilic), elastic fibres (thin, branching; need special stains) and abundant ground substance.",
      characteristicFeatures: [
        "Fibres loosely arranged in every direction",
        "Much ground substance between fibres",
        "Few, scattered cells",
      ],
      locations: [
        "Lamina propria of mucosae",
        "Around vessels and nerves",
        "Papillary dermis",
        "Between muscles and organs",
      ],
      function: "Binds and supports, carries vessels and nerves, and hosts immune defence.",
      structureFunction:
        "The open, watery matrix lets nutrients diffuse to epithelia above and lets immune cells move freely to meet invaders.",
      confusedWith: [
        {
          topicId: "dense-irregular",
          name: "Dense irregular connective tissue",
          clue: "Collagen bundles are thick and packed, with little space or ground substance between them.",
        },
        {
          topicId: "reticular",
          name: "Reticular tissue",
          clue: "A fine black meshwork in silver stains, crowded with free cells rather than open spaces.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-018",
  }),
  topic({
    id: "adipose",
    groupId: "connective-tissue",
    title: "Adipose tissue",
    aliases: [
      "fat",
      "white adipose tissue",
      "unilocular adipose tissue",
      "adipose connective tissue",
    ],
    summary:
      "Large fat cells packed together like a honeycomb. Their lipid dissolves during processing, so each cell looks empty, framed by a thin rim with a flattened nucleus.",
    objectives: [
      { id: "o1", text: "Recognise adipocytes as large, empty-looking polygonal spaces." },
      { id: "o2", text: "Find the flattened, peripheral ('signet-ring') nucleus." },
      { id: "o3", text: "Explain why the cells look empty in routine sections." },
    ],
    tissue: {
      classification: "Specialised connective tissue (white, unilocular adipose tissue).",
      organisation:
        "Closely packed adipocytes in lobules separated by thin connective-tissue septa carrying capillaries.",
      cellMorphology:
        "Very large cells, round in isolation and polygonal where packed, each filled by a single lipid droplet.",
      nuclei: "One flattened nucleus pressed against the cell edge.",
      extracellularMatrix: "Scanty: a thin reticular network around each cell and fine septa.",
      characteristicFeatures: [
        "Honeycomb of empty-looking cells",
        "Thin rim of cytoplasm around each cell",
        "Flattened peripheral nuclei",
      ],
      locations: [
        "Subcutaneous tissue (hypodermis)",
        "Around kidneys and in mesenteries",
        "Bone marrow",
        "Breast",
      ],
      function: "Energy storage, insulation, cushioning and hormone secretion (e.g. leptin).",
      structureFunction:
        "One large droplet per cell packs the most lipid into the least tissue; the thin cytoplasm costs little to maintain.",
      confusedWith: [
        {
          name: "Empty spaces from tearing or shrinkage",
          clue: "Adipocytes are regular polygons with a continuous rim and occasional flattened nuclei; artefact spaces are irregular.",
        },
        {
          name: "Mucous glands or goblet cells",
          clue: "Mucous cells are much smaller, sit in epithelia and contain pale, faintly stained mucin rather than empty space.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-020",
  }),
  topic({
    id: "reticular",
    groupId: "connective-tissue",
    title: "Reticular connective tissue",
    aliases: ["reticular tissue", "reticulin", "reticular fibres"],
    summary:
      "A fine, branching meshwork of type III collagen fibres that forms the scaffold of lymphoid organs and bone marrow. It is invisible with H&E and turns black with silver stains.",
    objectives: [
      {
        id: "o1",
        text: "Recognise reticular fibres as a black, branching mesh in a silver stain.",
      },
      { id: "o2", text: "Relate the meshwork to the free cells held in its spaces." },
      { id: "o3", text: "Name organs whose framework is reticular tissue." },
    ],
    tissue: {
      classification: "Specialised connective tissue built of reticular fibres.",
      organisation:
        "A three-dimensional network of thin fibres made and wrapped by reticular cells; free cells fill the spaces.",
      cellMorphology:
        "Reticular cells (stellate fibroblasts) along the fibres; in lymphoid organs the spaces are packed with lymphocytes.",
      nuclei:
        "Mostly the small, round, dark nuclei of the free cells; reticular-cell nuclei are paler and oval.",
      extracellularMatrix:
        "Reticular fibres (type III collagen coated with glycoproteins), which bind silver salts (argyrophilic).",
      characteristicFeatures: [
        "Black branching fibres with silver impregnation",
        "A mesh rather than bundles",
        "Spaces crowded with free cells",
      ],
      locations: ["Lymph nodes", "Spleen", "Bone marrow", "Liver (around sinusoids)"],
      function: "A flexible scaffold that holds cells while letting fluid and cells pass through.",
      structureFunction:
        "Fine fibres make a sieve-like framework: lymph and blood percolate through it and immune cells can migrate along it.",
      confusedWith: [
        {
          topicId: "loose-areolar",
          name: "Loose (areolar) connective tissue",
          clue: "Areolar tissue has broad collagen bundles and thin elastic fibres in open ground substance, not a fine black mesh packed with cells.",
        },
        {
          name: "Elastic fibres",
          clue: "Elastic fibres also stain dark with special stains, but they run as single wavy fibres, not a mesh of short branches.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-022",
  }),
  topic({
    id: "dense-regular",
    groupId: "connective-tissue",
    title: "Dense regular connective tissue",
    aliases: [
      "dense regular",
      "tendon",
      "ligament",
      "white fibrous tissue",
      "dense regular collagenous tissue",
    ],
    summary:
      "Thick collagen bundles packed in parallel, with rows of flattened fibroblasts squeezed between them. It is built to resist pulling in one direction.",
    objectives: [
      { id: "o1", text: "Recognise parallel, tightly packed collagen bundles." },
      { id: "o2", text: "Find the rows of flattened fibroblast nuclei between bundles." },
      { id: "o3", text: "Explain crimp and why tendon is poorly vascularised." },
    ],
    tissue: {
      classification: "Connective tissue proper, dense regular (collagenous) type.",
      organisation:
        "Collagen bundles all aligned along the line of pull; fibroblasts (tenocytes) in rows between them; loose septa carry vessels.",
      cellMorphology: "Fibroblasts flattened between bundles; their cytoplasm is barely visible.",
      nuclei: "Thin, dark, elongated nuclei in rows parallel to the fibres.",
      extracellularMatrix: "Almost entirely type I collagen with little ground substance.",
      characteristicFeatures: [
        "Parallel collagen bundles",
        "Rows of flattened nuclei",
        "Regular waviness (crimp) when relaxed",
      ],
      locations: ["Tendons", "Ligaments", "Aponeuroses"],
      function: "Transmits and resists high tensile loads along one axis.",
      structureFunction:
        "Aligning every bundle with the pull gives maximal strength in that direction; crimp gives a little initial give.",
      confusedWith: [
        {
          topicId: "smooth-muscle",
          name: "Smooth muscle",
          clue: "Smooth muscle cells have plump cigar-shaped nuclei inside pink cytoplasm, far more nuclei, and no crimp.",
        },
        {
          topicId: "dense-irregular",
          name: "Dense irregular connective tissue",
          clue: "Its bundles run in many directions rather than all in parallel.",
        },
        {
          topicId: "peripheral-nerve",
          name: "Peripheral nerve (longitudinal section)",
          clue: "Nerve fibres are wavy too, but have more nuclei, a frothy (myelin) look and are wrapped in perineurium.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-024",
  }),
  topic({
    id: "dense-irregular",
    groupId: "connective-tissue",
    title: "Dense irregular connective tissue",
    aliases: [
      "dense irregular",
      "dermis",
      "reticular dermis",
      "dense irregular collagenous tissue",
    ],
    summary:
      "Thick collagen bundles packed closely but running in many directions, with few cells. It resists pulling from any direction, as in the dermis and organ capsules.",
    objectives: [
      { id: "o1", text: "Recognise thick collagen bundles cut in different directions." },
      { id: "o2", text: "Spot elastic fibres among them in an elastic stain." },
      { id: "o3", text: "Compare it with loose and dense regular connective tissue." },
    ],
    tissue: {
      classification: "Connective tissue proper, dense irregular type.",
      organisation:
        "Coarse collagen bundles interwoven in three dimensions, so some are cut lengthways and others across or obliquely.",
      cellMorphology: "Sparse fibroblasts between the bundles.",
      nuclei: "Few, small, dark nuclei.",
      extracellularMatrix:
        "Mostly type I collagen bundles with some elastic fibres and little ground substance.",
      characteristicFeatures: [
        "Thick bundles in many orientations",
        "Few cells and little ground substance",
        "Elastic fibres among the collagen (seen with elastic stains)",
      ],
      locations: [
        "Reticular dermis",
        "Capsules of organs (kidney, liver, lymph nodes)",
        "Periosteum and perichondrium",
        "Submucosa of the gut",
      ],
      function: "Strength against stresses that come from varying directions.",
      structureFunction:
        "Interweaving bundles in all planes spreads load from any direction, at the cost of the single-axis strength of tendon.",
      confusedWith: [
        {
          topicId: "loose-areolar",
          name: "Loose (areolar) connective tissue",
          clue: "Fibres are thinner and more widely spaced, with more cells and more ground substance.",
        },
        {
          topicId: "dense-regular",
          name: "Dense regular connective tissue",
          clue: "All bundles run in parallel, with rows of flattened nuclei between them.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-026",
  }),
  // ================================================================ cartilage
  topic({
    id: "hyaline-cartilage",
    groupId: "cartilage",
    title: "Hyaline cartilage",
    aliases: ["hyaline", "articular cartilage", "costal cartilage", "tracheal cartilage"],
    summary:
      "Chondrocytes in lacunae within a smooth, glassy matrix, wrapped by perichondrium. It is firm but flexible and is the template for most of the skeleton.",
    objectives: [
      { id: "o1", text: "Recognise chondrocytes sitting in lacunae." },
      { id: "o2", text: "Describe the homogeneous, glassy matrix." },
      { id: "o3", text: "Find the perichondrium and explain how cartilage is nourished." },
      { id: "o4", text: "Tell hyaline from elastic cartilage and fibrocartilage." },
    ],
    tissue: {
      classification: "Specialised connective tissue: cartilage (hyaline type).",
      organisation:
        "Chondrocytes, singly or in small isogenous groups, scattered through matrix; flattened young cells near the perichondrium, rounder cells deeper.",
      cellMorphology:
        "Rounded cells in lacunae; they often shrink during processing, leaving a clear space.",
      nuclei: "Round to oval, one per cell.",
      extracellularMatrix:
        "Type II collagen fibrils too fine to see, in abundant proteoglycan-rich ground substance — hence the glassy look.",
      characteristicFeatures: [
        "Glassy, featureless matrix",
        "Cells in lacunae, sometimes in pairs or small groups",
        "Perichondrium (except on articular surfaces)",
      ],
      locations: [
        "Trachea and bronchi",
        "Articular surfaces of joints",
        "Costal cartilages",
        "Nose and larynx",
        "Growth plates and fetal skeleton",
      ],
      function: "Firm, smooth support that resists compression and allows growth.",
      structureFunction:
        "Water bound by proteoglycans makes the matrix resist compression; with no vessels, cells depend on diffusion from the perichondrium or synovial fluid.",
      confusedWith: [
        {
          topicId: "elastic-cartilage",
          name: "Elastic cartilage",
          clue: "Its matrix is full of dark elastic fibres in an elastic stain; the cells are often larger and more crowded.",
        },
        {
          topicId: "fibrocartilage",
          name: "Fibrocartilage",
          clue: "Visible collagen bundles with cells in rows, and no perichondrium.",
        },
        {
          topicId: "compact-bone",
          name: "Bone",
          clue: "Bone matrix is laid down in lamellae around canals, and its lacunae connect by canaliculi.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-028",
  }),
  topic({
    id: "elastic-cartilage",
    groupId: "cartilage",
    title: "Elastic cartilage",
    aliases: ["yellow cartilage", "elastic"],
    summary:
      "Cartilage whose matrix is packed with elastic fibres around the lacunae. It bends and springs back, as in the external ear and epiglottis.",
    objectives: [
      { id: "o1", text: "Recognise the dense network of elastic fibres in an elastic stain." },
      { id: "o2", text: "Find chondrocytes in lacunae and the perichondrium." },
      { id: "o3", text: "Name where elastic cartilage is found and why." },
    ],
    tissue: {
      classification: "Specialised connective tissue: cartilage (elastic type).",
      organisation:
        "Closely packed lacunae with chondrocytes in a matrix threaded by branching elastic fibres; perichondrium surrounds it.",
      cellMorphology: "Large, rounded chondrocytes, often more crowded than in hyaline cartilage.",
      nuclei: "Round, one per cell.",
      extracellularMatrix:
        "Type II collagen and ground substance as in hyaline cartilage, plus a dense network of elastic fibres.",
      characteristicFeatures: [
        "Dark elastic fibres in the matrix (elastic stains)",
        "Crowded, large chondrocytes in lacunae",
        "Perichondrium present",
      ],
      locations: [
        "External ear (auricle)",
        "External acoustic meatus",
        "Epiglottis",
        "Auditory tube",
      ],
      function: "Flexible support that returns to its shape after bending.",
      structureFunction:
        "Elastic fibres store and release energy when the cartilage bends, so the ear and epiglottis spring back.",
      confusedWith: [
        {
          topicId: "hyaline-cartilage",
          name: "Hyaline cartilage",
          clue: "Its matrix looks glassy and featureless; with H&E alone the two can look alike, so use an elastic stain and the location.",
        },
        {
          topicId: "fibrocartilage",
          name: "Fibrocartilage",
          clue: "Coarse collagen bundles with cells in rows, no perichondrium.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-031",
  }),
  topic({
    id: "fibrocartilage",
    groupId: "cartilage",
    title: "Fibrocartilage",
    aliases: ["fibrous cartilage", "intervertebral disc", "meniscus"],
    summary:
      "A blend of dense collagen bundles and cartilage: rows of chondrocytes in small lacunae between thick fibres, with no perichondrium. It resists both compression and tension.",
    objectives: [
      {
        id: "o1",
        text: "Recognise chondrocytes in lacunae lying between coarse collagen bundles.",
      },
      { id: "o2", text: "Note the absence of a perichondrium." },
      { id: "o3", text: "Relate its structure to the intervertebral disc and menisci." },
    ],
    tissue: {
      classification: "Specialised connective tissue: cartilage (fibrocartilage).",
      organisation:
        "Chondrocytes singly, in pairs or in rows between parallel or interlacing type I collagen bundles; often blends with dense connective tissue.",
      cellMorphology:
        "Small rounded chondrocytes with a thin rim of cartilage matrix; fibroblast-like cells in between.",
      nuclei: "Round chondrocyte nuclei, often aligned in rows.",
      extracellularMatrix:
        "Dense type I collagen bundles with smaller amounts of type II collagen and proteoglycan around the cells.",
      characteristicFeatures: [
        "Coarse collagen bundles visible in the matrix",
        "Chondrocytes in rows between bundles",
        "No perichondrium",
      ],
      locations: [
        "Intervertebral discs (annulus fibrosus)",
        "Pubic symphysis",
        "Menisci of the knee",
        "Some tendon insertions",
      ],
      function: "Withstands compression and tension and resists shearing.",
      structureFunction:
        "Collagen bundles resist pulling and shear while the cartilage around the cells resists compression — ideal for discs and joint pads.",
      confusedWith: [
        {
          topicId: "dense-regular",
          name: "Dense regular connective tissue",
          clue: "Tendon has flattened fibroblast nuclei squeezed between bundles, not rounded cells sitting in lacunae.",
        },
        {
          topicId: "hyaline-cartilage",
          name: "Hyaline cartilage",
          clue: "The matrix is glassy with no visible bundles, and a perichondrium is present.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-034",
  }),
  // ================================================================ bone
  topic({
    id: "compact-bone",
    groupId: "bone",
    title: "Compact bone",
    aliases: ["cortical bone", "lamellar bone", "osteon", "Haversian system", "ground bone"],
    summary:
      "Bone built of osteons: concentric lamellae of mineralised matrix around a central canal, with osteocytes in lacunae linked by canaliculi.",
    objectives: [
      { id: "o1", text: "Recognise an osteon with its central canal and concentric lamellae." },
      { id: "o2", text: "Find lacunae and the canaliculi radiating from them." },
      { id: "o3", text: "Explain how osteocytes far from vessels are nourished." },
      { id: "o4", text: "Understand what a ground section can and cannot show." },
    ],
    tissue: {
      classification: "Specialised connective tissue: bone (compact, lamellar).",
      organisation:
        "Cylindrical osteons (Haversian systems) parallel to the long axis, with interstitial lamellae between them and circumferential lamellae at the surfaces.",
      cellMorphology:
        "Osteocytes in lacunae between lamellae, with fine processes in canaliculi; osteoblasts and osteoclasts on surfaces.",
      nuclei:
        "Not visible in ground sections, which contain no cells; in decalcified sections osteocyte nuclei are small and dark.",
      extracellularMatrix:
        "Type I collagen mineralised with calcium phosphate (hydroxyapatite), laid down in lamellae.",
      characteristicFeatures: [
        "Central canals ringed by concentric lamellae",
        "Lacunae arranged in circles",
        "Canaliculi radiating from lacunae",
        "Cement lines bounding osteons",
      ],
      locations: ["Shafts (diaphyses) of long bones", "Outer cortex of all bones"],
      function: "Rigid support, protection and a mineral reservoir.",
      structureFunction:
        "Osteocytes are sealed in mineral, so canaliculi connect each one to the central canal: nutrients pass cell to cell along this network.",
      confusedWith: [
        {
          name: "Spongy (trabecular) bone",
          clue: "Thin trabeculae separated by marrow spaces, usually without osteons.",
        },
        {
          topicId: "hyaline-cartilage",
          name: "Hyaline cartilage",
          clue: "Cartilage lacunae have no canaliculi and the matrix is not arranged in lamellae around canals.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-036",
  }),
  // ================================================================ blood
  topic({
    id: "blood-smear",
    groupId: "blood",
    title: "Peripheral blood smear",
    aliases: [
      "blood",
      "blood film",
      "blood cells",
      "leukocytes",
      "white blood cells",
      "erythrocytes",
    ],
    summary:
      "A thin film of blood on a slide: countless pink, anucleate red cells, scattered white cells identified by nucleus and granules, and tiny platelets.",
    objectives: [
      { id: "o1", text: "Recognise erythrocytes and their central pallor." },
      { id: "o2", text: "Identify a neutrophil by its lobed nucleus." },
      { id: "o3", text: "Identify a lymphocyte by its round nucleus and scant cytoplasm." },
      { id: "o4", text: "Know the normal relative numbers of the white cells." },
    ],
    tissue: {
      classification: "Specialised connective tissue: blood (cells suspended in plasma).",
      organisation:
        "Cells spread one layer thick; red cells vastly outnumber white cells (roughly 600–1000 : 1).",
      cellMorphology:
        "Erythrocytes: biconcave discs about 7.5 µm across. Leukocytes: larger nucleated cells. Platelets: small purple fragments.",
      nuclei:
        "None in mature red cells; lobed in neutrophils, bilobed in eosinophils, round in lymphocytes, kidney-shaped in monocytes.",
      extracellularMatrix: "Plasma, which is not seen in a dried smear.",
      characteristicFeatures: [
        "Anucleate red cells with central pallor",
        "Neutrophils with 2–5 nuclear lobes",
        "Lymphocytes with a round dense nucleus",
      ],
      locations: ["Circulating blood (smear prepared from a finger prick or venous sample)"],
      function: "Transport of gases, nutrients and wastes; defence; haemostasis.",
      structureFunction:
        "The biconcave red cell maximises surface for gas exchange and can fold through capillaries; lobed neutrophil nuclei help the cell squeeze out of vessels.",
      confusedWith: [
        {
          name: "Neutrophil versus eosinophil",
          clue: "Eosinophils usually have two lobes and coarse orange-red granules; neutrophils have more lobes and faint granules.",
        },
        {
          name: "Lymphocyte versus monocyte",
          clue: "Monocytes are larger, with more grey-blue cytoplasm and a folded or kidney-shaped nucleus.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-038",
  }),
  // ================================================================ muscle
  topic({
    id: "skeletal-muscle",
    groupId: "muscle",
    title: "Skeletal muscle",
    aliases: ["striated muscle", "voluntary muscle", "skeletal muscle tissue"],
    summary:
      "Long, unbranched, cylindrical fibres with regular cross-striations and many nuclei pushed to the edge of each fibre.",
    objectives: [
      { id: "o1", text: "Recognise cross-striations in a longitudinal fibre." },
      { id: "o2", text: "Find the flattened, peripheral nuclei." },
      { id: "o3", text: "Recognise fascicles and perimysium in cross-section." },
      { id: "o4", text: "Tell skeletal from cardiac and smooth muscle." },
    ],
    tissue: {
      classification: "Muscle tissue: striated, voluntary (skeletal).",
      organisation:
        "Fibres bundled into fascicles; endomysium around each fibre, perimysium around fascicles, epimysium around the muscle.",
      cellMorphology:
        "Very long multinucleate cells (syncytia) of fairly uniform width, unbranched, with cross-striations.",
      nuclei: "Many per fibre, flattened, at the periphery just under the sarcolemma.",
      characteristicFeatures: [
        "Regular cross-striations",
        "Peripheral nuclei",
        "Unbranched fibres of even width",
        "Polygonal fibre profiles in cross-section",
      ],
      locations: ["Skeletal muscles", "Tongue", "Upper oesophagus", "Extraocular muscles"],
      function: "Voluntary, fast and forceful contraction.",
      structureFunction:
        "Sarcomeres in register produce the striations and allow fast, powerful contraction along the fibre's whole length.",
      confusedWith: [
        {
          topicId: "cardiac-muscle",
          name: "Cardiac muscle",
          clue: "Branching cells with one or two central nuclei and intercalated discs.",
        },
        {
          topicId: "smooth-muscle",
          name: "Smooth muscle",
          clue: "Spindle-shaped cells with one central nucleus and no striations.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-040",
  }),
  topic({
    id: "cardiac-muscle",
    groupId: "muscle",
    title: "Cardiac muscle",
    aliases: ["myocardium", "heart muscle", "cardiomyocytes"],
    summary:
      "Branching, striated cells with one or two central nuclei, joined end to end by intercalated discs, among a rich capillary network.",
    objectives: [
      { id: "o1", text: "Find the central nucleus of a cardiac muscle cell." },
      { id: "o2", text: "Recognise branching and the dense capillary supply." },
      { id: "o3", text: "Know what intercalated discs are and why they matter." },
      { id: "o4", text: "Tell cardiac from skeletal muscle." },
    ],
    tissue: {
      classification: "Muscle tissue: striated, involuntary (cardiac).",
      organisation:
        "Cells joined end to end into branching fibres that form a network; delicate endomysium with many capillaries between them.",
      cellMorphology: "Branched cells with striations (often fainter than in skeletal muscle).",
      nuclei: "One or two per cell, central, oval, often with a pale perinuclear zone.",
      characteristicFeatures: [
        "Central nuclei",
        "Branching fibres",
        "Intercalated discs (best seen with special stains)",
        "Many capillaries between fibres",
      ],
      locations: ["Myocardium of the heart", "Proximal walls of the great veins"],
      function: "Rhythmic, involuntary, tireless contraction that pumps blood.",
      structureFunction:
        "Gap junctions in the intercalated discs let excitation pass cell to cell, so the myocardium contracts as a coordinated unit.",
      confusedWith: [
        {
          topicId: "skeletal-muscle",
          name: "Skeletal muscle",
          clue: "Nuclei lie at the edge of long, unbranched fibres.",
        },
        {
          topicId: "smooth-muscle",
          name: "Smooth muscle",
          clue: "No striations; spindle-shaped cells with cigar-shaped nuclei.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-042",
  }),
  topic({
    id: "smooth-muscle",
    groupId: "muscle",
    title: "Smooth muscle",
    aliases: ["visceral muscle", "involuntary muscle", "non-striated muscle"],
    summary:
      "Spindle-shaped cells with one central, cigar-shaped nucleus and no striations, packed in sheets or bundles in the walls of hollow organs and vessels.",
    objectives: [
      { id: "o1", text: "Recognise spindle-shaped cells with central elongated nuclei." },
      { id: "o2", text: "Confirm the absence of striations." },
      { id: "o3", text: "Recognise isolated smooth muscle cells in a teased preparation." },
      { id: "o4", text: "Tell smooth muscle from dense regular connective tissue." },
    ],
    tissue: {
      classification: "Muscle tissue: non-striated, involuntary (smooth).",
      organisation:
        "Cells overlap, tapered ends between the thick middles of neighbours, forming sheets or interlacing bundles.",
      cellMorphology:
        "Fusiform (spindle-shaped) cells with eosinophilic cytoplasm and no striations.",
      nuclei:
        "One per cell, central, elongated with rounded ends; may corkscrew when the cell contracts.",
      characteristicFeatures: [
        "No striations",
        "Single central cigar-shaped nucleus",
        "Spindle cells in sheets or bundles",
      ],
      locations: [
        "Walls of the gut, airways, bladder and uterus",
        "Tunica media of blood vessels",
        "Arrector pili muscles, iris",
      ],
      function: "Slow, sustained, involuntary contraction (peristalsis, vessel tone).",
      structureFunction:
        "Overlapping cells linked by gap junctions contract slowly but can hold tension for long periods with little energy.",
      confusedWith: [
        {
          topicId: "dense-regular",
          name: "Dense regular connective tissue",
          clue: "Fibroblast nuclei are thin and dark between pale collagen bundles; smooth muscle nuclei are plump and sit in pink cytoplasm.",
        },
        {
          topicId: "skeletal-muscle",
          name: "Skeletal muscle",
          clue: "Cross-striations and peripheral nuclei.",
        },
        {
          topicId: "peripheral-nerve",
          name: "Peripheral nerve",
          clue: "Wavy, frothy-looking fibres with Schwann cell nuclei, wrapped in perineurium.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-045",
  }),
  // ================================================================ nervous tissue
  topic({
    id: "neurons",
    groupId: "nervous-tissue",
    title: "Neurons (motor neuron)",
    aliases: ["neuron", "nerve cell", "motor neuron", "multipolar neuron", "spinal cord smear"],
    summary:
      "A large multipolar motor neuron: a big cell body with a pale nucleus and dark nucleolus, several tapering processes, and small glial nuclei all around.",
    objectives: [
      { id: "o1", text: "Recognise a neuron cell body and its prominent nucleolus." },
      { id: "o2", text: "Identify dendrites as thick, tapering processes." },
      { id: "o3", text: "Tell glial nuclei from neurons." },
    ],
    tissue: {
      classification: "Nervous tissue: neurons with supporting glia.",
      organisation:
        "Neuron cell bodies scattered among a feltwork of processes (neuropil) and glial cells.",
      cellMorphology:
        "Motor neurons are multipolar: a large cell body with several dendrites and one axon; basophilic Nissl substance fills the cell body and dendrites.",
      nuclei:
        "Large, round, pale (euchromatic) nucleus with a prominent nucleolus; glial nuclei are much smaller and darker.",
      characteristicFeatures: [
        "Very large cell body",
        "Pale nucleus with a dark nucleolus",
        "Several tapering processes",
        "Many small glial nuclei around it",
      ],
      locations: ["Ventral horn of the spinal cord", "Brainstem motor nuclei", "Motor cortex"],
      function: "Receives, integrates and transmits signals; motor neurons drive skeletal muscle.",
      structureFunction:
        "A huge cell body with abundant rough ER (Nissl substance) and a large nucleolus supports protein synthesis for an axon that may be a metre long.",
      confusedWith: [
        {
          name: "Glial cells",
          clue: "Glia show only small nuclei, without a large cell body or long tapering processes.",
        },
        {
          topicId: "smooth-muscle",
          name: "Smooth muscle cell",
          clue: "A single spindle without branching processes, and no prominent nucleolus.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-048",
  }),
  topic({
    id: "peripheral-nerve",
    groupId: "nervous-tissue",
    title: "Peripheral nerve",
    aliases: ["nerve", "nerve bundle", "nerve fascicle", "myelinated nerve fibres"],
    summary:
      "Bundles (fascicles) of nerve fibres, each wrapped in perineurium and held together by epineurium. In cross-section each myelinated axon looks like a dot in a clear ring.",
    objectives: [
      { id: "o1", text: "Recognise fascicles and their perineurium." },
      { id: "o2", text: "Identify the epineurium with its vessels and fat." },
      {
        id: "o3",
        text: "Recognise myelinated axons in cross-section and nodes of Ranvier in teased fibres.",
      },
    ],
    tissue: {
      classification:
        "Nervous tissue: peripheral nerve (axons with Schwann cells and connective sheaths).",
      organisation:
        "Endoneurium around each fibre, perineurium around each fascicle, epineurium around the whole nerve.",
      cellMorphology:
        "Axons wrapped by Schwann cells; myelin is largely dissolved in routine sections, leaving a pale ring around each axon.",
      nuclei: "Schwann cell and fibroblast nuclei, elongated, among the fibres.",
      characteristicFeatures: [
        "Fascicles wrapped in perineurium",
        "Axon-in-a-ring profiles in cross-section",
        "Wavy fibres in longitudinal section",
        "Epineurium with vessels and fat",
      ],
      locations: ["Throughout the body: spinal and cranial nerves and their branches"],
      function: "Carries motor, sensory and autonomic signals between the CNS and the body.",
      structureFunction:
        "Myelin insulates axons so impulses jump between nodes of Ranvier; the perineurium forms a blood–nerve barrier.",
      confusedWith: [
        {
          topicId: "dense-regular",
          name: "Tendon (dense regular connective tissue)",
          clue: "Tendon is denser and more uniformly pink, with far fewer nuclei and no frothy myelin spaces.",
        },
        {
          topicId: "smooth-muscle",
          name: "Smooth muscle",
          clue: "Smooth muscle cells have pink cytoplasm and plump central nuclei, without the clear myelin rings.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-050",
  }),
  topic({
    id: "pacinian-corpuscle",
    groupId: "nervous-tissue",
    title: "Pacinian (lamellar) corpuscle",
    aliases: [
      "Pacinian corpuscle",
      "lamellar corpuscle",
      "lamellated corpuscle",
      "Vater–Pacini corpuscle",
      "mechanoreceptor",
    ],
    summary:
      "A large encapsulated sensory receptor: many thin concentric lamellae around a central nerve ending, like a sliced onion. It senses vibration and deep pressure.",
    objectives: [
      { id: "o1", text: "Recognise the onion-like concentric lamellae." },
      { id: "o2", text: "Locate the inner core where the nerve ending lies." },
      { id: "o3", text: "Relate the lamellae to sensing vibration." },
    ],
    tissue: {
      classification: "Nervous tissue: encapsulated mechanoreceptor.",
      organisation:
        "A myelinated axon loses its myelin on entering the corpuscle and ends in a central core, surrounded by dozens of concentric lamellae separated by fluid.",
      cellMorphology:
        "Lamellae are thin, flattened cells continuous with perineurium; the core holds the unmyelinated nerve ending.",
      nuclei: "Flattened nuclei of lamellar cells scattered around the rings.",
      characteristicFeatures: [
        "Onion-like concentric lamellae",
        "Central inner core",
        "Large size (up to 1–2 mm)",
        "Often among fat or loose connective tissue",
      ],
      locations: [
        "Deep dermis and hypodermis of palms, soles and fingers",
        "Periosteum and joint capsules",
        "Mesentery and pancreas",
      ],
      function: "Detects vibration and deep pressure.",
      structureFunction:
        "Fluid between the lamellae dampens sustained pressure, so only rapid changes reach the ending: the receptor adapts fast and suits vibration.",
      confusedWith: [
        {
          topicId: "peripheral-nerve",
          name: "Peripheral nerve fascicle",
          clue: "A fascicle is packed with many small axon profiles, not concentric lamellae around one core.",
        },
        {
          name: "Blood vessel or duct in cross-section",
          clue: "Vessels have a real lumen and a wall of muscle or endothelium; the corpuscle's centre is solid.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-053",
  }),
  // ================================================================ organs
  topic({
    id: "thin-skin",
    groupId: "organ-systems",
    title: "Skin (thin skin)",
    aliases: ["skin", "integument", "epidermis and dermis", "integumentary system"],
    summary:
      "Keratinised stratified squamous epidermis over a dermis of loose papillary and dense irregular reticular connective tissue. Thin skin has a thin cornified layer and carries hair follicles and glands.",
    objectives: [
      { id: "o1", text: "Identify the epidermis and its keratinised surface." },
      { id: "o2", text: "Find dermal papillae and the basal layer of the epidermis." },
      { id: "o3", text: "Distinguish papillary from reticular dermis." },
      { id: "o4", text: "Contrast thin skin with thick skin." },
    ],
    tissue: {
      classification: "Organ: skin (integument) — epithelium plus connective tissue.",
      organisation:
        "Epidermis (keratinised stratified squamous epithelium) on a dermis; the boundary undulates as epidermal ridges interlock with dermal papillae; hypodermis (fat) beneath.",
      cellMorphology:
        "Keratinocytes mature from basal cells to flattened, anucleate cornified cells; melanocytes and Langerhans cells are scattered among them.",
      nuclei: "Dense in the basal layer, flattening upwards and absent in the stratum corneum.",
      layers:
        "Epidermis: strata basale, spinosum, granulosum and corneum (thick skin adds lucidum). Dermis: papillary (loose) and reticular (dense irregular).",
      extracellularMatrix:
        "Dermis rich in collagen and elastic fibres; reticular dermis has coarse interwoven bundles.",
      characteristicFeatures: [
        "Keratinised stratified squamous epithelium",
        "Undulating dermal–epidermal junction",
        "Loose papillary over dense reticular dermis",
        "Hair follicles and glands (thin skin)",
      ],
      locations: ["Most of the body surface (thick skin only on palms and soles)"],
      function: "Barrier, protection, thermoregulation, sensation and vitamin D synthesis.",
      structureFunction:
        "The interlocking ridges and papillae resist shearing, and capillaries in the papillae feed the avascular epidermis.",
      confusedWith: [
        {
          name: "Thick skin",
          clue: "A much thicker stratum corneum (plus stratum lucidum) and no hair follicles.",
        },
        {
          topicId: "stratified-squamous",
          name: "Non-keratinised stratified squamous epithelium",
          clue: "Surface cells keep their nuclei and there is no layer of dead keratin.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-052",
  }),
  topic({
    id: "prostate",
    groupId: "organ-systems",
    title: "Prostate",
    aliases: ["prostate gland", "male reproductive system"],
    summary:
      "Branched tubuloalveolar glands with folded (papillary) linings set in a distinctive fibromuscular stroma of smooth muscle and collagen.",
    objectives: [
      {
        id: "o1",
        text: "Recognise prostatic glands with infolded epithelium and irregular lumens.",
      },
      { id: "o2", text: "Identify the fibromuscular stroma." },
      { id: "o3", text: "Describe the two cell layers of the glandular epithelium." },
    ],
    tissue: {
      classification: "Organ: exocrine gland of the male reproductive system.",
      organisation:
        "Glands of irregular outline with papillary infoldings, scattered in abundant fibromuscular stroma; secretions may form concretions (corpora amylacea) with age.",
      cellMorphology:
        "Tall columnar secretory (luminal) cells with pale cytoplasm over a layer of flattened basal cells.",
      nuclei:
        "Luminal cell nuclei basal and round to oval; basal cell nuclei flattened along the base.",
      characteristicFeatures: [
        "Irregular lumens with papillary infoldings",
        "Two-layered glandular epithelium",
        "Fibromuscular stroma",
      ],
      locations: ["Around the prostatic urethra, below the bladder"],
      function: "Secretes part of the seminal fluid (citrate, enzymes such as PSA).",
      structureFunction:
        "Smooth muscle in the stroma contracts during ejaculation to expel the gland's secretion.",
      confusedWith: [
        {
          name: "Seminal vesicle",
          clue: "Its mucosa is far more elaborately folded, with a thinner muscular wall and often yellow-brown pigment.",
        },
        {
          name: "Prostatic adenocarcinoma",
          clue: "Small crowded glands lacking the basal cell layer and infoldings — a pathology distinction, not normal histology.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-054",
  }),
  topic({
    id: "colon",
    groupId: "organ-systems",
    title: "Colon (large intestine)",
    aliases: ["large intestine", "colon mucosa", "colonic crypts", "digestive system"],
    summary:
      "A flat mucosa (no villi) packed with straight crypts lined by simple columnar epithelium rich in goblet cells, with lymphoid aggregates in the mucosa and submucosa.",
    objectives: [
      { id: "o1", text: "Recognise colonic crypts, including in cross-section." },
      { id: "o2", text: "Identify a lymphoid aggregate (GALT)." },
      { id: "o3", text: "Contrast the colon's flat mucosa with the villi of the small intestine." },
    ],
    tissue: {
      classification: "Organ: hollow digestive organ (large intestine).",
      organisation:
        "Mucosa (epithelium, lamina propria, muscularis mucosae), submucosa, muscularis externa (with taeniae coli) and serosa or adventitia.",
      cellMorphology:
        "Surface and crypts lined by absorptive columnar cells and numerous goblet cells; stem cells at the crypt base.",
      nuclei: "Basal nuclei in a single row along the crypt epithelium.",
      layers: "Mucosa, submucosa, muscularis externa, serosa/adventitia.",
      characteristicFeatures: [
        "No villi — flat surface",
        "Straight, closely packed crypts",
        "Abundant goblet cells",
        "Lymphoid aggregates",
      ],
      locations: ["Caecum to rectum"],
      function: "Absorbs water and salts, and lubricates faeces with mucus.",
      structureFunction:
        "Many goblet cells provide mucus to protect the epithelium as the contents become drier and firmer.",
      confusedWith: [
        {
          name: "Small intestine",
          clue: "Has villi projecting into the lumen, and Paneth cells at the crypt bases.",
        },
        {
          name: "Appendix",
          clue: "A narrow lumen surrounded by a continuous ring of large lymphoid follicles.",
        },
      ],
    },
    thumbnailSpecimenId: "hs-055",
  }),
];
