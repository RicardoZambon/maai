/** Brush, wash and paper. Everything on screen is made from these few tools. */
import { Rng } from '../engine/rng.ts';

export type Ctx = CanvasRenderingContext2D;
export type P = readonly [number, number];
export type Rgb = readonly [number, number, number];

export const css = (c: Rgb, a = 1): string => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const mix = (a: Rgb, b: Rgb, t: number): Rgb =>
  [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * t)) as unknown as Rgb;
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
export const ease = (t: number): number => { const c = clamp(t); return c * c * (3 - 2 * c); };
export const easeOut = (t: number): number => 1 - (1 - clamp(t)) ** 3;

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')!];
}

/** Smooth line through points. */
export function spline(pts: readonly P[], steps = 8): P[] {
  if (pts.length < 3) return pts.slice();
  const out: P[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)]!, b = pts[i]!, c = pts[i + 1]!, d = pts[Math.min(pts.length - 1, i + 2)]!;
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const f = (n: 0 | 1): number => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t2 + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

/** Fill a line with a changing width. `w` gives the half-width at 0..1. */
export function ribbon(ctx: Ctx, pts: readonly P[], w: (t: number) => number): void {
  const n = pts.length;
  if (n < 2) return;
  const l: P[] = [], r: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(n - 1, i + 1)]!, p = pts[i]!;
    const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
    const h = w(i / (n - 1));
    l.push([p[0] - (dy / m) * h, p[1] + (dx / m) * h]);
    r.push([p[0] + (dy / m) * h, p[1] - (dx / m) * h]);
  }
  ctx.beginPath();
  l.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(r[i]![0], r[i]![1]);
  ctx.closePath();
  ctx.fill();
}

/**
 * A wet brush stroke made of many hairs. `dry` from 0 to 1 opens gaps toward the end.
 * `upTo` draws only the first part, to show the stroke while it is made.
 */
export function brush(ctx: Ctx, line: readonly P[], width: number, color: Rgb, o: { alpha?: number; dry?: number; seed?: number; upTo?: number; taper?: number } = {}): void {
  const { alpha = 1, dry = 0.4, seed = 1, upTo = 1, taper = 0.25 } = o;
  const rng = new Rng(seed * 7919 + 13);
  const pts = spline(line, 10);
  const n = pts.length;
  const last = Math.max(1, Math.floor((n - 1) * clamp(upTo)));
  const normal = (i: number): P => {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(n - 1, i + 1)]!;
    const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
    return [-dy / m, dx / m];
  };
  const press = (t: number): number => (t < 0.08 ? 0.6 + 5 * t : 1) * (t > 1 - taper ? 0.25 + 0.75 * ((1 - t) / taper) ** 0.7 : 1);
  const hairs = Math.max(7, Math.min(46, Math.round(width * 1.1)));
  ctx.save();
  ctx.fillStyle = css(color, alpha * 0.8);
  ribbon(ctx, pts.slice(0, Math.max(2, Math.ceil(last * (1 - dry * 0.45)))), (t) => width * 0.4 * press(t * (1 - dry * 0.45)) * (1 - dry * t * 0.75));
  ctx.lineCap = 'round';
  for (let h = 0; h < hairs; h++) {
    const off = (h / (hairs - 1) - 0.5) * width;
    const end = last * (1 - dry * rng.next() * 0.55 * (0.4 + Math.abs(off / width) * 1.6));
    const skip = rng.next() < dry * 0.55 ? 0.3 + rng.next() * 0.5 : 2;
    ctx.strokeStyle = css(color, alpha * rng.range(0.5, 1));
    ctx.lineWidth = Math.max(0.6, (width / hairs) * rng.range(1, 3));
    ctx.beginPath();
    let pen = false;
    const wob = rng.range(-0.6, 0.6);
    for (let i = 0; i <= end; i++) {
      const t = i / (n - 1);
      if (t > skip && t < skip + 0.14) { pen = false; continue; }
      const m = normal(i), k = off * press(t) + wob;
      const x = pts[i]![0] + m[0] * k, y = pts[i]![1] + m[1] * k;
      if (pen) ctx.lineTo(x, y); else { ctx.moveTo(x, y); pen = true; }
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** A soft wash that fades out downward, like a hill in mist. */
export function wash(ctx: Ctx, ridge: readonly P[], bottom: number, color: Rgb, alpha: number): void {
  const pts = spline(ridge, 10);
  const top = Math.min(...pts.map((p) => p[1]));
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, css(color, alpha));
  g.addColorStop(0.35, css(color, alpha * 0.6));
  g.addColorStop(1, css(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(pts[0]![0], bottom);
  for (const p of pts) ctx.lineTo(p[0], p[1]);
  ctx.lineTo(pts[pts.length - 1]![0], bottom);
  ctx.fill();
}

/** Dyed paper: base colour, uneven dye, fibres. */
export function paper(ctx: Ctx, w: number, h: number, base: Rgb, ink: Rgb, light: Rgb, seed: number): void {
  const rng = new Rng(seed);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, w, h);
  const big = Math.max(w, h);
  for (let i = 0; i < 26; i++) {
    const x = rng.next() * w, y = rng.next() * h, r = big * rng.range(0.12, 0.45);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = rng.chance(0.55) ? light : ink;
    const a = c === light ? 0.07 : 0.04;
    g.addColorStop(0, css(c, a));
    g.addColorStop(1, css(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const fibres = Math.min(1600, (w * h) / 900);
  for (let i = 0; i < fibres; i++) {
    const x = rng.next() * w, y = rng.next() * h, a = rng.next() * 6.283, l = rng.range(4, 26);
    ctx.strokeStyle = rng.chance(0.6) ? css(light, rng.range(0.05, 0.2)) : css(ink, rng.range(0.03, 0.1));
    ctx.lineWidth = rng.range(0.4, 1.1);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.6) * l * 1.6, y + Math.sin(a + 0.6) * l * 1.6);
    ctx.stroke();
  }
}

let grain: HTMLCanvasElement | null = null;
/** Small holes and hairs. Cut from the figures, so that they look brushed. */
export function grainTexture(): HTMLCanvasElement {
  if (grain) return grain;
  const [c, x] = makeCanvas(256, 256);
  const rng = new Rng(99);
  for (let i = 0; i < 420; i++) {
    x.strokeStyle = `rgba(0,0,0,${rng.range(0.06, 0.4)})`;
    x.lineWidth = rng.range(0.4, 1.5);
    const px = rng.next() * 256, py = rng.next() * 256, l = rng.range(4, 34);
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + l * 0.35, py + l);
    x.stroke();
  }
  grain = c;
  return c;
}
