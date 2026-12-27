/** The fighters: poses for every moment of the rules, and the brush work that draws them. */
import { R, type Fighter, type Guard } from '../engine/rules.ts';
import { clamp, css, ease, easeOut, grainTexture, lerp, makeCanvas, mix, ribbon, spline, type Ctx, type P, type Rgb } from './ink.ts';

/** Metres. x is forward, y is up, the origin is on the ground between the feet. */
export interface Pose {
  hip: P; chest: P; head: P; ff: P; fb: P;
  hand: P; ang: number;
  /** Second sword. `two` from 0 to 1 is how far it is drawn. */
  hand2: P; ang2: number; two: number;
}

const D = Math.PI / 180;
const pose = (o: Partial<Pose>): Pose => ({
  hip: [-0.03, 0.84], chest: [0.02, 1.28], head: [0.07, 1.57], ff: [0.3, 0], fb: [-0.36, 0],
  hand: [0.34, 1.0], ang: 26 * D, hand2: [0.16, 0.92], ang2: 200 * D, two: 0, ...o,
});

const GUARD: Record<Guard, Pose> = {
  high: pose({ hand: [0.2, 1.8], ang: 126 * D, chest: [0, 1.3], head: [0.06, 1.58] }),
  middle: pose({}),
  low: pose({ hip: [-0.05, 0.78], chest: [0.03, 1.2], head: [0.11, 1.48], hand: [0.31, 0.83], ang: -30 * D, ff: [0.36, 0], fb: [-0.42, 0] }),
  two: pose({ hand: [0.24, 1.72], ang: 112 * D, hand2: [0.46, 1.12], ang2: 24 * D, two: 1, chest: [0.01, 1.29] }),
};
const WIND: Record<Guard, Pose> = {
  high: pose({ hip: [-0.1, 0.82], chest: [-0.09, 1.28], head: [-0.01, 1.57], hand: [0.12, 1.92], ang: 168 * D, ff: [0.26, 0.03] }),
  middle: pose({ hip: [-0.12, 0.8], chest: [-0.1, 1.24], head: [0, 1.52], hand: [0.02, 1.3], ang: 74 * D, ff: [0.26, 0.03] }),
  low: pose({ hip: [-0.12, 0.72], chest: [-0.04, 1.12], head: [0.08, 1.38], hand: [-0.3, 0.8], ang: 206 * D, ff: [0.34, 0.02], fb: [-0.46, 0] }),
  two: pose({ hip: [-0.1, 0.8], chest: [-0.06, 1.25], head: [0.03, 1.53], hand: [0.02, 1.84], ang: 160 * D, hand2: [0.32, 1.32], ang2: 70 * D, two: 1 }),
};
const STRIKE: Record<Guard, Pose> = {
  high: pose({ hip: [0.2, 0.72], chest: [0.42, 1.12], head: [0.56, 1.37], hand: [0.94, 1.0], ang: -9 * D, ff: [0.7, 0], fb: [-0.44, 0] }),
  middle: pose({ hip: [0.1, 0.76], chest: [0.22, 1.18], head: [0.33, 1.45], hand: [0.68, 1.2], ang: 3 * D, ff: [0.52, 0], fb: [-0.44, 0] }),
  low: pose({ hip: [0.06, 0.78], chest: [0.12, 1.22], head: [0.22, 1.5], hand: [0.46, 1.42], ang: 42 * D, ff: [0.42, 0], fb: [-0.4, 0] }),
  two: pose({ hip: [0.08, 0.77], chest: [0.18, 1.19], head: [0.28, 1.47], hand: [0.62, 1.12], ang: -4 * D, hand2: [0.24, 1.3], ang2: 100 * D, two: 1, ff: [0.48, 0], fb: [-0.44, 0] }),
};
const PARRY: Record<Guard, Pose> = {
  high: pose({ hip: [-0.08, 0.8], chest: [-0.05, 1.22], head: [-0.02, 1.48], hand: [0.36, 1.62], ang: 158 * D }),
  middle: pose({ hip: [-0.08, 0.81], chest: [-0.04, 1.25], head: [0.01, 1.53], hand: [0.4, 1.14], ang: 80 * D }),
  low: pose({ hip: [-0.1, 0.76], chest: [-0.03, 1.18], head: [0.03, 1.46], hand: [0.42, 0.98], ang: -58 * D }),
  two: pose({ hip: [-0.08, 0.8], chest: [-0.03, 1.24], head: [0.01, 1.52], hand: [0.4, 1.26], ang: 58 * D, hand2: [0.42, 1.2], ang2: 122 * D, two: 1 }),
};
const STAGGER = pose({ hip: [-0.2, 0.8], chest: [-0.34, 1.2], head: [-0.4, 1.48], hand: [0.02, 1.62], ang: 112 * D, ff: [0.24, 0.05], fb: [-0.52, 0] });
const KNEEL = pose({ hip: [-0.1, 0.4], chest: [0.06, 0.82], head: [0.2, 1.05], hand: [0.36, 0.42], ang: -22 * D, ff: [0.26, 0], fb: [-0.46, 0.02] });
const LIE = pose({ hip: [-0.02, 0.17], chest: [0.42, 0.18], head: [0.72, 0.13], hand: [0.95, 0.07], ang: -2 * D, ff: [-0.42, 0], fb: [-0.68, 0.02] });
const BOW = pose({ hip: [-0.08, 0.86], chest: [0.12, 1.24], head: [0.3, 1.44], hand: [0.14, 0.86], ang: 208 * D, ff: [0.08, 0], fb: [-0.1, 0] });

