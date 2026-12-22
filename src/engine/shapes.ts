/**
 * Shape recognition. For a stone at the centre of a 9-cell window we look at the eight
 * neighbours (own / empty / blocked) and classify what that line now is. There are only
 * 3^8 = 6561 windows, so every answer is precomputed.
 */
import { Board, CELLS, Player, RAYS } from './board';

export enum Shape {
  None = 0,
  Two = 1,        // can still become a closed three
  OpenTwo = 2,    // one move from an open three
  ClosedThree = 3,// one move from a simple four
  OpenThree = 4,  // one move from an open four
  Four = 5,       // one point completes five
  OpenFour = 6,   // two or more points complete five
  Five = 7,
}

const COUNT = 6561;
const POW = [1, 3, 9, 27, 81, 243, 729, 2187];
const SHAPE = new Uint8Array(COUNT);
/** Bitmask of neighbour slots which, when filled, complete five. */
const FIVE_MASK = new Uint8Array(COUNT);
/** Bitmask of neighbour slots which, when filled, raise the shape to an open four. */
const OPEN4_MASK = new Uint8Array(COUNT);

const digit = (code: number, k: number) => Math.floor(code / POW[k]) % 3;

(function build() {
  const done = new Uint8Array(COUNT);
  const visit = (code: number): number => {
    if (done[code]) return SHAPE[code];
    let run = 1;
    for (let k = 3; k >= 0 && digit(code, k) === 1; k--) run++;
    for (let k = 4; k < 8 && digit(code, k) === 1; k++) run++;
    let shape = Shape.None;
    if (run >= 5) shape = Shape.Five;
    else {
      let fives = 0, best = Shape.None;
      for (let k = 0; k < 8; k++) {
        if (digit(code, k) !== 0) continue;
        const next = visit(code + POW[k]);
        if (next === Shape.Five) { fives++; FIVE_MASK[code] |= 1 << k; }
        else if (next === Shape.OpenFour) OPEN4_MASK[code] |= 1 << k;
        if (next > best) best = next;
      }
      if (fives >= 2) shape = Shape.OpenFour;
      else if (fives === 1) shape = Shape.Four;
      else if (best === Shape.OpenFour) shape = Shape.OpenThree;
      else if (best === Shape.Four) shape = Shape.ClosedThree;
      else if (best === Shape.OpenThree) shape = Shape.OpenTwo;
      else if (best === Shape.ClosedThree) shape = Shape.Two;
    }
    done[code] = 1;
    SHAPE[code] = shape;
    return shape;
  };
  for (let c = 0; c < COUNT; c++) visit(c);
})();

function codeAt(b: Board, i: number, dir: number, p: Player): number {
  const ray = RAYS[i * 4 + dir];
  let code = 0;
  for (let k = 0; k < 8; k++) {
    const j = ray[k];
    const v = j < 0 ? 2 : b[j] === 0 ? 0 : b[j] === p ? 1 : 2;
    code += v * POW[k];
  }
  return code;
}

/** Shape of the line through `i` in direction `dir`, treating `i` as p's stone. */
export const shapeAt = (b: Board, i: number, dir: number, p: Player): Shape => SHAPE[codeAt(b, i, dir, p)];

/** Shapes in all four directions if p had a stone on `i`. */
export const shapesAt = (b: Board, i: number, p: Player): Shape[] =>
  [0, 1, 2, 3].map((d) => shapeAt(b, i, d, p));

function maskCells(i: number, dir: number, mask: number): number[] {
  const ray = RAYS[i * 4 + dir], out: number[] = [];
  for (let k = 0; k < 8; k++) if (mask & (1 << k)) out.push(ray[k]);
  return out;
}

/** Points that complete five through `i`, treating `i` as p's stone. */
export function fivePoints(b: Board, i: number, p: Player): number[] {
  const out = new Set<number>();
  for (let d = 0; d < 4; d++) {
    const m = FIVE_MASK[codeAt(b, i, d, p)];
    if (m) for (const c of maskCells(i, d, m)) out.add(c);
  }
  return [...out];
}

/** Points that make an open four through `i`, treating `i` as p's stone. */
export function openFourPoints(b: Board, i: number, p: Player): number[] {
  const out = new Set<number>();
  for (let d = 0; d < 4; d++) {
    const code = codeAt(b, i, d, p);
    if (SHAPE[code] === Shape.OpenThree) for (const c of maskCells(i, d, OPEN4_MASK[code])) out.add(c);
  }
  return [...out];
}

