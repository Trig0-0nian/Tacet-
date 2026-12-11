import { OG_SIZE, ogCard } from "@/lib/og";
import { buildSeeds } from "@/lib/seed";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Tacet — what silence sounds like, everywhere";

export default function Image() {
  const s = buildSeeds()[3];
  return ogCard({
    eyebrow: "AN ATLAS OF QUIET ROOMS",
    title: "What silence sounds like, everywhere.",
    sub: "Listen to a room for twelve seconds. Add it.",
    bands: s.bands,
    centroid: s.centroid,
  });
}
