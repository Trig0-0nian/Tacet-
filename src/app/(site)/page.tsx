import Explorer from "@/components/explorer";
import { ensureSeed, listRooms } from "@/lib/rooms";

export const dynamic = "force-dynamic";

export default async function Home() {
  await ensureSeed();
  const rooms = await listRooms();
  return <Explorer initialRooms={rooms} />;
}
