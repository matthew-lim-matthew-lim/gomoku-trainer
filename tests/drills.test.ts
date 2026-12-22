import { describe, expect, it } from 'vitest';
import { DIRS, at, boardFromMoves, colOf, emptyBoard, other, rowOf, winningLine } from '../src/engine/board';
import { shapeAt, winningPoints } from '../src/engine/shapes';
import { winningMoves } from '../src/engine/puzzles';
import { findVCF, findWin } from '../src/engine/solver';
import { PUZZLES, Puzzle, SHAPE_CARDS, dailySet, practiceSet, shapeItem, toItem } from '../src/drills';
import { THEMES } from '../src/content/themes';
import { getStore, record, streak, dayKey } from '../src/store';

const boardOf = (z: Puzzle) => toItem(z, 0).cells;

describe('puzzle set', () => {
  it('has unique ids and enough of every theme', () => {
    expect(new Set(PUZZLES.map((z) => z.id)).size).toBe(PUZZLES.length);
    THEMES.filter((t) => t.id !== 'shapes').forEach((t) => expect(PUZZLES.filter((z) => z.t === t.id).length, t.id).toBeGreaterThanOrEqual(10));
  });
  it('attack drills cannot be won by the defender first, and VCT drills really need a three', () => {
    for (const z of PUZZLES.filter((x) => x.t === 'vcf' || x.t === 'vct')) {
      const b = boardOf(z);
      expect(winningPoints(b, other(z.p))).toEqual([]);
      expect(!!findVCF(b, z.p), z.id).toBe(z.t === 'vcf');
    }
  });
  it('answers survive rotation and reflection', () => {
    for (const z of PUZZLES.filter((x) => x.t === 'fork').slice(0, 4)) for (let k = 0; k < 8; k++) {
      const it = toItem(z, k), wins = winningMoves(it.cells, it.p);
      it.s.forEach((m) => expect(wins).toContain(m));
    }
  }, 30000);
  it('winning lines are playable: legal moves, attacker finishes', () => {
    for (const z of PUZZLES.filter((x) => x.t === 'vct').slice(0, 12)) {
      const b = boardOf(z), line = findWin(b, z.p, { depth: 5, nodes: 20000 })!;
      line.forEach((m, i) => { expect(b[m]).toBe(0); b[m] = i % 2 ? other(z.p) : z.p; });
      expect(winningLine(b, line[line.length - 1]), z.id).not.toBeNull();
    }
  });
});

describe('shape cards', () => {
  it.each(SHAPE_CARDS)('$row is $answer', ({ row, engine }) => {
    const b = emptyBoard();
    [...row].forEach((ch, k) => { if (ch !== '.') b[at(3 + k, 7)] = ch === 'X' ? 1 : 2; });
    [...row].forEach((ch, k) => { if (ch === 'X') expect(shapeAt(b, at(3 + k, 7), 0, 1)).toBe(engine); });
  });
  it('always places a card on the board in one straight line', () => {
    for (let n = 0; n < 500; n++) {
      const it = shapeItem(), s = it.shape!.stones;
      s.forEach((i) => expect(it.cells[i]).toBe(it.p));
      const dir = DIRS.some(([dx, dy]) => s.every((i) => { const k = Math.max(Math.abs(colOf(i) - colOf(s[0])), Math.abs(rowOf(i) - rowOf(s[0]))); return [1, -1].some((g) => at(colOf(s[0]) + dx * k * g, rowOf(s[0]) + dy * k * g) === i); }));
      expect(dir).toBe(true);
    }
  });
});

describe('practice', () => {
  it('builds full sets', () => {
    THEMES.forEach((t) => expect(practiceSet(getStore(), t.id), t.id).toHaveLength(10));
    expect(dailySet(getStore())).toHaveLength(10);
  });
  it('brings misses back later and retires them once learned', () => {
    const id = PUZZLES[0].id, day = 86400000;
    let now = Date.now();
    record('five', id, false, now);
    expect(getStore().review[id].due).toBe(now + day);
    for (let k = 0; k < 6 && getStore().review[id]; k++) { now = getStore().review[id].due; record('five', id, true, now); }
    expect(getStore().review[id]).toBeUndefined();
  });
  it('counts streaks', () => {
    const now = new Date(2026, 2, 10, 12).getTime(), d = (n: number) => dayKey(new Date(2026, 2, 10 - n, 12).getTime());
    expect(streak([d(0), d(1), d(2), d(4)], now)).toBe(3);
    expect(streak([d(1), d(2)], now)).toBe(2);
    expect(streak([d(2)], now)).toBe(0);
  });
  it('rebuilds a board from moves', () => expect([...boardFromMoves([112, 113])].filter(Boolean)).toEqual([1, 2]));
});
