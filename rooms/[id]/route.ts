import { NextResponse } from "next/server";
import { addPlay, removeRoom, sha } from "@/lib/rooms";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const validId = (id: string) => /^[a-z0-9]{6,12}$/.test(id);

/** Records one listen. */
export async function POST(_req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!validId(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  try {
    await addPlay(id);
    return new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "Unavailable." }, { status: 503 });
  }
}

/** Lets the person who added a room take it down again. */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const token = req.headers.get("x-owner-token") ?? "";
  if (!validId(id) || token.length < 16 || token.length > 80)
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  try {
    const ok = await removeRoom(id, sha(token));
    return ok
      ? new NextResponse(null, { status: 204 })
      : NextResponse.json({ error: "That room isn't yours to remove." }, { status: 403 });
  } catch {
    return NextResponse.json({ error: "Unavailable." }, { status: 503 });
  }
}
