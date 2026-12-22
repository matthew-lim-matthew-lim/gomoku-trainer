/**
 * Forced-win search.
 *
 * findVCF: win by continuous fours. Every attacking move is a four, so the defender always
 *          has exactly one reply. Fast and deep.
 * findWin: win by continuous threats (fours and open threes). After a three we try every
 *          reply that could possibly hold: the points that stop all open fours, plus every
 *          four the defender can throw in. Any other reply loses at once, so a win found
 *          here is a real win, not a guess.
 *
 * Hashes are relative to the root position, which is all a single search needs.
 * Both searches have node budgets. `null` means "no win found", which for findWin near its
 * budget is weaker than "no win exists".
 */
import { Board, CELLS, Player, other } from './board';
import { Pos, Shape, fivePoints } from './shapes';

export interface Budget { nodes: number }

// Zobrist keys packed in a double: 21 high bits and 32 low bits.
const KEYS = (() => {
  let s = 0x9e3779b9;
  const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s >>> 0; };
  return Array.from({ length: CELLS * 2 }, () => [rnd() & 0x1fffff, rnd()] as const);
})();
class Hash {
  hi = 0; lo = 0;
  flip(i: number, p: Player) {
    const k = KEYS[i * 2 + p - 1];
    this.hi ^= k[0]; this.lo = (this.lo ^ k[1]) >>> 0;
  }
  key() { return this.hi * 4294967296 + this.lo; }
}

const isFour = (s: Shape) => s === Shape.Four || s === Shape.OpenFour;

function fourMoves(b: Pos, p: Player): number[] {
  const strong: number[] = [], rest: number[] = [];
  for (let i = 0; i < CELLS; i++) {
    if (b.cells[i]) continue;
    const top = b.best(i, p);
    if (!isFour(top)) continue;
    let fours = 0, extra = 0;
    for (let d = 0; d < 4; d++) {
      const s = b.shape(i, d, p);
      if (isFour(s)) fours++;
      else if (s >= Shape.ClosedThree) extra++;
    }
    (top === Shape.OpenFour || fours > 1 || extra ? strong : rest).push(i);
  }
  return strong.concat(rest);
}

function vcf(b: Pos, p: Player, depth: number, budget: Budget, dead: Map<number, number>, h: Hash, must: number): number[] | null {
  const key = h.key();
  if ((dead.get(key) ?? -1) >= depth) return null;
  const q = other(p);
  const moves = must >= 0 ? [must] : fourMoves(b, p);
  for (const m of moves) {
    if (budget.nodes-- <= 0) return null;
    const fives = b.fivePoints(m, p);
    if (!fives.length) continue;
    if (fives.length > 1) return [m, fives[0], fives[1]];
    if (depth <= 1) continue;
    const r = fives[0];
    b.place(m, p); b.place(r, q); h.flip(m, p); h.flip(r, q);
    const theirs = b.fivePoints(r, q);
    const rest = theirs.length < 2
      ? vcf(b, p, depth - 1, budget, dead, h, theirs.length ? theirs[0] : -1)
      : null;
    b.remove(r); b.remove(m); h.flip(m, p); h.flip(r, q);
    if (rest) return [m, r, ...rest];
  }
  if (budget.nodes > 0) dead.set(key, depth);
  return null;
}

function searchVCF(b: Pos, p: Player, maxDepth: number, budget: Budget): number[] | null {
  const mine = b.points(p, Shape.Five);
  if (mine.length) return [mine[0]];
  const theirs = b.points(other(p), Shape.Five);
  if (theirs.length > 1) return null;
  const must = theirs.length ? theirs[0] : -1;
  const h = new Hash();
  // Iterative deepening gives the shortest line. Stop as soon as going deeper adds nothing.
  let spent = -1;
  for (let d = 1; d <= maxDepth; d++) {
    const before = budget.nodes;
    const line = vcf(b, p, d, budget, new Map(), h, must);
    if (line) return line;
    if (budget.nodes <= 0 || before - budget.nodes === spent) return null;
    spent = before - budget.nodes;
  }
  return null;
}

/** Shortest win by continuous fours. Returns the whole line, attacker first, or null. */
export const findVCF = (b: Board, p: Player, maxDepth = 10, budget: Budget = { nodes: 20000 }): number[] | null =>
  searchVCF(new Pos(b), p, maxDepth, budget);

function replies(b: Pos, p: Player): { threat: boolean; replies: number[] } {
  const q = other(p);
  const fours = b.points(p, Shape.OpenFour);
  if (!fours.length) return { threat: false, replies: [] };
  const blocks: number[] = [];
  for (const c of [fours[0], ...b.fivePoints(fours[0], p)]) {
    if (blocks.includes(c)) continue;
    b.place(c, q);
    const holds = fours.every((f) => f === c || b.best(f, p) !== Shape.OpenFour);
    b.remove(c);
    if (holds) blocks.push(c);
  }
  const counters: number[] = [];
  for (let i = 0; i < CELLS; i++) if (!b.cells[i] && isFour(b.best(i, q)) && !blocks.includes(i)) counters.push(i);
  return { threat: true, replies: blocks.concat(counters) };
}

