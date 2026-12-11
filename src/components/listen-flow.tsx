"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject } from "react";
import { Capture, CaptureError, type CaptureResult } from "@/lib/capture";
import { colorOfCentroid, EMBER, rgba, type RGB } from "@/lib/color";
import { describe, fmtDb, fmtHz } from "@/lib/describe";
import { drawGlyph } from "@/lib/glyph";
import { addMine } from "@/lib/mine";
import { Spring, clamp, haptic } from "@/lib/physics";
import {
  BAND_COUNT,
  PLACES,
  centroidOf,
  hourLabel,
  shapeOf,
  stillnessOf,
} from "@/lib/spectrum";
import { player, usePlayer } from "@/lib/voice";
import { Magnet, Words } from "./motion";
import { Mark } from "./site-header";

type Phase = "intro" | "opening" | "countdown" | "recording" | "result" | "failed";
const SECONDS = 12;

type Store = {
  mode: "idle" | "rec" | "result";
  progress: number;
  live: Float32Array;
  avg: Float32Array;
  avgInit: boolean;
  target: Float32Array;
  rgb: RGB;
  flash: number;
};

const BONE: RGB = [236, 230, 216];
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const ERRORS: Record<string, string> = {
  denied: "The microphone is blocked for this site. Allow it in your browser settings, then try again.",
  unsupported: "This browser can't reach a microphone here. Try Safari or Chrome, on a secure connection.",
  silent: "Nothing came through, not even faint hiss. Check that the microphone isn't muted.",
  interrupted: "The recording stopped because you left the page. Try again when you're settled.",
  failed: "Something went wrong opening the microphone. Try again.",
};

