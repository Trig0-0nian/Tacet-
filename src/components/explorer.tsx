"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AtlasSim } from "@/lib/atlas-sim";
import { player, usePlayer } from "@/lib/voice";
import { Spring, haptic } from "@/lib/physics";
import { distance, hourLabel } from "@/lib/spectrum";
import { dropMine, firstListenToday, getMine } from "@/lib/mine";
import type { RoomDTO } from "@/lib/types";
import { SiteHeader } from "./site-header";
import { RoomSheet } from "./room-sheet";
import { RoomIndex } from "./room-index";
import { Magnet, Words } from "./motion";

type Props = { initialRooms: RoomDTO[]; focusId?: string | null };

export default function Explorer({ initialRooms, focusId = null }: Props) {
  const [rooms, setRooms] = useState(initialRooms);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [compact, setCompact] = useState(false);
  const [dockH, setDockH] = useState(220);
  const [hint, setHint] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [mine, setMine] = useState<Record<string, string>>({});
  const ps = usePlayer();

  const sim = useState(() => new AtlasSim())[0];
  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);

  const roomsRef = useRef(rooms);
  roomsRef.current = rooms;
  const selRef = useRef<string | null>(null);
  selRef.current = selectedId;
  const mineRef = useRef(mine);
  mineRef.current = mine;
  const laidOut = useRef(false);
  const toastTimer = useRef<number>(0);
  const interacted = useRef(false);
  const booted = useRef(false);
  const everSelected = useRef(false);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const startPlay = useCallback((room: RoomDTO) => {
    void player.play(room).then((ok) => {
      if (ok && firstListenToday(room.id)) {
        fetch(`/api/rooms/${room.id}`, { method: "POST", keepalive: true }).catch(() => undefined);
        setRooms((prev) => prev.map((r) => (r.id === room.id ? { ...r, plays: r.plays + 1 } : r)));
      }
    });
  }, []);

  const choose = useCallback(
    (id: string | null, auto = false) => {
      if (id === null) {
        player.stop();
        setSelectedId(null);
        return;
      }
      const room = roomsRef.current.find((r) => r.id === id);
      if (!room) return;
      if (!auto) {
        player.unlock();
        haptic(9);
      }
      startPlay(room);
      setSelectedId(id);
    },
    [startPlay],
  );

  const toggle = useCallback(() => {
    const id = selRef.current;
    const room = roomsRef.current.find((r) => r.id === id);
    if (!room) return;
    const st = player.getSnapshot();
    if (st.playing && st.roomId === room.id) player.stop();
    else {
      player.unlock();
      startPlay(room);
    }
  }, [startPlay]);

  // ── geometry ────────────────────────────────────────────
  const layout = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const r = stage.getBoundingClientRect();
    const w = Math.round(r.width);
    const h = Math.round(r.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    sim.resize(w, h, dpr);
    const c = w < 640;
    setCompact(c);
    const dock = dockRef.current?.offsetHeight ?? 210;
    setDockH(dock);

    const sel = !!selRef.current;
    const T = c ? 86 : 104;
    const side = c ? 18 : 44;
    let B = dock + 12;
    let R = side;
    sim.focus = null;
    if (sel) {
      if (c) {
        const sheetH = Math.min(h * 0.64, 540);
        B = sheetH * 0.45 + 8;
        sim.focus = { x: w / 2, y: (T + (h - sheetH)) / 2 + 6 };
      } else {
        R = 400 + 16 + 28;
        sim.focus = { x: (side + w - R) / 2, y: (T + h - B) / 2 };
      }
    }
    sim.setInsets(side, R, T, B, !laidOut.current);
    laidOut.current = true;
  }, [sim]);

  useEffect(() => {
    sim.select(selectedId);
    layout();
    if (selectedId) everSelected.current = true;
    if (everSelected.current) {
      window.history.replaceState(null, "", selectedId ? `/r/${selectedId}` : "/");
    }
  }, [selectedId, sim, layout]);

  // if the selected room disappears (removed elsewhere)
  useEffect(() => {
    if (selectedId && !rooms.some((r) => r.id === selectedId)) choose(null);
  }, [rooms, selectedId, choose]);

  // ── boot: layout, rooms, loop, pointer ─────────────────
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!stage || !canvas || !ctx) return;

    sim.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMine(getMine());
    layout();

    let arrived: string | null = null;
    try {
      arrived = sessionStorage.getItem("tacet:arrived");
      if (arrived) sessionStorage.removeItem("tacet:arrived");
    } catch {
      /* storage unavailable */
    }
    sim.setRooms(roomsRef.current, { arrivedId: arrived });
    booted.current = true;

    const timers: number[] = [];
    const target = arrived ?? focusId;
    if (target && roomsRef.current.some((r) => r.id === target)) {
      timers.push(window.setTimeout(() => choose(target, true), arrived ? 2700 : 1800));
    } else {
      timers.push(
        window.setTimeout(() => {
          if (!interacted.current) setHint(true);
        }, 2800),
      );
    }

    const ro = new ResizeObserver(layout);
    ro.observe(stage);
    if (dockRef.current) ro.observe(dockRef.current);

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0 });
    io.observe(stage);

    // cursor
    const mouse = { x: 0, y: 0, seen: false, down: false };
    const cx = new Spring(0, 420, 30);
    const cy = new Spring(0, 420, 30);
    const cs = new Spring(1, 300, 20);

    // loop
    let raf = 0;
    let last = performance.now();
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (!visible) return;
      const st = player.getSnapshot();
      sim.liveShape = st.playing && st.roomId === sim.selectedId ? player.liveShape : null;
      sim.lastBurst = player.lastBurst;
      sim.step(dt);
      sim.draw(ctx, t);

      const cur = cursorRef.current;
      if (cur) {
        cx.target = mouse.x;
        cy.target = mouse.y;
        cs.target = mouse.down ? 0.62 : sim.hoverId ? 1.9 : 1;
        let rem = dt;
        while (rem > 1e-5) {
          const s = Math.min(rem, 1 / 120);
          cx.step(s);
          cy.step(s);
          cs.step(s);
          rem -= s;
        }
        cur.style.opacity = mouse.seen ? "1" : "0";
        cur.style.transform = `translate3d(${cx.value.toFixed(1)}px,${cy.value.toFixed(1)}px,0) scale(${Math.max(0.1, cs.value).toFixed(3)})`;
      }
    };
    raf = requestAnimationFrame(frame);

    // pointer
    const tap = { x: 0, y: 0, t: 0, moved: 0 };
    const rel = (e: PointerEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const onDown = (e: PointerEvent) => {
      if (e.button > 0) return;
      interacted.current = true;
      setHint(false);
      player.unlock();
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      const [x, y] = rel(e);
      sim.pointer.down = true;
      sim.pointerMove(x, y, e.timeStamp);
      tap.x = x;
      tap.y = y;
      tap.t = e.timeStamp;
      tap.moved = 0;
      if (e.pointerType === "mouse") {
        mouse.down = true;
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        mouse.seen = true;
      }
    };
    const onMove = (e: PointerEvent) => {
      const [x, y] = rel(e);
      sim.pointerMove(x, y, e.timeStamp);
      tap.moved = Math.max(tap.moved, Math.hypot(x - tap.x, y - tap.y));
      const isMouse = e.pointerType === "mouse";
      if (isMouse) {
        if (!mouse.seen) {
          cx.snap(e.clientX);
          cy.snap(e.clientY);
        }
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        mouse.seen = true;
      }
      const b = isMouse || sim.pointer.down ? sim.hit(x, y) : null;
      if (sim.setHover(b ? b.id : null) && b && !isMouse) haptic(4);
    };
    const onUp = (e: PointerEvent) => {
      sim.pointer.down = false;
      mouse.down = false;
      const [x, y] = rel(e);
      const isTap = tap.moved < 10 && e.timeStamp - tap.t < 500;
      if (isTap && e.type === "pointerup") {
        const b = sim.hit(x, y);
        if (b) {
          if (b.id === selRef.current) toggle();
          else choose(b.id);
        } else {
          sim.shock(x, y, 0.55, [236, 230, 216]);
          haptic(5);
        }
      }
      if (e.pointerType !== "mouse") {
        sim.pointerLeave();
        sim.setHover(null);
      }
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      sim.pointerLeave();
      sim.setHover(null);
      mouse.seen = false;
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && selRef.current) choose(null);
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") player.stop();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      timers.forEach(clearTimeout);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVis);
      player.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // push room changes into the simulation
  useEffect(() => {
    if (booted.current) sim.setRooms(rooms);
  }, [rooms, sim]);

  // live arrivals
  useEffect(() => {
    const id = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/rooms", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { rooms: RoomDTO[] };
        const known = new Set(roomsRef.current.map((r) => r.id));
        const fresh = data.rooms.filter((r) => !known.has(r.id));
        const count = data.rooms.length;
        if (fresh.length || count !== roomsRef.current.length) setRooms(data.rooms);
        const other = fresh.find((r) => !mineRef.current[r.id]);
        if (other) flash(`New room · ${other.place}, ${hourLabel(other.hour)}`);
      } catch {
        /* offline; try again later */
      }
    }, 25000);
    return () => window.clearInterval(id);
  }, [flash]);

  const selected = useMemo(
    () => rooms.find((r) => r.id === selectedId) ?? null,
    [rooms, selectedId],
  );
  const neighbors = useMemo(() => {
    if (!selected) return [];
    return rooms
      .filter((r) => r.id !== selected.id)
      .map((r) => ({ r, d: distance(r.bands, selected.bands) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 4)
      .map((x) => x.r);
  }, [rooms, selected]);

  const remove = useCallback(async () => {
    const id = selRef.current;
    if (!id) return false;
    const token = mineRef.current[id];
    if (!token) return false;
    try {
      const res = await fetch(`/api/rooms/${id}`, { method: "DELETE", headers: { "x-owner-token": token } });
      if (!res.ok) throw new Error();
      dropMine(id);
      setMine(getMine());
      choose(null);
      setRooms((prev) => prev.filter((r) => r.id !== id));
      flash("Room removed");
      return true;
    } catch {
      flash("Couldn't remove it. Try again.");
      return false;
    }
  }, [choose, flash]);

  const pick = useCallback(
    (id: string) => {
      choose(id);
      if (window.scrollY > 40) window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [choose],
  );

  const open = !!selectedId;
  const playing = ps.playing && ps.roomId === selectedId;

  return (
    <main id="top">
      <section ref={stageRef} className="stage page-in" aria-label="Atlas of rooms">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="A field of rooms, each drawn as a glyph of its sound. A full list follows below."
        />

        <SiteHeader
          overlay
          right={<span className="mono faint hidden sm:inline">{rooms.length} rooms</span>}
        />

        <span className="axis mono" style={{ left: compact ? 18 : 44, top: "calc(var(--safe-t) + 66px)", opacity: open ? 0 : 1 }}>
          ↑ Stiller
        </span>
        <span className="axis mono" style={{ left: compact ? 18 : 44, bottom: dockH + 2, opacity: open ? 0 : 1 }}>
          ← Darker
        </span>
        <span className="axis mono" style={{ right: compact ? 18 : 44, bottom: dockH + 2, opacity: open ? 0 : 1 }}>
          Brighter →
        </span>

        <p
          className="mono dim pointer-events-none absolute left-1/2 z-[6] -translate-x-1/2 whitespace-nowrap text-center transition-all duration-700"
          style={{ bottom: dockH + 30, opacity: hint && !open ? 1 : 0, transform: `translate(-50%, ${hint && !open ? 0 : 8}px)` }}
        >
          {compact ? "Drag · tap a room" : "Move through the field · click a room to hear it"}
        </p>

        <div
          className="mono pointer-events-none absolute left-1/2 top-[88px] z-[25] -translate-x-1/2 rounded-full border border-[var(--line)] bg-[rgba(17,17,15,0.85)] px-4 py-2.5 backdrop-blur-md transition-all duration-700"
          style={{ opacity: toast ? 1 : 0, transform: `translate(-50%, ${toast ? 0 : -10}px)` }}
          role="status"
          aria-live="polite"
        >
          {toast}
        </div>

        <div ref={dockRef} className="dock" data-hidden={open && compact} data-shift={open && !compact}>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between sm:gap-10">
            <div className="min-w-0">
              <p className="mono dim rise" style={{ "--d": "700ms" } as CSSProperties}>
                {rooms.length} rooms, heard from the inside
              </p>
              <h1 className="display mt-4 text-[clamp(35px,9.4vw,88px)] sm:max-w-[17ch]">
                <Words text="What silence sounds like, everywhere." delay={380} />
              </h1>
            </div>
            <div className="rise flex flex-none flex-col gap-3 sm:items-end" style={{ "--d": "1300ms" } as CSSProperties}>
              <Magnet>
                <Link href="/listen" className="btn btn-solid w-full !h-[58px] sm:w-auto sm:!px-9">
                  Add your room
                  <span className="mono !text-[10px] opacity-60">12 sec</span>
                </Link>
              </Magnet>
              <a href="#index" className="mono dim hidden w-fit self-end transition hover:text-[var(--color-bone)] sm:block">
                Index ↓
              </a>
            </div>
          </div>
        </div>

        <RoomSheet
          room={selected}
          neighbors={neighbors}
          compact={compact}
          playing={playing}
          mine={!!(selected && mine[selected.id])}
          onToggle={toggle}
          onClose={() => choose(null)}
          onPick={(id) => choose(id)}
          onRemove={remove}
        />

        <div ref={cursorRef} className="cursor" aria-hidden="true" />
      </section>

      <section id="index" className="mx-auto max-w-[1240px] scroll-mt-6 px-5 pb-28 pt-24 sm:px-10 sm:pb-40 sm:pt-36">
        <RoomIndex rooms={rooms} selectedId={selectedId} onPick={pick} />
      </section>
    </main>
  );
}
