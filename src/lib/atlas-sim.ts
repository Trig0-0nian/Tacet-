import { Spring, clamp, hash01 } from "./physics";
import { colorOfCentroid, rgba, type RGB } from "./color";
import { drawGlyph } from "./glyph";
import { hourLabel, shapeOf } from "./spectrum";
import type { RoomDTO } from "./types";

type Body = {
  id: string;
  room: RoomDTO;
  u: number;
  v: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  r: number;
  scale: Spring;
  sel: Spring;
  hov: Spring;
  delay: number;
  burst: boolean;
  phase: number;
  shape: Float32Array;
  rgb: RGB;
  sats: number;
};

type Ripple = { x: number; y: number; age: number; max: number; rgb: RGB; a: number };

const K_HOME = 34;
const C_DAMP = 6.4;
const MONO = '500 10px "Geist Mono Variable", ui-monospace, Menlo, monospace';

function ranks(values: number[]): number[] {
  const idx = values.map((_, i) => i).sort((a, b) => values[a] - values[b]);
  const out = new Array<number>(values.length).fill(0);
  const n = values.length;
  idx.forEach((i, rank) => {
    out[i] = n > 1 ? rank / (n - 1) : 0.5;
  });
  return out;
}

export class AtlasSim {
  bodies: Body[] = [];
  w = 0;
  h = 0;
  dpr = 1;
  compact = false;
  reduced = false;
  time = 0;

  selectedId: string | null = null;
  hoverId: string | null = null;
  liveShape: Float32Array | null = null;
  lastBurst = 0;

  readonly inset = {
    l: new Spring(20, 70, 15),
    r: new Spring(20, 70, 15),
    t: new Spring(90, 70, 15),
    b: new Spring(190, 70, 15),
  };
  /** Where the selected room floats to. Null leaves everything on the map. */
  focus: { x: number; y: number } | null = null;
  private selMix = new Spring(0, 90, 16);
  readonly pointer = {
    x: -1e4,
    y: -1e4,
    vx: 0,
    vy: 0,
    down: false,
    active: false,
    lt: 0,
  };

  private byId = new Map<string, Body>();
  private order: Body[] = [];
  private ripples: Ripple[] = [];
  private loaded = false;

  setInsets(l: number, r: number, t: number, b: number, snap = false) {
    const set = (s: Spring, v: number) => (snap ? s.snap(v) : (s.target = v));
    set(this.inset.l, l);
    set(this.inset.r, r);
    set(this.inset.t, t);
    set(this.inset.b, b);
  }

