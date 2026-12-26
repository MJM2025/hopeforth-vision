import { assetUrl } from "./paths.js";

export const TITLE_ART = {
  src: "assets/title-hopeforth.jpg",
  alt: "Hopeforth village at golden hour, with the town name in the sky",
};

export const PLACE_ART = {
  town: {
    src: "assets/bg-town-path.jpg",
    alt: "Cobblestone town path through Hopeforth at golden hour",
  },
  safe_haven: {
    src: "assets/bg-safe-haven.jpg",
    alt: "Safe Haven: a warm cottage room with a chair, journal, and village view",
  },
  garden: {
    src: "assets/bg-quiet-garden.jpg",
    alt: "Quiet Garden: a bench under a tree, stone walls, and the village beyond",
  },
};

export const PORTRAITS = {
  alex: { src: "assets/portrait-alex.jpg", alt: "Portrait of Alex" },
  mira: { src: "assets/portrait-mira.jpg", alt: "Portrait of Mira" },
  rowan: { src: "assets/portrait-rowan.jpg", alt: "Portrait of Rowan" },
  soren: { src: "assets/portrait-soren.jpg", alt: "Portrait of Soren" },
  jun: { src: "assets/portrait-jun.jpg", alt: "Portrait of Jun" },
  elena: { src: "assets/portrait-elena.jpg", alt: "Portrait of Elena" },
  kai: { src: "assets/portrait-kai.jpg", alt: "Portrait of Kai" },
  jordan: { src: "assets/portrait-jordan.jpg", alt: "Portrait of Jordan" },
};

export function artUrl(relativePath) {
  return assetUrl(relativePath);
}

export function placeArtFor(sceneId) {
  return PLACE_ART[sceneId] || null;
}

export function portraitForSpeaker(speaker) {
  const id = String(speaker || "").trim().toLowerCase();
  return PORTRAITS[id] || null;
}
