/**
 * New drill positions, made on this device while the person is on a practice screen.
 * They are kept apart from progress: losing them costs nothing, more get made.
 */
import { useSyncExternalStore } from 'react';
import { askLater } from './engine/client';
import type { Raw } from './engine/generate';
import type { Theme } from './engine/puzzles';
import type { Puzzle } from './drills';
import { getStore, update } from './store';

const KEY = 'gomoku-fresh', EACH = 8, GAMES_A_VISIT = 60;
const ALL: Theme[] = ['scan3', 'scan4', 'five', 'block', 'hold', 'counter', 'defend', 'openfour', 'fork', 'vcf', 'vct'];

let bank: Puzzle[] = [];
try { bank = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Puzzle[]; } catch { /* none saved */ }
if (!Array.isArray(bank)) bank = [];
const listeners = new Set<() => void>();
function set(next: Puzzle[]) {
  bank = next;
  try { localStorage.setItem(KEY, JSON.stringify(bank)); } catch { /* keep going in memory */ }
  listeners.forEach((f) => f());
}
export const freshPuzzles = () => bank;
export const useFresh = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, freshPuzzles);
export const dropFresh = (id: string) => { if (bank.some((z) => z.id === id)) set(bank.filter((z) => z.id !== id)); };
export const stamp = (r: Raw): Puzzle => ({ ...r, id: `f-${r.t}-${r.p}${r.b.join('.')}_${r.w.join('.')}`, d: 2 });

let wanted = false, running = false, games = 0;
/** Turn background making on or off. It stops by itself once there is a good stock. */
export function makeFresh(on: boolean) {
  wanted = on;
  if (on) void work();
}
async function work() {
  if (running) return;
  running = true;
  try {
    // Mistakes saved before skills were recorded get theirs now.
    for (const m of getStore().mine.filter((x) => !x.skill)) {
      const cells = new Uint8Array(225);
      m.b.forEach((i) => { cells[i] = 1; }); m.w.forEach((i) => { cells[i] = 2; });
      const skill = await askLater('skillOf', cells, m.p, m.goal, m.s[0]);
      update((s) => ({ mine: s.mine.map((x) => (x.id === m.id ? { ...x, skill } : x)) }));
    }
    while (wanted && !document.hidden && games < GAMES_A_VISIT) {
      const short = ALL.filter((t) => bank.filter((z) => z.t === t).length < EACH);
      if (!short.length) break;
      // A few at a time, picked at random, so one rare skill does not hold up the rest.
      const want = short.sort(() => Math.random() - 0.5).slice(0, 3);
      games++;
      const made = (await askLater('mine', want)).map(stamp).filter((z) => !bank.some((x) => x.id === z.id));
      if (made.length) set([...bank, ...made]);
    }
  } catch { games = GAMES_A_VISIT; /* no worker here: the built-in positions still work */ }
  running = false;
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (wanted && !document.hidden) void work(); });
