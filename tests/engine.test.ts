import { describe, expect, it } from 'vitest';
import { boardFrom, coord, emptyBoard, parseCoord, symmetry, winningLine, CELLS } from '../src/engine/board';
import { Pos, Shape, moveKind, shapeAt, winningPoints } from '../src/engine/shapes';
import { findVCF, findWin, holdingReplies, toughestReply, winsWith } from '../src/engine/solver';
import { chooseMove, critique, rankMoves } from '../src/engine/analysis';

const P = parseCoord;
describe('board', () => {
  it('round-trips coordinates', () => { for (let i = 0; i < CELLS; i++) expect(P(coord(i))).toBe(i); });
  it('finds wins, including overlines', () => {
    expect(winningLine(boardFrom('A1 B2 C3 D4 E5', ''), P('C3'))).toHaveLength(5);
    expect(winningLine(boardFrom('A1 B1 C1 D1 E1 F1', ''), P('A1'))).toHaveLength(6);
    expect(winningLine(boardFrom('A1 B1 C1 D1', ''), P('A1'))).toBeNull();
  });
  it('has eight distinct symmetries that are permutations', () => {
    const maps = [...Array(8).keys()].map((k) => Array.from({ length: CELLS }, (_, i) => symmetry(k)(i)));
    maps.forEach((m) => expect(new Set(m).size).toBe(CELLS));
    expect(new Set(maps.map(String)).size).toBe(8);
  });
});

describe('shapes', () => {
  const row = (b: string, w: string, at: string) => shapeAt(boardFrom(b, w), P(at), 0, 1);
  it.each([
    ['F8 G8 H8 I8', '', Shape.OpenFour], ['F8 G8 H8 I8', 'E8', Shape.Four], ['F8 G8 I8 J8', '', Shape.Four],
    ['G8 H8 I8', '', Shape.OpenThree], ['G8 H8 J8', '', Shape.OpenThree], ['G8 H8 I8', 'F8', Shape.ClosedThree],
    ['G8 H8 I8', 'E8 K8', Shape.ClosedThree], ['G8 H8 I8', 'E8 J8', Shape.None], ['H8 I8', '', Shape.OpenTwo], ['A8 B8 C8', '', Shape.ClosedThree],
  ])('%s vs [%s]', (b, w, want) => expect(row(b, w, b.split(' ')[0])).toBe(want));

  it('keeps incremental codes equal to a fresh scan', () => {
    let s = 3;
    const rnd = (n: number) => (s = (s * 48271) % 2147483647) % n;
    const pos = new Pos(emptyBoard()), order: number[] = [];
    for (let k = 0; k < 120; k++) {
      if (order.length && rnd(3) === 0) pos.remove(order.pop()!);
      else { const i = rnd(CELLS); if (!pos.cells[i]) { pos.place(i, (1 + rnd(2)) as 1 | 2); order.push(i); } }
    }
    const fresh = new Pos(pos.cells);
    for (let i = 0; i < CELLS; i++) for (let d = 0; d < 4; d++) for (const p of [1, 2] as const)
      expect(pos.shape(i, d, p)).toBe(fresh.shape(i, d, p));
  });
});

describe('solver', () => {
  it('does not claim a win when the opponent has five first', () =>
    expect(findWin(boardFrom('G8 H8 I8', 'F11 G11 H11 I11'), 1)).toBeNull());
  it('gives three blocks for a broken three', () =>
    expect(holdingReplies(boardFrom('', 'G8 H8 J8'), 2).replies.map(coord).sort()).toEqual(['F8', 'I8', 'K8']));
  it('wins a four-three and names the forced reply', () => {
    const b = boardFrom('G8 H8 I8 J9 J10', 'F8 H9 G10 I6');
    expect(winsWith(b, 1, P('J8'))).not.toBeNull();
    b[P('J8')] = 1;
    expect(coord(toughestReply(b, 1, P('J8')))).toBe('K8');
  });
  it('VCF lines are legal and end in two finishing points or five', () => {
    const b = boardFrom('G8 H8 I8 J9 J10 J11', 'F8 J12');
    const line = findVCF(b, 1)!;
    line.forEach((m, i) => { expect(b[m]).toBe(0); b[m] = i % 2 ? 2 : 1; });
    expect(winningLine(b, line[line.length - 1])).not.toBeNull();
  });
});

describe('opponent and coach', () => {
  it('every level takes five; levels 2 and up always stop five', () => {
    const win = boardFrom('F8 G8 H8 I8', 'E8 F9 G9 H9'), stop = boardFrom('F8 G8 H8 I8', 'E8 F9 G9');
    for (const l of [1, 2, 3, 4] as const) expect(coord(chooseMove(win, 1, l))).toBe('J8');
    for (const l of [2, 3, 4] as const) expect(coord(chooseMove(stop, 2, l))).toBe('J8');
  });
  it('rates moves', () => {
    const b = boardFrom('G8 H8 I8 E6', 'G11 H11 I11 F6');
    expect(critique(b, 1, P('J8')).rating).toBe('best');
    const bad = critique(b, 1, P('A1'));
    expect(bad.rating).toBe('blunder');
    expect(bad.punishLine.length).toBeGreaterThan(0);
    expect(critique(boardFrom('F8 G8 H8 I8 A1', 'E8 A3 C3 O1'), 1, P('H9')).rating).toBe('miss');
    expect(critique(boardFrom('F8 G8 H8 I8', 'E8 F9 G9'), 2, P('J8')).move).toBe(P('J8'));
  });
  it('copes with an empty board, one stone and a nearly full board', () => {
    expect(coord(rankMoves(emptyBoard(), 1)[0].move)).toBe('H8');
    expect(critique(emptyBoard(), 1, P('H8')).rating).toBe('best');
    const b = emptyBoard();
    for (let i = 0; i < CELLS; i++) b[i] = (Math.floor((i % 15) / 2) + Math.floor(i / 15)) % 2 ? 1 : 2;
    b[7] = 0;
    for (const l of [1, 2, 3, 4] as const) expect(chooseMove(b, 1, l)).toBe(7);
    expect(winningPoints(emptyBoard(), 1)).toEqual([]);
    expect(moveKind(emptyBoard(), 112, 1)).toBe('quiet');
  });
});
