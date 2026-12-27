import type { Guard, Input } from './engine/rules.ts';

export type Action = 'back' | 'fwd' | 'up' | 'down' | 'cut' | 'parry' | 'two' | 'high' | 'middle' | 'low';

const KEYS: Record<string, Action> = {
  ArrowLeft: 'back', KeyA: 'back', ArrowRight: 'fwd', KeyD: 'fwd', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyJ: 'cut', KeyZ: 'cut', Space: 'cut', KeyK: 'parry', KeyX: 'parry', KeyL: 'two', KeyC: 'two',
  Digit1: 'high', Digit2: 'middle', Digit3: 'low', Digit4: 'two',
};
const LINE: Guard[] = ['low', 'middle', 'high'];

/** Collects keys and touches, and gives one input for each tick. */
export class Controls {
  private held = new Map<string, Action>();
  private pressed: Action[] = [];
  private want: Guard | null = null;
  private wantT = 0;
  enabled = false;
  touch = false;
  onTouch: () => void = () => {};

  constructor(pad: HTMLElement) {
    addEventListener('keydown', (e) => {
      const a = KEYS[e.code];
      if (!a || !this.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) this.down(e.code, a);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && !this.touch) { this.touch = true; this.onTouch(); }
    }, true);
    for (const b of pad.querySelectorAll<HTMLElement>('[data-a]')) {
      const id = (e: PointerEvent): string => `p${e.pointerId}`;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.classList.add('on');
        if (this.enabled) this.down(id(e), b.dataset.a as Action);
      });
      const up = (e: PointerEvent): void => { this.held.delete(id(e)); b.classList.remove('on'); };
      for (const n of ['pointerup', 'pointercancel', 'pointerleave'] as const) b.addEventListener(n, up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  private down(id: string, a: Action): void { this.held.set(id, a); this.pressed.push(a); }
  reset(): void { this.pressed = []; this.want = null; this.held.clear(); }

  /** `now` is the guard the player holds or is moving to. */
  read(now: Guard): Input {
    const held = [...this.held.values()];
    const p = this.pressed;
    this.pressed = [];
    if (this.wantT > 0 && --this.wantT === 0) this.want = null;
    const has = (a: Action): boolean => p.includes(a);
    const base = this.want ?? now;
    let guard: Guard | undefined;
    if (has('high')) guard = 'high';
    if (has('middle')) guard = 'middle';
    if (has('low')) guard = 'low';
    if (has('up') || has('down')) {
      const i = base === 'two' ? 1 : LINE.indexOf(base);
      guard = LINE[Math.max(0, Math.min(2, i + (has('up') ? 1 : -1)))];
    }
    if (has('two')) guard = base === 'two' ? 'middle' : 'two';
    if (guard) { this.want = guard; this.wantT = 18; }
    // The newest direction wins. A press that ended before this tick still counts as one step.
    const way = (a: Action | undefined): -1 | 0 | 1 => (a === 'fwd' ? 1 : a === 'back' ? -1 : 0);
    const step = (a: Action): boolean => a === 'fwd' || a === 'back';
    return { move: way(held.findLast(step)), tap: way(p.findLast(step)), guard, cut: has('cut'), parry: has('parry') };
  }
}
