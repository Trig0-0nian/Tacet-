"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Seal } from "./seal";
import { Magnet } from "./motion";
import { Spring } from "@/lib/physics";
import { describe, fmtDb, fmtHz, titleOf } from "@/lib/describe";
import { dayPart, hourLabel, noteName } from "@/lib/spectrum";
import type { RoomDTO } from "@/lib/types";

type Props = {
  room: RoomDTO | null;
  neighbors: RoomDTO[];
  compact: boolean;
  playing: boolean;
  mine: boolean;
  onToggle: () => void;
  onClose: () => void;
  onPick: (id: string) => void;
  onRemove: () => Promise<boolean>;
};

export function RoomSheet({
  room,
  neighbors,
  compact,
  playing,
  mine,
  onToggle,
  onClose,
  onPick,
  onRemove,
}: Props) {
  const open = !!room;
  const [shown, setShown] = useState<RoomDTO | null>(room);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [removing, setRemoving] = useState(false);

  const el = useRef<HTMLElement>(null);
  const sp = useRef<Spring>(null);
  if (!sp.current) sp.current = new Spring(1, 190, 25);
  const raf = useRef(0);
  const drag = useRef({ on: false, y0: 0, ly: 0, lt: 0, v: 0, h: 1 });
  const compactRef = useRef(compact);
  compactRef.current = compact;

  useEffect(() => {
    if (room) setShown(room);
    setConfirm(false);
  }, [room]);

  const apply = useCallback(() => {
    const node = el.current;
    const s = sp.current;
    if (!node || !s) return;
    const v = s.value;
    node.style.transform = compactRef.current
      ? `translate3d(0, ${(v * 100).toFixed(3)}%, 0)`
      : `translate3d(calc(${(v * 100).toFixed(3)}% + ${(v * 36).toFixed(2)}px), 0, 0)`;
    node.dataset.live = v < 0.985 || drag.current.on ? "true" : "false";
  }, []);

  const kick = useCallback(() => {
    if (raf.current) return;
    let last = performance.now();
    const loop = (now: number) => {
      const s = sp.current!;
      if (!drag.current.on) {
        let dt = Math.min(0.04, (now - last) / 1000);
        while (dt > 1e-5) {
          const h = Math.min(dt, 1 / 120);
          s.step(h);
          dt -= h;
        }
      }
      last = now;
      apply();
      if (!drag.current.on && s.settled) {
        s.snap(s.target);
        apply();
        raf.current = 0;
        return;
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
  }, [apply]);

  useEffect(() => {
    sp.current!.target = open ? 0 : 1;
    kick();
  }, [open, kick]);

  useEffect(() => {
    apply();
  }, [compact, apply]);

  useEffect(() => {
    const handle = raf;
    return () => {
      cancelAnimationFrame(handle.current);
      handle.current = 0;
    };
  }, []);

  // drag to dismiss (compact only)
  const onDown = (e: React.PointerEvent) => {
    if (!compactRef.current || !open) return;
    const d = drag.current;
    d.on = true;
    d.y0 = e.clientY;
    d.ly = e.clientY;
    d.lt = performance.now();
    d.v = 0;
    d.h = el.current?.offsetHeight ?? 400;
    sp.current!.vel = 0;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    kick();
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d.on) return;
    const now = performance.now();
    const dt = Math.max(1, now - d.lt) / 1000;
    d.v += (((e.clientY - d.ly) / dt) - d.v) * 0.4;
    d.ly = e.clientY;
    d.lt = now;
    const dy = e.clientY - d.y0;
    const off = dy < 0 ? dy * 0.12 : dy;
    sp.current!.value = off / d.h;
    sp.current!.target = 0;
  };
  const onUp = () => {
    const d = drag.current;
    if (!d.on) return;
    d.on = false;
    const s = sp.current!;
    const close = s.value * d.h > d.h * 0.28 || d.v > 700;
    s.vel = d.v / d.h;
    if (close) {
      s.target = 1;
      onClose();
    } else {
      s.target = 0;
    }
    kick();
  };

  const share = async () => {
    if (!shown) return;
    const url = `${location.origin}/r/${shown.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${titleOf(shown)} — Tacet`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* dismissed */
    }
  };

  const remove = async () => {
    if (!confirm) {
      setConfirm(true);
      window.setTimeout(() => setConfirm(false), 3200);
      return;
    }
    setRemoving(true);
    await onRemove();
    setRemoving(false);
    setConfirm(false);
  };

  const r = shown;
  return (
    <aside
      ref={el}
      data-live="false"
      aria-hidden={!open}
      aria-label="Room details"
      className="sheet"
      style={
        compact
          ? {
              left: 0,
              right: 0,
              bottom: 0,
              height: "min(64svh, 540px)",
              borderRadius: "28px 28px 0 0",
              borderBottom: 0,
              transform: "translate3d(0,100%,0)",
            }
          : {
              right: 16,
              top: 76,
              bottom: 16,
              width: 400,
              borderRadius: 28,
              transform: "translate3d(calc(100% + 36px),0,0)",
            }
      }
    >
      <div
        className="grip shrink-0"
        style={{ height: compact ? 34 : 0 }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      {r && (
        <div className="sheet-body px-6 pb-[calc(28px+var(--safe-b))] pt-1 sm:px-7 sm:pt-7">
          <div key={r.id} className="swap">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="mono faint">
                  {dayPart(r.hour)}
                  {r.reference ? " · reference" : ""}
                </p>
                <h2 className="display mt-2 text-[44px] sm:text-[52px]">{r.place}</h2>
                <p className="mono dim mt-2.5">{hourLabel(r.hour)}</p>
              </div>
              <div className="-mr-2 -mt-2 flex-none" style={{ width: compact ? 124 : 150, height: compact ? 124 : 150 }}>
                <Seal
                  id={r.id}
                  bands={r.bands}
                  centroid={r.centroid}
                  size={compact ? 124 : 150}
                />
              </div>
            </div>

            <p className="display mt-5 text-[22px] italic leading-[1.22] text-[rgba(236,230,216,0.86)] sm:text-[24px]">
              {describe(r)}
            </p>

            <div className="mt-6 grid grid-cols-3 gap-x-5">
              <Stat label="Stillness" value={`${r.stillness}`} />
              <Stat label="Floor" value={fmtDb(r.level)} />
              <Stat label="Centre" value={fmtHz(r.centroid)} />
              <Stat
                label="Tone"
                value={r.toneHz ? `${Math.round(r.toneHz)} Hz` : "—"}
                sub={r.toneHz ? noteName(r.toneHz) : undefined}
              />
              <Stat label="Breaks" value={`${r.interruptions}`} />
              <Stat label="Heard" value={`${r.plays}×`} />
            </div>

            <div className="mt-7 flex items-center gap-4">
              <Magnet strength={0.25}>
                <button
                  className="play"
                  data-on={playing}
                  onClick={onToggle}
                  aria-label={playing ? "Stop listening" : "Listen to this room"}
                >
                  {playing ? (
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                      <rect x="6" y="5" width="4" height="14" rx="1" />
                      <rect x="14" y="5" width="4" height="14" rx="1" />
                    </svg>
                  ) : (
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
                    </svg>
                  )}
                </button>
              </Magnet>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium">{playing ? "Listening" : "Listen"}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-[var(--dim)]">
                  Headphones, volume up. Quiet rooms are quiet.
                </p>
              </div>
              <button className="btn btn-ghost !h-11 !px-5 !text-[13px]" onClick={share}>
                {copied ? "Copied" : "Share"}
              </button>
            </div>

            {neighbors.length > 0 && (
              <div className="mt-9">
                <p className="mono faint mb-3">Sounds like</p>
                <div className="hscroll">
                  {neighbors.map((n) => (
                    <button key={n.id} className="neighbor" onClick={() => onPick(n.id)}>
                      <span className="block text-[15px]">{n.place}</span>
                      <span className="mono dim mt-1 block">
                        {hourLabel(n.hour)} · {n.stillness}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mine && (
              <div className="mt-8 border-t border-[var(--line)] pt-5">
                <button
                  onClick={remove}
                  disabled={removing}
                  className="text-[13px] text-[var(--dim)] underline decoration-[var(--faint)] underline-offset-4 transition hover:text-[var(--color-ember)]"
                >
                  {removing ? "Removing…" : confirm ? "Tap again to remove for good" : "Remove my room"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {open && !compact && (
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full border border-[var(--line)] text-[var(--dim)] transition hover:text-[var(--color-bone)] active:scale-90"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" />
          </svg>
        </button>
      )}
    </aside>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="stat">
      <span className="mono faint">{label}</span>
      <b>
        {value}
        {sub ? <span className="ml-1.5 text-[12px] text-[var(--dim)]">{sub}</span> : null}
      </b>
    </div>
  );
}
