export type RGB = [number, number, number];

const STOPS: { t: number; c: RGB }[] = [
  { t: 0, c: [118, 160, 204] },
  { t: 0.5, c: [236, 228, 210] },
  { t: 1, c: [255, 168, 78] },
];

/** Dark rooms read cold, bright rooms read warm. */
export function colorOfCentroid(hz: number): RGB {
  const t = Math.min(
    1,
    Math.max(0, (Math.log(hz) - Math.log(90)) / (Math.log(1000) - Math.log(90))),
  );
  for (let i = 0; i < STOPS.length - 1; i++) {
    const a = STOPS[i];
    const b = STOPS[i + 1];
    if (t <= b.t) {
      const k = (t - a.t) / (b.t - a.t);
      return [
        Math.round(a.c[0] + (b.c[0] - a.c[0]) * k),
        Math.round(a.c[1] + (b.c[1] - a.c[1]) * k),
        Math.round(a.c[2] + (b.c[2] - a.c[2]) * k),
      ];
    }
  }
  return STOPS[STOPS.length - 1].c;
}

export const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const EMBER: RGB = [255, 94, 51];
