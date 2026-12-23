import { beforeEach, describe, expect, it } from 'vitest';
import { emptyBoard, winningLine } from '../src/engine/board';
import { mineGame } from '../src/engine/generate';
import { Theme, classify, skillOf } from '../src/engine/puzzles';
import { NO_HINT, THEMES } from '../src/content/themes';
import { PUZZLES, difficulty, dailySet, dueCount, mistakeSet, noHintSet, practiceSet, toItem, weakest } from '../src/drills';
import { stamp } from '../src/fresh';
import { START, Store, addOwn, getStore, levelOf, rate, ratingOf, record, resetProgress, update } from '../src/store';

const DAY = 86400000;
beforeEach(() => { resetProgress(); });
const withRating = (id: 'fork', rating: number): Store => ({ ...getStore(), skills: { [id]: { seen: 30, recent: [1, 1, 1], rating } } });

describe('skill ratings', () => {
  it('rise on right answers, less when slow, and fall on misses', () => {
    const fast = rate(1000, 1000, true, false, 5), slow = rate(1000, 1000, true, true, 5);
    expect(fast).toBeGreaterThan(slow);
    expect(slow).toBeGreaterThan(1000);
    expect(rate(1000, 1000, false, false, 5)).toBeLessThan(1000);
    expect(rate(1000, 1500, true, false, 5)).toBeGreaterThan(fast);
  });
  it('start from older progress that has no rating', () => {
    expect(ratingOf(getStore(), 'fork')).toBe(START);
    const old = { ...getStore(), skills: { fork: { seen: 10, recent: [1, 1, 1, 1, 0] as (0 | 1)[] } } };
    expect(ratingOf(old, 'fork')).toBe(1200);
    expect([levelOf(700), levelOf(START), levelOf(2000)]).toEqual([1, 1, 10]);
  });
  it('make sets harder', () => {
    const mean = (r: number) => { const x = practiceSet(withRating('fork', r), 'fork').map((i) => i.r); return x.reduce((a, b) => a + b) / x.length; };
    expect(mean(1600)).toBeGreaterThan(mean(900) + 200);
  });
});

describe('what to practise', () => {
  it('moves a skill up when the player gets it wrong in games', () => {
    THEMES.forEach((t) => record(t.id, null, true));
    const z = PUZZLES.find((x) => x.t === 'vct')!;
    const place = weakest(getStore()).indexOf('vct');
    addOwn({ b: z.b, w: z.w, p: z.p, goal: 'win', s: z.s, skill: 'vct' });
    expect(place).toBeGreaterThan(0);
    expect(weakest(getStore())[0]).toBe('vct');
  });
  it('keeps a game mistake until it is solved three times, days apart', () => {
    const z = PUZZLES.find((x) => x.t === 'vcf')!;
    addOwn({ b: z.b, w: z.w, p: z.p, goal: 'win', s: z.s });
    const { id } = getStore().mine[0];
    expect(dueCount(getStore())).toBe(1);
    expect(dailySet(getStore()).some((i) => i.id === id)).toBe(true);
    let now = Date.now();
    record(null, id, true, now);
    expect(dueCount(getStore())).toBe(0);
    record(null, id, true, now + 1000); // too soon to count
    expect(getStore().review[id].box).toBe(1);
    expect(mistakeSet(getStore())).toHaveLength(1);
    now += DAY; record(null, id, true, now);
    now += 3 * DAY; record(null, id, true, now);
    expect(getStore().mine).toHaveLength(0);
    expect(getStore().review[id]).toBeUndefined();
  });
  it('names the skill in positions from games', () => {
    for (const t of NO_HINT as Theme[]) {
      const z = PUZZLES.find((x) => x.t === t)!, goal = ['block', 'hold', 'counter', 'defend'].includes(t) ? 'hold' : 'win';
      // An open-four point can also be a double four, which counts as a fork.
      expect(t === 'openfour' ? ['openfour', 'fork'] : [t]).toContain(skillOf(toItem(z, 0).cells, z.p, goal, z.s[0]));
    }
  });
  it('mixes attack and defence without hints', () => {
    const set = noHintSet(getStore());
    expect(set).toHaveLength(10);
    expect(set.every((i) => i.blind && NO_HINT.includes(i.skill!))).toBe(true);
    expect(set.filter((i) => ['block', 'hold', 'counter', 'defend'].includes(i.skill!))).toHaveLength(5);
    expect(new Set(set.map((i) => i.id)).size).toBe(10);
  });
});

describe('positions made on the device', () => {
  it('are legal, correctly solved and rated', () => {
    let seed = 5;
    const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const made = [1, 2, 3].flatMap(() => mineGame(['block', 'hold', 'scan3', 'fork'], rnd)).map(stamp);
    expect(made.length).toBeGreaterThan(3);
    for (const z of made) {
      const b = emptyBoard();
      z.b.forEach((i) => { b[i] = 1; }); z.w.forEach((i) => { b[i] = 2; });
      expect(z.b.length - z.w.length).toBe(z.p === 1 ? 0 : 1);
      b.forEach((v, i) => { if (v) expect(winningLine(b, i)).toBeNull(); });
      expect(classify(b, z.p, new Set([z.t])).find((f) => f.theme === z.t)?.solutions).toEqual(z.s);
      expect(difficulty(z)).toBeGreaterThanOrEqual(800);
      expect(difficulty(z)).toBeLessThanOrEqual(1900);
    }
  }, 60000);
  it('are saved when missed, and come back until learned', () => {
    const z = { ...PUZZLES.find((x) => x.t === 'hold')!, id: 'f-hold-test' }, now = Date.now() - 2 * DAY;
    record('hold', z.id, false, now, { keep: z });
    expect(getStore().kept).toEqual([z]);
    expect(practiceSet(getStore(), 'hold').some((i) => i.id === z.id && i.fresh)).toBe(true);
    for (let k = 0; k < 6 && getStore().review[z.id]; k++) record('hold', z.id, true, getStore().review[z.id].due, { keep: z });
    expect(getStore().kept).toEqual([]);
  });
  it('built-in positions are not repeated while there are new ones', () => {
    update(() => ({ solved: PUZZLES.filter((z) => z.t === 'fork').slice(0, 12).map((z) => z.id) }));
    const solved = new Set(getStore().solved);
    expect(practiceSet(getStore(), 'fork').filter((i) => solved.has(i.id)).length).toBeLessThan(3);
  });
});
