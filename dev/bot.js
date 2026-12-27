// Development helper. It plays with real key events and a human delay. Paste it in the console, or import it.
const key = (code, type = 'keydown') => dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
let queue = [];
const later = (fn, t) => queue.push([n + t, fn]);
const tap = (code) => { key(code); later(() => key(code, 'keyup'), 3); };
let hold = 0, n = 0;
const guardKey = { high: 'Digit1', middle: 'Digit2', low: 'Digit3', two: 'Digit4' };
const reach = { high: 2.2, middle: 1.71, low: 1.85, two: 1.66 };
export const state = { skill: 1 };
function think() {
  const m = window.maai, d = m.duel; n++; if (m.film) return;
  const due = queue.filter((q) => q[0] <= n); queue = queue.filter((q) => q[0] > n); due.forEach((q) => q[1]());
  if (m.mode === 'menu' || d.phase !== 'fight') return;
  const [a, b] = d.f, dist = b.x - a.x, L = m.mode === 'lesson' ? m.lesson : -1;
  if (hold > 0) { hold--; return; }
  const go = (c, w = 14) => { tap(c); hold = w; };
  const left = b.dur - b.t;
  if (L === 0) return dist > 1.7 && go('ArrowRight');
  if (L === 1) return dist > 1.6 ? go('ArrowRight') : go('KeyJ', 40);
  if (L === 2) { if (b.act === 'cut' && b.t > 14 && dist < 2.25) return go('ArrowLeft', 12); if (b.act === 'recover') return dist > 1.6 ? go('ArrowRight', 11) : go('KeyJ', 40); return; }
  if (L === 3) return b.act === 'idle' && a.guard !== b.guard && go(guardKey[b.guard], 25);
  if (L === 5) { if (dist > 1.6) return go('ArrowRight'); if (a.act === 'idle') { tap('KeyJ'); later(() => tap(a.guard === 'high' ? 'ArrowDown' : 'ArrowUp'), 8); later(() => tap('KeyJ'), 19); hold = 110; } return; }
  if (L === 6) return;
  if (L === 7 && a.guard !== 'two') return go('KeyL', 25);
  if (a.opening > 0) return go('KeyJ', 20);
  if (L === 4 && a.guard !== b.guard) return go(guardKey[b.guard], 20);
  if (b.act === 'cut' && b.t > 13 && dist < reach[b.guard] + 0.05) { if (left <= 8) { if (Math.random() < state.skill) return go('KeyK', 20); hold = 20; } return; }
  if (L >= 0) return;
  // A duel: match the guard, wait, punish misses and missed parries.
  if ((b.act === 'recover' || b.act === 'stagger' || b.act === 'parry') && left > 12) return dist > reach[a.guard] - 0.1 ? go('ArrowRight', 9) : go('KeyJ', 20);
  if (b.act === 'idle' && a.guard !== b.guard && a.act === 'idle') return go(guardKey[b.guard === 'two' ? 'high' : b.guard], 20);
  if (dist > 2.4 && n % 30 === 0) return go('ArrowRight');
  if (dist <= reach[a.guard] - 0.1 && a.composure > 60 && n % 90 === 0) return go('KeyJ', 25);
}
/** Play until `stop` is true, or for `max` frames. It works in a hidden tab, because it moves the frames itself. */
export const play = (stop, max = 6000) => { let i = 0; while (i++ < max && !stop(window.maai)) { think(); window.maai.advance(1, i % 40 === 0 || window.maai.duel.phase === 'point'); }
  window.maai.advance(0.01); return i; };

/** Play at real speed in a visible tab. */
export const live = () => { think(); requestAnimationFrame(live); };
