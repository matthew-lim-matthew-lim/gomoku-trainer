/**
 * Plays the engine against itself and keeps positions that teach one theme.
 * Usage: npm run puzzles -- <seed> <seconds> <outfile> [theme,theme]
 * Run several seeds, then merge with scripts/merge-puzzles.ts.
 */
import { writeFileSync } from 'node:fs';
import { Player, emptyBoard, other, winningLine } from '../src/engine/board';
import { Level, chooseMove } from '../src/engine/analysis';
import { Theme, classify } from '../src/engine/puzzles';

const args = process.argv.slice(2).filter((a) => a !== '--');
const [seed, seconds, out] = [Number(args[0] ?? 1), Number(args[1] ?? 50), args[2] ?? '/tmp/puzzles.json'];
let s = seed * 7919;
const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };

const TARGET: Record<Theme, number> = { five: 14, block: 14, openfour: 14, hold: 16, fork: 18, vcf: 18, vct: 16, defend: 14, counter: 12, scan3: 10, scan4: 10 };
const only = args[3]?.split(',') as Theme[] | undefined;
if (only) for (const t of Object.keys(TARGET) as Theme[]) if (!only.includes(t)) TARGET[t] = 0;
const got: Record<string, object[]> = {};
const end = Date.now() + seconds * 1000;

while (Date.now() < end) {
  const b = emptyBoard();
  let p: Player = 1;
  const levels: [Level, Level] = rnd() < 0.5 ? [2, 2] : rnd() < 0.5 ? [3, 2] : [2, 3];
  const used = new Set<Theme>();
  for (let n = 0; n < 46 && Date.now() < end; n++) {
    if (n >= 6) {
      const want = new Set((Object.keys(TARGET) as Theme[]).filter((t) => !used.has(t) && (got[t]?.length ?? 0) < TARGET[t]));
      if (!want.size) break;
      for (const f of classify(b, p, want)) {
        used.add(f.theme);
        (got[f.theme] ??= []).push({
          t: f.theme, p, n: f.length, s: f.solutions,
          b: [...b.keys()].filter((i) => b[i] === 1), w: [...b.keys()].filter((i) => b[i] === 2),
        });
      }
    }
    const m = chooseMove(b, p, levels[p - 1], rnd);
    b[m] = p;
    if (winningLine(b, m)) break;
    p = other(p);
  }
}
writeFileSync(out, JSON.stringify(Object.values(got).flat()));
console.log(seed, Object.entries(got).map(([k, v]) => `${k} ${v.length}`).join(', '));
