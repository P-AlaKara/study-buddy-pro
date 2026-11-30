import type { AssetRecord } from "../schema";

/**
 * Media added on 2026-11-29 (connective tissue, cartilage, bone, blood, muscle, nervous tissue,
 * organ topics and new epithelial alternatives). Same rules as assets.ts: every licence was read
 * from the image's own source page — BCC photos on Flickr (licence field id 9 = CC0 1.0),
 * Commons files through the MediaWiki imageinfo API. Rejected candidates are listed in the
 * histology README.
 */

const BCC_CREATOR = "Berkshire Community College Bioscience Image Library";
const BCC_RIGHTS: AssetRecord["rights"] = {
  status: "verified",
  checkedOn: "2026-11-29",
  method:
    "Flickr photo page licence field (CC0 1.0, Flickr licence id 9) checked on 2026-11-29; collection statement: CC0.",
};
const PLAIN =
  "Re-encoded as WebP: full image at native size, 1600 px preview and 480 px thumbnail. No cropping, filtering or colour changes.";

function bcc(
  flickrId: string,
  originalUrl: string,
  title: string,
  description: string,
  sha1: string,
  originalSize: [number, number] = [3264, 1840],
): AssetRecord {
  return {
    id: `bcc-${flickrId}`,
    version: 1,
    source: {
      collection: "bcc",
      pageUrl: `https://www.flickr.com/photos/146824358@N03/${flickrId}/`,
      originalUrl,
      title,
      creator: BCC_CREATOR,
      originalSize,
      sha1,
      description,
    },
    licence: "CC0-1.0",
    rights: BCC_RIGHTS,
    attribution: `${BCC_CREATOR} (CC0 1.0)`,
    modifications: PLAIN,
  };
}

