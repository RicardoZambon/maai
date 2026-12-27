import './style.css';
import { Brain } from './ai/brain.ts';
import { LADDER, opponent, type OpponentId } from './ai/personas.ts';
import { Sound } from './audio.ts';
import { newDuel, step, type Duel, type HitReason, type Side } from './engine/rules.ts';
import { Rng } from './engine/rng.ts';
import { TEXT, type Lang } from './i18n.ts';
import { Controls } from './input.ts';
import { drawFigure, poseAt } from './render/figure.ts';
import { glyph } from './render/glyphs.ts';
import { clamp, css, type Rgb } from './render/ink.ts';
import { LOOKS, THEMES, type SceneId } from './render/scene.ts';
import { Stage, type View } from './render/stage.ts';
import { LESSONS, newMem, startLesson, type Mem } from './tutorial.ts';

interface Save { lang: Lang; sound: boolean; reduced: boolean; calm: boolean; beaten: number; learned: boolean }
const KEY = 'maai';
const save: Save = {
  lang: navigator.language.toLowerCase().startsWith('pt') ? 'pt' : 'en',
  sound: true, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, calm: false, beaten: 0, learned: false,
};
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* A private window may refuse storage. The game still works. */ }
const store = (): void => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* See above. */ } };

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
const ui = $('#ui'), say = $('#say'), lessonBox = $('#lesson'), pauseBtn = $<HTMLButtonElement>('#pause'), pad = $('#pad');
const stage = new Stage($<HTMLCanvasElement>('#stage'));
const sound = new Sound();
const controls = new Controls(pad);
const T = (): (typeof TEXT)[Lang] => TEXT[save.lang];

type Mode = 'menu' | 'duel' | 'lesson';
let mode: Mode = 'menu';
let paused = false;
let scene: SceneId = 'dojo';
let duel: Duel = newDuel();
let prev: [number, number] = [0, 0];
let brain: Brain | null = null;
let foe: OpponentId = 'woodcutter';
let lesson = 0;
let mem: Mem = newMem();
let done = 0;
let rest = 0;
let missed = false;
let clock = 0;
let slow = 0;
let slowBy = 1;
let bow = 1;
let menuT = 0;
let sayT = 0;
let losses: Partial<Record<HitReason, number>> = {};
let highlight: OpponentId | null = null;
let homeArt = true;

// ---- Small helpers for the page -------------------------------------------------

type Child = Node | string | false | null;
function el(tag: string, props: Record<string, unknown> = {}, ...kids: Child[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener);
    else if (v !== false && v !== undefined) e.setAttribute(k, String(v));
  }
  for (const c of kids) if (c) e.append(c);
  return e;
}
const button = (label: string, fn: () => void, cls = 'act'): HTMLElement => el('button', { class: cls, onclick: () => { sound.wake(); sound.tick(); fn(); } }, label);

function show(...kids: HTMLElement[]): void {
  ui.replaceChildren(...kids);
  ui.scrollTop = 0;
  ui.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true });
}
function paint(id: SceneId): void {
  scene = id;
  const t = THEMES[id], r = document.documentElement.style;
  const hex = (c: Rgb): string => css(c);
  r.setProperty('--paper', hex(t.paper)); r.setProperty('--ink', hex(t.ink)); r.setProperty('--light', hex(id === 'ferryman' ? t.far : t.light)); r.setProperty('--accent', hex(t.accent));
}
function tell(text: string, small = '', ticks = 110): void {
  say.replaceChildren(el('span', {}, text), ...(small ? [el('small', {}, el('span', {}, small))] : []));
  say.classList.add('show');
  sayT = ticks;
}
const hush = (): void => { say.classList.remove('show'); sayT = 0; };

function layout(): void {
  const play = mode !== 'menu' && !paused;
  controls.enabled = play;
  pauseBtn.hidden = !play;
  pauseBtn.textContent = T().pause;
  pad.hidden = !(play && controls.touch);
  lessonBox.hidden = mode !== 'lesson' || paused;
  const p = T().pad;
  for (const b of pad.querySelectorAll<HTMLElement>('[data-a]')) {
    const name = p[b.dataset.a as keyof typeof p];
    b.setAttribute('aria-label', name);
    if (!b.querySelector('svg')) b.textContent = name;
  }
  stage.inset = pad.hidden || innerHeight < 460 ? 0 : pad.offsetHeight + 28;
  document.documentElement.lang = save.lang === 'pt' ? 'pt-BR' : 'en';
}