const lp = (a: P, b: P, t: number): P => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export function blend(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: lp(a.hip, b.hip, t), chest: lp(a.chest, b.chest, t), head: lp(a.head, b.head, t), ff: lp(a.ff, b.ff, t), fb: lp(a.fb, b.fb, t),
    hand: lp(a.hand, b.hand, t), ang: lerp(a.ang, b.ang, t), hand2: lp(a.hand2, b.hand2, t), ang2: lerp(a.ang2, b.ang2, t), two: lerp(a.two, b.two, t),
  };
}
const withTwo = (p: Pose, g: Guard): Pose => (g === 'two' && p.two < 1 ? { ...p, two: 1, hand2: [p.hand[0] + 0.15, p.hand[1] - 0.2], ang2: p.ang + 0.6 } : p);

export const SWING = 6;

/** Pose of a fighter at `t` ticks in the current act. `clock` only moves the breath. */
export function poseAt(f: Fighter, t: number, clock: number, before?: Pose): Pose {
  const g = GUARD[f.guard];
  const p = f.dur > 0 ? t / f.dur : 0;
  switch (f.act) {
    case 'step': {
      // The leading foot slides first, then the other foot follows.
      const lead = Math.sin(Math.PI * clamp(p * 1.6)), rear = Math.sin(Math.PI * clamp((p - 0.35) * 1.6));
      const s = f.dir * 0.11;
      return { ...g, ff: [g.ff[0] + s * (f.dir > 0 ? lead : -rear), 0.02 * lead], fb: [g.fb[0] + s * (f.dir > 0 ? -rear : lead), 0.02 * rear], hip: [g.hip[0], g.hip[1] - 0.02 * lead], chest: [g.chest[0] + s * 0.25 * lead, g.chest[1] - 0.02 * lead], head: [g.head[0] + s * 0.25 * lead, g.head[1] - 0.02 * lead] };
    }
    case 'guard': return blend(g, GUARD[f.to], ease(p));
    case 'cut': {
      const w = WIND[f.guard], from = f.quick ? PARRY[f.guard] : g;
      const start = f.dur - SWING;
      if (t < start) return blend(from, w, easeOut(t / start));
      return blend(w, STRIKE[f.guard], ((t - start) / SWING) ** 1.6);
    }
    case 'recover': return blend(STRIKE[f.guard], g, ease((p - 0.45) / 0.55));
    case 'parry': {
      const q = PARRY[f.guard], end = R.parryStart + f.parryWindow;
      return t < end ? blend(g, q, easeOut(t / 3)) : blend(q, g, ease((t - end) / (f.dur - end)) * 0.9);
    }
    case 'rough': return blend(withTwo(STAGGER, f.guard), g, ease(p));
    case 'stagger': return blend(withTwo(STAGGER, f.guard), g, ease((p - 0.6) / 0.4));
    case 'fallen': {
      const k = withTwo(KNEEL, f.guard), s = withTwo(STAGGER, f.guard);
      const b = before ?? g, hurt = blend(b, s, 0.3);
      if (t < 26) return blend(b, hurt, easeOut(t / 10));
      if (t < 52) return blend(hurt, k, ease((t - 26) / 26));
      return blend(k, withTwo(LIE, f.guard), ease((t - 66) / 26));
    }
    default: {
      const b = Math.sin(clock / 26) * 0.008;
      return { ...g, chest: [g.chest[0], g.chest[1] + b], head: [g.head[0], g.head[1] + b], hand: [g.hand[0], g.hand[1] + b * 1.4] };
    }
  }
}
/** The bow before a duel, from 0 to 1. */
export const bowPose = (g: Guard, k: number): Pose => blend(BOW, GUARD[g], ease(k));

