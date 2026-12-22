import raw from './content/puzzles.json';
import { Board, Player, at, emptyBoard, symmetry } from './engine/board';
import { Shape } from './engine/shapes';
import type { Theme } from './engine/puzzles';
import { OwnPuzzle, Store, strength } from './store';
import { Skill, THEMES } from './content/themes';

export interface Puzzle { id: string; t: Theme; d: 1 | 2 | 3; p: Player; n: number; s: number[]; b: number[]; w: number[] }
export const PUZZLES = raw as Puzzle[];

export type Mode = 'point' | 'hold' | 'attack' | 'scan' | 'shape';
export interface Item {
  id: string; skill: Skill | null; mode: Mode; p: Player; n: number; s: number[]; cells: Board;
  own?: 'win' | 'hold'; shape?: ShapeCard;
}
const MODE: Record<Theme, Mode> = {
  five: 'point', block: 'hold', openfour: 'point', hold: 'hold', counter: 'hold', defend: 'hold',
  fork: 'point', vcf: 'attack', vct: 'attack', scan3: 'scan', scan4: 'scan',
};

const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
export function shuffle<T>(xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function toItem(z: Puzzle, sym = Math.floor(Math.random() * 8)): Item {
  const f = symmetry(sym), cells = emptyBoard();
  z.b.forEach((i) => { cells[f(i)] = 1; });
  z.w.forEach((i) => { cells[f(i)] = 2; });
  return { id: z.id, skill: z.t, mode: MODE[z.t], p: z.p, n: z.n, s: z.s.map(f), cells };
}
export function ownItem(z: OwnPuzzle): Item {
  const cells = emptyBoard();
  z.b.forEach((i) => { cells[i] = 1; });
  z.w.forEach((i) => { cells[i] = 2; });
  return { id: z.id, skill: null, mode: z.goal === 'win' ? 'attack' : 'hold', p: z.p, n: 0, s: z.s, cells, own: z.goal };
}
export const easiest = (t: Theme) => toItem(PUZZLES.find((z) => z.t === t)!, 0);

/* ---- shape cards are made up on the spot ---- */
export const SHAPE_NAMES = ['Open four', 'Four', 'Open three', 'Closed three', 'Open two', 'Dead'] as const;
export type ShapeName = (typeof SHAPE_NAMES)[number];
export interface ShapeCard { answer: ShapeName; why: string; stones: number[] }
/** X is the shape, O blocks it, a dot is empty. */
export const SHAPE_CARDS: { row: string; answer: ShapeName; engine: Shape; why: string }[] = [
  { row: '.XXXX.', answer: 'Open four', engine: Shape.OpenFour, why: 'Both ends are free, so there are two finishing points.' },
  { row: 'OXXXX.', answer: 'Four', engine: Shape.Four, why: 'One end is blocked, so only one point makes five.' },
  { row: '.XX.XX.', answer: 'Four', engine: Shape.Four, why: 'The gap is the only finishing point. A gapped four is still a four.' },
  { row: '.X.XXX.', answer: 'Four', engine: Shape.Four, why: 'Only the gap makes five, so one stone stops it.' },
  { row: '..XXX..', answer: 'Open three', engine: Shape.OpenThree, why: 'It becomes an open four next turn.' },
  { row: '.XX.X.', answer: 'Open three', engine: Shape.OpenThree, why: 'A broken three. Filling the gap makes an open four, so it counts as open.' },
  { row: 'O.XXX..', answer: 'Open three', engine: Shape.OpenThree, why: 'Tight on one side, but extending the other way still makes an open four.' },
  { row: 'OXXX..', answer: 'Closed three', engine: Shape.ClosedThree, why: 'Blocked on one side. The most it can become next turn is a simple four.' },
  { row: 'O.XXX.O', answer: 'Closed three', engine: Shape.ClosedThree, why: 'A false three. Only five points of room, so it can never have two free ends as a four.' },
  { row: 'OXX.X.', answer: 'Closed three', engine: Shape.ClosedThree, why: 'Broken and blocked. Next turn it is only a simple four.' },
  { row: '..XX..', answer: 'Open two', engine: Shape.OpenTwo, why: 'Room on both sides. One more stone makes an open three.' },
  { row: '..X.X..', answer: 'Open two', engine: Shape.OpenTwo, why: 'A gapped two works the same way: one more stone makes an open three.' },
  { row: 'OXXXO', answer: 'Dead', engine: Shape.None, why: 'Blocked at both ends with no room for five.' },
  { row: 'OXXXXO', answer: 'Dead', engine: Shape.None, why: 'Four stones, but no room for a fifth. It threatens nothing.' },
];
export function shapeItem(card = pick(SHAPE_CARDS)): Item {
  const cells = emptyBoard(), p = pick([1, 2] as const), len = card.row.length;
  const [dx, dy] = pick([[1, 0], [0, 1], [1, 1], [1, -1]]);
  const row = Math.random() < 0.5 ? card.row : [...card.row].reverse().join('');
  const start = (d: number) => d === 0 ? 3 + Math.floor(Math.random() * 9) : 3 + Math.floor(Math.random() * (10 - len));
  const c0 = start(dx), r0 = dy < 0 ? 14 - start(1) : start(dy), stones: number[] = [];
  [...row].forEach((ch, k) => {
    const i = at(c0 + dx * k, r0 + dy * k);
    if (ch === 'X') { cells[i] = p; stones.push(i); }
    if (ch === 'O') cells[i] = 3 - p;
  });
  return { id: 'shape', skill: 'shapes', mode: 'shape', p, n: 1, s: [], cells, shape: { answer: card.answer, why: card.why, stones } };
}

/* ---- building sets ---- */
const lastSeen = new Set<string>();
/** Ten drills on one skill: reviews that are due, then new ones near the player's level, easiest first. */
export function practiceSet(s: Store, skill: Skill, size = 10): Item[] {
  if (skill === 'shapes') {
    let cards = shuffle(SHAPE_CARDS);
    while (cards.length < size) cards = cards.concat(shuffle(SHAPE_CARDS));
    return cards.slice(0, size).map(shapeItem);
  }
  const pool = PUZZLES.filter((z) => z.t === skill), str = strength(s, skill) ?? 0.4;
  const top = str > 0.8 ? 3 : str > 0.55 ? 2 : 1;
  const due = pool.filter((z) => (s.review[z.id]?.due ?? Infinity) <= Date.now());
  const fits = shuffle(pool.filter((z) => !due.includes(z)))
    .sort((a, b) => Number(a.d > top) - Number(b.d > top) || Number(lastSeen.has(a.id)) - Number(lastSeen.has(b.id)));
  const set = [...due, ...fits].slice(0, size);
  set.forEach((z) => lastSeen.add(z.id));
  return set.sort((a, b) => a.d - b.d).map((z) => toItem(z));
}
export const dueCount = (s: Store) => PUZZLES.filter((z) => (s.review[z.id]?.due ?? Infinity) <= Date.now()).length;

/** Skills in the order they need work: untried ones in teaching order, then weakest first. */
export function weakest(s: Store): Skill[] {
  return THEMES.map((t, k) => ({ id: t.id, v: strength(s, t.id) ?? 0.5 + k / 100 })).sort((a, b) => a.v - b.v).map((x) => x.id);
}
/** Daily mix: due reviews first, then the skills that need it most. */
export function dailySet(s: Store): Item[] {
  const due = shuffle(PUZZLES.filter((z) => (s.review[z.id]?.due ?? Infinity) <= Date.now())).slice(0, 5).map((z) => toItem(z));
  const used = new Set(due.map((d) => d.id)), out = [...due];
  for (const k of [...weakest(s).slice(0, 5), ...weakest(s)]) {
    if (out.length >= 10) break;
    const next = practiceSet(s, k, 6).find((i) => i.mode === 'shape' || !used.has(i.id));
    if (next) { used.add(next.id); out.push(next); }
  }
  return out;
}
export const sprintSet = (): Item[] =>
  shuffle(PUZZLES.filter((z) => ['five', 'block', 'openfour', 'hold', 'fork'].includes(z.t) && z.d < 3)).map((z) => toItem(z));