function ownerToken() {
  const c: Crypto = globalThis.crypto;
  if (typeof c.randomUUID === "function") return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export default function ListenFlow() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("intro");
  const [count, setCount] = useState(3);
  const [remaining, setRemaining] = useState(SECONDS);
  const [meter, setMeter] = useState({ level: -90, breaks: 0 });
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(CaptureResult & { hour: number }) | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const ps = usePlayer();

  const run = useRef(0);
  const cap = useRef<Capture | null>(null);
  const store = useRef<Store>({
    mode: "idle",
    progress: 0,
    live: new Float32Array(BAND_COUNT),
    avg: new Float32Array(BAND_COUNT),
    avgInit: false,
    target: new Float32Array(BAND_COUNT),
    rgb: BONE,
    flash: 0,
  });

  useEffect(() => {
    const s = run;
    return () => {
      s.current++;
      cap.current?.dispose();
      player.stop();
    };
  }, []);

  useEffect(() => {
    if (phase !== "recording") return;
    const onHide = () => {
      if (document.visibilityState === "hidden") cap.current?.abort();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [phase]);

  const fail = useCallback((e: unknown) => {
    const code = e instanceof CaptureError ? e.code : "failed";
    store.current.mode = "idle";
    setError(ERRORS[code] ?? ERRORS.failed);
    setPhase("failed");
    haptic([40, 60, 40]);
  }, []);

  const begin = useCallback(async () => {
    const id = ++run.current;
    setError(null);
    setPhase("opening");
    player.stop();
    let c: Capture;
    try {
      c = await Capture.open();
    } catch (e) {
      if (id === run.current) fail(e);
      return;
    }
    if (id !== run.current) {
      c.dispose();
      return;
    }
    cap.current = c;
    store.current.mode = "idle";
    setPhase("countdown");
    for (const n of [3, 2, 1]) {
      setCount(n);
      haptic(10);
      await sleep(1000);
      if (id !== run.current) {
        c.dispose();
        return;
      }
    }

    const st = store.current;
    st.mode = "rec";
    st.avgInit = false;
    st.progress = 0;
    st.flash = 0;
    setRemaining(SECONDS);
    setMeter({ level: -90, breaks: 0 });
    setPhase("recording");
    haptic(28);

    let lastSec = SECONDS;
    let n = 0;
    try {
      const res = await c.record({
        seconds: SECONDS,
        onFrame: (f) => {
          st.live.set(f.bands);
          if (!st.avgInit) {
            st.avg.set(f.bands);
            st.avgInit = true;
          } else {
            for (let i = 0; i < BAND_COUNT; i++) st.avg[i] += (f.bands[i] - st.avg[i]) * 0.06;
          }
          st.progress = f.elapsed / SECONDS;
          if (f.event) {
            st.flash = 1;
            haptic(14);
          }
          const sec = Math.max(0, Math.ceil(SECONDS - f.elapsed));
          if (sec !== lastSec) {
            lastSec = sec;
            setRemaining(sec);
          }
          if (n++ % 3 === 0) setMeter({ level: f.level, breaks: f.interruptions });
        },
      });
      c.dispose();
      cap.current = null;
      if (id !== run.current) return;

      const shape = shapeOf(res.bands);
      st.target.set(shape);
      st.rgb = colorOfCentroid(centroidOf(res.bands));
      st.mode = "result";
      st.progress = 1;
      setResult({ ...res, hour: new Date().getHours() });
      setPlace(null);
      setSaveError(null);
      setPhase("result");
      haptic([18, 50, 18]);
    } catch (e) {
      c.dispose();
      cap.current = null;
      if (id === run.current) fail(e);
    }
  }, [fail]);

  const derived = useMemo(() => {
    if (!result) return null;
    const centroid = Math.round(centroidOf(result.bands));
    const stillness = stillnessOf(result.level, result.interruptions);
    return { centroid, stillness };
  }, [result]);

  const draft = useMemo(
    () =>
      result
        ? {
            id: "draft",
            bands: result.bands,
            level: result.level,
            interruptions: result.interruptions,
            toneHz: result.toneHz,
            tonePromDb: result.tonePromDb,
          }
        : null,
    [result],
  );
  const hearing = ps.playing && ps.roomId === "draft";

  const hear = () => {
    if (!draft) return;
    if (hearing) {
      player.stop();
      return;
    }
    player.unlock();
    void player.play(draft);
  };

  const retake = () => {
    player.stop();
    run.current++;
    store.current.mode = "idle";
    setResult(null);
    setPhase("intro");
  };

  const save = async () => {
    if (!result || !place || saving) return;
    setSaving(true);
    setSaveError(null);
    const token = ownerToken();
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          place,
          hour: result.hour,
          bands: result.bands,
          level: result.level,
          peak: result.peak,
          interruptions: result.interruptions,
          toneHz: result.toneHz,
          tonePromDb: result.tonePromDb,
          ownerToken: token,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { room?: { id: string }; error?: string };
      if (!res.ok || !data.room) {
        setSaveError(data.error ?? "Couldn't save that room. Try again.");
        setSaving(false);
        haptic([30, 40, 30]);
        return;
      }
      addMine(data.room.id, token);
      try {
        sessionStorage.setItem("tacet:arrived", data.room.id);
      } catch {
        /* storage unavailable */
      }
      player.stop();
      haptic([14, 40, 24]);
      router.push(`/r/${data.room.id}`);
    } catch {
      setSaveError("No connection. Your measurement is still here. Try again.");
      setSaving(false);
    }
  };

  const showNumber = phase === "countdown" || phase === "recording";
  const bigNumber = phase === "countdown" ? count : remaining;
  const resultMode = phase === "result";

  return (
    <main className="page-in flex min-h-[100svh] flex-col">
      <header
        className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 transition-opacity duration-700 sm:px-10"
        style={{ paddingTop: "calc(18px + var(--safe-t))", opacity: phase === "recording" || phase === "countdown" ? 0.25 : 1 }}
      >
        <Link href="/" className="mono dim flex items-center gap-2 py-2 transition hover:text-[var(--color-bone)]">
          <span aria-hidden="true">←</span> Atlas
        </Link>
        <Link href="/" aria-label="Tacet" className="flex items-center gap-2.5">
          <Mark size={20} />
          <span className="display text-[24px] leading-none">Tacet</span>
        </Link>
        <span className="w-[60px]" aria-hidden="true" />
      </header>

      {/* ring */}
      <div
        className="relative w-full flex-none transition-[height] duration-[1100ms] [transition-timing-function:var(--ease-out-expo)]"
        style={{ height: resultMode ? "42svh" : "min(58svh, 640px)", minHeight: resultMode ? 270 : 320 }}
      >
        <Ring store={store} />
        {showNumber && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div key={bigNumber} className="swap display text-[clamp(84px,22vw,200px)] leading-none tabular-nums">
              {bigNumber}
            </div>
          </div>
        )}
      </div>

      {/* panel */}
      <div className="mx-auto w-full max-w-[820px] flex-1 px-5 pb-6 sm:px-10">
        {phase === "intro" && (
          <div className="rise text-center" style={{ "--d": "250ms" } as CSSProperties}>
            <p className="mono dim">{SECONDS} seconds</p>
            <h1 className="display mx-auto mt-4 max-w-[14ch] text-[clamp(38px,9vw,76px)]">
              <Words text="Put the phone down and say nothing." delay={200} />
            </h1>
            <p className="mx-auto mt-5 max-w-sm text-[16px] leading-relaxed text-[var(--dim)]">
              Face up, wherever you are. Tacet will listen to the room.
            </p>
            <div className="mt-9 flex flex-col items-center gap-4">
              <Magnet>
                <button className="btn btn-solid !h-[60px] min-w-[220px]" onClick={begin}>
                  Begin
                </button>
              </Magnet>
              <p className="max-w-xs text-[13px] leading-relaxed text-[var(--faint)]">
                Audio is analysed on this device and never uploaded.{" "}
                <Link href="/privacy" className="underline underline-offset-4 hover:text-[var(--color-bone)]">
                  Privacy
                </Link>
              </p>
            </div>
          </div>
        )}

        {phase === "opening" && (
          <div className="swap pt-4 text-center">
            <p className="mono dim">Waiting for the microphone</p>
            <p className="mt-3 text-[15px] text-[var(--faint)]">Allow access when your browser asks.</p>
          </div>
        )}

        {phase === "countdown" && (
          <div className="swap pt-4 text-center">
            <p className="display text-[34px] italic">Set it down.</p>
          </div>
        )}

        {phase === "recording" && (
          <div className="pt-4 text-center">
            <p className="display text-[34px] italic">Stay quiet.</p>
            <div className="mx-auto mt-6 h-px w-full max-w-[280px] bg-[var(--line)]">
              <div
                className="h-px origin-left bg-[var(--color-bone)] transition-[width] duration-150"
                style={{ width: `${clamp(((meter.level + 95) / 65) * 100, 2, 100)}%` }}
              />
            </div>
            <p className="mono dim mt-4">
              {fmtDb(meter.level)} · {meter.breaks} {meter.breaks === 1 ? "break" : "breaks"}
            </p>
          </div>
        )}

        {phase === "failed" && (
          <div className="swap mx-auto max-w-md pt-2 text-center">
            <h2 className="display text-[40px]">Couldn&rsquo;t listen.</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-[var(--dim)]" role="alert">
              {error}
            </p>
            <div className="mt-8 flex flex-col items-center gap-3">
              <button className="btn btn-solid min-w-[200px]" onClick={begin}>
                Try again
              </button>
              <Link href="/" className="mono dim py-2 hover:text-[var(--color-bone)]">
                Back to the atlas
              </Link>
            </div>
          </div>
        )}

        {phase === "result" && result && derived && (
          <div className="swap">
            <p className="mono dim">Heard at {hourLabel(result.hour)}</p>
            <h2 className="display mt-3 text-[clamp(36px,7vw,58px)]">Where were you?</h2>

            <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Place">
              {PLACES.map((p) => (
                <button
                  key={p}
                  className="chip"
                  aria-pressed={place === p}
                  onClick={() => {
                    setPlace(p);
                    haptic(8);
                  }}
                >
                  {p}
                </button>
              ))}
            </div>

            <p className="display mt-8 text-[24px] italic leading-[1.25] text-[rgba(236,230,216,0.86)]">
              {describe({
                place: place ?? "",
                hour: result.hour,
                stillness: derived.stillness,
                centroid: derived.centroid,
                interruptions: result.interruptions,
                toneHz: result.toneHz,
              })}
            </p>

            <div className="mt-6 grid grid-cols-4 gap-x-4">
              {[
                ["Stillness", `${derived.stillness}`],
                ["Floor", fmtDb(result.level)],
                ["Centre", fmtHz(derived.centroid)],
                ["Breaks", `${result.interruptions}`],
              ].map(([k, v]) => (
                <div key={k} className="stat">
                  <span className="mono faint">{k}</span>
                  <b className="!text-[14px] sm:!text-[16px]">{v}</b>
                </div>
              ))}
            </div>

            {saveError && (
              <p className="mt-5 text-[14px] text-[var(--color-ember)]" role="alert">
                {saveError}
              </p>
            )}

            <div className="sticky bottom-0 -mx-5 mt-8 bg-gradient-to-t from-[var(--color-ink)] via-[rgba(10,10,9,0.94)] to-transparent px-5 pb-[calc(18px+var(--safe-b))] pt-8 sm:-mx-10 sm:px-10">
              <div className="flex flex-col gap-3 sm:flex-row">
                <button className="btn btn-solid !h-[58px] w-full sm:w-auto sm:flex-1" disabled={!place || saving} onClick={save}>
                  {saving ? "Adding…" : place ? `Add ${place.toLowerCase()} to the atlas` : "Choose a place"}
                </button>
                <div className="flex gap-3">
                  <button className="btn btn-ghost !h-[58px] flex-1 sm:flex-none" onClick={hear}>
                    {hearing ? "Stop" : "Hear it back"}
                  </button>
                  <button className="btn btn-ghost !h-[58px] flex-1 sm:flex-none" onClick={retake} disabled={saving}>
                    Discard
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

/** The live ring: 32 springs chasing the room's spectrum, a dial of ticks counting the twelve seconds. */
function Ring({ store }: { store: MutableRefObject<Store> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = wrap.current;
    const canvas = cv.current;
    const ctx = canvas?.getContext("2d");
    if (!el || !canvas || !ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    const size = () => {
      const r = el.getBoundingClientRect();
      w = r.width;
      h = r.height;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const springs = Array.from({ length: BAND_COUNT }, () => new Spring(0, 95, 9.5));
    const rad = new Spring(0.86, 55, 11);
    const shape = new Float32Array(BAND_COUNT);
    const mix: RGB = [236, 230, 216];
    let t = 0;
    let last = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const s = store.current;
      s.flash = Math.max(0, s.flash - dt * 1.5);

      let stat: Float32Array | null = null;
      if (s.mode === "rec" && s.avgInit) stat = shapeOf(s.avg);
      for (let i = 0; i < BAND_COUNT; i++) {
        let tg: number;
        if (s.mode === "rec" && s.avgInit && stat) {
          const dyn = clamp((s.live[i] - s.avg[i]) / 6.5, -1.1, 1.1);
          tg = 0.55 * stat[i] + dyn;
        } else if (s.mode === "result") {
          tg = s.target[i];
        } else {
          tg = reduced ? 0 : 0.07 * Math.sin(t * 1.2 + i * 0.5);
        }
        const sp = springs[i];
        sp.target = tg;
        let rem = dt;
        while (rem > 1e-5) {
          const k = Math.min(rem, 1 / 120);
          sp.step(k);
          rem -= k;
        }
        shape[i] = sp.value;
      }
      rad.target = s.mode === "result" ? 0.78 : s.mode === "rec" ? 1 : 0.86;
      {
        let rem = dt;
        while (rem > 1e-5) {
          const k = Math.min(rem, 1 / 120);
          rad.step(k);
          rem -= k;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h * 1.1) * 0.25 * rad.value;

      // color: bone → ember on interruption, → room colour on result
      const base = s.mode === "result" ? s.rgb : BONE;
      const f = s.flash;
      mix[0] = base[0] + (EMBER[0] - base[0]) * f;
      mix[1] = base[1] + (EMBER[1] - base[1]) * f;
      mix[2] = base[2] + (EMBER[2] - base[2]) * f;

      // dial
      const ticks = 72;
      const r0 = R * 1.78;
      const r1 = R * (1.78 + 0.1);
      for (let i = 0; i < ticks; i++) {
        const a = -Math.PI / 2 + (i / ticks) * Math.PI * 2;
        const lit = s.mode === "result" ? 0.35 : s.mode === "rec" ? (i / ticks < s.progress ? 1 : 0) : 0;
        const long = i % 6 === 0;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * (long ? r1 + R * 0.06 : r1), cy + Math.sin(a) * (long ? r1 + R * 0.06 : r1));
        ctx.lineWidth = long ? 1.4 : 1;
        ctx.strokeStyle = rgba(mix, 0.12 + 0.7 * lit);
        ctx.stroke();
      }

      if (f > 0.01) {
        ctx.beginPath();
        ctx.arc(cx, cy, R * (1.1 + (1 - f) * 0.65), 0, 6.2832);
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = rgba(EMBER, f * 0.6);
        ctx.stroke();
      }

      drawGlyph(ctx, cx, cy, R, shape, mix, 1, { amp: 0.5, line: 1.6, fill: 0.07 });
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, 6.2832);
      ctx.fillStyle = rgba(mix, 0.9);
      ctx.fill();
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [store]);

  return (
    <div ref={wrap} className="absolute inset-0">
      <canvas ref={cv} className="h-full w-full" aria-hidden="true" />
    </div>
  );
}
