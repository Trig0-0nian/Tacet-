import {
  boolean,
  index,
  integer,
  pgTable,
  real,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * A room is an outline, never a recording: 32 band levels plus a handful of
 * scalar measurements taken on the visitor's own device.
 */
export const rooms = pgTable(
  "rooms",
  {
    id: text("id").primaryKey(),
    place: text("place").notNull(),
    hour: smallint("hour").notNull(),
    bands: real("bands").array().notNull(),
    level: real("level").notNull(),
    peak: real("peak").notNull(),
    interruptions: smallint("interruptions").notNull().default(0),
    stillness: smallint("stillness").notNull(),
    centroid: real("centroid").notNull(),
    toneHz: real("tone_hz"),
    tonePromDb: real("tone_prom_db"),
    duration: smallint("duration").notNull().default(12),
    plays: integer("plays").notNull().default(0),
    reference: boolean("reference").notNull().default(false),
    ipHash: text("ip_hash"),
    ownerHash: text("owner_hash"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("rooms_created_idx").on(t.createdAt),
    index("rooms_ip_idx").on(t.ipHash, t.createdAt),
  ],
);

export type RoomRow = typeof rooms.$inferSelect;
