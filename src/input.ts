import type { Guard, Input } from './engine/rules.ts';

export type Action = 'back' | 'fwd' | 'up' | 'down' | 'cut' | 'parry' | 'two' | 'high' | 'middle' | 'low';

const SOLO: Record<string, Action> = {
  ArrowLeft: 'back', KeyA: 'back', ArrowRight: 'fwd', KeyD: 'fwd', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyJ: 'cut', KeyZ: 'cut', Space: 'cut', KeyK: 'parry', KeyX: 'parry', KeyL: 'two', KeyC: 'two',
  Digit1: 'high', Digit2: 'middle', Digit3: 'low', Digit4: 'two',
};
/** Two people, one keyboard. The person on the right looks to the left, so the arrows change meaning. */
const PAIR: [Record<string, Action>, Record<string, Action>] = [
  { KeyA: 'back', KeyD: 'fwd', KeyW: 'up', KeyS: 'down', KeyF: 'cut', KeyG: 'parry', KeyT: 'two' },
  { ArrowRight: 'back', ArrowLeft: 'fwd', ArrowUp: 'up', ArrowDown: 'down', KeyK: 'cut', KeyL: 'parry', KeyO: 'two', Numpad1: 'cut', Numpad2: 'parry', Numpad3: 'two' },
];
const LINE: Guard[] = ['low', 'middle', 'high'];

/** The keys and touches of one person. */
export class Hand {
  private held = new Map<string, Action>();
  private pressed: Action[] = [];

  down(id: string, a: Action): void { this.held.delete(id); this.held.set(id, a); this.pressed.push(a); }
  /** A key that goes down while the duel stands still. It counts only if it is still down later. */
  hold(id: string, a: Action): void { this.held.delete(id); this.held.set(id, a); }
  up(id: string): void { this.held.delete(id); }
  release(): void { this.held.clear(); }
  /** Forget everything. With `keep`, a key that is still down keeps its meaning. */
  reset(keep = false): void { this.pressed = []; if (!keep) this.held.clear(); }

  /** One input for one tick. `now` is the guard the player asked for last. */
  read(now: Guard): Input {
    const p = this.pressed;
    this.pressed = [];
    const has = (a: Action): boolean => p.includes(a);
    let guard: Guard | undefined;
    if (has('high')) guard = 'high';
    if (has('middle')) guard = 'middle';
    if (has('low')) guard = 'low';
    if (has('up') || has('down')) {
      const i = now === 'two' ? 1 : LINE.indexOf(now);
      guard = LINE[Math.max(0, Math.min(2, i + (has('up') ? 1 : -1)))];
    }
    if (has('two')) guard = now === 'two' ? 'middle' : 'two';
    // The newest direction wins. A press that ended before this tick still counts as one step.
    const way = (a: Action | undefined): -1 | 0 | 1 => (a === 'fwd' ? 1 : a === 'back' ? -1 : 0);
    const step = (a: Action): boolean => a === 'fwd' || a === 'back';
    return { move: way([...this.held.values()].findLast(step)), tap: way(p.findLast(step)), guard, cut: has('cut'), parry: has('parry') };
  }
}

/** Sends keys and touches to the right hand. */
export class Controls {
  readonly hands: [Hand, Hand] = [new Hand(), new Hand()];
  /** Two people share the keyboard. */
  pair = false;
  enabled = false;
  touch = false;
  onTouch: () => void = () => {};

  constructor(pad: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const maps = this.pair ? PAIR : [SOLO];
      maps.forEach((m, i) => {
        const a = m[e.code];
        if (!a) return;
        if (!this.enabled) { this.hands[i]!.hold(e.code, a); return; }
        e.preventDefault();
        if (!e.repeat) this.hands[i]!.down(e.code, a);
      });
    });
    addEventListener('keyup', (e) => { for (const h of this.hands) h.up(e.code); });
    addEventListener('blur', () => { for (const h of this.hands) h.release(); });
    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && !this.touch) { this.touch = true; this.onTouch(); }
    }, true);
    for (const b of pad.querySelectorAll<HTMLElement>('[data-a]')) {
      const id = (e: PointerEvent): string => `p${e.pointerId}`;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.classList.add('on');
        if (this.enabled) this.hands[0].down(id(e), b.dataset.a as Action);
      });
      const up = (e: PointerEvent): void => { this.hands[0].up(id(e)); b.classList.remove('on'); };
      for (const n of ['pointerup', 'pointercancel', 'pointerleave'] as const) b.addEventListener(n, up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  reset(keep = false): void { for (const h of this.hands) h.reset(keep); }
}
