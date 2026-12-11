export const clamp = (v: number, lo: number, hi: number) =>
  v < lo ? lo : v > hi ? hi : v;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Damped harmonic oscillator. Step with small dt (≤ 1/60). */
export class Spring {
  value: number;
  vel = 0;
  target: number;
  constructor(
    value = 0,
    public k = 160,
    public c = 14,
  ) {
    this.value = value;
    this.target = value;
  }
  step(dt: number) {
    const a = this.k * (this.target - this.value) - this.c * this.vel;
    this.vel += a * dt;
    this.value += this.vel * dt;
  }
  snap(v: number) {
    this.value = v;
    this.target = v;
    this.vel = 0;
  }
  get settled() {
    return (
      Math.abs(this.vel) < 0.0008 && Math.abs(this.target - this.value) < 0.0008
    );
  }
}

/** Stable 0–1 hash of a string. */
export function hash01(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return ((h >>> 0) % 100000) / 100000;
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function haptic(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      /* unsupported */
    }
  }
}
