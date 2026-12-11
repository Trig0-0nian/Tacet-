export type RoomDTO = {
  id: string;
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
  plays: number;
  reference: boolean;
  createdAt: string;
};

/** What the player needs. A RoomDTO satisfies this, and so does a fresh capture. */
export type Playable = Pick<
  RoomDTO,
  "id" | "bands" | "level" | "interruptions" | "toneHz" | "tonePromDb"
>;
