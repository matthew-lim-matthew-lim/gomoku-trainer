import raw from './content/puzzles.json';
import { Board, Player, at, emptyBoard, symmetry } from './engine/board';
import { Shape } from './engine/shapes';
import type { Theme } from './engine/puzzles';
import { OwnPuzzle, Store, isDue, ownDue, ratingOf } from './store';
import { freshPuzzles } from './fresh';
import { NO_HINT, Skill, THEMES } from './content/themes';

export interface Puzzle { id: string; t: Theme; d: 1 | 2 | 3; p: Player; n: number; s: number[]; b: number[]; w: number[] }
export const PUZZLES = raw as Puzzle[];

export type Mode = 'point' | 'hold' | 'attack' | 'scan' | 'shape';
export interface Item {
  id: string; skill: Skill | null; mode: Mode; p: Player; n: number; s: number[]; cells: Board;
  r: number;            // how hard it is
  own?: 'win' | 'hold'; shape?: ShapeCard;
  fresh?: Puzzle;       // made on this device, so a miss has to save the position itself
  blind?: boolean;      // the question does not say what to look for
  again?: boolean;      // a repeat straight after a miss, which does not count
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
  return { id: z.id, skill: z.t, mode: MODE[z.t], p: z.p, n: z.n, s: z.s.map(f), cells, r: difficulty(z), ...(z.id.startsWith('f-') && { fresh: z }) };
}
/** Turned a different way each time, so the pattern is learned and not the spot on the board. */
export function ownItem(z: OwnPuzzle, sym = Math.floor(Math.random() * 8)): Item {
  const f = symmetry(sym), cells = emptyBoard();
  z.b.forEach((i) => { cells[f(i)] = 1; });
  z.w.forEach((i) => { cells[f(i)] = 2; });
  return { id: z.id, skill: null, mode: z.goal === 'win' ? 'attack' : 'hold', p: z.p, n: 0, s: z.s.map(f), cells, r: 1200, own: z.goal };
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
  // Gaps and blocked ends are what make a shape hard to name.
  const r = 950 + (/X\.+X/.test(card.row) ? 200 : 0) + (card.row.includes('O') ? 150 : 0);
  return { id: 'shape', r, skill: 'shapes', mode: 'shape', p, n: 1, s: [], cells, shape: { answer: card.answer, why: card.why, stones } };
}

/* ---- how hard a position is, on the same scale as the player's rating ---- */
const EASY = 800, HARD = 1700;
const weight = (z: Pick<Puzzle, 'n' | 'b' | 'w'>) => z.n * 12 + z.b.length + z.w.length;
const SCALE = new Map<Theme, number[]>();
PUZZLES.forEach((z) => SCALE.set(z.t, [...(SCALE.get(z.t) ?? []), weight(z)]));
SCALE.forEach((w) => w.sort((a, b) => a - b));
/** Longer wins on busier boards rate higher, placed against the built-in positions for that skill. */
export function difficulty(z: Pick<Puzzle, 't' | 'n' | 'b' | 'w'>): number {
  const all = SCALE.get(z.t)!, w = weight(z), top = all[all.length - 1];
  if (w > top) return Math.min(1900, HARD + (w - top) * 8);
  const below = all.filter((x) => x < w).length, same = all.filter((x) => x === w).length;
  return Math.round(EASY + (HARD - EASY) * ((below + same / 2) / all.length));
}

/* ---- building sets ---- */
const lastSeen = new Set<string>();
const known = (s: Store) => [...PUZZLES, ...s.kept];
const duePuzzles = (s: Store) => known(s).filter((z) => isDue(s, z.id));

