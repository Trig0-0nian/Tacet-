import { rgba, type RGB } from "./color";

/**
 * A room's glyph: its 32-band outline mirrored left/right into a closed,
 * smooth curve. Low frequencies sit at the top, high frequencies at the base.
 */
const N = 64;
const px = new Float32Array(N);
const py = new Float32Array(N);

function plot(
  cx: number,
  cy: number,
  R: number,
  shape: ArrayLike<number>,
  amp: number,
  sway: number,
) {
  for (let j = 0; j < N; j++) {
    const b = j < 32 ? j : 63 - j;
    const theta = -Math.PI / 2 + ((j + 0.5) / N) * Math.PI * 2 + sway;
    const r = R * (1 + amp * shape[b]);
    px[j] = cx + Math.cos(theta) * r;
    py[j] = cy + Math.sin(theta) * r;
  }
}

export function tracePath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number,
  shape: ArrayLike<number>,
  amp = 0.5,
  sway = 0,
) {
  plot(cx, cy, R, shape, amp, sway);
  ctx.beginPath();
  ctx.moveTo((px[N - 1] + px[0]) / 2, (py[N - 1] + py[0]) / 2);
  for (let i = 0; i < N; i++) {
    const n = (i + 1) % N;
    ctx.quadraticCurveTo(px[i], py[i], (px[i] + px[n]) / 2, (py[i] + py[n]) / 2);
  }
  ctx.closePath();
}

export function glyphD(
  cx: number,
  cy: number,
  R: number,
  shape: ArrayLike<number>,
  amp = 0.5,
): string {
  plot(cx, cy, R, shape, amp, 0);
  const f = (n: number) => n.toFixed(2);
  let d = `M${f((px[N - 1] + px[0]) / 2)} ${f((py[N - 1] + py[0]) / 2)}`;
  for (let i = 0; i < N; i++) {
    const n = (i + 1) % N;
    d += `Q${f(px[i])} ${f(py[i])} ${f((px[i] + px[n]) / 2)} ${f((py[i] + py[n]) / 2)}`;
  }
  return d + "Z";
}

export function drawGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number,
  shape: ArrayLike<number>,
  rgb: RGB,
  alpha: number,
  opts: { amp?: number; sway?: number; line?: number; glow?: boolean; fill?: number } = {},
) {
  if (alpha <= 0.004 || R < 0.5) return;
  const { amp = 0.5, sway = 0, line = 1.1, glow = true, fill = 0.06 } = opts;
  tracePath(ctx, cx, cy, R, shape, amp, sway);
  if (fill > 0) {
    ctx.fillStyle = rgba(rgb, fill * alpha);
    ctx.fill();
  }
  if (glow) {
    ctx.lineWidth = line * 3.6;
    ctx.strokeStyle = rgba(rgb, 0.1 * alpha);
    ctx.stroke();
  }
  ctx.lineWidth = line;
  ctx.strokeStyle = rgba(rgb, 0.86 * alpha);
  ctx.stroke();
}
