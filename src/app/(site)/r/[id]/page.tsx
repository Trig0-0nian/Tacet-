import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Explorer from "@/components/explorer";
import { describe, titleOf } from "@/lib/describe";
import { ensureSeed, getRoom, listRooms } from "@/lib/rooms";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const room = await getRoom(id).catch(() => null);
  if (!room) return { title: "Room not found" };
  const title = titleOf(room);
  const description = describe(room);
  return {
    title,
    description,
    openGraph: { title: `${title} — Tacet`, description },
    twitter: { card: "summary_large_image", title: `${title} — Tacet`, description },
  };
}

export default async function RoomPage({ params }: Props) {
  const { id } = await params;
  await ensureSeed();
  const [rooms, room] = await Promise.all([listRooms(), getRoom(id)]);
  if (!room) notFound();
  const list = rooms.some((r) => r.id === room.id) ? rooms : [room, ...rooms];
  return <Explorer initialRooms={list} focusId={room.id} />;
}