/** Every empty point where p completes five. */
export function winningPoints(b: Board, p: Player): number[] {
  const out: number[] = [];
  for (let i = 0; i < CELLS; i++) {
    if (b[i]) continue;
    for (let d = 0; d < 4; d++) if (shapeAt(b, i, d, p) === Shape.Five) { out.push(i); break; }
  }
  return out;
}

export type MoveKind =
  | 'five' | 'open four' | 'double four' | 'four-three' | 'double three'
  | 'four' | 'open three' | 'closed three' | 'open two' | 'quiet';

/** Names the strongest thing a stone on `i` makes. */
export function moveKind(b: Board, i: number, p: Player): MoveKind {
  const s = shapesAt(b, i, p);
  const n = (x: Shape) => s.filter((v) => v === x).length;
  if (n(Shape.Five)) return 'five';
  if (n(Shape.OpenFour)) return 'open four';
  if (n(Shape.Four) >= 2) return 'double four';
  if (n(Shape.Four) && n(Shape.OpenThree)) return 'four-three';
  if (n(Shape.OpenThree) >= 2) return 'double three';
  if (n(Shape.Four)) return 'four';
  if (n(Shape.OpenThree)) return 'open three';
  if (n(Shape.ClosedThree)) return 'closed three';
  if (n(Shape.OpenTwo)) return 'open two';
  return 'quiet';
}

/** Every point where p could make the given kind of single-direction shape. */
export function pointsMaking(b: Board, p: Player, shape: Shape): number[] {
  const out: number[] = [];
  for (let i = 0; i < CELLS; i++) if (!b[i] && shapesAt(b, i, p).includes(shape)) out.push(i);
  return out;
}

/**
 * A position for searching: window codes for both players are kept up to date as stones
 * come and go, so a shape lookup is one table read.
 */
export class Pos {
  readonly cells: Uint8Array;
  private readonly codes = [new Uint16Array(CELLS * 4), new Uint16Array(CELLS * 4)];
  constructor(b: Board) {
    this.cells = b.slice();
    for (let i = 0; i < CELLS; i++) for (let d = 0; d < 4; d++) {
      this.codes[0][i * 4 + d] = codeAt(b, i, d, 1);
      this.codes[1][i * 4 + d] = codeAt(b, i, d, 2);
    }
  }
  private shift(i: number, p: Player, sign: number) {
    const own = this.codes[p - 1], opp = this.codes[2 - p];
    for (let d = 0; d < 4; d++) {
      const ray = RAYS[i * 4 + d];
      for (let k = 0; k < 8; k++) {
        const j = ray[k];
        if (j < 0) continue;
        // Cell j sees i in the mirrored slot.
        const w = POW[7 - k] * sign, at = j * 4 + d;
        own[at] += w;
        opp[at] += 2 * w;
      }
    }
  }
  place(i: number, p: Player) { this.cells[i] = p; this.shift(i, p, 1); }
  remove(i: number) { const p = this.cells[i] as Player; this.cells[i] = 0; this.shift(i, p, -1); }
  shape(i: number, d: number, p: Player): Shape { return SHAPE[this.codes[p - 1][i * 4 + d]]; }
  /** Strongest single-line shape p gets on i. */
  best(i: number, p: Player): Shape {
    const c = this.codes[p - 1], k = i * 4;
    return Math.max(SHAPE[c[k]], SHAPE[c[k + 1]], SHAPE[c[k + 2]], SHAPE[c[k + 3]]);
  }
  fivePoints(i: number, p: Player): number[] {
    const out: number[] = [];
    for (let d = 0; d < 4; d++) {
      const m = FIVE_MASK[this.codes[p - 1][i * 4 + d]];
      if (m) for (const c of maskCells(i, d, m)) if (!out.includes(c)) out.push(c);
    }
    return out;
  }
  /** Empty points where p's strongest shape is exactly `shape`. */
  points(p: Player, shape: Shape): number[] {
    const out: number[] = [];
    for (let i = 0; i < CELLS; i++) if (!this.cells[i] && this.best(i, p) === shape) out.push(i);
    return out;
  }
}
