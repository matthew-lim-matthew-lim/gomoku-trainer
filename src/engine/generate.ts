/** Makes new practice positions: the engine plays itself, and positions that teach a skill are kept. */
import { Player, emptyBoard, other, winningLine } from './board';
import { Level, chooseMove } from './analysis';
import { Theme, classify } from './puzzles';

export interface Raw { t: Theme; p: Player; n: number; s: number[]; b: number[]; w: number[] }

/** Plays one game and returns at most one position for each wanted theme. `done` can stop it early. */
export function mineGame(want: readonly Theme[], rnd: () => number = Math.random, done = () => false): Raw[] {
  const b = emptyBoard(), left = new Set(want), out: Raw[] = [];
  const levels: [Level, Level] = rnd() < 0.5 ? [2, 2] : rnd() < 0.5 ? [3, 2] : [2, 3];
  let p: Player = 1;
  for (let n = 0; n < 46 && left.size && !done(); n++) {
    if (n >= 6) for (const f of classify(b, p, left)) {
      left.delete(f.theme);
      const of = (q: Player) => [...b.keys()].filter((i) => b[i] === q);
      out.push({ t: f.theme, p, n: f.length, s: f.solutions, b: of(1), w: of(2) });
    }
    const m = chooseMove(b, p, levels[p - 1], rnd);
    b[m] = p;
    if (winningLine(b, m)) break;
    p = other(p);
  }
  return out;
}