// ---- Screens --------------------------------------------------------------------

function home(): void {
  mode = 'menu'; paused = false; homeArt = true; highlight = null; brain = null;
  paint('dojo'); hush(); sound.weather(0.02); stage.clear();
  const t = T();
  const first = save.learned || save.beaten > 0;
  show(el('div', { class: 'sheet home' },
    el('h1', {}, 'Maai'), el('p', { class: 'lead' }, t.lead),
    button(t.learn, () => beginLesson(0), first ? 'act' : 'act first'),
    button(t.duel, () => ladder(), first ? 'act first' : 'act'),
    button(t.options, () => options(home)),
    button(save.lang === 'pt' ? 'English' : 'Português', () => { save.lang = save.lang === 'pt' ? 'en' : 'pt'; store(); home(); }, 'act small')));
  layout();
}

function ladder(pick?: OpponentId): void {
  mode = 'menu'; paused = false; homeArt = false; brain = null; hush(); stage.clear();
  const t = T();
  const open = (i: number): boolean => i <= save.beaten;
  highlight = pick ?? LADDER[Math.min(save.beaten, LADDER.length - 1)]!.id;
  paint(highlight);
  const list = LADDER.map((o, i) => {
    const b = el('button', { class: 'opp' + (o.id === highlight ? ' sel' : ''), 'aria-disabled': !open(i), 'data-focus': o.id === highlight ? '' : false },
      i < save.beaten && el('i', {}, t.beaten), el('b', {}, t.opp[o.id].name), el('span', {}, open(i) ? t.opp[o.id].idea : t.locked));
    const look = (): void => { if (highlight === o.id) return; highlight = o.id; paint(o.id); list.forEach((x, k) => x.classList.toggle('sel', k === i)); };
    b.addEventListener('focus', look);
    b.addEventListener('click', () => { sound.wake(); if (open(i)) { sound.tick(); beginDuel(o.id); } else look(); });
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') look(); });
    return b;
  });
  show(el('div', { class: 'sheet' }, el('h2', {}, t.opponents), ...list, button(t.back, home, 'act small')));
  layout();
}

