/** Everything the interface asks the engine to do. Runs in a worker so the page never freezes. */
import { Board, Player, other } from './board';
import { Level, chooseMove, critique, describe, lineText, rankMoves } from './analysis';
import { mineGame } from './generate';
import { DEEP, Theme, skillOf } from './puzzles';
import { findWin, toughestReply, winsWith } from './solver';

export const api = {
  choose: (b: Board, p: Player, level: Level) => chooseMove(b, p, level),
  critique: (b: Board, p: Player, m: number) => critique(b, p, m),
  hint: (b: Board, p: Player) => {
    const r = rankMoves(b, p)[0];
    const win = r.outcome === 'win' && r.line.length > 1 ? ` It starts a forced win: ${lineText(r.line)}.` : '';
    return { move: r.move, line: r.outcome === 'win' ? r.line : [], text: `${describe(b, r.move, p)}.${win}` };
  },
  /** The winning line that starts with m, if m wins by force. */
  winsWith: (b: Board, p: Player, m: number) => winsWith(b, p, m, DEEP),
  win: (b: Board, p: Player) => findWin(b, p, DEEP),
  reply: (b: Board, attacker: Player, last: number) => toughestReply(b, attacker, last, DEEP),
  /** New practice positions from one self-played game. */
  mine: (want: Theme[]) => mineGame(want),
  skillOf: (b: Board, p: Player, goal: 'win' | 'hold', best: number) => skillOf(b, p, goal, best),
  /** After p plays m, the opponent's forced win, if there is one. */
  punish: (b: Board, p: Player, m: number) => {
    const next = b.slice();
    next[m] = p;
    return findWin(next, other(p), DEEP);
  },
};
export type Api = typeof api;
export type Call = { [K in keyof Api]: { id: number; fn: K; args: Parameters<Api[K]> } }[keyof Api];
export const run = (c: Call): unknown => (api[c.fn] as (...a: unknown[]) => unknown)(...c.args);
