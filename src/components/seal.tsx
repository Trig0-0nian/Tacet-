"use client";

import { useEffect, useMemo, useRef } from "react";
import { colorOfCentroid, rgba } from "@/lib/color";
import { drawGlyph } from "@/lib/glyph";
import { player, usePlayer } from "@/lib/voice";
import { shapeOf } from "@/lib/spectrum";
import { clamp } from "@/lib/physics";

/** A room's glyph on a measuring dial. Follows the live voice while the room is playing. */
export function Seal({
  id,
  bands,
  centroid,
  size = 140,
}: {
  id: string;
  bands: number[];
  centroid: number;
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const st = usePlayer();
  const active = st.playing && st.roomId === id;
  const activeRef = useRef(active);
  activeRef.current = active;

  const shape = useMemo(() => shapeOf(bands), [bands]);
  const rgb = useMemo(() => colorOfCentroid(centroid), [centroid]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    cv.width = Math.round(size * dpr);
    cv.height = Math.round(size * dpr);
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cur = new Float32Array(shape);
    let raf = 0;
    let t = 0;
    let last = performance.now();
    let energy = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const live = activeRef.current ? player.liveShape : null;
      const target = live ?? shape;
      for (let i = 0; i < cur.length; i++) cur[i] += (target[i] - cur[i]) * Math.min(1, dt * 9);
      energy += ((activeRef.current ? 1 : 0) - energy) * Math.min(1, dt * 4);
      const since = (now - player.lastBurst) / 700;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const c = size / 2;
      const R = size * 0.27;
      ctx.globalCompositeOperation = "lighter";

      ctx.lineWidth = 1;
      ctx.setLineDash([1.5, 5]);
      for (const k of [0.55, 1.0, 1.55, 1.95]) {
        ctx.beginPath();
        ctx.arc(c, c, R * k, 0, 6.2832);
        ctx.strokeStyle = rgba(rgb, 0.1 + 0.05 * energy);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(c, c - R * 2.05);
      ctx.lineTo(c, c + R * 2.05);
      ctx.strokeStyle = rgba(rgb, 0.08);
      ctx.stroke();

      if (since >= 0 && since < 1 && activeRef.current) {
        ctx.beginPath();
        ctx.arc(c, c, R * (1.1 + since * 0.9), 0, 6.2832);
        ctx.strokeStyle = rgba(rgb, 0.5 * (1 - since));
        ctx.stroke();
      }

      const breathe = reduced ? 1 : 1 + 0.045 * Math.sin(t * (1.1 + energy * 0.6)) * (0.5 + energy);
      drawGlyph(ctx, c, c, R * breathe, cur, rgb, 1, {
        amp: clamp(0.5 + 0.1 * energy, 0, 0.7),
        line: 1.5,
        fill: 0.08 + 0.05 * energy,
      });
      ctx.beginPath();
      ctx.arc(c, c, 2, 0, 6.2832);
      ctx.fillStyle = rgba(rgb, 0.9);
      ctx.fill();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [shape, rgb, size]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size, maxWidth: "none" }}
      role="img"
      aria-label="Outline of the room's sound"
    />
  );
}
