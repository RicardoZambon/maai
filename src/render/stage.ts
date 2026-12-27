/** Draws one moment of a duel. It reads the rules and never changes them. */
import type { Span } from '../replay.ts';
import { R, SPEC, distance, isShaken, reachOf, type Duel, type Guard, type Side } from '../engine/rules.ts';
import { bowPose, drawFigure, drawTrail, poseAt, type Look, type Pose } from './figure.ts';
import { glyph } from './glyphs.ts';
import { brush, clamp, css, easeOut, lerp, mix, type Ctx, type P } from './ink.ts';
import { THEMES, drawWeather, paintScene, type Backdrop, type SceneId } from './scene.ts';

export const FONT = '"Hiragino Mincho ProN","Yu Mincho",YuMincho,"Palatino Linotype",Palatino,"Noto Serif",Georgia,serif';

interface Mark { t: number; x: number; y: number; ang: number; kind: 'clean' | 'rough' | 'drawn' | 'win' | 'lose' | 'mutual' }

export interface View {
  scene: SceneId;
  looks: [Look, Look];
  names: [string, string];
  guards: Record<Guard, string>;
  points: number;
  /** Hide the score and the clock. */
  practice: boolean;
  /** Tutorial help: show when to parry. */
  cue: boolean;
  bow: number;
}

