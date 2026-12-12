import phnomPenhBoulevardImg from "./assets/images/phnom_penh_boulevard_1796678729914.jpg";
import phnomPenhModernistImg from "./assets/images/phnom_penh_modernist_1796678731544.jpg";
import phnomPenhStreetImg from "./assets/images/phnom_penh_street_1796678731963.jpg";
import aiCollabLabImg from "./assets/images/ai_collab_lab_1796678731395.jpg";
import computeClusterImg from "./assets/images/compute_cluster_nodes_1796678732433.jpg";
import spatialInterfaceImg from "./assets/images/spatial_ai_interface_1796678732510.jpg";

export type MediaCategory = "urban" | "tech";

export interface MediaAsset {
  id: string;
  src: string;
  category: MediaCategory;
  categoryLabel: string;
  locationOrDomain: string;
  title: string;
  caption: string;
  alt: string;
  aspect: "16/9" | "4/3";
  linkedSessionId?: string;
}

export const MEDIA_ASSETS: Record<string, MediaAsset> = {
  phnomPenhBoulevard: {
    id: "phnom-penh-boulevard",
    src: phnomPenhBoulevardImg,
    category: "urban",
    categoryLabel: "Phnom Penh Urban",
    locationOrDomain: "Sisowath Quay · Twilight",
    title: "Chaktomuk Riverfront & Corner Shophouses",
    caption: "Classic Phnom Penh twilight along the river promenade—ochre colonial facades, palm silhouettes, and warm amber streetlamps against a deep navy sky.",
    alt: "Classic urban Phnom Penh boulevard and Chaktomuk riverfront at blue-hour twilight with heritage shophouses, palm trees, and warm streetlamps",
    aspect: "16/9"
  },
  aiCollabLab: {
    id: "ai-collab-lab",
    src: aiCollabLabImg,
    category: "tech",
    categoryLabel: "AI & Tech",
    locationOrDomain: "Co-Adaptive Studio · Lab",
    title: "Mixed-Initiative ML Research Bench",
    caption: "Practitioners inspecting multi-head attention graphs and semantic branching paths side by side in a dark-mode collaborative workspace.",
    alt: "Two machine learning engineers collaborating at a dark workstation displaying neon orange and cobalt blue neural attention graphs",
    aspect: "16/9",
    linkedSessionId: "s01"
  },
  phnomPenhModernist: {
    id: "phnom-penh-modernist",
    src: phnomPenhModernistImg,
    category: "urban",
    categoryLabel: "Phnom Penh Urban",
    locationOrDomain: "New Khmer Architecture",
    title: "Modernist Concrete Canopy & Brise-Soleil",
    caption: "Sculptural 1960s New Khmer modernist geometry casting crisp afternoon shadows above historic terracotta shophouses and bustling street traffic.",
    alt: "Classic 1960s New Khmer modernist concrete architecture with geometric sunshades and cantilevered canopy in Phnom Penh",
    aspect: "4/3"
  },
  computeCluster: {
    id: "compute-cluster",
    src: computeClusterImg,
    category: "tech",
    categoryLabel: "AI & Tech",
    locationOrDomain: "Inference Infrastructure",
    title: "Optical Interconnect & Inference Rack",
    caption: "High-density compute blades wired with neon-orange and electric-cyan fiber links powering low-latency multi-model orchestration.",
    alt: "Close-up of dark anodized AI compute blades wired with glowing neon orange and electric cyan optical fiber cables",
    aspect: "4/3",
    linkedSessionId: "s06"
  },
  phnomPenhStreet: {
    id: "phnom-penh-street",
    src: phnomPenhStreetImg,
    category: "urban",
    categoryLabel: "Phnom Penh Urban",
    locationOrDomain: "Central Heritage District",
    title: "Lantern Storefronts & Evening Transit",
    caption: "Heritage timber balconies draped in tropical greenery above warm orange shopfront lanterns and twilight tuk-tuk movement.",
    alt: "Evening urban street scene in central Phnom Penh with glowing orange storefront lanterns, heritage balconies, and a tuk-tuk",
    aspect: "4/3"
  },
  spatialInterface: {
    id: "spatial-interface",
    src: spatialInterfaceImg,
    category: "tech",
    categoryLabel: "AI & Tech",
    locationOrDomain: "Direct-Manipulation UX",
    title: "Translucent Neural Topology Interface",
    caption: "Tactile hardware encoders paired with transparent glass displays for direct latent steering without prompt fatigue.",
    alt: "Translucent dark glass interface projecting luminous neon orange and blue neural network nodes above a precision hardware controller",
    aspect: "4/3",
    linkedSessionId: "s03"
  }
};

export const GALLERY_LIST: MediaAsset[] = [
  MEDIA_ASSETS.phnomPenhBoulevard,
  MEDIA_ASSETS.aiCollabLab,
  MEDIA_ASSETS.phnomPenhModernist,
  MEDIA_ASSETS.computeCluster,
  MEDIA_ASSETS.phnomPenhStreet,
  MEDIA_ASSETS.spatialInterface
];
