import { useSyncExternalStore } from "react";
import type { Playable } from "./types";
import {
  BAND_COUNT,
  BAND_Q,
  CENTRES,
  bandIndexOf,
  dbToPow,
  shapeOf,
} from "./spectrum";
import { clamp } from "./physics";

/**
 * Plays a likeness of a room. White noise runs through 32 band-pass filters
 * set to the room's outline; each band drifts slowly; the underlying tone is
 * a sine; interruptions come back as soft bursts at the room's own rate.
 * Nothing here is a recording.
 */

type State = { roomId: string | null; playing: boolean };

const SIGMA2 = 1 / 3; // variance of uniform(-1, 1) noise

class Voice {
  readonly shape = new Float32Array(BAND_COUNT);
  burstAt = 0;
  private out: GainNode;
  private nodes: AudioNode[] = [];
  private stoppables: (AudioScheduledSourceNode)[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private base: Float32Array;
  private gains: GainNode[] = [];
  private lin: number[] = [];
  private drift = new Float32Array(BAND_COUNT);
  private burstRate: number;
  private burstDb: number;

  constructor(
    private ctx: AudioContext,
    private bus: AudioNode,
    private noise: AudioBuffer,
    room: Playable,
  ) {
    this.base = shapeOf(room.bands);
    this.shape.set(this.base);
    this.burstRate = room.interruptions / 12;

    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(bus);
    this.out = out;

    const nyq = ctx.sampleRate / 2;
    const pows = room.bands.map(dbToPow);
    const sum = pows.reduce((a, b) => a + b, 0);
    // Quiet rooms are lifted so they can be heard; loud ones are held back.
    const outDb = clamp(-42 + (room.level + 60) * 0.5, -46, -24);
    this.burstDb = outDb;
    const k = dbToPow(outDb) / sum;

    let toneBand = -1;
    let toneFrac = 0;
    if (room.toneHz && room.tonePromDb) {
      toneBand = bandIndexOf(room.toneHz);
      toneFrac = clamp(1 - dbToPow(-room.tonePromDb * 0.8), 0, 0.88);
    }

    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    this.stoppables.push(src);
    const offset = Math.random() * noise.duration;

    for (let i = 0; i < BAND_COUNT; i++) {
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = CENTRES[i];
      bp.Q.value = BAND_Q;
      const g = ctx.createGain();
      const enbw = (Math.PI / 2) * (CENTRES[i] / BAND_Q);
      const p = pows[i] * k * (i === toneBand ? 1 - toneFrac : 1);
      const lin = Math.sqrt(p / ((SIGMA2 * enbw) / nyq));
      g.gain.value = lin;
      this.lin.push(lin);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      this.gains.push(g);
      this.nodes.push(bp, g);
    }

    if (toneBand >= 0 && room.toneHz) {
      const power = pows[toneBand] * k * toneFrac;
      const amp = Math.sqrt(2 * power);
      const add = (hz: number, a: number) => {
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.value = hz;
        const og = ctx.createGain();
        og.gain.value = a;
        o.connect(og);
        og.connect(out);
        o.start();
        this.stoppables.push(o);
        this.nodes.push(og);
      };
      add(room.toneHz, amp);
      if (room.toneHz < 140) add(room.toneHz * 2, amp * 0.38);
    }

    src.start(0, offset);
    out.gain.setTargetAtTime(1, ctx.currentTime, 0.4);

    this.timer = setInterval(() => this.tick(), 320);
  }

  private tick() {
    const now = this.ctx.currentTime;
    for (let i = 0; i < BAND_COUNT; i++) {
      this.drift[i] = clamp(
        this.drift[i] * 0.88 + (Math.random() - 0.5) * 1.7,
        -2.6,
        2.6,
      );
      this.gains[i].gain.setTargetAtTime(
        this.lin[i] * Math.pow(10, this.drift[i] / 20),
        now,
        0.28,
      );
      this.shape[i] = clamp(this.base[i] + this.drift[i] / 26, -1, 1);
    }
    if (this.burstRate > 0 && Math.random() < this.burstRate * 0.32) this.burst();
  }

  private burst() {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 280 + Math.random() * 2200;
    f.Q.value = 0.7 + Math.random() * 0.8;
    const g = ctx.createGain();
    const peak = (Math.pow(10, (this.burstDb + 10) / 20) / 0.577) * 2.2;
    const decay = 0.3 + Math.random() * 0.6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.02 + decay);
    src.connect(f);
    f.connect(g);
    g.connect(this.out);
    src.start(t, Math.random() * (this.noise.duration - 2));
    src.stop(t + decay + 0.1);
    src.onended = () => {
      src.disconnect();
      f.disconnect();
      g.disconnect();
    };
    this.burstAt = performance.now();
  }

  stop(fade = 0.18) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(0, t, fade);
    window.setTimeout(
      () => {
        for (const s of this.stoppables) {
          try {
            s.stop();
          } catch {
            /* already stopped */
          }
        }
        for (const n of this.nodes) n.disconnect();
        this.out.disconnect();
      },
      fade * 1000 * 6,
    );
  }
}

class Player {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private bus: AudioNode | null = null;
  private voice: Voice | null = null;
  private listeners = new Set<() => void>();
  private state: State = { roomId: null, playing: false };

  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  getSnapshot = () => this.state;

  /** Live outline of whatever is currently sounding, or null. */
  get liveShape(): Float32Array | null {
    return this.voice ? this.voice.shape : null;
  }
  get lastBurst(): number {
    return this.voice ? this.voice.burstAt : 0;
  }

  private emit(next: State) {
    this.state = next;
    this.listeners.forEach((l) => l());
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AC: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return null;
    // Let the ringer switch on iPhones stay out of the way.
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = "playback";

    const ctx = new AC();
    const len = Math.floor(ctx.sampleRate * 7);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 8;
    comp.ratio.value = 10;
    const master = ctx.createGain();
    master.gain.value = 1.0;
    master.connect(comp);
    comp.connect(ctx.destination);

    this.ctx = ctx;
    this.noise = buf;
    this.bus = master;
    return ctx;
  }

  private token = 0;

  /** Call synchronously inside a tap or click so the browser allows sound. */
  unlock() {
    const ctx = this.ensure();
    if (ctx && ctx.state !== "running") void ctx.resume().catch(() => undefined);
  }

  async play(room: Playable): Promise<boolean> {
    const ctx = this.ensure();
    const mine = ++this.token;
    if (!ctx || !this.bus || !this.noise) return false;
    if (ctx.state !== "running") {
      const nav = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
      if (nav.userActivation && !nav.userActivation.hasBeenActive) {
        this.emit({ roomId: room.id, playing: false });
        return false;
      }
      try {
        await ctx.resume();
      } catch {
        /* needs a gesture */
      }
    }
    if (mine !== this.token) return false;
    if (ctx.state !== "running") {
      this.emit({ roomId: room.id, playing: false });
      return false;
    }
    this.voice?.stop(0.25);
    this.voice = new Voice(ctx, this.bus, this.noise, room);
    this.emit({ roomId: room.id, playing: true });
    return true;
  }

  stop() {
    this.token++;
    if (this.voice) {
      this.voice.stop();
      this.voice = null;
    }
    if (this.state.playing) this.emit({ ...this.state, playing: false });
  }

  setIdle() {
    this.emit({ roomId: null, playing: false });
  }
}

export const player = new Player();

const SERVER: State = { roomId: null, playing: false };
export function usePlayer(): State {
  return useSyncExternalStore(player.subscribe, player.getSnapshot, () => SERVER);
}