function options(back: () => void): void {
  const t = T();
  const row = (label: string, value: string, fn: () => void): HTMLElement =>
    el('button', { class: 'row', onclick: () => { sound.wake(); fn(); store(); apply(); options(back); } }, label, el('span', {}, value));
  let sure = false;
  const erase = el('button', { class: 'row' }, t.reset);
  erase.addEventListener('click', () => {
    if (!sure) { sure = true; erase.textContent = t.resetAsk; return; }
    save.beaten = 0; save.learned = false; store(); options(back);
  });
  show(el('div', { class: 'mid' }, el('div', { class: 'card' }, el('h2', {}, t.options),
    row(t.sound, save.sound ? t.on : t.off, () => { save.sound = !save.sound; }),
    row(t.tempo, save.calm ? t.tempoCalm : t.tempoFull, () => { save.calm = !save.calm; }),
    row(t.motion, save.reduced ? t.on : t.off, () => { save.reduced = !save.reduced; }),
    row(t.language, save.lang === 'pt' ? 'Português' : 'English', () => { save.lang = save.lang === 'pt' ? 'en' : 'pt'; }),
    (save.beaten > 0 || save.learned) && mode === 'menu' && erase,
    !controls.touch && el('dl', { 'aria-label': t.controlsTitle }, ...t.controls.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
    button(t.back, back, 'act small'))));
  layout();
}
function apply(): void { sound.set(save.sound); stage.reduced = save.reduced; }

function pause(): void {
  if (mode === 'menu' || paused || duel.phase === 'over') return;
  paused = true; controls.reset(); hush();
  const t = T();
  const card = (): void => {
    show(el('div', { class: 'mid' }, el('div', { class: 'card' }, el('h2', {}, t.paused),
      button(T().resume, resume, 'act first'), button(T().options, () => options(() => { paused = false; pause(); })), button(T().leave, () => (mode === 'lesson' ? home() : ladder(foe))))));
    layout();
  };
  card();
}
function resume(): void { paused = false; ui.replaceChildren(); controls.reset(); layout(); if (mode === 'lesson') lessonText(); }

// ---- Duel -----------------------------------------------------------------------

function beginDuel(id: OpponentId): void {
  const o = opponent(id);
  foe = id; mode = 'duel'; paused = false; paint(id); ui.replaceChildren(); stage.clear(); controls.reset();
  duel = newDuel({ pointsToWin: o.points, windup: [1, o.windup] });
  brain = new Brain(o.persona, 1, new Rng((Math.random() * 2 ** 32) >>> 0));
  brain.reset();
  bow = 0; slow = 0; losses = {};
  prev = [duel.f[0].x, duel.f[1].x];
  sound.weather(id === 'storm' ? 0.12 : id === 'mirror' ? 0.015 : 0.04);
  sound.drum(0.5); sound.drum(0.35, 0.5);
  tell(T().opp[id].name, T().opp[id].idea, 190);
  layout();
}

function finish(who: Side): void {
  const t = T(), i = LADDER.findIndex((o) => o.id === foe), won = who === 0;
  controls.reset(); hush();
  const firstEnd = won && i === LADDER.length - 1 && save.beaten < LADDER.length;
  if (won) { save.beaten = Math.max(save.beaten, i + 1); store(); }
  const common = (Object.entries(losses) as [HitReason, number][]).sort((a, b) => b[1] - a[1])[0]?.[0];
  const last = i === LADDER.length - 1;
  show(el('div', { class: 'mid side' }, el('div', { class: 'card' },
    el('h2', {}, firstEnd || (won && last) ? t.wonAll : won ? t.won : t.lost),
    el('p', {}, won && last ? t.wonAllText : `${t.record(duel.score[0], duel.score[1])}. ${won ? '' : `${common ? t.why[common] : ''} ${t.opp[foe].hint}`}`),
    won && !last ? button(t.next, () => ladder(LADDER[i + 1]!.id), 'act first') : button(t.again, () => beginDuel(foe), 'act first'),
    won && !last && button(t.again, () => beginDuel(foe)),
    button(t.opponents, () => ladder(foe)))));
  pauseBtn.hidden = true; pad.hidden = true; controls.enabled = false;
  if (won) sound.win(); else sound.lose();
}

// ---- Tutorial ---------------------------------------------------------------------

function beginLesson(i: number): void {
  lesson = i; mode = 'lesson'; paused = false; brain = null; done = 0; rest = 0; missed = false; mem = newMem(); bow = 1; slow = 0;
  paint('dojo'); ui.replaceChildren(); hush(); controls.reset(); sound.weather(0.02);
  if (i === 0) stage.clear();
  duel = startLesson(i); prev = [duel.f[0].x, duel.f[1].x];
  layout(); lessonText();
}
function lessonText(): void {
  const t = T(), l = t.lessons[lesson]!, goal = LESSONS[lesson]!.goal;
  const text = missed && l.miss ? l.miss : controls.touch ? l.touch ?? l.text : l.text;
  const dots = el('span', { class: 'dots', 'aria-hidden': 'true' });
  if (goal > 1) for (let k = 0; k < goal; k++) dots.append(el('i', { class: k < done ? 'on' : '' }));
  lessonBox.replaceChildren(el('h2', {}, l.title), el('p', {}, text),
    el('footer', {}, el('span', {}, t.lessonOf(lesson + 1, LESSONS.length)), dots, el('button', { onclick: () => nextLesson() }, t.skip)));
  stage.roof = lessonBox.getBoundingClientRect().bottom;
}
function nextLesson(): void {
  if (lesson + 1 < LESSONS.length) { beginLesson(lesson + 1); return; }
  save.learned = true; store();
  mode = 'menu'; homeArt = false; highlight = null;
  const t = T();
  show(el('div', { class: 'mid' }, el('div', { class: 'card' }, el('h2', {}, t.learned), el('p', {}, t.learnedText), button(t.duel, () => ladder(), 'act first'), button(t.back, home))));
  layout();
}

// ---- One tick -----------------------------------------------------------------------

function hear(d: Duel): void {
  const t = T();
  for (const e of d.events) {
    const pan = 'who' in e && e.who !== null ? (e.who === 0 ? -0.35 : 0.35) : 0;
    switch (e.k) {
      case 'step': sound.step(pan); break;
      case 'guard': sound.guard(pan); break;
      case 'cut': sound.windup(pan, e.guard === 'high' ? 0.75 : e.guard === 'low' ? 1.35 : 1); break;
      case 'parry': sound.parryTry(pan); break;
      case 'clean': sound.clean(); stage.mark('clean', d, e.who); slow = 9; slowBy = 0.3; break;
      case 'rough': sound.rough(); stage.mark('rough', d, e.who); slow = 4; slowBy = 0.4; break;
      case 'break': sound.rough(); sound.drum(0.4); stage.mark('rough', d, e.who); break;
      case 'mutual': sound.hit(); stage.mark('mutual', d, 0); slow = 34; slowBy = 0.16; if (mode === 'duel') tell(t.mutual); break;
      case 'hit':
        sound.hit(); stage.mark(e.who === 0 ? 'win' : 'lose', d, e.who); slow = 38; slowBy = 0.14;
        if (e.who === 1) losses[e.reason] = (losses[e.reason] ?? 0) + 1;
        if (mode === 'duel') { if (e.who === 0) tell(e.quick ? t.pointYouCounter : t.pointYou); else tell(t.pointOpp, t.why[e.reason], 150); }
        else if (e.who === 1) tell(t.pointOpp, t.why[e.reason], 90);
        break;
      case 'timeout': sound.drum(0.5); tell(e.who === 0 ? t.timeYou : e.who === 1 ? t.timeOpp : t.timeNone, '', 130); break;
      case 'fight': sound.drum(0.7); if (d.exchanges === 0) tell(t.fight, '', 40); break;
      case 'reset': brain?.reset(); stage.clear(); controls.reset(); break;
      case 'over': finish(e.who); break;
      default:
    }
  }
}

function tick(): void {
  clock++;
  const d = duel;
  prev = [d.f[0].x, d.f[1].x];
  if (d.phase === 'over') return;
  if (mode === 'duel' && bow < 1) { bow = Math.min(1, bow + 1 / 110); controls.reset(); return; }
  const f = d.f[0];
  const mine = controls.read(f.act === 'guard' ? f.to : f.guard);
  if (d.phase !== 'fight') { mine.cut = false; mine.parry = false; }
  if (mode === 'duel') { step(d, mine, brain!.think(d)); }
  else {
    const l = LESSONS[lesson]!;
    step(d, mine, l.partner(d, mem));
    if (rest === 0) {
      const r = l.check(d, mem);
      if (r > 0) {
        done += r; missed = false; lessonText();
        if (done >= l.goal) { rest = d.phase === 'point' ? 95 : 65; tell(T().good, '', 70); sound.drum(0.35); }
      } else if (r < 0 && !missed) { missed = true; lessonText(); }
    } else if (--rest === 0) { nextLesson(); return; }
    // Practice starts again without the long ceremony.
    if (rest === 0 && d.phase === 'point' && d.t > 85) {
      hear(d);
      duel = startLesson(lesson); mem = newMem();
      prev = [duel.f[0].x, duel.f[1].x]; stage.clear(); controls.reset();
      return;
    }
  }
  // A swing is heard when the blade moves, not when the cut starts.
  for (const s of [0, 1] as const) { const q = d.f[s]; if (q.act === 'cut' && q.t === q.dur - 6) sound.swing(s === 0 ? -0.3 : 0.3); }
  hear(d);
}

const view = (): View => {
  const t = T();
  return {
    scene, looks: [LOOKS.player, mode === 'duel' ? LOOKS[foe] : LOOKS.dummy], names: [t.you, mode === 'duel' ? t.opp[foe].name : t.partner],
    guards: t.guards, points: duel.cfg.pointsToWin, practice: mode === 'lesson', cue: mode === 'lesson' && !!LESSONS[lesson]!.cue, bow,
  };
};

/** The picture behind the menus. */
function drawMenu(): void {
  const { innerWidth: w, innerHeight: h } = window, tall = h > w, t = THEMES[scene];
  stage.inset = 0;
  stage.low = tall && !homeArt && highlight !== null;
  stage.backdrop(scene, clock);
  const c = stage.canvas.getContext('2d')!, g = stage.ground;
  const who = highlight;
  const m = Math.min(g * 0.3, tall ? w * 0.42 : w * 0.19);
  const fake = newDuel().f;
  if (homeArt) {
    fake[1].guard = 'low';
    if (tall) { drawFigure(c, poseAt(fake[0], 0, clock), w * 0.3, g + 2, m * 0.82, 1, LOOKS.player, t, 1, 2); drawFigure(c, poseAt(fake[1], 0, clock + 40), w * 0.76, g + 2, m * 0.82, -1, LOOKS.dummy, { ...t, sash: t.ink }, 2, 2); }
    else { drawFigure(c, poseAt(fake[0], 0, clock), w * 0.5, g + 2, m, 1, LOOKS.player, t, 1, 2); drawFigure(c, poseAt(fake[1], 0, clock + 40), w * 0.76, g + 2, m, -1, LOOKS.dummy, { ...t, sash: t.ink }, 2, 2); }
    // The name of the game, written one time when the page opens.
    const up = save.reduced ? 1 : clamp(menuT / 70), s = tall ? Math.min(w * 0.27, h * 0.15) : Math.min(h * 0.21, w * 0.12);
    const x = tall ? w - s * 0.72 : w * 0.915, y = tall ? s * 0.8 : h * 0.07 + s * 0.5;
    glyph(c, 'ma', x, y, s, t.ink, { upTo: clamp(up * 2), weight: 0.095 });
    if (up > 0.5) glyph(c, 'ai', x, y + s * 1.08, s, t.ink, { upTo: clamp(up * 2 - 1), weight: 0.105 });
  } else if (who) {
    // Lighter paper under the list keeps the text easy to read.
    const wash = tall ? c.createLinearGradient(0, 0, 0, h * 0.78) : c.createLinearGradient(0, 0, w * 0.62, 0);
    wash.addColorStop(0, css(t.paper, 0.86)); wash.addColorStop(0.6, css(t.paper, 0.66)); wash.addColorStop(1, css(t.paper, 0));
    c.fillStyle = wash; c.fillRect(0, 0, w, tall ? h * 0.78 : g - 6);
    fake[0].guard = who === 'ferryman' ? 'two' : who === 'woodcutter' ? 'high' : who === 'heron' ? 'low' : 'middle';
    if (!tall) drawFigure(c, poseAt(fake[0], 0, clock), w * 0.7, g + 2, Math.min(g * 0.37, w * 0.24), -1, LOOKS[who], { ...t, sash: t.ink }, 2, 2);
    else drawFigure(c, poseAt(fake[0], 0, clock), w * 0.66, g + 2, h * 0.105, -1, LOOKS[who], { ...t, sash: t.ink }, 2, 2);
  }
}

let last = performance.now(), acc = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  if (import.meta.env.DEV && 'freeze' in window) return;
  const dt = Math.min(6, ((now - last) / 1000) * 60);
  last = now;
  advance(dt);
}
/** Move the game by `dt` ticks of real time and draw it. */
function advance(dt: number, visible = true): void {
  if (mode === 'menu') { clock += dt; menuT += dt; drawMenu(); return; }
  stage.low = false;
  if (!paused) {
    let k = save.calm ? 0.78 : 1;
    if (slow > 0) { slow -= dt; if (!save.reduced) k *= slowBy; }
    acc += dt * k;
    while (acc >= 1) { acc -= 1; tick(); if ((mode as Mode) === 'menu') { acc = 0; return; } }
    if (sayT > 0 && (sayT -= dt) <= 0) hush();
  }
  if (visible) stage.draw(duel, prev, paused ? 0 : acc, clock + acc, paused ? 0 : dt, view());
}

pauseBtn.addEventListener('click', pause);
controls.onTouch = () => { layout(); if (mode === 'lesson') lessonText(); };
if (matchMedia('(pointer: coarse)').matches) controls.touch = true;
addEventListener('pointerdown', () => sound.wake());
addEventListener('keydown', (e) => {
  sound.wake();
  if (e.code === 'Escape') { if (paused) resume(); else if (mode !== 'menu') pause(); }
  // Arrows move through the menus.
  if ((mode === 'menu' || paused || duel.phase === 'over') && (e.code === 'ArrowDown' || e.code === 'ArrowUp')) {
    const all = [...ui.querySelectorAll<HTMLElement>('button')], i = all.indexOf(document.activeElement as HTMLElement);
    all[(i + (e.code === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
    e.preventDefault();
  }
});
addEventListener('resize', () => { stage.resize(); layout(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); sound.pause(document.hidden); });

apply();
stage.resize();
home();
requestAnimationFrame(frame);

// Only in development: lets a script read the duel, to test the page with real key events.
if (import.meta.env.DEV) Object.assign(window, { maai: { get duel() { return duel; }, get mode() { return mode; }, get lesson() { return lesson; }, get done() { return done; }, advance, beginLesson, beginDuel, ladder, home, save } });
