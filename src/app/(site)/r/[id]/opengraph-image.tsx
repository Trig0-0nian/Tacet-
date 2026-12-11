import { describe, titleOf } from "@/lib/describe";
import { OG_SIZE, ogCard } from "@/lib/og";
import { buildSeeds } from "@/lib/seed";
import { getRoom } from "@/lib/rooms";

export const dynamic = "force-dynamic";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "A room, drawn as the outline of its silence";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const room = await getRoom(id).catch(() => null);
  if (!room) {
    const s = buildSeeds()[7];
    return ogCard({
      eyebrow: "TACET",
      title: "What silence sounds like.",
      sub: "An atlas of rooms.",
      bands: s.bands,
      centroid: s.centroid,
    });
  }
  return ogCard({
    eyebrow: room.reference ? "REFERENCE ROOM" : "ROOM",
    title: titleOf(room),
    sub: describe(room),
    bands: room.bands,
    centroid: room.centroid,
  });
}
