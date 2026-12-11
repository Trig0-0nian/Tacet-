import { createHash, randomBytes } from "crypto";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { rooms, type RoomRow } from "@/db/schema";
import type { RoomDTO } from "./types";
import { buildSeeds } from "./seed";
import {
  BAND_COUNT,
  PLACES,
  centroidOf,
  stillnessOf,
  totalLevel,
} from "./spectrum";

const ALPHABET = "abcdefghjkmnpqrstvwxyz23456789";
const SALT = process.env.TACET_SALT ?? "tacet.rooms.v1";

export const sha = (s: string) =>
  createHash("sha256").update(`${SALT}:${s}`).digest("hex").slice(0, 40);

export function newId(): string {
  const bytes = randomBytes(8);
  let id = "";
  for (let i = 0; i < 8; i++) id += ALPHABET[bytes[i] % ALPHABET.length];
  return id;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function toDTO(row: RoomRow): RoomDTO {
  return {
    id: row.id,
    place: row.place,
    hour: row.hour,
    bands: row.bands.map(r1),
    level: r1(row.level),
    peak: r1(row.peak),
    interruptions: row.interruptions,
    stillness: row.stillness,
    centroid: Math.round(row.centroid),
    toneHz: row.toneHz,
    tonePromDb: row.tonePromDb,
    plays: row.plays,
    reference: row.reference,
    createdAt: row.createdAt.toISOString(),
  };
}

let seeding: Promise<void> | null = null;

/** Fills an empty atlas with reference rooms. Safe under concurrency. */
export function ensureSeed(): Promise<void> {
  if (!seeding) {
    seeding = db
      .transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(774100)`);
        const [{ n }] = await tx.select({ n: count() }).from(rooms);
        if (n > 0) return;
        await tx.insert(rooms).values(buildSeeds());
      })
      .catch((err) => {
        seeding = null;
        throw err;
      });
  }
  return seeding;
}

export async function listRooms(limit = 400): Promise<RoomDTO[]> {
  const rows = await db
    .select()
    .from(rooms)
    .orderBy(desc(rooms.createdAt))
    .limit(limit);
  return rows.map(toDTO);
}

export async function getRoom(id: string): Promise<RoomDTO | null> {
  if (!/^[a-z0-9]{6,12}$/.test(id)) return null;
  const [row] = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
  return row ? toDTO(row) : null;
}

export async function roomStats() {
  const since = new Date(Date.now() - 86400_000);
  const [[{ total }], [{ today }]] = await Promise.all([
    db.select({ total: count() }).from(rooms),
    db.select({ today: count() }).from(rooms).where(gte(rooms.createdAt, since)),
  ]);
  return { total, today };
}

export async function recentFromIp(ipHash: string, minutes = 60) {
  const since = new Date(Date.now() - minutes * 60_000);
  const [{ n }] = await db
    .select({ n: count() })
    .from(rooms)
    .where(and(eq(rooms.ipHash, ipHash), gte(rooms.createdAt, since)));
  return n;
}

export async function addPlay(id: string) {
  await db
    .update(rooms)
    .set({ plays: sql`${rooms.plays} + 1` })
    .where(eq(rooms.id, id));
}

export async function removeRoom(id: string, ownerHash: string) {
  const res = await db
    .delete(rooms)
    .where(and(eq(rooms.id, id), eq(rooms.ownerHash, ownerHash), eq(rooms.reference, false)))
    .returning({ id: rooms.id });
  return res.length > 0;
}

type Parsed =
  | {
      ok: true;
      value: {
        place: string;
        hour: number;
        bands: number[];
        level: number;
        peak: number;
        interruptions: number;
        stillness: number;
        centroid: number;
        toneHz: number | null;
        tonePromDb: number | null;
        ownerToken: string;
      };
    }
  | { ok: false; error: string };

const num = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null;

export function parseNewRoom(body: unknown): Parsed {
  if (!body || typeof body !== "object") return { ok: false, error: "Malformed request." };
  const b = body as Record<string, unknown>;

  if (typeof b.place !== "string" || !(PLACES as readonly string[]).includes(b.place))
    return { ok: false, error: "Choose a place from the list." };
  const hour = num(b.hour, 0, 23);
  if (hour === null || !Number.isInteger(hour)) return { ok: false, error: "Invalid hour." };

  if (!Array.isArray(b.bands) || b.bands.length !== BAND_COUNT)
    return { ok: false, error: "Invalid outline." };
  const bands: number[] = [];
  for (const v of b.bands) {
    const n = num(v, -140, -6);
    if (n === null) return { ok: false, error: "Invalid outline." };
    bands.push(Math.round(n * 10) / 10);
  }
  const mean = bands.reduce((a, c) => a + c, 0) / BAND_COUNT;
  const sd = Math.sqrt(bands.reduce((a, c) => a + (c - mean) ** 2, 0) / BAND_COUNT);
  if (sd < 1.2) return { ok: false, error: "That outline is too flat to be a room." };

  const level = num(b.level, -130, -6);
  const peak = num(b.peak, -130, 0);
  const ints = num(b.interruptions, 0, 60);
  if (level === null || peak === null || ints === null || !Number.isInteger(ints))
    return { ok: false, error: "Invalid measurements." };
  if (Math.abs(totalLevel(bands) - level) > 2)
    return { ok: false, error: "Outline and level disagree." };

  let toneHz: number | null = null;
  let tonePromDb: number | null = null;
  if (b.toneHz != null) {
    toneHz = num(b.toneHz, 30, 2000);
    tonePromDb = num(b.tonePromDb, 0, 80);
    if (toneHz === null || tonePromDb === null) return { ok: false, error: "Invalid tone." };
    toneHz = Math.round(toneHz * 10) / 10;
    tonePromDb = Math.round(tonePromDb * 10) / 10;
  }

  const token = typeof b.ownerToken === "string" ? b.ownerToken : "";
  if (token.length < 16 || token.length > 80) return { ok: false, error: "Missing token." };

  return {
    ok: true,
    value: {
      place: b.place,
      hour,
      bands,
      level: Math.round(level * 10) / 10,
      peak: Math.round(peak * 10) / 10,
      interruptions: ints,
      stillness: stillnessOf(level, ints),
      centroid: Math.round(centroidOf(bands)),
      toneHz,
      tonePromDb,
      ownerToken: token,
    },
  };
}

export async function insertRoom(
  v: Extract<Parsed, { ok: true }>["value"],
  ipHash: string | null,
): Promise<RoomDTO> {
  const { ownerToken, ...rest } = v;
  const [row] = await db
    .insert(rooms)
    .values({
      ...rest,
      id: newId(),
      duration: 12,
      ipHash,
      ownerHash: sha(ownerToken),
    })
    .returning();
  return toDTO(row);
}
