import { useSyncExternalStore } from 'react';
import type { Level, Rating } from './engine/analysis';
import type { Player } from './engine/board';
import type { Skill } from './content/themes';

export interface SavedGame { moves: number[]; me: Player | 0; level: Level; start: number; ratings: Record<number, Rating>; over: boolean }
/** A position from the player's own games. `goal` says what a right answer must do. */
export interface OwnPuzzle { id: string; b: number[]; w: number[]; p: Player; goal: 'win' | 'hold'; s: number[] }
export interface Store {
  v: 1;
  lessons: Record<string, true>;
  skills: Partial<Record<Skill, { seen: number; recent: (0 | 1)[] }>>;
  review: Record<string, { box: number; due: number }>;
  days: string[];
  mine: OwnPuzzle[];
  sprint: number;
  settings: { confirm: boolean; coach: boolean; pause: boolean; coords: boolean };
  game: SavedGame | null;
}
const KEY = 'gomoku-trainer';
const blank = (): Store => ({
  v: 1, lessons: {}, skills: {}, review: {}, days: [], mine: [], sprint: 0,
  settings: { confirm: true, coach: true, pause: true, coords: true }, game: null,
});

function load(): Store {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    const d = blank();
    if (raw?.v === 1) return { ...d, ...raw, settings: { ...d.settings, ...raw.settings } };
  } catch { /* storage blocked or damaged: start fresh */ }
  return blank();
}
let state = load();
const listeners = new Set<() => void>();
export const getStore = () => state;
export function update(change: (s: Store) => Partial<Store>) {
  state = { ...state, ...change(state) };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* keep going in memory */ }
  listeners.forEach((f) => f());
}
export const useStore = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, getStore);
export const resetProgress = () => update((s) => ({ ...blank(), settings: s.settings }));

const DAY = 86400000;
export const dayKey = (t = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const markDay = () => update((s) => (s.days.includes(dayKey()) ? {} : { days: [...s.days, dayKey()].slice(-400) }));

/** Consecutive days practised, counting back from today (or yesterday if today is still empty). */
export function streak(days: readonly string[], now = Date.now()): number {
  const set = new Set(days);
  const back = (n: number) => { const d = new Date(now); d.setDate(d.getDate() - n); return dayKey(d.getTime()); };
  let n = 0, from = set.has(back(0)) ? 0 : 1;
  while (set.has(back(from + n))) n++;
  return n;
}

const GAPS = [0, 1, 3, 7, 16, 35];
/** Record a drill answer. Misses come back tomorrow, then at growing gaps until learned. */
export function record(skill: Skill | null, puzzleId: string | null, right: boolean, now = Date.now()) {
  markDay();
  update((s) => {
    const out: Partial<Store> = {};
    if (skill) {
      const old = s.skills[skill] ?? { seen: 0, recent: [] };
      out.skills = { ...s.skills, [skill]: { seen: old.seen + 1, recent: [...old.recent, right ? 1 : 0].slice(-20) as (0 | 1)[] } };
    }
    if (puzzleId) {
      const was = s.review[puzzleId], review = { ...s.review };
      if (!right) review[puzzleId] = { box: 1, due: now + DAY * GAPS[1] };
      else if (was) {
        if (was.box + 1 >= GAPS.length) delete review[puzzleId];
        else review[puzzleId] = { box: was.box + 1, due: now + DAY * GAPS[was.box + 1] };
      }
      out.review = review;
    }
    return out;
  });
}
/** 0 to 1, or null before there is enough to go on. */
export const strength = (s: Store, k: Skill): number | null => {
  const r = s.skills[k]?.recent;
  return r && r.length >= 3 ? r.reduce<number>((x, y) => x + y, 0) / r.length : null;
};
export function addOwn(p: Omit<OwnPuzzle, 'id'>) {
  const id = 'own-' + p.p + p.b.join('.') + '_' + p.w.join('.');
  update((s) => (s.mine.some((m) => m.id === id) ? {} : { mine: [...s.mine, { ...p, id }].slice(-60) }));
}
export const removeOwn = (id: string) => update((s) => ({ mine: s.mine.filter((m) => m.id !== id) }));
