import { NextResponse } from "next/server";
import {
  ensureSeed,
  insertRoom,
  listRooms,
  parseNewRoom,
  recentFromIp,
  sha,
} from "@/lib/rooms";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    await ensureSeed();
    const rooms = await listRooms();
    return NextResponse.json({ rooms }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "The atlas is unavailable." }, { status: 503, headers: NO_STORE });
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  const parsed = parseNewRoom(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 422 });
  }

  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = fwd || req.headers.get("x-real-ip");
  const ipHash = ip ? sha(ip) : null;

  try {
    await ensureSeed();
    const recent = ipHash ? await recentFromIp(ipHash) : 0;
    if (recent >= 8) {
      return NextResponse.json(
        { error: "That's a lot of rooms for one hour. Try again a little later." },
        { status: 429 },
      );
    }
    const room = await insertRoom(parsed.value, ipHash);
    return NextResponse.json({ room }, { status: 201, headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "Couldn't save that room. Try again." }, { status: 500 });
  }
}