export const EXPANSION_ASSETS: AssetRecord[] = [
  bcc(
    "41743649122",
    "https://live.staticflickr.com/953/41743649122_ba5e7bfd00_o.jpg",
    "Connective Tissue: Loose Aerolar",
    "tissue spread; magnification: 200x",
    "d208bd260c053a4fcd1e7cc0ae9f97818e808bac",
  ),
  bcc(
    "41743649782",
    "https://live.staticflickr.com/910/41743649782_c4b663276e_o.jpg",
    "Connective Tissue: Loose Aerolar",
    "tissue spread; magnification: 400x",
    "af297a3878dea4e11266dbfa5d53a7d02e9050bc",
  ),
  bcc(
    "41066513194",
    "https://live.staticflickr.com/955/41066513194_bd9f729f70_o.jpg",
    "Connective Tissue: Adipose",
    "cross section; magnification: 400x",
    "25abf0c36ac982aad44d2219047338ec7ba603cf",
  ),
  bcc(
    "26915768267",
    "https://live.staticflickr.com/959/26915768267_a176ba95f3_o.jpg",
    "Connective Tissues: Adipose",
    "cross section; magnification: 100x",
    "0c3c4f9a9014f63b6a5b782c14bd725732756af9",
  ),
  bcc(
    "40885194425",
    "https://live.staticflickr.com/962/40885194425_08d78c83e3_o.jpg",
    "Connective Tissue: Reticular",
    "cross section; magnification: 400x",
    "38c1bfe2004fc7fa892bac9c6d36f608b1d04c12",
  ),
  bcc(
    "40885191255",
    "https://live.staticflickr.com/911/40885191255_b237b86201_o.jpg",
    "Connective Tissue: Reticular",
    "cross section; magnification: 40x",
    "ca0d21a43e663807f1ec8f5d70a713c761b0b83e",
  ),
  bcc(
    "26987100397",
    "https://live.staticflickr.com/866/26987100397_f083cd9a2f_o.jpg",
    "Connective Tissue: White Fibrous Connective",
    "long section : tendon; magnification: 100x",
    "323e1e1c029ed950737b1ac9b90f04e2223c733c",
  ),
  bcc(
    "41812677172",
    "https://live.staticflickr.com/866/41812677172_188b5c49ce_o.jpg",
    "Connective Tissue: Tendon",
    "teased tendon; magnification: 100x",
    "5203690483b61df2c4f759c35105cb19ff3a27a2",
  ),
  bcc(
    "40049097400",
    "https://live.staticflickr.com/828/40049097400_5c00f65918_o.jpg",
    "Connective Tissue: Human Elastic Tissue",
    "cross section: human elastic tissue; magnification: 200x",
    "3ee4b665c2512cbd755e4ba2c79e56da7c2c8c27",
  ),
  bcc(
    "41813163462",
    "https://live.staticflickr.com/960/41813163462_c84a048a59_o.jpg",
    "Connective Tissue: Human Elastic Tissue",
    "cross section: human elastic tissue; magnification: 40x",
    "cb67f16e94960764bc8b655d7ecc4f005d2475da",
  ),
  bcc(
    "26989336477",
    "https://live.staticflickr.com/904/26989336477_c34b50a84d_o.jpg",
    "Connective Tissue: Hyaline Cartilage",
    "cross section: hyaline cartilage; magnification: 200x",
    "79cf51b63a1ef24aa5fa1fae45401340a40770d8",
  ),
  bcc(
    "41815120462",
    "https://live.staticflickr.com/962/41815120462_caf0d04938_o.jpg",
    "Connective Tissue: Developing Hyaline Cartilage",
    "cross section: hyaline cartilage; magnification: 200x",
    "236b5c79728d96acad74ffb85f25f7f3aa2822f5",
  ),
  bcc(
    "26989336997",
    "https://live.staticflickr.com/950/26989336997_abcbb435b9_o.jpg",
    "Connective Tissue: Hyaline",
    "cross section: hyaline cartilage; magnification: 400x",
    "6afc6bf563e5905dc1c6ab47763b1a017e8b251e",
  ),
  bcc(
    "41812804042",
    "https://live.staticflickr.com/827/41812804042_f31e0b3e06_o.jpg",
    "Connective Tissue: Elastic Cartilage",
    "cross section: mammalian elastic cartilage; magnification: 200x",
    "dab55698e35c78ad86072939a17a4dc6f0cc5658",
  ),
  bcc(
    "41855666711",
    "https://live.staticflickr.com/864/41855666711_3ee0cddf39_o.jpg",
    "Connective Tissue: Elastic Cartilage",
    "cross section: mammalian elastic cartilage; magnification: 400x",
    "7a31368cfeea8583025122bbfe1893c822b214de",
  ),
  bcc(
    "41855667361",
    "https://live.staticflickr.com/961/41855667361_1a7da0e869_o.jpg",
    "Connective Tissue: Elastic Cartilage",
    "cross section: mammalian elastic cartilage; magnification: 40x",
    "75b802133a0e9de5c645e0868fe9da6ef68d6b0b",
  ),
  bcc(
    "41140134634",
    "https://live.staticflickr.com/908/41140134634_8eeef1facb_o.jpg",
    "Connective Tissue: Fibrocartilage",
    "cross section: fibrocartilage; magnification: 400x",
    "34ddaabd43b70441ddcde1f153d885e236961a4d",
  ),
  bcc(
    "41140134344",
    "https://live.staticflickr.com/866/41140134344_3c788e113b_o.jpg",
    "Connective Tissue: Fibrocartilage",
    "cross section: fibrocartilage; magnification: 100x",
    "7e8760854ac7607b7e88e594f27560905f98f292",
  ),
  bcc(
    "39978304920",
    "https://live.staticflickr.com/912/39978304920_7e77dd2e7f_o.jpg",
    "Connective Tissue: Compact Bone",
    "cross section: ground human bone; magnification: 200x",
    "0c3d108c3fb5d0305a5ba764bc230098930eed64",
  ),
  bcc(
    "39978304590",
    "https://live.staticflickr.com/979/39978304590_a2ca28011d_o.jpg",
    "Connective Tissue: Compact Bone",
    "cross section: ground human bone; magnification: 40x",
    "dbbcad89bd999198aca78721f22070c39d674c82",
  ),
  bcc(
    "41854907371",
    "https://live.staticflickr.com/978/41854907371_3884d7a328_o.jpg",
    "Connective Tissue: Human Blood Leukocyte Survey",
    "smear; human blood; magnification: 400x Wright's stain",
    "6ba3114205687109bbea6585b0158502f85a2cc3",
  ),
  bcc(
    "39982281920",
    "https://live.staticflickr.com/981/39982281920_684c8086b7_o.jpg",
    "Connective Tissue: Human Blood Leukocyte Survey",
    "smear; human blood; magnification: 400x hematoxylin eosin stain",
    "0bbf505453b2945fd9fb09f837d1100897f39180",
  ),
  bcc(
    "40153601630",
    "https://live.staticflickr.com/961/40153601630_f0775e5edf_o.jpg",
    "Muscle Tissue: Skeletal Muscle Fibers",
    "Cross section: teased skeletal muscle; magnification: 200x",
    "6266411c30688bc244c79d0315349e2049b801f7",
  ),
  bcc(
    "41241953624",
    "https://live.staticflickr.com/960/41241953624_c30d95ca91_o.jpg",
    "Muscle Tissue: Cross Section Whole Skeletal Muscle",
    "skeletal muscle bundles in long and cross section; magnification: 200x",
    "4815077b43f70df38dfe12a9d09754ef9541b292",
  ),
  bcc(
    "28184529378",
    "https://live.staticflickr.com/968/28184529378_ffaf2a9af9_o.jpg",
    "Muscle Tissue: Cardiac Muscle",
    "cross section: cardiac muscle; magnification: 400x",
    "c4d7f6b8248afd0598460f535fe94968f5ae2e82",
  ),
  bcc(
    "27187637147",
    "https://live.staticflickr.com/949/27187637147_9a335ab2e5_o.jpg",
    "Muscle Tissue: Cardiac Muscle",
    "cross section: cardiac muscle; magnification: 100x",
    "eefa76bf97f2273bf2d9ff479f3b18a9f38ebd09",
  ),
  bcc(
    "40087098730",
    "https://live.staticflickr.com/959/40087098730_0770699755_o.jpg",
    "Muscle Tissue: Smooth",
    "cross section: smooth muscle; magnification: 100x",
    "59eef5a032ba654817ab4991dc26f435d27c76a5",
  ),
  bcc(
    "40087100490",
    "https://live.staticflickr.com/824/40087100490_57f69c9200_o.jpg",
    "Muscle Tissue: Smooth",
    "cross section: smooth muscle; magnification: 400x",
    "a918657fba7e9705102659df340628fe14faf062",
  ),
  bcc(
    "28024315438",
    "https://live.staticflickr.com/829/28024315438_ef2a9789b3_o.jpg",
    "Muscle Tissue: Teased Smooth",
    "whole mount: teased smooth muscle; magnification: 200x",
    "d7b0aed0b9445ee8481afda011d488c33e78d4f4",
  ),
  bcc(
    "41850850692",
    "https://live.staticflickr.com/969/41850850692_9d2f57f76c_o.jpg",
    "Nervous Tissue: Spinal Cord Motor Neuron",
    "smear: spinal cord; magnification: 400x",
    "7197ee197e738014a017bdbd3a1be2c878f89c3b",
  ),
  bcc(
    "41850850452",
    "https://live.staticflickr.com/976/41850850452_7fc4e542aa_o.jpg",
    "Nervous Tissue: Spinal Cord Motor Neuron",
    "smear: spinal cord; magnification: 200x",
    "c0e512fb16154b0a7647f319a6db5ecdf20f4a60",
  ),
  bcc(
    "40106759660",
    "https://live.staticflickr.com/904/40106759660_7b031e4ed5_o.jpg",
    "Nervous Tissue: Nerve Bundle",
    "cross section: nerve; magnification: 400x",
    "56c388c0d2086ecca115d8b412373c664c6e9e19",
  ),
  bcc(
    "40106758500",
    "https://live.staticflickr.com/957/40106758500_c159bcc9b0_o.jpg",
    "Nervous Tissue: Nerve Bundle",
    "cross section: nerve; magnification: 40x",
    "df86b83fb039146b86b24a277ee19043b1cc7959",
  ),
  bcc(
    "40121801480",
    "https://live.staticflickr.com/971/40121801480_d81a3c1a95_o.jpg",
    "Nervous Tissue: Nerve Bundle",
    "long section: nerve bundle osmium tetroxide stain; magnification: 200x",
    "7d7b18b326058200e025e1a835a1e57efac4f9f3",
  ),
  {
    id: "wc-f1a0897eb2",
    version: 1,
    source: {
      collection: "wikimedia-commons",
      pageUrl:
        "https://commons.wikimedia.org/wiki/File:Histology_of_collagen_of_skin_-_low_magnification.jpg",
      originalUrl:
        "https://upload.wikimedia.org/wikipedia/commons/3/3a/Histology_of_collagen_of_skin_-_low_magnification.jpg",
      title: "Histology of collagen of skin - low magnification.jpg",
      creator: "Mikael Häggström, M.D.",
      originalSize: [3024, 4032],
      sha1: "f1a0897eb29c2a98b6097b0efff73dbb39c13b2b",
      description:
        "Histology of skin of the neck. Upper third of image is epidermis (purple) and papillary dermis (whitish), and the lower 2/3 is the reticular dermis which is rich in collagen.",
    },
    licence: "CC0-1.0",
    rights: {
      status: "verified",
      checkedOn: "2026-11-29",
      method:
        "Wikimedia Commons file page licence (CC0 1.0, via the MediaWiki imageinfo API) checked on 2026-11-29.",
      note: "Public-domain dedication (CC0); attribution given as a courtesy.",
    },
    attribution:
      "Mikael Häggström, M.D., “Histology of collagen of skin - low magnification.jpg”, Wikimedia Commons, CC0 1.0",
    modifications:
      "Cropped to x 0, y 70, 3024 × 3962 px to remove a dark mark along the top edge, then re-encoded as WebP: full image at native size, 1600 px preview and 480 px thumbnail. No filtering or colour changes.",
    crop: { x: 0, y: 70, w: 3024, h: 3962 },
  },
  {
    id: "wc-1578c14b38",
    version: 1,
    source: {
      collection: "wikimedia-commons",
      pageUrl: "https://commons.wikimedia.org/wiki/File:Histology_of_a_Pacinian_corpuscle.jpg",
      originalUrl:
        "https://upload.wikimedia.org/wikipedia/commons/a/a7/Histology_of_a_Pacinian_corpuscle.jpg",
      title: "Histology of a Pacinian corpuscle.jpg",
      creator: "Mikael Häggström, M.D.",
      originalSize: [2048, 1532],
      sha1: "1578c14b38e1dc10a0b757c9214fdd0b669d3290",
      description: "Histology of a Pacinian corpuscle",
    },
    licence: "CC0-1.0",
    rights: {
      status: "verified",
      checkedOn: "2026-11-29",
      method:
        "Wikimedia Commons file page licence (CC0 1.0, via the MediaWiki imageinfo API) checked on 2026-11-29.",
      note: "Public-domain dedication (CC0); attribution given as a courtesy.",
    },
    attribution:
      "Mikael Häggström, M.D., “Histology of a Pacinian corpuscle.jpg”, Wikimedia Commons, CC0 1.0",
    modifications:
      "Re-encoded as WebP: full image at native size, 1600 px preview and 480 px thumbnail. No cropping, filtering or colour changes.",
  },
  {
    id: "wc-93f4ff9acb",
    version: 1,
    source: {
      collection: "wikimedia-commons",
      pageUrl: "https://commons.wikimedia.org/wiki/File:Histology_of_normal_prostate.jpg",
      originalUrl:
        "https://upload.wikimedia.org/wikipedia/commons/a/a1/Histology_of_normal_prostate.jpg",
      title: "Histology of normal prostate.jpg",
      creator: "Mikael Häggström, M.D.",
      originalSize: [2048, 1532],
      sha1: "93f4ff9acbe23ba580d764a15c7cb3d386b216aa",
      description:
        "Histology of normal prostate, H&amp;E stain, with benign features: Glands are rounded to irregularly branching, with an inner layer of epithelial cells surrounded by an outer layer of basal cells. They are surrounded by ample stroma.",
    },
    licence: "CC0-1.0",
    rights: {
      status: "verified",
      checkedOn: "2026-11-29",
      method:
        "Wikimedia Commons file page licence (CC0 1.0, via the MediaWiki imageinfo API) checked on 2026-11-29.",
      note: "Public-domain dedication (CC0); attribution given as a courtesy.",
    },
    attribution:
      "Mikael Häggström, M.D., “Histology of normal prostate.jpg”, Wikimedia Commons, CC0 1.0",
    modifications:
      "Re-encoded as WebP: full image at native size, 1600 px preview and 480 px thumbnail. No cropping, filtering or colour changes.",
  },
  {
    id: "wc-b1ae5a3559",
    version: 1,
    source: {
      collection: "wikimedia-commons",
      pageUrl:
        "https://commons.wikimedia.org/wiki/File:Histology_of_subepithelial_lymphoid_aggregate_of_the_colon.jpg",
      originalUrl:
        "https://upload.wikimedia.org/wikipedia/commons/7/79/Histology_of_subepithelial_lymphoid_aggregate_of_the_colon.jpg",
      title: "Histology of subepithelial lymphoid aggregate of the colon.jpg",
      creator: "Mikael Häggström, M.D.",
      originalSize: [2730, 2042],
      sha1: "b1ae5a3559cf2829cf56565cbdc3dcd9dd53277b",
      description: "Histology of a subepithelial lymphoid aggregate of the colon",
    },
    licence: "CC0-1.0",
    rights: {
      status: "verified",
      checkedOn: "2026-11-29",
      method:
        "Wikimedia Commons file page licence (CC0 1.0, via the MediaWiki imageinfo API) checked on 2026-11-29.",
      note: "Public-domain dedication (CC0); attribution given as a courtesy.",
    },
    attribution:
      "Mikael Häggström, M.D., “Histology of subepithelial lymphoid aggregate of the colon.jpg”, Wikimedia Commons, CC0 1.0",
    modifications:
      "Re-encoded as WebP: full image at native size, 1600 px preview and 480 px thumbnail. No cropping, filtering or colour changes.",
  },
  {
    id: "wc-865663fbfd",
    version: 1,
    source: {
      collection: "wikimedia-commons",
      pageUrl: "https://commons.wikimedia.org/wiki/File:Ileum.JPG",
      originalUrl: "https://upload.wikimedia.org/wikipedia/commons/5/52/Ileum.JPG",
      title: "Ileum.JPG",
      creator: "M. Gebauer",
      originalSize: [1791, 1828],
      sha1: "865663fbfdf7f65dfda2ed9532e77543036b463f",
      description: "Intestinal villus of Ileum (100x magnification)",
    },
    licence: "CC-BY-SA-4.0",
    rights: {
      status: "verified",
      checkedOn: "2026-11-29",
      method:
        "Wikimedia Commons file page licence (CC BY-SA 4.0, via the MediaWiki imageinfo API) checked on 2026-11-29.",
    },
    attribution: "M. Gebauer, “Ileum.JPG”, Wikimedia Commons, CC BY-SA 4.0",
    modifications:
      "Cropped to x 0, y 0, 1791 × 1700 px to remove the photographer's signature from the bottom-right corner, then re-encoded as WebP: full image at native size, 1600 px preview and 480 px thumbnail. No filtering or colour changes. The adapted image is shared under CC BY-SA 4.0.",
    crop: { x: 0, y: 0, w: 1791, h: 1700 },
  },
  {
    id: "wc-e678e2baa8",
    version: 1,
    source: {
      collection: "wikimedia-commons",
      pageUrl:
        "https://commons.wikimedia.org/wiki/File:Histology_of_normal_simple_columnar_epithelium_of_the_endometrium.jpg",
      originalUrl:
        "https://upload.wikimedia.org/wikipedia/commons/b/b1/Histology_of_normal_simple_columnar_epithelium_of_the_endometrium.jpg",
      title: "Histology of normal simple columnar epithelium of the endometrium.jpg",
      creator: "Mikael Häggström, M.D.",
      originalSize: [1069, 741],
      sha1: "e678e2baa84f383182de9aac772b79bac3910888",
      description:
        "Histology of the most superficial layer of the endometrium, consisting of a simple columnar epithelium. H&amp;E stain",
    },
    licence: "CC0-1.0",
    rights: {
      status: "verified",
      checkedOn: "2026-11-29",
      method:
        "Wikimedia Commons file page licence (CC0 1.0, via the MediaWiki imageinfo API) checked on 2026-11-29.",
      note: "Public-domain dedication (CC0); attribution given as a courtesy.",
    },
    attribution:
      "Mikael Häggström, M.D., “Histology of normal simple columnar epithelium of the endometrium.jpg”, Wikimedia Commons, CC0 1.0",
    modifications:
      "Re-encoded as WebP: full image at native size, 1600 px preview and 480 px thumbnail. No cropping, filtering or colour changes.",
  },
  {
    id: "wc-380ad1ec9e",
    version: 1,
    source: {
      collection: "wikimedia-commons",
      pageUrl:
        "https://commons.wikimedia.org/wiki/File:Histology_of_ovarian_surface_epithelium.jpg",
      originalUrl:
        "https://upload.wikimedia.org/wikipedia/commons/8/81/Histology_of_ovarian_surface_epithelium.jpg",
      title: "Histology of ovarian surface epithelium.jpg",
      creator: "Mikael Häggström, M.D.",
      originalSize: [2048, 1532],
      sha1: "380ad1ec9e157492a1a7d5d5231b9e20ff93500e",
      description:
        "Histology of ovarian surface epithelium. H&amp;E stain. The epithelium is the chain-like covering with round dark blue nuclei at top.",
    },
    licence: "CC0-1.0",
    rights: {
      status: "verified",
      checkedOn: "2026-11-29",
      method:
        "Wikimedia Commons file page licence (CC0 1.0, via the MediaWiki imageinfo API) checked on 2026-11-29.",
      note: "Public-domain dedication (CC0); attribution given as a courtesy.",
    },
    attribution:
      "Mikael Häggström, M.D., “Histology of ovarian surface epithelium.jpg”, Wikimedia Commons, CC0 1.0",
    modifications:
      "Re-encoded as WebP: full image at native size, 1600 px preview and 480 px thumbnail. No cropping, filtering or colour changes.",
  },
  {
    id: "wc-75929fe534",
    version: 1,
    source: {
      collection: "wikimedia-commons",
      pageUrl: "https://commons.wikimedia.org/wiki/File:Renal_medulla.jpg",
      originalUrl: "https://upload.wikimedia.org/wikipedia/commons/f/f7/Renal_medulla.jpg",
      title: "Renal medulla.jpg",
      creator: "Pathologist without beard",
      originalSize: [2464, 2056],
      sha1: "75929fe53429ad8945eb5e1a5b64d1dd38aef44b",
      description: "Renal medulla under microscope",
    },
    licence: "CC-BY-4.0",
    rights: {
      status: "verified",
      checkedOn: "2026-11-29",
      method:
        "Wikimedia Commons file page licence (CC BY 4.0, via the MediaWiki imageinfo API) checked on 2026-11-29.",
    },
    attribution: "Pathologist without beard, “Renal medulla.jpg”, Wikimedia Commons, CC BY 4.0",
    modifications:
      "Re-encoded as WebP: full image at native size, 1600 px preview and 480 px thumbnail. No cropping, filtering or colour changes.",
  },
];
