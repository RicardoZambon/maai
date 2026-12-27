/** Landscapes. Each duel has its own dyed paper, light and weather. */
import { Rng } from '../engine/rng.ts';
import type { OpponentId } from '../ai/personas.ts';
import { brush, css, lerp, makeCanvas, mix, paper, ribbon, spline, wash, type Ctx, type P, type Rgb } from './ink.ts';
import type { Ink, Look } from './figure.ts';

export type SceneId = OpponentId | 'dojo';
export interface Theme extends Ink {
  weather: 'snow' | 'mist' | 'rain' | 'none' | 'sparks' | 'dust';
  far: Rgb;
}

const rgb = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb;
const theme = (paperC: string, ink: string, light: string, accent: string, far: string, weather: Theme['weather']): Theme =>
  ({ paper: rgb(paperC), ink: rgb(ink), light: rgb(light), accent: rgb(accent), far: rgb(far), weather });

export const THEMES: Record<SceneId, Theme> = {
  // Paper dyed with persimmon juice.
  dojo: theme('#c98f4e', '#21130c', '#f6e3c0', '#23536b', '#7a4520', 'dust'),
  woodcutter: theme('#c3cfcb', '#17211f', '#f7faf8', '#a23b2a', '#5c7370', 'snow'),
  heron: theme('#a9c0a4', '#14271f', '#eef4e2', '#b4472f', '#4c7059', 'mist'),
  storm: theme('#929dab', '#0d1118', '#e6ecf2', '#d8a13a', '#39434f', 'rain'),
  mirror: theme('#b3a9c9', '#1c1631', '#f8f3ff', '#b23a5c', '#6a5c8c', 'none'),
  // Gold on indigo.
  ferryman: theme('#15204a', '#e2b95a', '#0c1330', '#c8553a', '#7f7448', 'sparks'),
};

export const LOOKS: Record<OpponentId | 'player' | 'dummy', Look> = {
  player: { hair: 'knot', bulk: 1, darkTop: false },
  dummy: { hair: 'band', bulk: 1, darkTop: true },
  woodcutter: { hair: 'band', bulk: 1.24, darkTop: true },
  heron: { hair: 'reed', bulk: 0.86, darkTop: true },
  storm: { hair: 'wild', bulk: 1.05, darkTop: true },
  mirror: { hair: 'long', bulk: 0.95, darkTop: true },
  ferryman: { hair: 'hat', bulk: 1.1, darkTop: true },
};

function ridge(rng: Rng, w: number, y: number, rough: number, n = 9): P[] {
  return Array.from({ length: n }, (_, i): P => [(w * i) / (n - 1), y - rng.next() * rough]);
}

function pine(ctx: Ctx, rng: Rng, x: number, base: number, h: number, c: Rgb, a: number): void {
  const lean = rng.range(-0.08, 0.08) * h;
  brush(ctx, [[x, base], [x + lean * 0.4, base - h * 0.5], [x + lean, base - h]], h * 0.05, c, { alpha: a, dry: 0.2, seed: x | 0 });
  for (let i = 0; i < 6; i++) {
    const k = 0.35 + i * 0.12, side = i % 2 ? 1 : -1, l = h * (0.34 - i * 0.035) * rng.range(0.8, 1.2);
    const sx = x + lean * k, sy = base - h * k;
    brush(ctx, [[sx, sy], [sx + side * l * 0.6, sy - h * 0.02], [sx + side * l, sy + h * 0.03]], h * 0.018, c, { alpha: a, dry: 0.3, seed: i });
    for (let j = 0; j < 3; j++) {
      const px = sx + side * l * (0.45 + j * 0.27), py = sy - h * 0.015;
      ctx.strokeStyle = css(c, a * 0.8);
      ctx.lineWidth = Math.max(0.7, h * 0.005);
      for (let n = 0; n < 15; n++) {
        const an = Math.PI * (1.02 + 0.96 * (n / 14)), r = h * rng.range(0.05, 0.085);
        ctx.beginPath(); ctx.moveTo(px, py + h * 0.015); ctx.lineTo(px + Math.cos(an) * r * 1.3, py + Math.sin(an) * r * 0.75); ctx.stroke();
      }
    }
  }
}

