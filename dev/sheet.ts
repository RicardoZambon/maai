/** Development page. It shows poses and scenes side by side. It is not part of the build. */
import { newDuel, type Act, type Guard } from '../src/engine/rules.ts';
import { drawFigure, drawTrail, poseAt } from '../src/render/figure.ts';
import { LOOKS, THEMES, paintScene, type SceneId } from '../src/render/scene.ts';
import { css, makeCanvas } from '../src/render/ink.ts';
import { glyph, type Glyph } from '../src/render/glyphs.ts';

const q = new URLSearchParams(location.search);
const c = document.querySelector('canvas')!;
const W = innerWidth, H = innerHeight, dpr = devicePixelRatio;
c.width = W * dpr; c.height = H * dpr; c.style.width = `${W}px`;
const x = c.getContext('2d')!;
x.scale(dpr, dpr);
if (q.get('scenes')) {
  const ids = Object.keys(THEMES) as SceneId[];
  ids.forEach((id, i) => {
    const w = W / 3, h = H / 2, ox = (i % 3) * w, oy = Math.floor(i / 3) * h;
    const [o, k] = makeCanvas(w * dpr, h * dpr); k.scale(dpr, dpr);
    const b = paintScene(id, w, h, h * 0.8, dpr);
    k.drawImage(b.base, 0, 0, w, h); k.drawImage(b.far, -w * 0.12, 0, w * b.over, h); k.drawImage(b.near, -w * 0.12, 0, w * b.over, h);
    const d = newDuel(), m = h * 0.21;
    drawFigure(k, poseAt(d.f[0], 0, 0), w * 0.33, h * 0.8 + 2, m, 1, LOOKS.player, THEMES[id], 1, dpr);
    d.f[1].guard = (['low', 'high', 'low', 'middle', 'middle', 'two'] as Guard[])[i]!;
    drawFigure(k, poseAt(d.f[1], 0, 0), w * 0.67, h * 0.8 + 2, m, -1, LOOKS[id === 'dojo' ? 'dummy' : id], { ...THEMES[id], sash: THEMES[id].ink }, 1, dpr);
    x.drawImage(o, ox, oy, w, h);
  });
} else {
  const t = THEMES[(q.get('t') ?? 'woodcutter') as SceneId];
  x.fillStyle = css(t.paper); x.fillRect(0, 0, W, H);
  const cols: [Act, number, number][] = [['idle', 0, 0], ['cut', 17, 26], ['cut', 23.5, 26], ['recover', 2, 28], ['parry', 5, 33], ['stagger', 8, 30], ['fallen', 50, 0], ['fallen', 120, 0]];
  (['high', 'middle', 'low', 'two'] as Guard[]).forEach((g, r) => cols.forEach(([act, tt, dur], i) => {
    const f = { ...newDuel().f[0], guard: g, act, t: tt, dur, parryWindow: 9 };
    const m = H / 4 / 2.45, ox = (i + 0.38) * (W / cols.length), oy = (r + 1) * (H / 4) - 10;
    drawTrail(x, f, tt, ox, oy, m, 1, t.ink);
    drawFigure(x, poseAt(f, tt, 0), ox, oy, m, 1, r % 2 ? LOOKS.woodcutter : LOOKS.player, t, 1, dpr);
  }));
  (['ma', 'ai', 'high', 'middle', 'low', 'two'] as Glyph[]).forEach((g, i) => glyph(x, g, 30, 30 + i * 46, 38, t.ink));
}
