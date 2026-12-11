import {
  BAND_COUNT,
  EDGES,
  anchorBands,
  dbToPow,
  powToDb,
} from "./spectrum";

export type CaptureErrorCode =
  | "unsupported"
  | "denied"
  | "silent"
  | "interrupted"
  | "failed";

export class CaptureError extends Error {
  constructor(
    public code: CaptureErrorCode,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export type CaptureResult = {
  bands: number[];
  level: number;
  peak: number;
  interruptions: number;
  toneHz: number | null;
  tonePromDb: number | null;
};

export type CaptureFrame = {
  elapsed: number;
  level: number;
  bands: Float32Array;
  interruptions: number;
  event: boolean;
};

const FFT = 8192;
const TICK_MS = 100;
const QUIET_RUN = 3; // frames of calm that close an event (0.3 s)
const EVENT_DB = 10;

type BandMap = { start: number; w: Float32Array }[];

function buildBandMap(binHz: number, maxBin: number): BandMap {
  const map: BandMap = [];
  for (let i = 0; i < BAND_COUNT; i++) {
    const lo = EDGES[i];
    const hi = EDGES[i + 1];
    const k0 = Math.max(0, Math.floor(lo / binHz));
    const k1 = Math.min(maxBin - 1, Math.ceil(hi / binHz) + 1);
    const w = new Float32Array(Math.max(1, k1 - k0 + 1));
    for (let k = k0; k <= k1; k++) {
      const a = Math.max(lo, (k - 0.5) * binHz);
      const b = Math.min(hi, (k + 0.5) * binHz);
      w[k - k0] = Math.max(0, b - a) / binHz;
    }
    map.push({ start: k0, w });
  }
  return map;
}

function bandsFromSpectrum(spec: Float32Array, map: BandMap, out: Float32Array) {
  for (let i = 0; i < BAND_COUNT; i++) {
    const { start, w } = map[i];
    let p = 0;
    for (let j = 0; j < w.length; j++) {
      const k = start + j;
      if (k >= spec.length) break;
      p += w[j] * dbToPow(spec[k]);
    }
    out[i] = powToDb(p);
  }
  return out;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Counts excursions above the floor. Events are separated by ≥ QUIET_RUN calm frames. */
function countEvents(levels: number[], floor: number): number {
  let events = 0;
  let inEvent = false;
  let calm = QUIET_RUN;
  for (const l of levels) {
    if (l > floor + EVENT_DB) {
      if (!inEvent && calm >= QUIET_RUN) events++;
      inEvent = true;
      calm = 0;
    } else {
      calm++;
      if (calm >= QUIET_RUN) inEvent = false;
    }
  }
  return events;
}

/** The most prominent narrow peak between 40 Hz and 1.5 kHz, if any. */
function findTone(
  spec: Float32Array,
  binHz: number,
): { hz: number; prom: number } | null {
  const lo = Math.max(4, Math.floor(40 / binHz));
  const hi = Math.min(spec.length - 16, Math.ceil(1500 / binHz));
  let best: { k: number; prom: number } | null = null;
  for (let k = lo; k < hi; k++) {
    if (!(spec[k] >= spec[k - 1] && spec[k] > spec[k + 1])) continue;
    const ring: number[] = [];
    for (let d = 5; d <= 14; d++) {
      if (k - d >= 2) ring.push(spec[k - d]);
      if (k + d < spec.length) ring.push(spec[k + d]);
    }
    if (ring.length < 6) continue;
    const prom = spec[k] - median(ring);
    if (!best || prom > best.prom) best = { k, prom };
  }
  if (!best || best.prom < 9) return null;
  const k = best.k;
  const a = spec[k - 1];
  const b = spec[k];
  const c = spec[k + 1];
  const denom = a - 2 * b + c;
  const off = denom !== 0 ? (0.5 * (a - c)) / denom : 0;
  return { hz: (k + Math.max(-0.5, Math.min(0.5, off))) * binHz, prom: best.prom };
}

export class Capture {
  private raf = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private reject: ((e: CaptureError) => void) | null = null;
  private disposed = false;

  private constructor(
    private ctx: AudioContext,
    private stream: MediaStream,
    private analyser: AnalyserNode,
  ) {
    const track = stream.getAudioTracks()[0];
    track?.addEventListener("ended", () =>
      this.reject?.(new CaptureError("interrupted")),
    );
  }

  static async open(): Promise<Capture> {
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new CaptureError("unsupported");
    }
    const AC: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) throw new CaptureError("unsupported");

    // Created inside the tap so iOS lets it run.
    const ctx = new AC();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      });
    } catch (e) {
      void ctx.close();
      const name = (e as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError")
        throw new CaptureError("denied");
      if (name === "NotFoundError" || name === "OverconstrainedError")
        throw new CaptureError("unsupported");
      throw new CaptureError("failed");
    }

    try {
      if (ctx.state === "suspended") await ctx.resume();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = FFT;
      analyser.smoothingTimeConstant = 0;
      analyser.minDecibels = -140;
      analyser.maxDecibels = 0;
      src.connect(analyser);
      return new Capture(ctx, stream, analyser);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
      throw new CaptureError("failed");
    }
  }

  record(opts: {
    seconds: number;
    onFrame?: (f: CaptureFrame) => void;
  }): Promise<CaptureResult> {
    const { seconds, onFrame } = opts;
    const an = this.analyser;
    const binHz = this.ctx.sampleRate / FFT;
    const maxBin = Math.min(an.frequencyBinCount, Math.ceil(12000 / binHz) + 2);
    const map = buildBandMap(binHz, maxBin);

    const spec = new Float32Array(an.frequencyBinCount);
    const td = new Float32Array(FFT);
    const frames: Float32Array[] = [];
    const levels: number[] = [];
    const live = new Float32Array(BAND_COUNT);
    const total = Math.round((seconds * 1000) / TICK_MS);

    let liveEvents = 0;
    let liveIn = false;
    let liveCalm = QUIET_RUN;

    return new Promise<CaptureResult>((resolve, reject) => {
      this.reject = (e) => {
        this.stopTimer();
        reject(e);
      };
      const t0 = performance.now();

      const tick = () => {
        an.getFloatFrequencyData(spec);
        an.getFloatTimeDomainData(td);

        let ss = 0;
        for (let i = 0; i < td.length; i++) ss += td[i] * td[i];
        const level = 20 * Math.log10(Math.max(Math.sqrt(ss / td.length), 1e-7));

        const f = new Float32Array(maxBin);
        for (let k = 0; k < maxBin; k++) {
          const v = spec[k];
          f[k] = Number.isFinite(v) ? Math.max(-140, v) : -140;
        }
        frames.push(f);
        levels.push(level);

        let event = false;
        if (levels.length >= 12) {
          const floor = median(levels);
          if (level > floor + EVENT_DB) {
            if (!liveIn && liveCalm >= QUIET_RUN) {
              liveEvents++;
              event = true;
            }
            liveIn = true;
            liveCalm = 0;
          } else {
            liveCalm++;
            if (liveCalm >= QUIET_RUN) liveIn = false;
          }
        }

        bandsFromSpectrum(f, map, live);
        onFrame?.({
          elapsed: Math.min(seconds, (performance.now() - t0) / 1000),
          level,
          bands: live,
          interruptions: liveEvents,
          event,
        });

        if (frames.length >= total) {
          this.stopTimer();
          try {
            resolve(this.finish(frames, levels, map, binHz, maxBin));
          } catch (e) {
            reject(e instanceof CaptureError ? e : new CaptureError("failed"));
          }
        }
      };
      this.timer = setInterval(tick, TICK_MS);
    });
  }

  private finish(
    frames: Float32Array[],
    levels: number[],
    map: BandMap,
    binHz: number,
    maxBin: number,
  ): CaptureResult {
    const floor = median(levels);
    if (floor < -105) throw new CaptureError("silent");

    const interruptions = countEvents(levels, floor);
    const peak = Math.max(...levels);

    // Median across calm frames, bin by bin, so passing noises don't colour the room.
    let use = frames.filter((_, i) => levels[i] <= floor + EVENT_DB);
    if (use.length < 30) use = frames;
    const med = new Float32Array(maxBin);
    const col = new Array<number>(use.length);
    for (let k = 0; k < maxBin; k++) {
      for (let i = 0; i < use.length; i++) col[i] = use[i][k];
      med[k] = median(col);
    }

    const raw = new Float32Array(BAND_COUNT);
    bandsFromSpectrum(med, map, raw);
    const bands = anchorBands(raw, floor).map((v) => Math.round(v * 10) / 10);

    const tone = findTone(med, binHz);
    return {
      bands,
      level: Math.round(floor * 10) / 10,
      peak: Math.min(0, Math.round(peak * 10) / 10),
      interruptions,
      toneHz: tone ? Math.round(tone.hz * 10) / 10 : null,
      tonePromDb: tone ? Math.round(Math.min(60, tone.prom) * 10) / 10 : null,
    };
  }

  private stopTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    cancelAnimationFrame(this.raf);
  }

  /** Release the microphone. Always call when done. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stopTimer();
    this.reject = null;
    this.stream.getTracks().forEach((t) => t.stop());
    void this.ctx.close().catch(() => undefined);
  }

  abort() {
    this.reject?.(new CaptureError("interrupted"));
    this.dispose();
  }
}
