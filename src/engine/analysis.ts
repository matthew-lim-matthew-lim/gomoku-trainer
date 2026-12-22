/**
 * Move ranking and critique. The same ranking drives the computer opponent and the coach,
 * so the coach never recommends something the engine would not play itself.
 */
import { Board, CELLS, CENTRE, DIRS, N, Player, at, colOf, colourName, coord, other, rowOf } from './board';
import { MoveKind, Shape, moveKind, shapesAt, winningPoints } from './shapes';
import { findVCF, findWin, holdingReplies, winLength, winsWith } from './solver';

const VALUE = [0, 4, 30, 34, 220, 260, 6000, 100000];

/** How useful a stone on `i` would be for p, from the shapes it makes. */
export function shapeScore(b: Board, i: number, p: Player): number {
  const s = shapesAt(b, i, p);
  let v = 0, big = 0;
  for (const x of s) { v += VALUE[x]; if (x === Shape.OpenThree || x === Shape.Four) big++; }
  if (big > 1) v += s.includes(Shape.Four) ? 4000 : 1500;
  return v;
}

const near = (b: Board, i: number): boolean => {
  const c0 = colOf(i), r0 = rowOf(i);
  for (let r = Math.max(0, r0 - 2); r <= Math.min(N - 1, r0 + 2); r++)
    for (let c = Math.max(0, c0 - 2); c <= Math.min(N - 1, c0 + 2); c++) if (b[at(c, r)]) return true;
  return false;
};
const centrality = (i: number) => 7 - Math.max(Math.abs(colOf(i) - 7), Math.abs(rowOf(i) - 7));

const LINE = [0, 1, 7, 32, 150, 0];
/** Standing potential: every five-cell window that only one side has stones in. Positive favours p. */
export function potential(b: Board, p: Player): number {
  let total = 0;
  for (const [dx, dy] of DIRS) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const ec = c + dx * 4, er = r + dy * 4;
      if (ec >= N || er >= N || er < 0) continue;
      let mine = 0, theirs = 0;
      for (let k = 0; k < 5; k++) {
        const v = b[(r + dy * k) * N + c + dx * k];
        if (v === p) mine++; else if (v) theirs++;
      }
      if (mine && !theirs) total += LINE[mine];
      else if (theirs && !mine) total -= LINE[theirs];
    }
  }
  return total;
}

function hotCells(b: Board, p: Player, count: number): number[] {
  const q = other(p), list: { i: number; v: number }[] = [];
  for (let i = 0; i < CELLS; i++) {
    if (b[i] || !near(b, i)) continue;
    list.push({ i, v: shapeScore(b, i, p) * 1.15 + shapeScore(b, i, q) + centrality(i) });
  }
  return list.sort((x, y) => y.v - x.v).slice(0, count).map((x) => x.i);
}

/** Positional score of p having just played m: standing potential after the opponent's best quiet reply. */
function positional(b: Board, m: number, p: Player): number {
  const q = other(p);
  b[m] = p;
  let worst = Infinity;
  for (const r of hotCells(b, q, 6)) {
    b[r] = q;
    worst = Math.min(worst, potential(b, p));
    b[r] = 0;
  }
  b[m] = 0;
  return worst === Infinity ? 0 : worst + centrality(m);
}

export type Outcome = 'win' | 'even' | 'loss';
export interface Ranked {
  move: number;
  outcome: Outcome;
  score: number;      // comparable within one outcome, higher is better
  line: number[];     // win: line from this move. loss: the opponent's line after this move.
}
export interface Effort { nodes: number; width: number; threes: boolean }
export const FULL: Effort = { nodes: 3000, width: 12, threes: true };

const opponentWin = (b: Board, q: Player, e: Effort) =>
  e.threes ? findWin(b, q, { depth: 4, nodes: e.nodes }) : findVCF(b, q, 8, { nodes: 4000 });