  resize(w: number, h: number, dpr: number) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.compact = w < 640;
    for (const b of this.bodies) b.r = this.radiusOf(b.room);
  }

  private radiusOf(r: RoomDTO) {
    const base = this.compact ? 9 : 12;
    const extra = this.compact ? 5 : 8;
    return base + Math.min(extra, Math.log2(1 + r.plays) * 1.35);
  }

  /** Home position in px for a normalised (u, v). */
  private homeX(u: number) {
    const L = this.inset.l.value;
    const R = this.inset.r.value;
    return L + u * Math.max(40, this.w - L - R);
  }
  private homeY(v: number) {
    const T = this.inset.t.value;
    const B = this.inset.b.value;
    return T + v * Math.max(40, this.h - T - B);
  }

  setRooms(rooms: RoomDTO[], opts: { arrivedId?: string | null } = {}) {
    const n = rooms.length;
    const cx = rooms.map((r) =>
      clamp(
        (Math.log(r.centroid) - Math.log(80)) / (Math.log(1100) - Math.log(80)),
        0,
        1,
      ),
    );
    const cy = rooms.map((r) => r.stillness / 100);
    const rx = ranks(cx);
    const ry = ranks(cy);
    const seen = new Set<string>();

    for (let i = 0; i < n; i++) {
      const room = rooms[i];
      seen.add(room.id);
      const u = clamp(0.5 * cx[i] + 0.5 * rx[i] + (hash01(room.id + "x") - 0.5) * 0.035, 0, 1);
      const v =
        1 - clamp(0.5 * cy[i] + 0.5 * ry[i] + (hash01(room.id + "y") - 0.5) * 0.035, 0, 1);
      let b = this.byId.get(room.id);
      if (b) {
        b.room = room;
        b.u = u;
        b.v = v;
        b.r = this.radiusOf(room);
        b.sats = Math.min(5, room.interruptions);
        continue;
      }

      const fresh = this.loaded;
      const arrived = opts.arrivedId === room.id;
      const hx = this.homeX(u);
      const hy = this.homeY(v);
      const ccx = (this.inset.l.value + this.w - this.inset.r.value) / 2;
      const ccy = (this.inset.t.value + this.h - this.inset.b.value) / 2;
      const d = Math.hypot(u - 0.5, v - 0.5);
      b = {
        id: room.id,
        room,
        u,
        v,
        x: fresh ? hx : ccx,
        y: fresh ? hy : ccy,
        vx: 0,
        vy: 0,
        fx: 0,
        fy: 0,
        r: this.radiusOf(room),
        scale: new Spring(0, 150, 12),
        sel: new Spring(0, 200, 22),
        hov: new Spring(0, 260, 26),
        delay: this.reduced
          ? 0
          : arrived
            ? 1.5
            : fresh
              ? 0.05
              : 0.12 + d * 1.15 + hash01(room.id) * 0.22,
        burst: fresh || arrived,
        phase: hash01(room.id + "p"),
        shape: shapeOf(room.bands),
        rgb: colorOfCentroid(room.centroid),
        sats: Math.min(5, room.interruptions),
      };
      if (this.reduced) {
        b.scale.snap(1);
        b.x = hx;
        b.y = hy;
      }
      this.bodies.push(b);
      this.byId.set(room.id, b);
    }

    if (this.bodies.length !== n) {
      this.bodies = this.bodies.filter((b) => {
        const keep = seen.has(b.id);
        if (!keep) this.byId.delete(b.id);
        return keep;
      });
    }
    this.order = [...this.bodies];
    this.loaded = true;
  }

  select(id: string | null) {
    this.selectedId = id;
    this.selMix.target = id ? 1 : 0;
    for (const b of this.bodies) b.sel.target = b.id === id ? 1 : 0;
    if (id) {
      const b = this.byId.get(id);
      if (b) this.shock(b.x, b.y, 0.5, b.rgb, b.id);
    }
  }

  shock(x: number, y: number, strength: number, rgb: RGB, exceptId?: string) {
    if (this.ripples.length > 8) this.ripples.shift();
    this.ripples.push({ x, y, age: 0, max: 120 + strength * 120, rgb, a: Math.min(1, 0.35 + strength * 0.4) });
    if (this.reduced) return;
    for (const b of this.bodies) {
      if (b.id === exceptId || b.scale.value < 0.2) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const d = Math.hypot(dx, dy) || 1;
      const imp = strength * 460 * Math.exp(-d / 150);
      b.vx += (dx / d) * imp;
      b.vy += (dy / d) * imp;
    }
  }

  // ── pointer ───────────────────────────────────────────────
  pointerMove(x: number, y: number, now: number) {
    const p = this.pointer;
    if (p.active && p.lt) {
      const dt = Math.max(0.008, (now - p.lt) / 1000);
      const rvx = clamp((x - p.x) / dt, -3200, 3200);
      const rvy = clamp((y - p.y) / dt, -3200, 3200);
      p.vx += (rvx - p.vx) * 0.45;
      p.vy += (rvy - p.vy) * 0.45;
    }
    p.x = x;
    p.y = y;
    p.lt = now;
    p.active = true;
  }
  pointerLeave() {
    this.pointer.active = false;
    this.pointer.down = false;
    this.pointer.x = -1e4;
    this.pointer.y = -1e4;
  }

  hit(x: number, y: number): Body | null {
    let best: Body | null = null;
    let bestScore = Infinity;
    for (const b of this.bodies) {
      if (b.scale.value < 0.4) continue;
      const rr = b.r * b.scale.value * (1 + 1.5 * b.sel.value) * 1.25 + (this.compact ? 14 : 9);
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < rr && d / rr < bestScore) {
        best = b;
        bestScore = d / rr;
      }
    }
    return best;
  }

  roomAt(x: number, y: number): RoomDTO | null {
    return this.hit(x, y)?.room ?? null;
  }

  setHover(id: string | null) {
    if (this.hoverId === id) return false;
    this.hoverId = id;
    for (const b of this.bodies) b.hov.target = b.id === id ? 1 : 0;
    return true;
  }

  // ── stepping ──────────────────────────────────────────────
  step(dtRaw: number) {
    let rem = Math.min(dtRaw, 1 / 20);
    while (rem > 1e-5) {
      const s = Math.min(rem, 1 / 90);
      this.sub(s);
      rem -= s;
    }
  }

  private sub(s: number) {
    this.time += s;
    this.inset.l.step(s);
    this.inset.r.step(s);
    this.inset.t.step(s);
    this.inset.b.step(s);
    this.selMix.step(s);

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].age += s;
      if (this.ripples[i].age > 1.5) this.ripples.splice(i, 1);
    }

    const t = this.time;
    const drift = this.reduced ? 0 : 1;
    let maxEr = 0;

    for (const b of this.bodies) {
      if (b.delay > 0) {
        b.delay -= s;
        if (b.delay <= 0) {
          b.scale.target = 1;
          if (b.burst) this.shock(b.x, b.y, 0.9, b.rgb, b.id);
        }
        continue;
      }
      b.scale.step(s);
      b.sel.step(s);
      b.hov.step(s);

      let hx = this.homeX(b.u) + Math.sin(t * 0.33 + b.phase * 6.28) * 5 * drift;
      let hy = this.homeY(b.v) + Math.cos(t * 0.27 + b.phase * 9.1) * 5 * drift;
      const sv = b.sel.value;
      if (sv > 0.001 && this.focus) {
        hx += (this.focus.x - hx) * sv;
        hy += (this.focus.y - hy) * sv;
      }
      b.fx = K_HOME * (hx - b.x);
      b.fy = K_HOME * (hy - b.y);
      const er = b.r * Math.min(1.2, b.scale.value) * (1 + 1.4 * b.sel.value);
      if (er > maxEr) maxEr = er;
    }

    // Neighbours push each other apart (sweep along x).
    const order = this.order;
    for (let i = 1; i < order.length; i++) {
      const cur = order[i];
      let j = i - 1;
      while (j >= 0 && order[j].x > cur.x) {
        order[j + 1] = order[j];
        j--;
      }
      order[j + 1] = cur;
    }
    const reach = maxEr * 3.1 + 6;
    for (let i = 0; i < order.length; i++) {
      const a = order[i];
      if (a.delay > 0) continue;
      const ea = a.r * Math.min(1.2, a.scale.value) * (1 + 1.4 * a.sel.value);
      for (let j = i + 1; j < order.length; j++) {
        const b = order[j];
        const dx = b.x - a.x;
        if (dx > reach) break;
        if (b.delay > 0) continue;
        const dy = b.y - a.y;
        const eb = b.r * Math.min(1.2, b.scale.value) * (1 + 1.4 * b.sel.value);
        const minD = (ea + eb) * 1.45 + 3;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD) continue;
        let d = Math.sqrt(d2);
        let nx: number;
        let ny: number;
        if (d < 0.01) {
          const ang = hash01(a.id + b.id) * 6.283;
          nx = Math.cos(ang);
          ny = Math.sin(ang);
          d = 0.01;
        } else {
          nx = dx / d;
          ny = dy / d;
        }
        const push = ((minD - d) / minD) * 620;
        a.fx -= nx * push;
        a.fy -= ny * push;
        b.fx += nx * push;
        b.fy += ny * push;
      }
    }

    // Finger and cursor.
    const p = this.pointer;
    if (p.active) {
      p.vx *= Math.exp(-4.5 * s);
      p.vy *= Math.exp(-4.5 * s);
      const R = p.down ? 150 : 82;
      for (const b of this.bodies) {
        if (b.delay > 0) continue;
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > R * R) continue;
        const d = Math.sqrt(d2) || 1;
        let w = 1 - d / R;
        w *= w;
        if (p.down) {
          b.fx += (p.vx - b.vx) * 11 * w + (dx / d) * 300 * w;
          b.fy += (p.vy - b.vy) * 11 * w + (dy / d) * 300 * w;
        } else if (!this.reduced && b.id !== this.hoverId) {
          b.fx += (dx / d) * 520 * w;
          b.fy += (dy / d) * 520 * w;
        }
      }
    }

    for (const b of this.bodies) {
      if (b.delay > 0) continue;
      b.vx += (b.fx - C_DAMP * b.vx) * s;
      b.vy += (b.fy - C_DAMP * b.vy) * s;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 2600) {
        b.vx *= 2600 / sp;
        b.vy *= 2600 / sp;
      }
      b.x += b.vx * s;
      b.y += b.vy * s;
    }
  }

  // ── drawing ───────────────────────────────────────────────
  draw(ctx: CanvasRenderingContext2D, now: number) {
    const { w, h, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    const t = this.time;
    const dim = this.selMix.value;

    for (const rp of this.ripples) {
      const k = rp.age / 1.5;
      const e = 1 - Math.pow(1 - k, 3);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.max * e, 0, 6.2832);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = rgba(rp.rgb, rp.a * (1 - k) * (1 - k));
      ctx.stroke();
    }

    const sel = this.selectedId ? this.byId.get(this.selectedId) : undefined;
    for (const b of this.bodies) {
      if (b !== sel) this.drawBody(ctx, b, t, dim, now);
    }
    if (sel) this.drawBody(ctx, sel, t, dim, now);

    ctx.globalCompositeOperation = "source-over";
    const hov = this.hoverId && this.hoverId !== this.selectedId ? this.byId.get(this.hoverId) : undefined;
    if (hov && hov.hov.value > 0.05) {
      const label = `${hov.room.place.toUpperCase()} · ${hourLabel(hov.room.hour).toUpperCase()}`;
      ctx.font = MONO;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      const y = hov.y - hov.r * (1 + 0.35 * hov.hov.value) - 14;
      ctx.fillStyle = `rgba(236,230,216,${clamp(hov.hov.value, 0, 1) * 0.9})`;
      ctx.fillText(label, clamp(hov.x, 60, this.w - 60), Math.max(16, y));
    }
  }

  private drawBody(
    ctx: CanvasRenderingContext2D,
    b: Body,
    t: number,
    dim: number,
    now: number,
  ) {
    const s = b.scale.value;
    if (s < 0.015) return;
    const sv = b.sel.value;
    const hv = b.hov.value;
    const phase = b.phase * 6.2832;

    let alpha = 0.6 + 0.3 * (b.room.stillness / 100);
    alpha = alpha * (1 - dim * 0.64 * (1 - sv)) + 0.35 * hv;
    alpha = clamp(alpha, 0, 1) * clamp(s * 1.4, 0, 1);

    const R =
      b.r * Math.max(0, s) * (1 + 1.5 * sv + 0.32 * hv) *
      (1 + (this.reduced ? 0 : 0.035 * Math.sin(t * 0.9 + phase)));

    if (sv > 0.02) {
      const g = ctx.createRadialGradient(b.x, b.y, R * 0.4, b.x, b.y, R * 3.6);
      g.addColorStop(0, rgba(b.rgb, 0.2 * sv));
      g.addColorStop(1, rgba(b.rgb, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, R * 3.6, 0, 6.2832);
      ctx.fill();

      ctx.save();
      ctx.setLineDash([2, 7]);
      ctx.lineDashOffset = -t * 9;
      ctx.beginPath();
      ctx.arc(b.x, b.y, R * 1.95, 0, 6.2832);
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(b.rgb, 0.32 * sv);
      ctx.stroke();
      ctx.restore();

      const since = (now - this.lastBurst) / 650;
      if (since >= 0 && since < 1) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, R * (1.1 + since * 1.2), 0, 6.2832);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = rgba(b.rgb, 0.45 * (1 - since));
        ctx.stroke();
      }
    }

    const shape = sv > 0.5 && this.liveShape ? this.liveShape : b.shape;
    drawGlyph(ctx, b.x, b.y, R, shape, b.rgb, alpha, {
      sway: this.reduced ? 0 : Math.sin(t * 0.3 + phase) * 0.1,
      line: 1.05 + sv * 0.55,
      fill: 0.05 + 0.12 * sv,
    });

    ctx.beginPath();
    ctx.arc(b.x, b.y, 1.3 + sv * 0.6, 0, 6.2832);
    ctx.fillStyle = rgba(b.rgb, 0.8 * alpha);
    ctx.fill();

    for (let k = 0; k < b.sats; k++) {
      const ang = t * (0.35 + 0.11 * k) + phase + k * 2.1;
      const rr = R * 1.62 + k * 2.2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(ang) * rr, b.y + Math.sin(ang) * rr, 1.15, 0, 6.2832);
      ctx.fillStyle = rgba(b.rgb, 0.55 * alpha);
      ctx.fill();
    }
  }
}