export interface Look {
  hair: 'knot' | 'wild' | 'long' | 'band' | 'hat' | 'reed';
  /** Width of the body. */
  bulk: number;
  /** True paints a dark jacket on light trousers. */
  darkTop: boolean;
}
export interface Ink { ink: Rgb; paper: Rgb; light: Rgb; accent: Rgb; sash?: Rgb }

const LONG = 0.98, SHORT = 0.58;
export const tip = (p: Pose): P => [p.hand[0] + Math.cos(p.ang) * LONG, p.hand[1] + Math.sin(p.ang) * LONG];

const [buf, bx] = typeof document === 'undefined' ? [null, null] : makeCanvas(8, 8);

function sword(x: Ctx, S: (p: P) => P, m: number, h: P, ang: number, len: number, c: Ink): void {
  const dir: P = [Math.cos(ang), Math.sin(ang)], nor: P = [-dir[1], dir[0]];
  const at = (d: number, n: number): P => S([h[0] + dir[0] * d + nor[0] * n, h[1] + dir[1] * d + nor[1] * n]);
  x.fillStyle = css(c.ink);
  ribbon(x, [at(-0.17, 0.01), at(-0.05, 0), at(0.08, 0)], () => 0.017 * m);
  // The blade is bare paper with an ink back, so it can be read against dark clothes.
  const line = spline([at(0.09, 0), at(len * 0.5, -0.03), at(len, 0.012)], 8);
  x.fillStyle = css(c.ink);
  ribbon(x, line, (t) => 0.023 * m * (t > 0.88 ? (1 - t) / 0.12 : 1));
  x.fillStyle = css(c.light);
  ribbon(x, line.map((p): P => [p[0], p[1] + 0.2]), (t) => 0.0125 * m * (t > 0.86 ? (1 - t) / 0.14 : 1));
  x.fillStyle = css(c.ink);
  ribbon(x, [at(0.075, -0.05), at(0.075, 0.05)], () => 0.014 * m);
}

function elbow(a: P, b: P, len: number, side: number): P {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), len * 1.98) || 0.01;
  const h = Math.sqrt(Math.max(0, len * len - (d / 2) ** 2));
  return [(a[0] + b[0]) / 2 + (dy / d) * h * side, (a[1] + b[1]) / 2 - (dx / d) * h * side];
}

