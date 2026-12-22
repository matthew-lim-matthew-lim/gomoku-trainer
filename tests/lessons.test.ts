import { describe, expect, it } from 'vitest';
import { boardFrom, coord, other, parseCoord } from '../src/engine/board';
import { Pos, Shape, moveKind, winningPoints } from '../src/engine/shapes';
import { holdingMoves, winningMoves } from '../src/engine/puzzles';
import { holdingReplies } from '../src/engine/solver';
import { Check, LESSONS, UNITS } from '../src/content/lessons';
import { THEMES } from '../src/content/themes';
import { OPENINGS } from '../src/content/openings';

const solve = (b: Uint8Array, p: 1 | 2, check: Check): number[] => {
  const pos = new Pos(b);
  if (check === 'five') return winningPoints(b, p);
  if (check === 'block') return winningPoints(b, other(p));
  if (check === 'openfour') return pos.points(p, Shape.OpenFour).concat(
    [...b.keys()].filter((i) => !b[i] && pos.best(i, p) === Shape.Four && pos.fivePoints(i, p).length > 1));
  if (check === 'openthree') return pos.points(p, Shape.OpenThree);
  if (check === 'fork') return winningMoves(b, p).filter((m) => ['double four', 'four-three', 'double three'].includes(moveKind(b, m, p)));
  const held = holdingReplies(b, other(p));
  return held.threat ? holdingMoves(b, p, held.replies) : holdingMoves(b, p);
};
const sorted = (xs: number[]) => xs.map(coord).sort().join(' ');

describe('lessons', () => {
  for (const l of LESSONS) {
    it(`${l.id} has a unit, valid drills and legal boards`, () => {
      expect(UNITS).toContain(l.unit);
      l.drills.forEach((d) => expect(THEMES.some((t) => t.id === d)).toBe(true));
      l.steps.forEach((s) => {
        boardFrom(s.b ?? '', s.w ?? '');
        Object.keys(s.marks ?? {}).forEach(parseCoord);
      });
    });
    l.steps.forEach((s, i) => {
      if (!s.task) return;
      const t = s.task;
      it(`${l.id} step ${i + 1}: the engine agrees with "${t.ask}"`, () => {
        const b = boardFrom(s.b ?? '', s.w ?? '');
        expect(sorted(solve(b, t.as, t.check))).toBe(sorted(t.ans.split(' ').map(parseCoord)));
      });
    });
  }
  it('every drill links to a real lesson', () => THEMES.forEach((t) => expect(LESSONS.some((l) => l.id === t.lesson)).toBe(true)));
  it('has 26 distinct openings', () => {
    expect(OPENINGS).toHaveLength(26);
    expect(new Set(OPENINGS.map((o) => o.w + o.b)).size).toBe(26);
    OPENINGS.forEach((o) => boardFrom(`H8 ${o.b}`, o.w));
  });
});
