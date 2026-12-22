/** Board basics: a 15x15 board stored as a flat array. Freestyle rules: five or more in a row wins. */
export const N = 15;
export const CELLS = N * N;
export const CENTRE = 112;

export type Player = 1 | 2; // 1 = Black, 2 = White
export type Board = Uint8Array;

export const DIRS: readonly [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];

export const emptyBoard = (): Board => new Uint8Array(CELLS);
export const other = (p: Player): Player => (p === 1 ? 2 : 1);
export const colourName = (p: Player) => (p === 1 ? 'Black' : 'White');
export const colOf = (i: number) => i % N;
export const rowOf = (i: number) => Math.floor(i / N);
export const at = (col: number, row: number) => row * N + col;

/** Renju-style coordinates: columns A to O, rows 1 (bottom) to 15 (top). */
export const coord = (i: number) => String.fromCharCode(65 + colOf(i)) + (N - rowOf(i));
export function parseCoord(s: string): number {
  const col = s.toUpperCase().charCodeAt(0) - 65;
  const row = N - Number(s.slice(1));
  if (!(col >= 0 && col < N && row >= 0 && row < N)) throw new Error(`Bad coordinate ${s}`);
  return at(col, row);
}

export function boardFrom(black: string, white: string): Board {
  const b = emptyBoard();
  const put = (list: string, p: Player) => {
    for (const s of list.split(' ').filter(Boolean)) {
      const i = parseCoord(s);
      if (b[i]) throw new Error(`Two stones on ${s}`);
      b[i] = p;
    }
  };
  put(black, 1);
  put(white, 2);
  return b;
}

export function boardFromMoves(moves: readonly number[]): Board {
  const b = emptyBoard();
  moves.forEach((m, i) => { b[m] = i % 2 === 0 ? 1 : 2; });
  return b;
}

/** RAYS[cell * 4 + dir] = the cells at offsets -4..-1 and 1..4 along that line, -1 when off the board. */
export const RAYS: Int16Array[] = [];
for (let i = 0; i < CELLS; i++) {
  for (const [dx, dy] of DIRS) {
    const ray = new Int16Array(8);
    let k = 0;
    for (let o = -4; o <= 4; o++) {
      if (o === 0) continue;
      const c = colOf(i) + dx * o, r = rowOf(i) + dy * o;
      ray[k++] = c >= 0 && c < N && r >= 0 && r < N ? at(c, r) : -1;
    }
    RAYS.push(ray);
  }
}

/** The stones of a winning line through `i`, or null. */
export function winningLine(b: Board, i: number): number[] | null {
  const p = b[i];
  if (!p) return null;
  for (const [dx, dy] of DIRS) {
    const line = [i];
    for (const s of [-1, 1]) {
      for (let k = 1; ; k++) {
        const c = colOf(i) + dx * k * s, r = rowOf(i) + dy * k * s;
        if (c < 0 || c >= N || r < 0 || r >= N || b[at(c, r)] !== p) break;
        line.push(at(c, r));
      }
    }
    if (line.length >= 5) return line.sort((x, y) => x - y);
  }
  return null;
}

/** The eight board symmetries, used to stop drills being memorised by position. */
export function symmetry(k: number): (i: number) => number {
  return (i) => {
    let c = colOf(i), r = rowOf(i);
    if (k & 4) c = N - 1 - c;
    for (let t = 0; t < (k & 3); t++) [c, r] = [N - 1 - r, c];
    return at(c, r);
  };
}
