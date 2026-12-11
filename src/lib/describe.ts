import { hourLabel, noteName } from "./spectrum";

type Described = {
  place: string;
  hour: number;
  stillness: number;
  centroid: number;
  interruptions: number;
  toneHz: number | null;
};

export const titleOf = (r: { place: string; hour: number }) =>
  `${r.place}, ${hourLabel(r.hour)}`;

export function describe(r: Described): string {
  const still =
    r.stillness >= 90
      ? "Almost nothing moves."
      : r.stillness >= 75
        ? "Very quiet."
        : r.stillness >= 55
          ? "Quiet, with some life in it."
          : r.stillness >= 35
            ? "Busy underneath."
            : r.stillness >= 18
              ? "Loud for a quiet moment."
              : "Hardly silent at all.";

  const timbre =
    r.centroid < 105
      ? "Low and heavy."
      : r.centroid < 160
        ? "Dark and soft."
        : r.centroid < 270
          ? "Even, a little warm."
          : r.centroid < 460
            ? "Bright at the edges."
            : "Thin and airy.";

  let tail: string;
  if (r.toneHz) {
    const hz = r.toneHz;
    if (Math.abs(hz - 50) < 1.6 || Math.abs(hz - 60) < 1.6) {
      tail = `A ${Math.round(hz)} Hz mains hum runs underneath.`;
    } else {
      tail = `A steady tone sits near ${Math.round(hz)} Hz, around ${noteName(hz)}.`;
    }
  } else if (r.interruptions === 0) {
    tail = "Nothing broke it.";
  } else if (r.interruptions === 1) {
    tail = "One interruption.";
  } else {
    tail = `${r.interruptions} interruptions.`;
  }
  return `${still} ${timbre} ${tail}`;
}

export const fmtDb = (v: number) => `${v.toFixed(0).replace("-", "−")} dB`;
export const fmtHz = (v: number) =>
  v >= 1000 ? `${(v / 1000).toFixed(1)} kHz` : `${Math.round(v)} Hz`;