/** Judge one particular move. */
export function judge(board: Board, p: Player, m: number, e: Effort = FULL): Ranked {
  const b = board.slice(), q = other(p);
  const win = e.threes ? winsWith(b, p, m, { depth: 5, nodes: e.nodes * 2 }) : null;
  if (win) return { move: m, outcome: 'win', score: 1000 - win.length, line: win };
  b[m] = p;
  const reply = opponentWin(b, q, e);
  b[m] = 0;
  if (reply) return { move: m, outcome: 'loss', score: reply.length, line: reply };
  return { move: m, outcome: 'even', score: positional(b, m, p), line: [] };
}

const TIER = { win: 2, even: 1, loss: 0 };
export const better = (x: Ranked, y: Ranked) => TIER[y.outcome] - TIER[x.outcome] || y.score - x.score;

/** Candidate moves, best first. */
export function rankMoves(board: Board, p: Player, e: Effort = FULL): Ranked[] {
  const b = board.slice(), q = other(p);
  if (!b.some(Boolean)) return [{ move: CENTRE, outcome: 'even', score: 0, line: [] }];
  const win = e.threes ? findWin(b, p, { depth: 5, nodes: e.nodes * 2 }) : findVCF(b, p, 9, { nodes: 8000 });
  if (win) return [{ move: win[0], outcome: 'win', score: 1000 - win.length, line: win }];
  const must = winningPoints(b, q);
  if (must.length) return must.map((m) => judge(b, p, m, e)).sort(better);

  const cells = new Set(hotCells(b, p, e.width));
  const held = holdingReplies(b, q);
  if (held.threat) { cells.clear(); held.replies.forEach((c) => cells.add(c)); }
  let ranked = [...cells].map((m) => judge(b, p, m, e));
  if (ranked.every((r) => r.outcome === 'loss')) {
    // Look harder: stones on the opponent's winning lines and our own fours are the ways out.
    const extra = new Set<number>();
    ranked.forEach((r) => r.line.forEach((c) => { if (!b[c] && !cells.has(c)) extra.add(c); }));
    for (let i = 0; i < CELLS; i++) if (!b[i] && !cells.has(i) && shapesAt(b, i, p).some((s) => s === Shape.Four)) extra.add(i);
    ranked = ranked.concat([...extra].map((m) => judge(b, p, m, e)));
  }
  if (!ranked.length) {
    const any = b.findIndex((v) => !v);
    ranked = [{ move: any, outcome: 'even', score: 0, line: [] }];
  }
  return ranked.sort(better);
}

/* ------------------------------------------------------------------ the computer opponent */

export type Level = 1 | 2 | 3 | 4;
export const LEVELS: { level: Level; name: string; note: string }[] = [
  { level: 1, name: 'Beginner', note: 'Blocks fours most of the time and often misses threes.' },
  { level: 2, name: 'Casual', note: 'Answers every direct threat but does not read ahead.' },
  { level: 3, name: 'Club', note: 'Reads sequences of fours, for attack and defence.' },
  { level: 4, name: 'Strong', note: 'Reads fours and threes together. Punishes loose shape.' },
];

export function chooseMove(board: Board, p: Player, level: Level, rnd: () => number = Math.random): number {
  const b = board.slice(), q = other(p);
  const stones = b.reduce((n, v) => n + (v ? 1 : 0), 0);
  if (!stones) return CENTRE;
  if (stones === 1) {
    const i = b.findIndex(Boolean);
    const next = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
      .map(([dx, dy]) => [colOf(i) + dx, rowOf(i) + dy])
      .filter(([c, r]) => c >= 0 && c < N && r >= 0 && r < N)
      .map(([c, r]) => at(c, r)).sort((x, y) => centrality(y) - centrality(x));
    return next[Math.floor(rnd() * Math.min(4, next.length))];
  }
  const mine = winningPoints(b, p);
  if (mine.length) return mine[0];
  const theirs = winningPoints(b, q);
  if (theirs.length && (level > 1 || rnd() < 0.85)) return theirs[0];
  if (level <= 2) {
    const noise = level === 1 ? 0.9 : 0.35;
    const cells = hotCells(b, p, level === 1 ? 9 : 6);
    if (!cells.length) return b.findIndex((v) => !v);
    return cells
      .map((i) => ({ i, v: (shapeScore(b, i, p) * 1.15 + shapeScore(b, i, q) + 5) * (1 - noise * rnd()) }))
      .sort((x, y) => y.v - x.v)[0].i;
  }
  const ranked = rankMoves(b, p, level === 3 ? { nodes: 0, width: 8, threes: false } : FULL);
  const top = ranked[0];
  if (top.outcome !== 'even' || stones > 9) return top.move;
  // A little variety in the opening among moves of nearly equal value.
  const close = ranked.filter((r) => r.outcome === 'even' && top.score - r.score <= 12).slice(0, 3);
  return close[Math.floor(rnd() * close.length)].move;
}