/** Ten drills on one skill: reviews that are due, then new positions around the player's level, easiest first. */
export function practiceSet(s: Store, skill: Skill, size = 10): Item[] {
  if (skill === 'shapes') {
    let cards = shuffle(SHAPE_CARDS);
    while (cards.length < size) cards = cards.concat(shuffle(SHAPE_CARDS));
    return cards.slice(0, size).map(shapeItem);
  }
  const mine = ratingOf(s, skill), solved = new Set(s.solved);
  const set = duePuzzles(s).filter((z) => z.t === skill).slice(0, size);
  const pool = [...PUZZLES, ...freshPuzzles()].filter((z) => z.t === skill && !set.includes(z))
    .map((z) => ({ z, r: difficulty(z), tired: (solved.has(z.id) ? 500 : 0) + (lastSeen.has(z.id) ? 800 : 0) }));
  for (const from = set.length; set.length < size && pool.length;) {
    // Warm up a little below the player's level and finish a little above it.
    const aim = mine - 180 + 330 * ((set.length - from) / Math.max(1, size - from - 1));
    const cost = pool.map((x) => Math.abs(x.r - aim) + x.tired + Math.random() * 100);
    set.push(...pool.splice(cost.indexOf(Math.min(...cost)), 1).map((x) => x.z));
  }
  set.forEach((z) => lastSeen.add(z.id));
  return set.sort((a, b) => difficulty(a) - difficulty(b)).map((z) => toItem(z));
}
export const dueCount = (s: Store) => duePuzzles(s).length + ownDue(s).length;

const DAY = 86400000;
/** Skills in the order they need work: low level first, moved up by mistakes in games and by time away. */
export function weakest(s: Store, now = Date.now()): Skill[] {
  const need = (id: Skill, k: number) => {
    const r = s.skills[id], games = s.mine.filter((m) => m.skill === id).length;
    const away = r?.last ? (now - r.last) / DAY : 0;
    // Untried skills come in teaching order.
    return ratingOf(s, id) + (r ? 0 : k) - Math.min(150, games * 50) - Math.min(120, away * 8);
  };
  return THEMES.map((t, k) => ({ id: t.id, v: need(t.id, k) })).sort((a, b) => a.v - b.v).map((x) => x.id);
}

const canHide = (i: Item) => !i.own && !!i.skill && NO_HINT.includes(i.skill);
/** Daily mix: what is due, then the skills that need it most. The last few come without hints. */
export function dailySet(s: Store): Item[] {
  const out = shuffle([...duePuzzles(s).map((z) => () => toItem(z)), ...ownDue(s).map((z) => () => ownItem(z))]).slice(0, 5).map((f) => f());
  const used = new Set(out.map((d) => d.id));
  for (const k of [...weakest(s).slice(0, 5), ...weakest(s)]) {
    if (out.length >= 10) break;
    const next = practiceSet(s, k, 6).filter((i) => i.mode === 'shape' || !used.has(i.id)).at(k === 'shapes' ? 0 : 2);
    if (next) { used.add(next.id); out.push(next); }
  }
  const hide = new Set(out.filter(canHide).slice(-3));
  return [...out.filter((i) => !hide.has(i)), ...[...hide].map((i) => ({ ...i, blind: true }))];
}
/** Attack and defence mixed, weakest skills most often, and nothing says which is which. */
export function noHintSet(s: Store, size = 10): Item[] {
  const order = weakest(s).filter((k) => NO_HINT.includes(k));
  const side = (g: 'Attack' | 'Defend') => order.filter((k) => (THEMES.find((t) => t.id === k)!.group === 'Defend') === (g === 'Defend'));
  const used = new Set<string>(), out: Item[] = [];
  const queues = [side('Attack'), side('Defend')];
  for (let n = 0; out.length < size && n < size * 4; n++) {
    const q = queues[n % 2], k = q[Math.floor(Math.random() ** 1.5 * q.length)];
    const next = shuffle(practiceSet(s, k, 3)).find((i) => !used.has(i.id));
    if (next) { used.add(next.id); out.push({ ...next, blind: true }); }
  }
  return shuffle(out);
}
/** Positions from the player's own games, those due first. */
export function mistakeSet(s: Store): Item[] {
  const due = ownDue(s), ids = new Set(due.map((m) => m.id));
  return [...shuffle(due), ...shuffle(s.mine.filter((m) => !ids.has(m.id)))].slice(0, 10).map((z) => ownItem(z));
}
export const sprintSet = (): Item[] =>
  shuffle([...PUZZLES, ...freshPuzzles()].filter((z) => ['five', 'block', 'openfour', 'hold', 'fork'].includes(z.t) && difficulty(z) < 1400)).map((z) => toItem(z));

/** Seconds that count as a confident answer. */
const PAR: Record<Mode, number> = { shape: 10, point: 25, hold: 40, scan: 60, attack: 90 };
export const isSlow = (item: Item, ms: number) => ms > PAR[item.mode] * 1000;