function reeds(ctx: Ctx, rng: Rng, w: number, base: number, h: number, n: number, c: Rgb, a: number): void {
  for (let i = 0; i < n; i++) {
    const x = rng.next() * w, l = h * rng.range(0.4, 1), b = rng.range(0.1, 0.45) * l;
    ctx.fillStyle = css(c, a * rng.range(0.5, 1));
    const pts = spline([[x, base + 4], [x + b * 0.2, base - l * 0.55], [x + b, base - l]] as P[], 7);
    ribbon(ctx, pts, (t) => Math.max(0.4, h * 0.011 * (1 - t)));
    if (rng.chance(0.3)) ribbon(ctx, [[x + b * 0.8, base - l * 0.86], [x + b, base - l], [x + b * 1.25, base - l * 1.12]], (t) => h * 0.02 * Math.sin(Math.PI * (0.1 + t * 0.85)));
  }
}

function moon(ctx: Ctx, x: number, y: number, r: number, t: Theme, c: Rgb): void {
  const g = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 3.2);
  g.addColorStop(0, css(c, 0.42)); g.addColorStop(1, css(c, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  ctx.fillStyle = css(c, 0.95);
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = css(t.far, 0.1);
  for (const [a, b, s] of [[-0.3, -0.2, 0.3], [0.25, 0.2, 0.42], [-0.15, 0.45, 0.22]] as const) { ctx.beginPath(); ctx.arc(x + a * r, y + b * r, s * r, 0, 7); ctx.fill(); }
}

export interface Backdrop { far: HTMLCanvasElement; near: HTMLCanvasElement; w: number; h: number; ground: number; over: number }

/** Paint a scene once for a screen size. The layers are wider than the screen, so that they can slide. */
export function paintScene(id: SceneId, w: number, h: number, ground: number, dpr: number): Backdrop {
  const t = THEMES[id];
  const over = 1.24, W = w * over, u = Math.min(ground, 620);
  const rng = new Rng(id.length * 977 + 31);
  const layer = (lw: number): [HTMLCanvasElement, Ctx] => { const r = makeCanvas(lw * dpr, h * dpr); r[1].scale(dpr, dpr); return r; };
  // The far layer holds the paper too. Two full layers for each frame are cheaper than three.
  const [far, fc] = layer(W), [near, nc] = layer(W);
  paper(fc, W, h, t.paper, mix(t.ink, t.far, 0.4), id === 'ferryman' ? t.far : t.light, 5 + id.length);

  if (id === 'dojo') {
    // An open hall: posts, a rail, and light from outside. The left side stays free for the menu.
    const g = fc.createLinearGradient(0, 0, 0, ground);
    g.addColorStop(0, css(t.light, 0)); g.addColorStop(1, css(t.light, 0.6));
    fc.fillStyle = g; fc.fillRect(0, 0, W, ground - u * 0.06);
    wash(fc, ridge(rng, W, ground - u * 0.24, u * 0.16), ground - u * 0.02, t.far, 0.4);
    wash(fc, ridge(rng, W, ground - u * 0.12, u * 0.1), ground, t.far, 0.4);
    (h > w ? [0.1, 0.9] : [0.44, 0.665, 0.89]).forEach((k, i) => brush(fc, [[W * k, -20], [W * k + 1, ground * 0.5], [W * k, ground - u * 0.02]], u * 0.036, t.ink, { alpha: 0.72, dry: 0.12, seed: i, taper: 0.02 }));
    brush(fc, [[-20, ground - u * 0.09], [W * 0.5, ground - u * 0.092], [W + 20, ground - u * 0.09]], u * 0.016, t.ink, { alpha: 0.6, dry: 0.3, seed: 8, taper: 0.02 });
  } else if (id === 'woodcutter') {
    wash(fc, ridge(rng, W, ground - u * 0.42, u * 0.3), ground - u * 0.1, t.far, 0.42);
    wash(fc, ridge(rng, W, ground - u * 0.2, u * 0.16), ground, t.far, 0.4);
    for (let i = 0; i < 9; i++) pine(fc, rng, W * ((i + rng.range(0.1, 0.9)) / 9), ground - u * 0.05, u * rng.range(0.2, 0.32), t.far, 0.6);
    for (const k of [0.09, 0.3, 0.93]) pine(nc, rng, W * k, ground + u * 0.01, u * rng.range(0.72, 0.9), t.ink, 0.85);
  } else if (id === 'heron') {
    moon(fc, W * 0.68, ground - u * 0.6, u * 0.095, t, t.light);
    wash(fc, ridge(rng, W, ground - u * 0.3, u * 0.14), ground - u * 0.08, t.far, 0.5);
    for (let i = 0; i < 12; i++) { const y = ground - u * rng.range(0.02, 0.14), x = rng.next() * W; brush(fc, [[x, y], [x + u * 0.2, y + 1], [x + u * rng.range(0.3, 0.6), y]], 3, t.light, { alpha: 0.55, dry: 0.6, seed: i }); }
    reeds(fc, rng, W, ground - u * 0.02, u * 0.42, Math.round(W / 9), t.far, 0.55);
    reeds(nc, rng, W * 0.26, ground, u * 0.72, 34, t.ink, 0.8);
    nc.save(); nc.translate(W * 0.8, 0); reeds(nc, rng, W * 0.2, ground, u * 0.6, 26, t.ink, 0.8); nc.restore();
  } else if (id === 'storm') {
    for (let i = 0; i < 9; i++) {
      const y = ground - u * rng.range(0.5, 1), x = rng.range(-0.1, 0.9) * W;
      const cg = fc.createRadialGradient(0, 0, 0, 0, 0, u * 0.5);
      cg.addColorStop(0, css(t.far, 0.34)); cg.addColorStop(1, css(t.far, 0));
      fc.save(); fc.translate(x + u * 0.45, y); fc.scale(1.3, 0.34); fc.fillStyle = cg; fc.fillRect(-u, -u, u * 2, u * 2); fc.restore();
      brush(fc, [[x, y], [x + u * 0.35, y - u * rng.range(0.03, 0.12)], [x + u * rng.range(0.7, 1.1), y + u * 0.03]], u * rng.range(0.1, 0.2), t.far, { alpha: 0.2, dry: 0.8, seed: i });
    }
    wash(fc, ridge(rng, W, ground - u * 0.3, u * 0.34, 7), ground, t.ink, 0.5);
    wash(fc, ridge(rng, W, ground - u * 0.12, u * 0.12), ground, t.ink, 0.5);
    // Lighter sky behind the names and the composure strokes.
    const sky = fc.createLinearGradient(0, 0, 0, 230);
    sky.addColorStop(0, css(t.paper, 0.85)); sky.addColorStop(0.65, css(t.paper, 0.75)); sky.addColorStop(1, css(t.paper, 0));
    fc.fillStyle = sky; fc.fillRect(0, 0, W, 230);
    // Grass bent by the wind.
    for (let i = 0; i < W / 7; i++) {
      const x = rng.next() * W, l = u * rng.range(0.05, 0.17);
      nc.fillStyle = css(t.ink, rng.range(0.4, 0.85));
      ribbon(nc, spline([[x, ground + 4], [x - l * 0.5, ground - l * 0.55], [x - l * 1.4, ground - l * 0.7]], 5), (k) => 2.1 * (1 - k));
    }
  } else if (id === 'mirror') {
    moon(fc, W * 0.5, ground - u * 0.52, u * 0.17, t, t.light);
    wash(fc, ridge(rng, W, ground - u * 0.24, u * 0.13), ground - u * 0.07, t.far, 0.62);
    const y0 = ground - u * 0.075;
    fc.fillStyle = css(t.far, 0.28); fc.fillRect(0, y0, W, u * 0.08);
    for (let i = 0; i < 26; i++) { const s = rng.range(0.03, 0.2) * u, y = y0 + rng.next() * u * 0.07; brush(fc, [[W * 0.5 - s, y], [W * 0.5, y + 0.6], [W * 0.5 + s * rng.range(0.4, 1.2), y]], 2.4, t.light, { alpha: 0.75, dry: 0.5, seed: i }); }
    // A willow at each side.
    for (const [k, s] of [[0.06, 1], [0.95, -1]] as const) {
      const x = W * k;
      brush(nc, [[x, ground], [x + s * u * 0.03, ground - u * 0.45], [x + s * u * 0.14, ground - u * 0.86]], u * 0.05, t.ink, { alpha: 0.85, dry: 0.2, seed: 2 });
      for (let i = 0; i < 30; i++) { const bx = x + s * u * rng.range(-0.12, 0.34), by = ground - u * rng.range(0.72, 0.95), l = u * rng.range(0.25, 0.6); nc.fillStyle = css(t.ink, 0.55); ribbon(nc, spline([[bx, by], [bx + s * 9, by + l * 0.5], [bx + s * 4, by + l]], 6), (v) => 1.7 * (1 - v * 0.6)); }
    }
  } else {
    // The far shore, the sea, and an empty boat.
    moon(fc, W * 0.29, ground - u * 0.62, u * 0.075, t, t.ink);
    wash(fc, ridge(rng, W, ground - u * 0.26, u * 0.12), ground - u * 0.14, t.ink, 0.3);
    for (let i = 0; i < 60; i++) { const y = ground - u * 0.17 * rng.next() ** 1.5, x = rng.range(-0.05, 1) * W, l = u * lerp(0.35, 0.1, (ground - y) / (u * 0.17)); brush(fc, [[x, y], [x + l * 0.5, y - u * 0.006], [x + l, y]], 2.2, t.ink, { alpha: rng.range(0.14, 0.45), dry: 0.7, seed: i }); }
    const b = W * 0.86, y = ground - u * 0.035;
    nc.fillStyle = css(mix(t.ink, t.paper, 0.45));
    nc.beginPath(); nc.moveTo(b - u * 0.34, y - u * 0.115); nc.quadraticCurveTo(b, y + u * 0.02, b + u * 0.4, y - u * 0.17); nc.quadraticCurveTo(b + u * 0.24, y + u * 0.045, b, y + u * 0.045); nc.quadraticCurveTo(b - u * 0.24, y + u * 0.04, b - u * 0.34, y - u * 0.115); nc.fill();
    brush(nc, [[b - u * 0.44, y - u * 0.32], [b - u * 0.1, y - u * 0.09], [b + u * 0.16, y + u * 0.07]], 5, mix(t.ink, t.paper, 0.35), { dry: 0.2, seed: 3 });
  }

  // The ground is one long stroke, with a wash below it.
  const g = nc.createLinearGradient(0, ground, 0, Math.min(h, ground + u * 0.4));
  const gc = id === 'ferryman' ? t.ink : id === 'woodcutter' ? t.light : t.far;
  g.addColorStop(0, css(gc, id === 'ferryman' ? 0.2 : 0.62)); g.addColorStop(1, css(gc, 0));
  nc.fillStyle = g; nc.fillRect(0, ground, W, h - ground);
  brush(nc, [[-30, ground + 3], [W * 0.3, ground + 1], [W * 0.7, ground + 5], [W + 30, ground + 2]], Math.max(6, u * 0.02), t.ink, { alpha: 0.85, dry: 0.55, seed: 11, taper: 0.03 });
  return { far, near, w, h, ground, over };
}

/** Snow, rain and sparks. The position comes from the clock, so nothing must be stored. */
export function drawWeather(ctx: Ctx, t: Theme, w: number, h: number, ground: number, clock: number): void {
  if (t.weather === 'none') return;
  const n = t.weather === 'rain' ? 90 : t.weather === 'mist' ? 5 : t.weather === 'snow' ? 70 : 26;
  const hash = (i: number, k: number): number => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = hash(i, 1), b = hash(i, 2), c = hash(i, 3);
    if (t.weather === 'rain') {
      const y = ((b + clock * (0.022 + c * 0.014)) % 1) * (h * 1.2) - 40, x = ((a * 1.4 - (y / h) * 0.24 + 1) % 1.2) * w;
      const l = 22 + c * 30;
      ctx.strokeStyle = css(t.light, 0.2 + c * 0.25); ctx.lineWidth = 0.8 + c * 0.7;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - l * 0.24, y + l); ctx.stroke();
    } else if (t.weather === 'snow') {
      const y = ((b + clock * (0.0011 + c * 0.0014)) % 1) * ground * 1.03, x = ((a + Math.sin(clock * 0.012 + i) * 0.012 - clock * 0.0003 * (1 + c) + 10) % 1) * w;
      ctx.fillStyle = css(t.light, 0.55 + c * 0.4);
      ctx.beginPath(); ctx.arc(x, y, 1.1 + c * 2.2, 0, 7); ctx.fill();
    } else if (t.weather === 'mist') {
      const x = ((a + clock * 0.00012 * (1 + c)) % 1.6 - 0.3) * w, y = ground - h * (0.02 + b * 0.2), r = w * (0.2 + c * 0.2);
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.16);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, css(t.light, 0.34)); g.addColorStop(1, css(t.light, 0));
      ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
    } else {
      const s = t.weather === 'sparks';
      const y = s ? ground - ((b + clock * 0.0006 * (1 + c)) % 1) * ground : ((b + clock * 0.0003) % 1) * ground;
      const x = ((a + Math.sin(clock * 0.006 + i * 2) * 0.03 + 1) % 1) * w;
      ctx.fillStyle = css(s ? t.ink : t.light, (0.25 + 0.6 * Math.abs(Math.sin(clock * 0.02 + i))) * (s ? 0.8 : 0.5));
      ctx.beginPath(); ctx.arc(x, y, 0.8 + c * 1.3, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}
