import './style.css';
import { Brain } from './ai/brain.ts';
import { LADDER, opponent, type OpponentId } from './ai/personas.ts';
import { Sound } from './audio.ts';
import { dailyOf, dailyResult, dayKey, type Daily, type DailySave } from './daily.ts';
import { TICKS, newDuel, nextGuard, step, type Duel, type HitReason, type Side } from './engine/rules.ts';
import { Rng } from './engine/rng.ts';
import { TEXT, type Lang } from './i18n.ts';
import { Controls } from './input.ts';
import { drawFigure, poseAt } from './render/figure.ts';
import { glyph } from './render/glyphs.ts';
import { clamp, css, type Rgb } from './render/ink.ts';
import { LOOKS, THEMES, type SceneId } from './render/scene.ts';
import { Stage, type View } from './render/stage.ts';
import { Recorder, explain, spans, type Frame, type Span, type Verdict } from './replay.ts';
import { LESSONS, newMem, startLesson, type Mem } from './tutorial.ts';

interface Save { lang: Lang; sound: boolean; reduced: boolean; calm: boolean; beaten: number; learned: boolean; daily: DailySave | null }
const KEY = 'maai';
const save: Save = {
  lang: navigator.language.toLowerCase().startsWith('pt') ? 'pt' : 'en',
  sound: true, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, calm: false, beaten: 0, learned: false, daily: null,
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
/** Who the player meets. */
type Kind = 'ladder' | 'daily' | 'versus';
let kind: Kind = 'ladder';
let today: Daily = dailyOf(dayKey(new Date()));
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
const rec = new Recorder();
/** The replay on the screen. */
let film: { frames: Frame[]; v: Verdict; lanes: Span[]; pos: number; seen: number; back: () => void } | null = null;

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
function tell(text: string, small = '', ticks = 110, again = false): void {
  say.replaceChildren(el('span', {}, text), ...(small ? [el('small', {}, el('span', {}, small))] : []),
    ...(again ? [el('button', { onclick: () => replayNow() }, controls.touch ? T().replay : `${T().replay} (R)`)] : []));
  say.classList.add('show');
  sayT = ticks;
}
/** Between two exchanges, the player can stop and look back. */
function replayNow(): void { if (mode === 'duel' && !paused && !film && (duel.phase === 'point' || duel.phase === 'ready')) watch(() => {}); }
const hush = (): void => { say.classList.remove('show'); sayT = 0; };

function layout(): void {
  const play = mode !== 'menu' && !paused && !film && duel.phase !== 'over';
  controls.pair = mode === 'duel' && kind === 'versus';
  controls.enabled = play;
  pauseBtn.hidden = !play;
  pauseBtn.textContent = T().pause;
  pad.hidden = !(play && controls.touch);
  lessonBox.hidden = !film && (mode !== 'lesson' || paused);
  lessonBox.classList.toggle('film', film !== null);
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
  mode = 'menu'; paused = false; film = null; homeArt = true; highlight = null; brain = null;
  paint('dojo'); hush(); sound.weather(0.02); stage.clear();
  const t = T();
  const first = save.learned || save.beaten > 0;
  show(el('div', { class: 'sheet home' },
    el('h1', {}, 'Maai'), el('p', { class: 'lead' }, t.lead),
    button(t.learn, () => beginLesson(0), first ? 'act' : 'act first'),
    button(t.duel, () => ladder(), first ? 'act first' : 'act'),
    button(t.daily, () => dailyCard()),
    !controls.touch && button(t.versus, () => versusCard()),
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

/** A menu card on the paper of a scene. */
function card(id: SceneId, ...kids: Child[]): void {
  mode = 'menu'; paused = false; homeArt = false; highlight = null; brain = null; hush(); stage.clear(); paint(id);
  show(el('div', { class: 'mid' }, el('div', { class: 'card' }, ...kids)));
  layout();
}
function dailyCard(): void {
  today = dailyOf(dayKey(new Date()));
  const t = T(), s = save.daily, o = t.opp[today.foe];
  const date = new Date(`${today.key}T12:00:00`).toLocaleDateString(save.lang === 'pt' ? 'pt-BR' : 'en', { day: 'numeric', month: 'long' });
  card(today.foe, el('h2', {}, `${t.daily}, ${date}`),
    el('p', {}, `${o.name}. ${t.twist[today.twist]}`),
    el('p', {}, s?.day === today.key ? t.dailyDone(s.won, s.you, s.foe) : t.dailyText, s && s.streak > 0 ? ` ${t.streak(s.streak)}.` : ''),
    button(t.start, () => begin('daily', today.foe), 'act first'), button(t.back, home));
}
function versusCard(): void {
  const t = T();
  card('mirror', el('h2', {}, t.versus), el('p', {}, t.versusText),
    el('table', {}, el('tr', {}, el('th', {}, ''), el('th', { scope: 'col' }, t.players[0]), el('th', { scope: 'col' }, t.players[1])),
      ...t.pairKeys.map(([a, b, what]) => el('tr', {}, el('th', { scope: 'row' }, what), el('td', {}, a), el('td', {}, b)))),
    button(t.start, () => begin('versus', 'mirror'), 'act first'), button(t.back, home));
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
  if (mode === 'menu' || paused || film || duel.phase === 'over') return;
  paused = true; controls.reset(true); hush();
  const t = T();
  const card = (): void => {
    show(el('div', { class: 'mid' }, el('div', { class: 'card' }, el('h2', {}, t.paused),
      button(T().resume, resume, 'act first'), button(T().options, () => options(() => { paused = false; pause(); })), button(T().leave, () => leave()))));
    layout();
  };
  card();
}
const leave = (): void => { if (mode === 'lesson' || kind === 'versus') home(); else if (kind === 'daily') dailyCard(); else ladder(foe); };
function resume(): void { paused = false; ui.replaceChildren(); controls.reset(true); layout(); if (mode === 'lesson') lessonText(); }

// ---- Duel -----------------------------------------------------------------------

const beginDuel = (id: OpponentId): void => begin('ladder', id);
function begin(k: Kind, id: OpponentId): void {
  const o = opponent(id), t = T();
  kind = k; foe = id; mode = 'duel'; paused = false; film = null; paint(id); ui.replaceChildren(); stage.clear(); controls.reset(); rec.clear();
  duel = newDuel(k === 'versus' ? { pointsToWin: 3 } : k === 'daily' ? { pointsToWin: today.points, windup: today.windup } : { pointsToWin: o.points, windup: [1, o.windup] });
  brain = k === 'versus' ? null : new Brain(o.persona, 1, new Rng(k === 'daily' ? today.seed : (Math.random() * 2 ** 32) >>> 0));
  brain?.reset();
  bow = 0; slow = 0; losses = {};
  prev = [duel.f[0].x, duel.f[1].x];
  sound.weather(id === 'storm' ? 0.12 : id === 'mirror' ? 0.015 : 0.04);
  sound.drum(0.5); sound.drum(0.35, 0.5);
  if (k === 'versus') tell(t.versus, t.versusText, 150); else tell(t.opp[id].name, k === 'daily' ? t.twist[today.twist] : t.opp[id].idea, 190);
  layout();
}

function finish(who: Side): void {
  controls.reset(); hush();
  if (kind === 'daily') { save.daily = dailyResult(save.daily, today.key, duel.score[0], duel.score[1]); store(); }
  if (kind === 'ladder') ladderResult(who);
  else simpleResult(who);
  layout();
  if (who === 0 || kind === 'versus') sound.win(); else sound.lose();
}
/** The last exchange can be seen again from the result. */
const replayButton = (back: () => void): Child => explain(rec.frames) !== null && button(T().replayLast, () => watch(back));
function simpleResult(who: Side): void {
  const t = T(), s = save.daily, two = kind === 'versus', score: [number, number] = [duel.score[0], duel.score[1]];
  show(el('div', { class: 'mid side' }, el('div', { class: 'card' },
    el('h2', {}, two ? t.wonBy(t.players[who]) : who === 0 ? t.won : t.lost),
    el('p', {}, `${t.record(...score)}. ${two ? '' : s && s.streak > 0 ? `${t.streak(s.streak)}.` : t.opp[foe].hint}`),
    button(t.again, () => begin(kind, foe), 'act first'), replayButton(() => { ui.replaceChildren(); simpleResult(who); }), button(t.back, leave))));
}
function ladderResult(who: Side): void {
  const t = T(), i = LADDER.findIndex((o) => o.id === foe), won = who === 0;
  const firstEnd = won && i === LADDER.length - 1 && save.beaten < LADDER.length;
  if (won) { save.beaten = Math.max(save.beaten, i + 1); store(); }
  const common = (Object.entries(losses) as [HitReason, number][]).sort((a, b) => b[1] - a[1])[0]?.[0];
  const last = i === LADDER.length - 1;
  show(el('div', { class: 'mid side' }, el('div', { class: 'card' },
    el('h2', {}, firstEnd || (won && last) ? t.wonAll : won ? t.won : t.lost),
    el('p', {}, won && last ? t.wonAllText : `${t.record(duel.score[0], duel.score[1])}. ${won ? '' : `${common ? t.why[common] : ''} ${t.opp[foe].hint}`}`),
    won && !last ? button(t.next, () => ladder(LADDER[i + 1]!.id), 'act first') : button(t.again, () => beginDuel(foe), 'act first'),
    won && !last && button(t.again, () => beginDuel(foe)),
    replayButton(() => ladderResult(who)),
    button(t.opponents, () => ladder(foe)))));
}

// ---- Replay -----------------------------------------------------------------------

/** Show the last exchange again, slowly, with the reasons beside it. */
function watch(back: () => void): void {
  const frames = rec.frames, v = explain(frames);
  if (!v || film) return;
  film = { frames, v, lanes: spans(frames, v.from, v.hit - 1), pos: v.from, seen: v.from, back };
  hush(); ui.replaceChildren(); stage.clear();
  const t = T(), names = duelNames(), n = (x: number): string => x.toFixed(2).replace('.', save.lang === 'pt' ? ',' : '.');
  const title = kind === 'versus' ? t.whyOf(names[v.winner]) : v.winner === 0 ? t.whyWon : t.whyLost;
  const [w, l] = v.winner === 0 ? v.guards : [v.guards[1], v.guards[0]];
  const facts = [t.factDist(n(v.dist), n(v.blade)), t.factGuard(t.guards[w], t.guards[l], v.match),
    v.drawn && v.reason === 'parryEarly' ? t.factFeint : t.factTime[v.reason](n(v.off / TICKS))];
  lessonBox.replaceChildren(el('h2', {}, title), el('dl', {}, ...facts.flatMap((f, i) => [el('dt', {}, t.facts[i]!), el('dd', {}, f)])),
    el('footer', {}, el('button', { onclick: () => { if (film) { film.pos = film.seen = film.v.from; stage.clear(); } } }, t.replay), el('button', { onclick: endFilm }, t.resume)));
  layout();
  // A raised sword needs room above the head.
  stage.roof = lessonBox.getBoundingClientRect().bottom + (innerHeight < 460 ? 0 : innerHeight * 0.05);
}
function endFilm(): void {
  if (!film) return;
  const { back } = film;
  film = null; stage.clear(); controls.reset(true); back(); layout();
}
/** Move the replay by `dt` ticks of real time. It runs at a fifth of the speed, and faster far from the end. */
function playFilm(dt: number, visible: boolean): void {
  const m = film!, end = Math.min(m.frames.length - 1, m.v.hit + 24);
  m.pos = Math.min(end, m.pos + dt * (m.pos > m.v.hit + 2 ? 0.4 : m.v.hit - m.pos > 40 ? 0.45 : 0.2));
  const i = Math.floor(m.pos), now = m.frames[i]!, was = m.frames[Math.max(0, i - 1)]!;
  const d: Duel = { ...duel, f: now.f, phase: 'fight', events: [] };
  while (m.seen < i) {
    const x = m.frames[++m.seen]!, at: Duel = { ...duel, f: x.f };
    for (const e of x.events) {
      if (e.k === 'hit') { stage.mark(e.who === 0 ? 'win' : 'lose', at, e.who); sound.hit(); }
      else if (e.k === 'clean' || e.k === 'rough' || e.k === 'drawn') { stage.mark(e.k, at, e.who); if (e.k !== 'drawn') sound[e.k](); }
    }
  }
  if (!visible) return;
  // The picture at `pos` lies between two recorded ticks.
  stage.draw(d, [was.f[0].x, was.f[1].x], m.pos >= end ? 0 : m.pos - i, clock, dt * 0.4, { ...view(), practice: true });
  stage.timeline(m.lanes, m.v.from, m.v.hit, m.pos, view(), T().span);
}

// ---- Tutorial ---------------------------------------------------------------------

function beginLesson(i: number): void {
  lesson = i; mode = 'lesson'; paused = false; brain = null; done = 0; rest = 0; missed = false; mem = newMem(); bow = 1; slow = 0; film = null;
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
  const t = T(), two = mode === 'duel' && kind === 'versus';
  for (const e of d.events) {
    const pan = 'who' in e && e.who !== null ? (e.who === 0 ? -0.35 : 0.35) : 0;
    switch (e.k) {
      case 'step': sound.step(pan); break;
      case 'guard': sound.guard(pan); break;
      case 'cut': sound.windup(pan, e.guard === 'high' ? 0.75 : e.guard === 'low' ? 1.35 : 1); break;
      case 'parry': sound.parryTry(pan); break;
      case 'clean': sound.clean(); stage.mark('clean', d, e.who); slow = 9; slowBy = 0.3; break;
      case 'drawn':
        sound.drawn(pan); stage.mark('drawn', d, e.who);
        if (two) break;
        tell(e.who === 0 ? t.drew : t.wasDrawn, '', 45); break;
      case 'rough': sound.rough(); stage.mark('rough', d, e.who); slow = 4; slowBy = 0.4; break;
      case 'break': sound.rough(); sound.drum(0.4); stage.mark('rough', d, e.who); break;
      case 'mutual': sound.hit(); stage.mark('mutual', d, 0); slow = 34; slowBy = 0.16; if (mode === 'duel') tell(t.mutual); break;
      case 'hit':
        sound.hit(); stage.mark(e.who === 0 ? 'win' : 'lose', d, e.who); slow = 38; slowBy = 0.14;
        if (e.who === 1) losses[e.reason] = (losses[e.reason] ?? 0) + 1;
        if (two) tell(t.pointTo(t.players[e.who]), '', 150, true);
        else if (mode === 'duel') { if (e.who === 0) tell(e.quick && !explain(rec.frames)?.drawn ? t.pointYouCounter : t.pointYou, '', 150, true); else tell(t.pointOpp, t.why[e.reason], 150, true); }
        else if (e.who === 1) tell(t.pointOpp, t.why[e.reason], 90);
        break;
      case 'timeout': sound.drum(0.5); tell(two && e.who !== null ? t.timeTo(t.players[e.who]) : e.who === 0 ? t.timeYou : e.who === 1 ? t.timeOpp : t.timeNone, '', 130); break;
      case 'fight': sound.drum(0.7); if (d.exchanges === 0) tell(t.fight, '', 40); break;
      case 'reset': brain?.reset(); stage.clear(); controls.reset(true); break;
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
  if (mode === 'duel' && bow < 1) { bow = Math.min(1, bow + 1 / 110); controls.reset(true); return; }
  const mine = controls.hands[0].read(nextGuard(d.f[0]));
  if (mode === 'duel') { step(d, mine, brain ? brain.think(d) : controls.hands[1].read(nextGuard(d.f[1]))); rec.add(d); }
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

const duelNames = (): [string, string] => { const t = T(); return kind === 'versus' ? t.players : [t.you, t.opp[foe].name]; };
const view = (): View => {
  const t = T();
  return {
    scene, looks: [LOOKS.player, mode === 'duel' && kind !== 'versus' ? LOOKS[foe] : LOOKS.dummy], names: mode === 'duel' ? duelNames() : [t.you, t.partner],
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
  if ('freeze' in window && 'maai' in window) return;
  const dt = Math.min(6, ((now - last) / 1000) * 60);
  last = now;
  advance(dt);
}
/** Move the game by `dt` ticks of real time and draw it. */
function advance(dt: number, visible = true): void {
  if (mode === 'menu') { clock += dt; menuT += dt; drawMenu(); return; }
  stage.low = false;
  if (film) { clock += dt; playFilm(dt, visible); return; }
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
  if (e.code === 'KeyR' && !e.repeat) replayNow();
  if (film && !e.repeat && (e.code === 'Escape' || (e.code === 'Enter' && document.activeElement === document.body))) { endFilm(); return; }
  if (e.code === 'Escape') { if (paused) resume(); else if (mode !== 'menu') pause(); }
  // Arrows move through the menus.
  if ((mode === 'menu' || paused || duel.phase === 'over') && (e.code === 'ArrowDown' || e.code === 'ArrowUp')) {
    const all = [...ui.querySelectorAll<HTMLElement>('button')], i = all.indexOf(document.activeElement as HTMLElement);
    all[(i + (e.code === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
    e.preventDefault();
  }
});
addEventListener('resize', () => { stage.resize(); layout(); advance(0); });
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); sound.pause(document.hidden); });

apply();
stage.resize();
home();
requestAnimationFrame(frame);

// For tests only: `#test` lets a script read the duel, so that it can play the finished page with real key events.
if (import.meta.env.DEV || location.hash === '#test') Object.assign(window, { maai: { get duel() { return duel; }, get mode() { return mode; }, get lesson() { return lesson; }, get done() { return done; }, get film() { return film; }, get kind() { return kind; }, get paused() { return paused; }, advance, beginLesson, begin, beginDuel, ladder, home, save } });
