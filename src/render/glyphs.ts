import { brush, type Ctx, type P, type Rgb } from './ink.ts';

/** Brush strokes in a box of 100 by 100. The game carries no font, so it draws its own signs. */
const G = {
  high: [[[50, 10], [51, 48], [50, 82]], [[52, 45], [78, 42]], [[8, 86], [50, 83], [93, 85]]],
  middle: [[[20, 30], [22, 48], [25, 66]], [[20, 31], [50, 28], [80, 29], [77, 48], [74, 63]], [[25, 62], [74, 60]], [[50, 6], [51, 50], [50, 97]]],
  low: [[[8, 17], [50, 14], [93, 16]], [[50, 16], [51, 54], [50, 94]], [[55, 38], [66, 45], [76, 56]]],
  two: [[[24, 28], [50, 25], [77, 27]], [[7, 80], [50, 76], [94, 79]]],
  ma: [
    [[12, 10], [13, 50], [12, 96]], [[13, 12], [43, 11], [42, 40]], [[14, 26], [41, 25]], [[14, 41], [42, 40]],
    [[58, 12], [59, 41]], [[59, 12], [88, 11], [88, 55], [87, 92], [78, 87]], [[60, 26], [86, 25]], [[60, 41], [86, 40]],
    [[35, 55], [36, 86]], [[36, 55], [65, 54], [64, 86]], [[37, 70], [63, 69]], [[37, 85], [63, 84]],
  ],
  ai: [[[50, 5], [36, 26], [6, 48]], [[51, 7], [68, 28], [95, 47]], [[33, 46], [67, 45]], [[27, 62], [29, 78], [31, 95]], [[27, 63], [74, 61], [71, 92]], [[31, 90], [71, 89]]],
} as const;

export type Glyph = keyof typeof G;

export function glyph(ctx: Ctx, id: Glyph, x: number, y: number, size: number, color: Rgb, o: { alpha?: number; weight?: number; upTo?: number } = {}): void {
  const { alpha = 1, weight = 0.1, upTo = 1 } = o;
  const strokes = G[id] as unknown as P[][];
  strokes.forEach((s, i) => {
    const part = upTo * strokes.length - i;
    if (part <= 0) return;
    brush(ctx, s.map(([a, b]): P => [x + ((a - 50) / 100) * size, y + ((b - 50) / 100) * size]), size * weight, color, { alpha, seed: i + 3, dry: 0.3, upTo: Math.min(1, part), taper: 0.2 });
  });
}
