/**
 * Shared spectrum model. Everything here is pure and runs identically on the
 * server (validation, seeding) and in the browser (capture, playback).
 */

export const BAND_COUNT = 32;
export const F_MIN = 40;
export const F_MAX = 12000;
export const RATIO = Math.pow(F_MAX / F_MIN, 1 / BAND_COUNT);

export const EDGES: number[] = Array.from(
  { length: BAND_COUNT + 1 },
  (_, i) => F_MIN * Math.pow(RATIO, i),
);
export const CENTRES: number[] = Array.from({ length: BAND_COUNT }, (_, i) =>
  Math.sqrt(EDGES[i] * EDGES[i + 1]),
);
/** Q that makes neighbouring band-pass filters cross at their -3 dB points. */
export const BAND_Q = 1 / (2 * Math.sinh(Math.log(RATIO) / 2));

export const PLACES = [
  "Bedroom",
  "Kitchen",
  "Living room",
  "Bathroom",
  "Study",
  "Office",
  "Classroom",
  "Library",
  "Café",
  "Stairwell",
  "Hallway",
  "Car",
  "Train",
  "Garden",
  "Street",
  "Rooftop",
  "Studio",
  "Hospital",
  "Basement",
  "Elsewhere",
] as const;
export type Place = (typeof PLACES)[number];

export const dbToPow = (db: number) => Math.pow(10, db / 10);
export const powToDb = (p: number) => 10 * Math.log10(Math.max(p, 1e-16));

export function totalLevel(bands: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < bands.length; i++) s += dbToPow(bands[i]);
  return powToDb(s);
}

/** Shift bands so that their summed power equals `level` (dB). */
export function anchorBands(bands: ArrayLike<number>, level: number): number[] {
  const shift = level - totalLevel(bands);
  return Array.from(bands, (b) => Math.min(-6, Math.max(-140, b + shift)));
}

/**
 * Brightness: geometric mean frequency, weighted by the cube root of band
 * power so one loud rumble can't swallow the rest of the spectrum.
 */
export function centroidOf(bands: ArrayLike<number>): number {
  let wsum = 0;
  let lsum = 0;
  for (let i = 0; i < bands.length; i++) {
    const p = Math.cbrt(dbToPow(bands[i]));
    wsum += p;
    lsum += p * Math.log(CENTRES[i]);
  }
  return wsum > 0 ? Math.exp(lsum / wsum) : 500;
}

/**
 * 0–100. Floor level carries most of it; each interruption costs six points
 * (to a maximum of thirty-six).
 */
export function stillnessOf(level: number, interruptions: number): number {
  const base = Math.min(1, Math.max(0, (-35 - level) / 45));
  const score = Math.round(Math.pow(base, 0.92) * 100);
  const penalty = Math.min(36, interruptions * 6);
  return Math.max(0, Math.min(100, score - penalty));
}

/**
 * Relative band shape in [-1, 1], lightly smoothed. Low bands first. Most of
 * the overall slope is taken out so what remains is the room's character:
 * its hum, its hiss, its resonances.
 */
export function shapeOf(bands: ArrayLike<number>): Float32Array {
  const n = bands.length;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += bands[i];
  mean /= n;
  const mid = (n - 1) / 2;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - mid) * (bands[i] - mean);
    den += (i - mid) * (i - mid);
  }
  const slope = den > 0 ? num / den : 0;
  const raw = new Float32Array(n);
  for (let i = 0; i < n; i++) raw[i] = (bands[i] - mean - 0.78 * slope * (i - mid)) / 15;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = raw[Math.max(0, i - 1)];
    const b = raw[i];
    const c = raw[Math.min(n - 1, i + 1)];
    out[i] = Math.max(-1, Math.min(1, a * 0.25 + b * 0.5 + c * 0.25));
  }
  return out;
}

export function bandIndexOf(hz: number): number {
  if (hz <= EDGES[0]) return 0;
  if (hz >= EDGES[BAND_COUNT]) return BAND_COUNT - 1;
  return Math.min(
    BAND_COUNT - 1,
    Math.floor(Math.log(hz / F_MIN) / Math.log(RATIO)),
  );
}

/** RMS difference in dB between two outlines. */
export function distance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    s += d * d;
  }
  return Math.sqrt(s / a.length);
}

const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
export function noteName(hz: number): string {
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTES[((midi % 12) + 12) % 12]}${octave}`;
}

export function hourLabel(h: number): string {
  if (h === 0) return "midnight";
  if (h === 12) return "noon";
  return h < 12 ? `${h} am` : `${h - 12} pm`;
}

export function dayPart(h: number): string {
  if (h < 5) return "small hours";
  if (h < 7) return "first light";
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  if (h < 21) return "evening";
  return "night";
}
