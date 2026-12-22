import { describe, expect, it } from 'vitest';
import { winningLine } from '../src/engine/board';
import { Theme, classify } from '../src/engine/puzzles';
import { PUZZLES, toItem } from '../src/drills';

/** Solves every stored puzzle again from scratch. Split over several files so they run in parallel. */
export const verify = (...themes: Theme[]) => describe('stored puzzles', () => {
  it.each(themes)('%s: positions are legal and answers match a fresh solve', (t) => {
    for (const z of PUZZLES.filter((x) => x.t === t)) {
      const b = toItem(z, 0).cells;
      expect(z.b.length - z.w.length, z.id).toBe(z.p === 1 ? 0 : 1);
      for (let i = 0; i < b.length; i++) if (b[i]) expect(winningLine(b, i)).toBeNull();
      z.s.forEach((m) => expect(b[m], z.id).toBe(0));
      const found = classify(b, z.p, new Set<Theme>([t])).find((f) => f.theme === t);
      expect(found?.solutions.slice().sort(), z.id).toEqual(z.s.slice().sort());
    }
  }, 120000);
});