/* ------------------------------------------------------------------ the coach */

export type Rating = 'brilliant' | 'best' | 'good' | 'forced' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder';
export const RATINGS: Record<Rating, { label: string; mark: string; about: string }> = {
  brilliant: { label: 'Brilliant', mark: '!!', about: 'The only move that wins or holds, and a hard one to see.' },
  best: { label: 'Best', mark: '★', about: 'The coach would play this, or something exactly as good.' },
  good: { label: 'Good', mark: '✓', about: 'Sound. Close to the best move.' },
  forced: { label: 'Forced', mark: '→', about: 'There was only one move to consider.' },
  inaccuracy: { label: 'Inaccuracy', mark: '?!', about: 'Playable, but it gives up some shape or initiative.' },
  mistake: { label: 'Mistake', mark: '?', about: 'Hands over a lot of ground, or shortens a lost game.' },
  miss: { label: 'Missed win', mark: '×', about: 'You had a forced win and let it go.' },
  blunder: { label: 'Blunder', mark: '??', about: 'Gives the opponent a forced win that was not there before.' },
};

export interface Critique {
  move: number;
  player: Player;
  rating: Rating;
  best: number;
  bestLine: number[];      // from the best move, when it wins
  punishLine: number[];    // the opponent's win after the move played
  played: string;          // what the move did
  why: string;             // why the best move is best, or why this one is right
}

const KIND_TEXT: Record<MoveKind, string> = {
  five: 'makes five in a row',
  'open four': 'makes an open four, which one stone cannot stop',
  'double four': 'makes two fours at once',
  'four-three': 'makes a four and an open three together',
  'double three': 'makes two open threes at once',
  four: 'makes a four, which must be answered',
  'open three': 'makes an open three',
  'closed three': 'builds a closed three, ready for a four later',
  'open two': 'builds an open two',
  quiet: 'is a quiet move',
};

/** True when m answers an open three only by making a four first, without blocking it. */
function holdsOnlyByFour(b: Board, m: number, p: Player): boolean {
  const next = b.slice();
  next[m] = p;
  return holdingReplies(next, other(p)).threat;
}

/** What a stone on m does, in words: what it makes and what it takes away. */
export function describe(b: Board, m: number, p: Player): string {
  const q = other(p), makes = moveKind(b, m, p), stops = moveKind(b, m, q);
  const parts: string[] = [];
  if (makes !== 'quiet') parts.push(KIND_TEXT[makes]);
  const stopText: Partial<Record<MoveKind, string>> = {
    five: `stops ${colourName(q)}'s five`,
    'open four': `stops ${colourName(q)} from making an open four`,
    'double four': `takes the point where ${colourName(q)} would make two fours`,
    'four-three': `takes ${colourName(q)}'s four-three point`,
    'double three': `takes ${colourName(q)}'s double-three point`,
    four: `takes away a ${colourName(q)} four`,
    'open three': `takes a point where ${colourName(q)} would make an open three`,
  };
  const threat = stops === 'five' ? null : holdingReplies(b, q);
  const stopsThree = threat?.threat && threat.replies.includes(m) && !holdsOnlyByFour(b, m, p);
  if (stopsThree) parts.push(`stops ${colourName(q)}'s open three`);
  else if (stopText[stops]) parts.push(stopText[stops]!);
  if (!parts.length) {
    const c = centrality(m);
    return c >= 5 ? 'takes a central point with room in every direction' : c <= 2 ? 'sits near the edge, where lines run out of room' : 'does not make or stop anything yet';
  }
  return parts.join(' and ');
}