/** Every reply that does not lose at once to p's open-four threat. */
export const holdingReplies = (b: Board, p: Player) => replies(new Pos(b), p);

interface Ctx { budget: Budget; dead: Map<number, number>; h: Hash }

function attack(b: Pos, p: Player, depth: number, ctx: Ctx): number[] | null {
  if (ctx.budget.nodes <= 0) return null;
  const key = ctx.h.key();
  if ((ctx.dead.get(key) ?? -1) >= depth) return null;
  const small = { nodes: Math.min(200, ctx.budget.nodes) }, had = small.nodes;
  const fours = searchVCF(b, p, 8, small);
  ctx.budget.nodes -= had - Math.max(0, small.nodes) + 1;
  if (fours) return fours;
  if (depth <= 0) { ctx.dead.set(key, 0); return null; }
  const must = b.points(other(p), Shape.Five);
  if (must.length > 1) return null;
  const moves: { m: number; v: number }[] = [];
  for (let m = 0; m < CELLS; m++) {
    if (b.cells[m] || (must.length && must[0] !== m)) continue;
    if (!must.length && b.best(m, p) < Shape.OpenThree) continue;
    let v = 0;
    for (let d = 0; d < 4; d++) {
      const s = b.shape(m, d, p);
      v += s === Shape.OpenThree || isFour(s) ? 10 : s === Shape.ClosedThree ? 4 : s === Shape.OpenTwo ? 3 : 0;
    }
    moves.push({ m, v });
  }
  moves.sort((x, y) => y.v - x.v);
  for (const { m } of moves) {
    const line = provesFrom(b, p, m, depth, ctx);
    if (line) return line;
    if (ctx.budget.nodes <= 0) return null;
  }
  ctx.dead.set(key, depth);
  return null;
}

/** Does playing m win by force? Returns the line against the longest defence. */
function provesFrom(b: Pos, p: Player, m: number, depth: number, ctx: Ctx): number[] | null {
  const q = other(p);
  if (b.best(m, p) === Shape.Five) return [m];
  if (b.points(q, Shape.Five).some((x) => x !== m)) return null;
  const fives = b.fivePoints(m, p);
  if (fives.length > 1) return [m, fives[0], fives[1]];
  b.place(m, p); ctx.h.flip(m, p);
  // A quiet answer to the defender's four still counts if an earlier open-four threat stands.
  const held = fives.length ? { threat: true, replies: fives } : replies(b, p);
  let longest: number[] = [];
  let ok = held.threat;
  for (const r of ok ? held.replies : []) {
    b.place(r, q); ctx.h.flip(r, q);
    const rest = attack(b, p, depth - 1, ctx);
    b.remove(r); ctx.h.flip(r, q);
    if (!rest) { ok = false; break; }
    if (rest.length + 1 > longest.length) longest = [r, ...rest];
  }
  if (ok && !held.replies.length) {
    // Two separate threats and no counter-four: block one, and the other still wins.
    const r = b.points(p, Shape.OpenFour)[0];
    b.place(r, q);
    longest = [r, ...(searchVCF(b, p, 4, { nodes: 500 }) ?? [])];
    b.remove(r);
  }
  b.remove(m); ctx.h.flip(m, p);
  return ok ? [m, ...longest] : null;
}

export interface WinOptions { depth?: number; nodes?: number }

/** Forced win using fours and open threes, fours first. Returns the line, attacker first, or null. */
export function findWin(board: Board, p: Player, { depth = 5, nodes = 8000 }: WinOptions = {}): number[] | null {
  const b = new Pos(board);
  const quick = searchVCF(b, p, 10, { nodes: 4000 });
  if (quick) return quick;
  const ctx: Ctx = { budget: { nodes }, dead: new Map(), h: new Hash() };
  for (let d = 1; d <= depth; d++) {
    const line = attack(b, p, d, ctx);
    if (line) return line;
    if (ctx.budget.nodes <= 0) return null;
  }
  return null;
}

/** If playing m keeps a forced win, the winning line; otherwise null. */
export function winsWith(board: Board, p: Player, m: number, { depth = 5, nodes = 8000 }: WinOptions = {}): number[] | null {
  if (board[m]) return null;
  const b = new Pos(board);
  const ctx: Ctx = { budget: { nodes }, dead: new Map(), h: new Hash() };
  for (let d = 1; d <= depth; d++) {
    const line = provesFrom(b, p, m, d, ctx);
    if (line) return line;
    if (ctx.budget.nodes <= 0) return null;
  }
  return null;
}

/** The defender's most stubborn reply to a winning attack, given the attacker just moved at `last`. */
export function toughestReply(board: Board, attacker: Player, last: number, opts?: WinOptions): number {
  const b = board.slice();
  b[last] = 0;
  const line = winsWith(b, attacker, last, opts);
  if (line && line.length > 1) return line[1];
  b[last] = attacker;
  const five = fivePoints(b, last, attacker);
  if (five.length) return five[0];
  return holdingReplies(b, attacker).replies[0] ?? -1;
}

/** Number of attacking stones in a winning line. */
export const winLength = (line: readonly number[]) => Math.ceil(line.length / 2);