export class Stage {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: Ctx;
  private back: Backdrop | null = null;
  private scene: SceneId | null = null;
  private w = 0;
  private h = 0;
  private dpr = 1;
  ground = 0;
  private cam = 0;
  private zoom = 0;
  private marks: Mark[] = [];
  private shake = 0;
  private lastPose: [Pose | undefined, Pose | undefined] = [undefined, undefined];
  private comp: [number, number] = [70, 70];
  reduced = false;
  /** Puts the ground near the lower edge, below a long list. */
  low = false;
  /** Lower edge of the lesson text. The heads stay below it. */
  roof = 0;
  /** Space at the bottom that belongs to the touch buttons. */
  inset = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
  }

  resize(): void {
    this.w = innerWidth;
    this.h = innerHeight;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.back = null;
    this.zoom = 0;
  }

  private prepare(id: SceneId): Backdrop {
    const tall = this.h > this.w;
    const ground = Math.round(Math.min(this.h - this.inset - (this.low ? 0 : 26), this.h * (this.low ? 0.94 : tall ? 0.62 : 0.8)));
    if (!this.back || this.scene !== id || this.ground !== ground) {
      this.ground = ground;
      this.back = paintScene(id, this.w, this.h, ground, this.dpr);
      this.scene = id;
    }
    return this.back;
  }

  /** Screen position of a point on the ground. */
  sx(x: number): number { return this.w / 2 + (x - this.cam) * this.zoom; }

  clear(): void { this.marks = []; this.shake = 0; this.zoom = 0; }

  mark(kind: Mark['kind'], d: Duel, who: Side): void {
    const f = d.f[who], o = d.f[who === 0 ? 1 : 0], face = who === 0 ? 1 : -1;
    const g = kind === 'win' || kind === 'lose' ? f.guard : o.guard;
    const ang = (g === 'high' ? 0.9 : g === 'low' ? -0.75 : 0.12) * face;
    this.marks.push({ t: 0, x: (f.x + o.x) / 2, y: g === 'high' ? 1.5 : g === 'low' ? 1 : 1.25, ang: kind === 'mutual' ? 0.5 : ang, kind });
    if (kind !== 'drawn') this.shake = kind === 'rough' ? 5 : 8;
  }

  backdrop(id: SceneId, clock: number): void {
    const { ctx } = this, b = this.prepare(id);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const slack = this.w * (b.over - 1);
    const pan = this.zoom ? clamp(this.cam / R.arena, -1, 1) : 0;
    ctx.drawImage(b.far, -slack / 2 - pan * slack * 0.2, 0, this.w * b.over, this.h);
    ctx.drawImage(b.near, -slack / 2 - pan * slack * 0.48, 0, this.w * b.over, this.h);
    if (!this.reduced) drawWeather(ctx, THEMES[id], this.w, this.h, this.ground, clock);
  }

  /** `dt` is real time in ticks. `alpha` is the part of the next tick that has passed. */
  draw(d: Duel, prev: [number, number], alpha: number, clock: number, dt: number, v: View): void {
    const t = THEMES[v.scene];
    this.prepare(v.scene);
    const x0 = lerp(prev[0], d.f[0].x, alpha), x1 = lerp(prev[1], d.f[1].x, alpha);
    const tall = this.h > this.w;
    const want = clamp(Math.min(this.w / (Math.max(1.7, x1 - x0) + (tall ? 1.9 : 3.4)), v.practice ? (this.ground - this.roof) / 1.95 : 999, (this.ground - (tall ? 150 : 84)) / 2.72), 40, 260);
    const k = this.zoom ? 1 - 0.93 ** dt : 1;
    this.zoom = this.zoom ? lerp(this.zoom, want, k * 0.6) : want;
    this.cam = k === 1 ? (x0 + x1) / 2 : lerp(this.cam, (x0 + x1) / 2, k);
    this.backdrop(v.scene, clock);
    const { ctx } = this, px = this.zoom, gy = this.ground + 2;
    this.shake *= 0.86 ** dt;
    ctx.save();
    if (!this.reduced && this.shake > 0.3) ctx.translate(Math.sin(clock * 2.1) * this.shake, Math.cos(clock * 2.7) * this.shake * 0.5);

    if (d.phase !== 'over') this.reach(d, x0, x1, v);
    // The great stroke of a hit is behind the fighters.
    this.strokes(dt, v, true);
    const pos = [x0, x1] as const;
    // The person who acts is drawn in front.
    const order: Side[] = d.f[1].act === 'cut' || d.f[0].act === 'fallen' ? [0, 1] : [1, 0];
    for (const s of order) {
      const f = d.f[s], face = s === 0 ? 1 : -1;
      const tt = f.act === 'idle' ? 0 : f.t + (d.phase === 'over' ? 0 : alpha);
      const lim = f.act === 'fallen' ? tt : Math.min(tt, f.dur);
      const p = v.bow < 1 ? bowPose(f.guard, v.bow) : poseAt(f, lim, clock + s * 40, this.lastPose[s]);
      // A fall starts from the pose of the moment before.
      if (f.act !== 'fallen') this.lastPose[s] = p;
      drawTrail(ctx, f, lim, this.sx(pos[s]), gy, px, face, s === 0 ? mix(t.ink, t.accent, 0.12) : t.ink);
      drawFigure(ctx, p, this.sx(pos[s]), gy, px, face, v.looks[s], s === 0 ? t : { ...t, sash: t.ink }, s + 1, this.dpr);
    }
    if (v.cue) this.cue(d, x0, x1, v);
    this.strokes(0, v, false);
    ctx.restore();
    this.hud(d, v, dt);
  }

  /** The heart of the game: the reach of each person, painted on the ground. */
  private reach(d: Duel, x0: number, x1: number, v: View): void {
    const { ctx } = this, t = THEMES[v.scene], dist = x1 - x0;
    const h = Math.max(7, this.zoom * 0.065);
    for (const s of [0, 1] as const) {
      const f = d.f[s];
      if (f.act === 'fallen') continue;
      const g = f.act === 'guard' ? f.to : f.guard;
      const r = reachOf(g), inside = dist <= r + 0.01;
      const from = s === 0 ? x0 : x1, dir = s === 0 ? 1 : -1;
      const y = this.ground + 20 + s * (h + 9);
      const a = this.sx(from + dir * 0.12), b = this.sx(from + dir * r);
      const c = s === 0 ? t.accent : t.ink;
      brush(ctx, [[a, y], [(a + b) / 2, y - 1.5], [b, y]], inside ? h : h * 0.6, c, { alpha: inside ? 0.95 : 0.55, dry: inside ? 0.15 : 0.6, seed: 5 + s, taper: 0.06 });
      ctx.fillStyle = css(c, inside ? 1 : 0.7);
      ctx.fillRect(b - 1.5, y - h * 0.9, 3, h * 1.8);
    }
  }

  private cue(d: Duel, x0: number, x1: number, v: View): void {
    const o = d.f[1];
    if (o.act !== 'cut') return;
    const { ctx } = this, t = THEMES[v.scene];
    const left = o.dur - o.t, x = this.sx(lerp(x0, x1, 0.42)), y = this.ground - this.zoom * (o.guard === 'high' ? 1.5 : o.guard === 'low' ? 0.95 : 1.2);
    const w = SPEC[d.f[0].guard].parryWindow, now = left <= R.parryStart + w - 1 && left >= R.parryStart;
    ctx.strokeStyle = css(now ? t.accent : t.light, 0.95);
    ctx.lineWidth = now ? 6 : 3;
    ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 17 + Math.max(0, left - 6) * 2.1, 0, 7); ctx.stroke();
  }

  private strokes(dt: number, v: View, great: boolean): void {
    const { ctx } = this, t = THEMES[v.scene];
    for (const m of this.marks) {
      m.t += dt;
      const x = this.sx(m.x), y = this.ground - m.y * this.zoom;
      const c = Math.cos(m.ang), s = Math.sin(m.ang);
      const big = m.kind === 'win' || m.kind === 'lose' || m.kind === 'mutual';
      if (big !== great) continue;
      if (big) {
        const L = Math.max(this.w, this.h) * 0.62, a = m.t < 70 ? 1 : 1 - (m.t - 70) / 40;
        if (a <= 0) continue;
        const up = this.reduced ? 1 : easeOut(m.t / 9);
        const line: P[] = [[x - c * L, y - s * L], [x, y + 10], [x + c * L, y + s * L]];
        if (m.ang < 0 !== c < 0) line.reverse();
        brush(ctx, line, this.zoom * (m.kind === 'win' ? 0.34 : 0.24), m.kind === 'win' ? t.accent : t.ink, { alpha: a * 0.92, dry: 0.7, seed: 21, upTo: up, taper: 0.4 });
      } else if (m.kind === 'drawn') {
        // An empty circle: the parry met nothing.
        const q = m.t / 30;
        if (q > 1) continue;
        ctx.strokeStyle = css(t.accent, 1 - q); ctx.lineWidth = 5 * (1 - q) + 1;
        ctx.beginPath(); ctx.arc(x, y, this.zoom * (0.12 + easeOut(q) * 0.3), -1.2, 4.7); ctx.stroke();
      } else {
        const n = m.kind === 'clean' ? 11 : 6, life = m.kind === 'clean' ? 22 : 14;
        if (m.t > life) continue;
        const q = m.t / life;
        ctx.strokeStyle = css(m.kind === 'clean' ? t.light : t.ink, 1 - q);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283 + 0.3, r0 = this.zoom * (0.06 + easeOut(q) * 0.3), r1 = r0 + this.zoom * (0.16 + (i % 3) * 0.07) * (1 - q);
          ctx.lineWidth = m.kind === 'clean' ? 4 : 3;
          ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke();
        }
      }
    }
    this.marks = this.marks.filter((m) => m.t < 120);
  }

  /** The time line of a replay: one lane for each person, and a needle for now. */
  timeline(spans: readonly Span[], from: number, hit: number, now: number, v: View, words: Record<Span['kind'], string>): void {
    const { ctx } = this, t = THEMES[v.scene], flat = this.h < 460, small = this.w < 620 || flat;
    const x0 = this.w * (small ? 0.06 : 0.2), x1 = this.w * (small ? 0.94 : 0.8), h = flat ? 5 : small ? 9 : 11, gap = flat ? 16 : 34;
    const top = Math.min(this.h - gap - 14, this.ground + (flat ? 38 : 74));
    const at = (i: number): number => lerp(x0, x1, (i - from) / (hit + 4 - from));
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.font = `600 ${small ? 12 : 14}px ${FONT}`;
    for (const s of [0, 1] as const) {
      const y = top + s * gap, c = s === 0 ? t.accent : t.ink;
      ctx.fillStyle = css(t.ink, 0.25); ctx.fillRect(x0, y, x1 - x0, 1.5);
      let free = 0;
      for (const p of spans) {
        if (p.side !== s || p.a > now) continue;
        const a = at(p.a), b = at(Math.min(p.b + 1, now, hit + 4));
        if (b - a < 2) continue;
        const faint = p.kind === 'step' || p.kind === 'open';
        brush(ctx, [[a, y], [(a + b) / 2, y - 1], [b, y]], faint ? h * 0.55 : h, c, { alpha: faint ? 0.5 : 0.95, dry: p.kind === 'false' ? 0.95 : 0.2, seed: 3, taper: 0.05 });
        // Words do not cover each other.
        if (!flat && a >= free) { ctx.fillStyle = css(t.ink); ctx.fillText(words[p.kind], a, y - h); free = a + ctx.measureText(words[p.kind]).width + 6; }
      }
    }
    ctx.fillStyle = css(t.ink); ctx.fillRect(at(hit) - 1, top - h * 1.6, 2, gap + h * 3);
    ctx.fillStyle = css(t.accent); ctx.fillRect(at(Math.min(now, hit + 4)) - 1.5, top - h, 3, gap + h * 2);
  }

  private hud(d: Duel, v: View, dt: number): void {
    const { ctx, w } = this, t = THEMES[v.scene];
    const flat = this.h < 460, small = w < 620 || flat, pad = small ? 14 : 34, top = flat ? 16 : small ? 58 : 34;
    const len = Math.min(w * (flat ? 0.24 : small ? 0.37 : 0.32), 380), size = small ? 32 : 46;
    for (const s of [0, 1] as const) {
      const f = d.f[s], dir = s === 0 ? 1 : -1, x = s === 0 ? pad : w - pad;
      this.comp[s] = lerp(this.comp[s], f.composure, 1 - 0.82 ** dt);
      const g = f.act === 'guard' ? f.to : f.guard;
      glyph(ctx, g, x + dir * size / 2, top + size / 2, size, t.ink, { weight: 0.12 });
      const bx = x + dir * (size + 12), shaken = isShaken(f);
      ctx.textAlign = s === 0 ? 'left' : 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = css(t.ink);
      ctx.font = `600 ${small ? 14 : 19}px ${FONT}`;
      ctx.fillText(v.names[s], bx, top + (small ? 11 : 15));
      // Composure is a stroke. It gets short and dry.
      const y = top + (small ? 23 : 31), L = len - size - 12, c = clamp(this.comp[s] / 100);
      ctx.fillStyle = css(t.ink, 0.22);
      ctx.fillRect(s === 0 ? bx : bx - L, y + (small ? 5 : 7), L, 1.5);
      if (c > 0.015) brush(ctx, [[bx, y], [bx + dir * L * c * 0.5, y - 1], [bx + dir * L * c, y]], small ? 9 : 13, shaken && s === 0 ? t.accent : t.ink, { alpha: shaken ? 0.75 : 0.95, dry: shaken ? 0.9 : 0.35 * (1 - c), seed: 2 + s, taper: 0.1 });
      // The shaken mark shows where a cut becomes slow.
      ctx.fillStyle = css(t.ink, 0.6);
      ctx.fillRect(bx + dir * L * (R.shakenBelow / 100), y + (small ? 3 : 5), 1.5, 6);
      ctx.font = `600 ${small ? 13 : 15}px ${FONT}`;
      ctx.fillStyle = css(t.ink);
      ctx.fillText(v.guards[g], bx, y + (small ? 21 : 27));
      if (!v.practice) for (let i = 0; i < v.points; i++) {
        const cx = bx + dir * (L - 7 - i * (small ? 16 : 21)), cy = y + (small ? 17 : 22), r = small ? 5 : 6.5;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
        ctx.strokeStyle = css(t.ink, 0.85); ctx.lineWidth = 1.6; ctx.stroke();
        if (i < d.score[s]) { ctx.fillStyle = css(s === 0 ? t.accent : t.ink); ctx.fill(); }
      }
    }
    // The incense stick is the clock.
    if (!v.practice && (d.phase === 'fight' || d.phase === 'ready')) {
      const k = d.phase === 'fight' ? 1 - d.t / R.limitTicks : 1, H = small ? 34 : 54, cx = w / 2, y1 = top + H + (flat ? 26 : small ? 2 : 32), y0 = y1 - H * k;
      ctx.fillStyle = css(t.ink, 0.9);
      ctx.fillRect(cx - 1.5, y0, 3, y1 - y0);
      ctx.beginPath(); ctx.ellipse(cx, y1, 13, 3.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = css(t.accent); ctx.beginPath(); ctx.arc(cx, y0, 3.2, 0, 7); ctx.fill();
    }
  }

  /** True when the player can reach the opponent. Used by the tutorial. */
  static inReach(d: Duel, s: Side): boolean { return distance(d) <= reachOf(d.f[s].guard); }
}
