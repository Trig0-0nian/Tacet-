import { mulberry32 } from "./physics";
import {
  BAND_COUNT,
  CENTRES,
  anchorBands,
  bandIndexOf,
  centroidOf,
  stillnessOf,
} from "./spectrum";

type Profile = {
  place: string;
  hours: number[];
  level: number;
  spread: number;
  tilt: number;
  rumble: number;
  air: number;
  tone?: { hz: number[]; prom: [number, number]; p: number };
  ints: [number, number];
  count: number;
};

const MAINS = [50, 50, 60, 60, 50];

const PROFILES: Profile[] = [
  { place: "Bedroom", hours: [22, 23, 0, 1, 2, 3, 4, 5], level: -75, spread: 4, tilt: -6, rumble: 8, air: -2, tone: { hz: MAINS, prom: [8, 14], p: 0.3 }, ints: [0, 1], count: 6 },
  { place: "Kitchen", hours: [6, 7, 18, 19, 21, 23], level: -66, spread: 4, tilt: -5, rumble: 6, air: 1, tone: { hz: [50, 60, 100, 120], prom: [14, 24], p: 0.85 }, ints: [0, 2], count: 5 },
  { place: "Living room", hours: [14, 15, 20, 21, 22], level: -70, spread: 4, tilt: -5.5, rumble: 5, air: 0, tone: { hz: MAINS, prom: [7, 12], p: 0.25 }, ints: [0, 2], count: 4 },
  { place: "Bathroom", hours: [6, 7, 22, 23], level: -68, spread: 3, tilt: -1.5, rumble: 2, air: 5, ints: [0, 1], count: 3 },
  { place: "Study", hours: [9, 10, 15, 16, 22, 23, 0], level: -72, spread: 3, tilt: -5, rumble: 4, air: 0, tone: { hz: MAINS, prom: [8, 13], p: 0.3 }, ints: [0, 1], count: 4 },
  { place: "Office", hours: [9, 10, 11, 14, 15, 16, 17], level: -58, spread: 4, tilt: -2.5, rumble: 4, air: 3, tone: { hz: [60, 120, 50, 100], prom: [9, 15], p: 0.5 }, ints: [1, 4], count: 5 },
  { place: "Classroom", hours: [8, 9, 11, 13, 14], level: -56, spread: 4, tilt: -1.5, rumble: 2, air: 3, ints: [2, 5], count: 4 },
  { place: "Library", hours: [10, 11, 14, 15, 16, 19], level: -71, spread: 3, tilt: -4, rumble: 3, air: 0, tone: { hz: [100, 120], prom: [8, 13], p: 0.55 }, ints: [0, 2], count: 4 },
  { place: "Café", hours: [8, 9, 10, 15, 16], level: -48, spread: 4, tilt: -0.5, rumble: 3, air: 2, ints: [4, 7], count: 4 },
  { place: "Stairwell", hours: [0, 1, 2, 12, 13, 22], level: -70, spread: 3, tilt: -4, rumble: 5, air: -1, tone: { hz: [50, 60], prom: [7, 11], p: 0.35 }, ints: [0, 2], count: 4 },
  { place: "Hallway", hours: [1, 2, 3, 21, 22], level: -69, spread: 3, tilt: -4, rumble: 4, air: 0, tone: { hz: MAINS, prom: [8, 13], p: 0.4 }, ints: [0, 1], count: 3 },
  { place: "Car", hours: [7, 8, 12, 18, 23], level: -52, spread: 5, tilt: -7, rumble: 14, air: -2, tone: { hz: [48, 52, 56, 62], prom: [10, 18], p: 0.7 }, ints: [0, 2], count: 4 },
  { place: "Train", hours: [7, 8, 9, 17, 18, 19], level: -47, spread: 4, tilt: -5, rumble: 12, air: 0, tone: { hz: [55, 60, 118], prom: [8, 14], p: 0.5 }, ints: [1, 4], count: 4 },
  { place: "Garden", hours: [5, 6, 7, 8, 17, 18], level: -68, spread: 4, tilt: -1, rumble: 1, air: 6, ints: [1, 3], count: 5 },
  { place: "Street", hours: [3, 4, 8, 12, 17, 22], level: -50, spread: 5, tilt: -3, rumble: 8, air: 1, ints: [3, 6], count: 4 },
  { place: "Rooftop", hours: [6, 7, 19, 20, 21], level: -58, spread: 5, tilt: -4, rumble: 12, air: 1, ints: [1, 3], count: 3 },
  { place: "Studio", hours: [11, 13, 15, 23], level: -82, spread: 3, tilt: -7, rumble: 3, air: -3, tone: { hz: MAINS, prom: [6, 10], p: 0.3 }, ints: [0, 0], count: 3 },
  { place: "Hospital", hours: [2, 3, 4, 5, 14], level: -60, spread: 3, tilt: -3, rumble: 4, air: 2, tone: { hz: [60, 120, 50], prom: [9, 15], p: 0.65 }, ints: [2, 4], count: 4 },
  { place: "Basement", hours: [10, 16, 21, 23], level: -78, spread: 3, tilt: -7, rumble: 8, air: -3, tone: { hz: [50, 60, 100, 120], prom: [14, 22], p: 0.8 }, ints: [0, 1], count: 3 },
  { place: "Elsewhere", hours: [4, 11, 13, 20], level: -64, spread: 6, tilt: -3, rumble: 4, air: 2, ints: [0, 3], count: 3 },
];