/** Draw one fighter. `px` is the size of one metre. `face` is 1 to look right, -1 to look left. */
export function drawFigure(out: Ctx, p: Pose, ox: number, oy: number, px: number, face: 1 | -1, look: Look, c: Ink, seed: number, dpr = 1): void {
  if (!buf || !bx) return;
  const m = px * dpr;
  const W = Math.ceil(m * 4.4), H = Math.ceil(m * 3.3);
  if (buf.width < W || buf.height < H) { buf.width = W; buf.height = H; }
  const x = bx;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, buf.width, buf.height);
  const cx = W / 2, cy = H - m * 0.25;
  const S = (q: P): P => [cx + q[0] * m * face, cy - q[1] * m];
  const path = (pts: P[], close = true): void => {
    x.beginPath();
    pts.forEach((q, i) => { const s = S(q); if (i) x.lineTo(s[0], s[1]); else x.moveTo(s[0], s[1]); });
    if (close) x.closePath();
  };
  const B = look.bulk;
  const top = look.darkTop ? c.ink : mix(c.ink, c.paper, 0.5);
  const low = look.darkTop ? mix(c.ink, c.paper, 0.42) : c.ink;
  const crease = (col: Rgb, a: number): void => { x.strokeStyle = css(col, a); x.lineWidth = 0.012 * m; x.lineCap = 'round'; };

  // Far arm and second sword are behind the body.
  const sh: P = [p.chest[0] - 0.01, p.chest[1] + 0.06];
  const lying = p.chest[1] < 0.5;
  const arm = (to: P, shade: Rgb, side: number): void => {
    const raised = to[1] > sh[1] + 0.12;
    const e = elbow(sh, to, 0.31, raised ? 1 : side);
    x.fillStyle = css(mix(c.ink, c.paper, 0.18));
    ribbon(x, [S(e), S(to)], () => 0.034 * m);
    x.fillStyle = css(shade);
    // A wide sleeve that hangs from the arm.
    const w = lp(e, to, 0.42);
    const hang = lying ? 0.03 : raised ? 0.13 : 0.2;
    path(spline([[sh[0], sh[1] + 0.05], [e[0], e[1] + 0.05], [w[0], w[1] + 0.05], [w[0] - 0.02, w[1] - hang * 0.8], [e[0] - 0.02, e[1] - hang], [sh[0] - 0.03, sh[1] - 0.12], [sh[0], sh[1] + 0.05]], 5));
    x.fill();
  };
  const two = p.two > 0.5;
  arm(two ? p.hand2 : [p.hand[0] - 0.09 * Math.cos(p.ang), p.hand[1] - 0.09 * Math.sin(p.ang)], mix(top, c.paper, 0.14), 1);

  // Feet.
  x.fillStyle = css(mix(c.ink, c.paper, 0.1));
  for (const f of [p.ff, p.fb]) ribbon(x, [S([f[0] - 0.07, f[1] + 0.03]), S([f[0] + 0.05, f[1] + 0.035]), S([f[0] + 0.17, f[1] + 0.015])], (t) => 0.032 * m * (1 - t * 0.5));

  // Hakama: two wide legs and the cloth between them.
  const hw = 0.13 * B;
  const [hx, hy] = p.hip;
  const leg = (f: P, front: number): P[] => {
    const kx = lerp(hx, f[0], 0.5) + 0.07 * (front > 0 ? 1 : 0.2), ky = hy * 0.52 + f[1] * 0.5;
    return spline([[hx - hw, hy + 0.04], [kx - 0.17 * B, ky], [f[0] - 0.19 * B, f[1] + 0.07], [f[0] + 0.02, f[1] + 0.035], [f[0] + 0.15 * B, f[1] + 0.085], [kx + 0.13 * B, ky + 0.02], [hx + hw, hy + 0.04]], 5);
  };
  x.fillStyle = css(mix(low, c.paper, 0.13));
  path(leg(p.fb, -1)); x.fill();
  x.fillStyle = css(low);
  path([[hx - hw, hy + 0.04], [lerp(hx, p.fb[0], 0.62), hy * 0.42], [hx, hy * 0.36], [lerp(hx, p.ff[0], 0.62), hy * 0.42], [hx + hw, hy + 0.04]]); x.fill();
  path(leg(p.ff, 1)); x.fill();
  crease(look.darkTop ? c.ink : c.paper, 0.5);
  for (let i = 0; i < 4; i++) {
    const f = i < 3 ? p.ff : p.fb, k = [-0.1, -0.01, 0.07, -0.06][i]!;
    path(spline([[hx + k * 0.7 + 0.02, hy - 0.05], [lerp(hx, f[0], 0.5) + k + 0.04, hy * 0.5], [f[0] + k * 1.2, f[1] + 0.11]], 6), false);
    x.stroke();
  }

  // Jacket.
  const [tx, ty] = p.chest;
  const ux = tx - hx, uy = ty - hy, ul = Math.hypot(ux, uy) || 1;
  const n: P = [uy / ul, -ux / ul];
  const T = (a: number, s: number): P => [hx + ux * a + n[0] * s, hy + uy * a + n[1] * s];
  x.fillStyle = css(top);
  path(spline([T(-0.05, -hw * 1.05), T(0.45, -0.165 * B), T(1, -0.16 * B), T(1.2, -0.05), T(1.2, 0.05), T(0.98, 0.14 * B), T(0.5, 0.15 * B), T(-0.05, hw * 1.05), T(-0.05, -hw * 1.05)], 5)); x.fill();
  crease(look.darkTop ? c.paper : c.ink, 0.55);
  path([T(1.2, 0.05), T(0.72, 0.1), T(0.12, -0.02)], false); x.stroke();
  // Only the player wears the strong colour.
  x.fillStyle = css(c.sash ?? c.accent);
  ribbon(x, [S(T(0.02, -hw * 1.1)), S(T(0, 0)), S(T(0.02, hw * 1.12))], () => 0.034 * m);
  ribbon(x, spline([S(T(0.02, -hw)), S([hx - hw - 0.05, hy - 0.1]), S([hx - hw - 0.03, hy - 0.24])], 5), (t) => 0.02 * m * (1 - t * 0.5));

  // Head.
  const [qx, qy] = [lerp(p.head[0], tx, 0.1), lerp(p.head[1], ty, 0.13)];
  const hd: P = [qx - tx, qy - ty], hl = Math.hypot(...hd) || 1;
  const up: P = [hd[0] / hl * 0.5, hd[1] / hl * 0.5 + 0.5];
  const ul2 = Math.hypot(...up); const U: P = [up[0] / ul2, up[1] / ul2], F: P = [U[1], -U[0]];
  const Q = (f: number, u: number): P => [qx + (F[0] * f + U[0] * u) * 1.14, qy + (F[1] * f + U[1] * u) * 1.14];
  x.fillStyle = css(mix(c.ink, c.paper, 0.22));
  ribbon(x, [S([tx, ty + 0.05]), S(Q(-0.01, -0.03))], () => 0.05 * m);
  x.fillStyle = css(mix(c.light, c.paper, 0.35));
  path(spline([Q(-0.08, 0.1), Q(0.05, 0.12), Q(0.1, 0.05), Q(0.125, -0.005), Q(0.1, -0.03), Q(0.085, -0.09), Q(0.02, -0.11), Q(-0.07, -0.05), Q(-0.1, 0.03), Q(-0.08, 0.1)], 4)); x.fill();
  x.strokeStyle = css(c.ink, 0.9); x.lineWidth = 0.014 * m; x.stroke();
  crease(c.ink, 0.95);
  path([Q(0.055, 0.02), Q(0.1, 0.012)], false); x.stroke();
  x.fillStyle = css(c.ink);
  const hair = (pts: P[]): void => { path(spline(pts, 5)); x.fill(); };
  if (look.hair === 'hat' || look.hair === 'reed') {
    const wide = look.hair === 'hat' ? 0.3 : 0.2, tall = look.hair === 'hat' ? 0.23 : 0.3;
    x.fillStyle = css(look.hair === 'hat' ? c.ink : mix(c.ink, c.paper, 0.35));
    hair([Q(-wide, 0.02), Q(-0.1, tall - 0.06), Q(0, tall), Q(0.1, tall - 0.06), Q(wide, 0.02), Q(0, 0.055), Q(-wide, 0.02)]);
    crease(look.hair === 'hat' ? c.paper : c.ink, 0.4);
    for (const k of [-0.6, -0.2, 0.25, 0.65]) { path([Q(0, tall - 0.02), Q(wide * k, 0.05)], false); x.stroke(); }
  } else {
    hair([Q(0.075, 0.075), Q(0.03, 0.14), Q(-0.07, 0.13), Q(-0.125, 0.04), Q(-0.1, -0.06), Q(-0.05, -0.03), Q(-0.02, 0.04), Q(0.075, 0.075)]);
    if (look.hair === 'knot') ribbon(x, spline([S(Q(-0.09, 0.1)), S(Q(-0.13, 0.17)), S(Q(-0.05, 0.19))], 5), (t) => 0.026 * m * (1 - t * 0.4));
    if (look.hair === 'long') ribbon(x, spline([S(Q(-0.09, 0.08)), S(Q(-0.2, -0.05)), S(Q(-0.24, -0.32)), S(Q(-0.2, -0.5))], 5), (t) => 0.045 * m * (1 - t * 0.85));
    if (look.hair === 'wild') for (let i = 0; i < 9; i++) {
      const a = 0.7 + i * 0.33; const l = 0.21 + ((i * 7 + seed) % 5) * 0.017;
      ribbon(x, [S(Q(0.02 + Math.cos(a) * 0.07, 0.04 + Math.sin(a) * 0.07)), S(Q(Math.cos(a + 0.12) * l, 0.03 + Math.sin(a + 0.12) * l))], (t) => 0.034 * m * (1 - t));
    }
    if (look.hair === 'band') { x.fillStyle = css(c.accent); ribbon(x, [S(Q(-0.125, 0.045)), S(Q(0.095, 0.075))], () => 0.018 * m); ribbon(x, spline([S(Q(-0.12, 0.04)), S(Q(-0.24, 0)), S(Q(-0.3, -0.1))], 5), (t) => 0.014 * m * (1 - t * 0.6)); }
  }

  if (two) sword(x, S, m, p.hand2, p.ang2, SHORT, c);
  sword(x, S, m, p.hand, p.ang, LONG, c);
  arm(p.hand, top, 1);
  x.fillStyle = css(mix(c.light, c.paper, 0.35));
  const fist = S(p.hand);
  x.beginPath(); x.arc(fist[0], fist[1], 0.04 * m, 0, 7); x.fill();
  x.strokeStyle = css(c.ink, 0.9); x.lineWidth = 0.012 * m; x.stroke();

  // Take small hairs of ink away.
  x.globalCompositeOperation = 'destination-out';
  x.globalAlpha = 0.55;
  const tex = x.createPattern(grainTexture(), 'repeat')!;
  tex.setTransform(new DOMMatrix().translate(cx, cy).scale(m / 210));
  x.fillStyle = tex;
  x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'source-over';
  x.globalAlpha = 1;
  out.drawImage(buf, 0, 0, W, H, ox - cx / dpr, oy - cy / dpr, W / dpr, H / dpr);
}

