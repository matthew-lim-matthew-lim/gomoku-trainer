/** Puzzle themes and the exact rules that decide what counts as a right answer. */
import { Board, CELLS, Player, other } from './board';
import { MoveKind, Pos, Shape, moveKind, winningPoints } from './shapes';
import { findVCF, findWin, holdingReplies, winLength, winsWith } from './solver';

export type Theme = 'five' | 'block' | 'openfour' | 'hold' | 'fork' | 'vcf' | 'vct' | 'defend' | 'counter' | 'scan3' | 'scan4';
export const DEEP = { depth: 5, nodes: 20000 };

export interface Found { theme: Theme; solutions: number[]; length: number }

const nearStones = (b: Board): number[] => {
  const pos = new Pos(b), out: number[] = [];
  for (let i = 0; i < CELLS; i++) if (!b[i] && (pos.best(i, 1) || pos.best(i, 2))) out.push(i);
  return out;
};

/** Every reply after which the opponent has no forced win. */
export function holdingMoves(b: Board, p: Player, cells = nearStones(b)): number[] {
  const q = other(p), out: number[] = [];
  for (const m of cells) {
    const next = b.slice(); next[m] = p;
    if (!findWin(next, q, DEEP)) out.push(m);
  }
  return out;
}

/** Every first move that keeps a forced win. */
export function winningMoves(b: Board, p: Player): number[] {
  const pos = new Pos(b), out: number[] = [];
  for (let m = 0; m < CELLS; m++) if (!b[m] && pos.best(m, p) >= Shape.OpenThree && winsWith(b, p, m, DEEP)) out.push(m);
  return out;
}

const FORKS: MoveKind[] = ['double four', 'four-three', 'double three'];

/** The skill a position from a real game calls for. Looser than classify: it always gives an answer. */
export function skillOf(b: Board, p: Player, goal: 'win' | 'hold', best: number): Theme {
  if (goal === 'win') {
    const kind = moveKind(b, best, p);
    if (kind === 'five') return 'five';
    if (kind === 'open four') return 'openfour';
    if (FORKS.includes(kind)) return 'fork';
    return findVCF(b, p) ? 'vcf' : 'vct';
  }
  if (winningPoints(b, other(p)).length) return 'block';
  const held = holdingReplies(b, other(p));
  if (!held.threat) return 'defend';
  return moveKind(b, best, p) === 'four' ? 'counter' : 'hold';
}

/** Which training themes does this position (p to move) serve, and what are the answers? */
export function classify(b: Board, p: Player, want: ReadonlySet<Theme>): Found[] {
  const q = other(p), out: Found[] = [], pos = new Pos(b);
  const add = (theme: Theme, solutions: number[], length = 1) => { if (want.has(theme)) out.push({ theme, solutions, length }); };
  // With many ways to win there is nothing to find, so those positions are skipped.
  const addHard = (theme: Theme, length: number) => { const wins = winningMoves(b, p); if (wins.length <= 3) add(theme, wins, length); };
  const mine = winningPoints(b, p), theirs = winningPoints(b, q);
  if (mine.length) { if (mine.length === 1) add('five', mine); return out; }
  if (theirs.length) { if (theirs.length === 1) add('block', theirs); return out; }

  const threes = pos.points(p, Shape.OpenThree), fours = pos.points(p, Shape.Four).concat(pos.points(p, Shape.OpenFour));
  if (threes.length >= 3 && threes.length <= 7 && !fours.length) add('scan3', threes);
  if (fours.length >= 3 && fours.length <= 7) add('scan4', fours);

  const open = pos.points(p, Shape.OpenFour);
  if (open.length) { add('openfour', open, 2); return out; }

  const line = findWin(b, p, DEEP);
  if (line) {
    const length = winLength(line);
    const four = findVCF(b, p);
    const kind = moveKind(b, line[0], p);
    if (FORKS.includes(kind) && length <= 4) {
      if (want.has('fork')) {
        const forks = winningMoves(b, p).filter((m) => FORKS.includes(moveKind(b, m, p)));
        if (forks.length <= 2) add('fork', forks, length);
      }
    } else if (four && length >= 3) {
      if (want.has('vcf')) addHard('vcf', length);
    } else if (!four && length >= 4) {
      if (want.has('vct')) addHard('vct', length);
    }
    return out;
  }

  const held = holdingReplies(b, q);
  if (held.threat) {
    if (!want.has('hold') && !want.has('counter')) return out;
    const holds = holdingMoves(b, p, held.replies);
    if (!holds.length) return out;
    const temposOnly = holds.every((m) => moveKind(b, m, p) === 'four');
    if (temposOnly) add('counter', holds);
    else if (holds.length < held.replies.length) add('hold', holds);
    return out;
  }
  if (want.has('defend') && findVCF(b, q)) {
    const holds = holdingMoves(b, p);
    if (holds.length >= 1 && holds.length <= 5) add('defend', holds, winLength(findVCF(b, q)!));
  }
  return out;
}
