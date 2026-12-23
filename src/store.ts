import { useSyncExternalStore } from 'react';
import type { Level, Rating } from './engine/analysis';
import type { Player } from './engine/board';
import type { Skill } from './content/themes';
import type { Theme } from './engine/puzzles';
import type { Puzzle } from './drills';

export interface SavedGame { moves: number[]; me: Player | 0; level: Level; start: number; ratings: Record<number, Rating>; over: boolean }
/** A position from the player's own games. `goal` says what a right answer must do. */
export interface OwnPuzzle { id: string; b: number[]; w: number[]; p: Player; goal: 'win' | 'hold'; s: number[]; skill?: Theme }
export interface SkillRecord { seen: number; recent: (0 | 1)[]; rating?: number; last?: number }
export interface Store {
  v: 1;
  lessons: Record<string, true>;
  skills: Partial<Record<Skill, SkillRecord>>;
  review: Record<string, { box: number; due: number }>;
  solved: string[];   // built-in positions already answered, so new ones come first
  kept: Puzzle[];     // positions made on this device that were missed and are due again
  days: string[];
  mine: OwnPuzzle[];
  sprint: number;
  settings: { confirm: boolean; coach: boolean; pause: boolean; coords: boolean };
  game: SavedGame | null;
}
const KEY = 'gomoku-trainer';
const blank = (): Store => ({
  v: 1, lessons: {}, skills: {}, review: {}, solved: [], kept: [], days: [], mine: [], sprint: 0,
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

/* ---- skill ratings: like a chess rating, on the same scale as the positions ---- */
export const START = 900;
/** Older progress has no rating, so the first one comes from its share of right answers. */
export function ratingOf(s: Store, k: Skill): number {
  const r = s.skills[k];
  if (r?.rating) return r.rating;
  return r && r.recent.length >= 3 ? 800 + 500 * (r.recent.reduce<number>((x, y) => x + y, 0) / r.recent.length) : START;
}
/** Shown to the player as 1 to 10. */
export const levelOf = (rating: number) => Math.min(10, Math.max(1, 1 + Math.floor((rating - 860) / 90)));

/** New rating after one answer. A slow right answer earns half; a right answer never costs. */
export function rate(rating: number, puzzle: number, right: boolean, slow: boolean, seen: number): number {
  const expected = 1 / (1 + 10 ** ((puzzle - rating) / 400)), k = seen < 20 ? 40 : 24;
  const change = right ? k * (1 - expected) * (slow ? 0.5 : 1) : -k * expected;
  return Math.min(2000, Math.max(700, rating + change));
}

const GAPS = [0, 1, 3, 7, 16, 35];
/** A mistake from the player's own game is learned after three right answers, days apart. */
const OWN_BOXES = 3;
export interface Answer { puzzle?: number; slow?: boolean; keep?: Puzzle }
/** Record a drill answer. Misses come back tomorrow, then at growing gaps until learned. */
export function record(skill: Skill | null, puzzleId: string | null, right: boolean, now = Date.now(), { puzzle, slow = false, keep }: Answer = {}) {
  markDay();
  update((s) => {
    const out: Partial<Store> = {};
    if (skill) {
      const old = s.skills[skill] ?? { seen: 0, recent: [] }, was = ratingOf(s, skill);
      out.skills = { ...s.skills, [skill]: {
        seen: old.seen + 1, recent: [...old.recent, right ? 1 : 0].slice(-20) as (0 | 1)[], last: now,
        rating: rate(was, puzzle ?? was, right, slow, old.seen),
      } };
    }
    if (puzzleId) {
      const own = s.mine.some((m) => m.id === puzzleId);
      const was = s.review[puzzleId] ?? (own ? { box: 0, due: now } : undefined), review = { ...s.review };
      const top = own ? OWN_BOXES : GAPS.length;
      let learned = false;
      if (!right) review[puzzleId] = { box: 1, due: now + DAY * GAPS[1] };
      else if (was && was.due <= now) { // Solving it again early does not count towards learning it.
        learned = was.box + 1 >= top;
        if (learned) delete review[puzzleId];
        else review[puzzleId] = { box: was.box + 1, due: now + DAY * GAPS[was.box + 1] };
      }
      out.review = review;
      if (own && learned) out.mine = s.mine.filter((m) => m.id !== puzzleId);
      if (keep && !right && !s.kept.some((z) => z.id === keep.id)) out.kept = [...s.kept, keep].slice(-150);
      else if (learned) out.kept = s.kept.filter((z) => z.id !== puzzleId);
      if (!own && !keep && !s.solved.includes(puzzleId)) out.solved = [...s.solved, puzzleId];
    }
    return out;
  });
}
export const isDue = (s: Store, id: string, now = Date.now()) => (s.review[id]?.due ?? Infinity) <= now;
/** Own positions are due from the moment they are saved. */
export const ownDue = (s: Store, now = Date.now()) => s.mine.filter((m) => !s.review[m.id] || isDue(s, m.id, now));
export function addOwn(p: Omit<OwnPuzzle, 'id'>) {
  const id = 'own-' + p.p + p.b.join('.') + '_' + p.w.join('.');
  update((s) => (s.mine.some((m) => m.id === id) ? {} : { mine: [...s.mine, { ...p, id }].slice(-60) }));
}