/** Ink left in the air by the blade. */
export function drawTrail(out: Ctx, f: Fighter, t: number, ox: number, oy: number, px: number, face: 1 | -1, color: Rgb): void {
  let from: number, to: number, fade = 1, act: Fighter = f;
  if (f.act === 'cut' && t > f.dur - SWING) { from = f.dur - SWING; to = t; }
  else if (f.act === 'recover' && t < 12) {
    // Rebuild the end of the swing.
    act = { ...f, act: 'cut', dur: 100 };
    from = 100 - SWING; to = 100; fade = 1 - t / 12;
  } else return;
  const N = 26, a: P[] = [], b: P[] = [];
  for (let i = 0; i <= N; i++) {
    const q = poseAt(act, lerp(from, to, i / N), 0), e = tip(q);
    a.push([ox + e[0] * px * face, oy - e[1] * px]);
    const k = lerp(0.82, 0.38, i / N);
    b.push([ox + lerp(q.hand[0], e[0], k) * px * face, oy - lerp(q.hand[1], e[1], k) * px]);
  }
  for (let i = 0; i < N; i++) {
    out.fillStyle = css(color, fade * 0.62 * ((i + 1) / N) ** 1.3);
    out.beginPath();
    out.moveTo(a[i]![0], a[i]![1]);
    out.lineTo(a[i + 1]![0], a[i + 1]![1]);
    out.lineTo(b[i + 1]![0], b[i + 1]![1]);
    out.lineTo(b[i]![0], b[i]![1]);
    out.fill();
  }
}