const ALPHABET = "abcdefghjkmnpqrstvwxyz23456789";

export type SeedRoom = {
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
  duration: number;
  plays: number;
  reference: true;
  createdAt: Date;
};

const bump = (f: number, f0: number, w: number) =>
  Math.exp(-0.5 * Math.pow(Math.log2(f / f0) / w, 2));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

function gauss(rng: () => number) {
  return (rng() + rng() + rng() + rng() - 2) * 1.2;
}

export function buildSeeds(now = Date.now()): SeedRoom[] {
  const rng = mulberry32(0x7ac37);
  const out: SeedRoom[] = [];

  for (const p of PROFILES) {
    for (let n = 0; n < p.count; n++) {
      const hour = p.hours[Math.floor(rng() * p.hours.length)];
      const level = p.level + gauss(rng) * p.spread;
      const tilt = p.tilt + gauss(rng) * 1.1;
      const rumble = Math.max(0, p.rumble + gauss(rng) * 2);
      const air = p.air + gauss(rng) * 1.2;
      const ints =
        p.ints[0] + Math.floor(rng() * (p.ints[1] - p.ints[0] + 1));

      const bumps = [
        { f: 120 + rng() * 1400, w: 0.4 + rng() * 0.5, g: (rng() - 0.35) * 8 },
        { f: 300 + rng() * 3000, w: 0.4 + rng() * 0.6, g: (rng() - 0.45) * 7 },
      ];

      const raw: number[] = [];
      for (let i = 0; i < BAND_COUNT; i++) {
        const f = CENTRES[i];
        let b = tilt * Math.log2(f / 250);
        b += rumble * bump(f, 62, 1.15);
        b += air * sigmoid(Math.log2(f / 4200) * 2.2);
        for (const m of bumps) b += m.g * bump(f, m.f, m.w);
        b += gauss(rng) * 0.9;
        raw.push(b);
      }

      let toneHz: number | null = null;
      let tonePromDb: number | null = null;
      if (p.tone && rng() < p.tone.p) {
        const base = p.tone.hz[Math.floor(rng() * p.tone.hz.length)];
        toneHz = Math.round((base + (rng() - 0.5) * 0.3) * 10) / 10;
        tonePromDb =
          Math.round((p.tone.prom[0] + rng() * (p.tone.prom[1] - p.tone.prom[0])) * 10) /
          10;
        const k = bandIndexOf(toneHz);
        raw[k] += tonePromDb * 0.65;
        if (k > 0) raw[k - 1] += tonePromDb * 0.12;
        if (k < BAND_COUNT - 1) raw[k + 1] += tonePromDb * 0.12;
      }

      const bands = anchorBands(raw, level).map((v) => Math.round(v * 10) / 10);
      const lvl = Math.round(level * 10) / 10;
      const age = Math.pow(rng(), 2.2) * 30 * 86400_000;

      let id = "";
      for (let i = 0; i < 8; i++) id += ALPHABET[Math.floor(rng() * ALPHABET.length)];

      out.push({
        id,
        place: p.place,
        hour,
        bands,
        level: lvl,
        peak: Math.min(-4, Math.round((lvl + 7 + Math.sqrt(ints) * 4 + rng() * 4) * 10) / 10),
        interruptions: ints,
        stillness: stillnessOf(lvl, ints),
        centroid: Math.round(centroidOf(bands)),
        toneHz,
        tonePromDb,
        duration: 12,
        plays: Math.floor(Math.pow(rng(), 3) * 64),
        reference: true,
        createdAt: new Date(now - age),
      });
    }
  }
  return out;
}