export function lineText(line: readonly number[], max = 7): string {
  return line.slice(0, max).map(coord).join(', ') + (line.length > max ? ' and so on' : '');
}
const stonesText = (n: number) => (n === 1 ? 'on the spot' : `in ${n} moves`);

/** Rate a move the way a chess site does, and say why. */
export function critique(board: Board, p: Player, m: number, e: Effort = FULL): Critique {
  const b = board.slice(), q = other(p);
  const ranked = rankMoves(b, p, e);
  let played = ranked.find((r) => r.move === m) ?? judge(b, p, m, e);
  let best = ranked[0];
  // The player may find something the candidate list skipped.
  if (better(played, best) < 0) best = played;
  const Q = colourName(q);
  const did = `${coord(m)} ${describe(b, m, p)}.`;
  const bestDoes = `${coord(best.move)} ${describe(b, best.move, p)}`;
  const make = (rating: Rating, why: string): Critique => ({
    move: m, player: p, rating, best: best.move, played: did, why,
    bestLine: best.outcome === 'win' ? best.line : [],
    punishLine: played.outcome === 'loss' ? played.line : [],
  });
  const punish = () => `${Q} now wins ${stonesText(winLength(played.line))}: ${lineText(played.line)}.`;
  const mustBlock = winningPoints(b, q);
  const holders = ranked.filter((r) => r.outcome !== 'loss').length;

  if (best.outcome === 'win') {
    const n = winLength(best.line);
    if (played.outcome === 'win') {
      const hard = n >= 4 && shapesAt(b, m, p).every((s) => s < Shape.OpenFour) && hotCells(b, p, 3).indexOf(m) < 0;
      const rest = played.line.length > 1 ? ` The win runs ${lineText(played.line)}.` : '';
      return make(hard ? 'brilliant' : 'best', played.line.length === 1 ? 'That is the game.' : `This wins by force ${stonesText(winLength(played.line))}.${rest}`);
    }
    const missed = `${bestDoes}. It wins by force ${stonesText(n)}` + (best.line.length > 1 ? `: ${lineText(best.line)}.` : '.');
    if (played.outcome === 'loss') return make('blunder', `You had a win. ${missed} After your move, ${punish()}`);
    return make('miss', missed);
  }
  if (best.outcome === 'loss') {
    if (mustBlock.length === 1 && m === mustBlock[0]) return make('forced', `You had to stop five here, but ${punish()} The trouble started earlier.`);
    if (played.score >= best.score) return make('good', `The position was already lost, and this holds out as long as anything. ${punish()}`);
    return make('mistake', `The position was already lost, but ${coord(best.move)} makes ${Q} work longer. ${punish()}`);
  }
  if (played.outcome === 'loss') return make('blunder', `${punish()} Better was ${coord(best.move)}: it ${describe(b, best.move, p)}, and no forced win is left.`);
  if (mustBlock.length === 1) return make('forced', `Any other move loses to five at ${coord(m)}.`);
  const gap = best.score - played.score;
  if (best.move === m || gap <= 6) {
    if (holders === 1 && ranked.length >= 6 && hotCells(b, p, 3).indexOf(m) < 0) return make('brilliant', `Every other move we checked loses by force. Only ${coord(m)} holds.`);
    if (holders === 1 && ranked.length > 1) return make('best', `The only move that holds. The others we checked lose by force.`);
    return make('best', best.move === m ? 'Nothing else gives you a better position.' : `As good as the coach's own choice, ${coord(best.move)}.`);
  }
  const compare = `${bestDoes}, and leaves you with stronger lines after ${Q}'s best reply.`;
  if (gap <= 25) return make('good', compare);
  // Early on the formula is only a rough guide, so do not call an opening move a mistake.
  const early = b.reduce((n, v) => n + (v ? 1 : 0), 0) < 6;
  if (gap <= 65 || early) return make('inaccuracy', compare);
  return make('mistake', compare);
}
