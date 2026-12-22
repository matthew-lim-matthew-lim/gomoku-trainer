/** Merges generator output into src/content/puzzles.json: dedupes, caps each theme and sorts easiest first. */
import { readFileSync, writeFileSync } from 'node:fs';
import { Theme } from '../src/engine/puzzles';

interface Raw { t: Theme; p: 1 | 2; n: number; s: number[]; b: number[]; w: number[] }
const CAP: Record<Theme, number> = { five: 28, block: 28, openfour: 28, hold: 32, fork: 36, vcf: 40, vct: 36, defend: 32, counter: 24, scan3: 24, scan4: 24 };
const seen = new Set<string>();
const byTheme = new Map<Theme, Raw[]>();
for (const file of process.argv.slice(2).filter((a) => a !== '--')) {
  for (const r of JSON.parse(readFileSync(file, 'utf8')) as Raw[]) {
    if ((r.t === 'vcf' || r.t === 'vct') && r.s.length > 3) continue; // same limit as classify()
    const key = r.t + '|' + r.b + '|' + r.w;
    if (seen.has(key)) continue;
    seen.add(key);
    byTheme.set(r.t, [...(byTheme.get(r.t) ?? []), r]);
  }
}
const lines: string[] = [];
for (const [t, list] of byTheme) {
  const weight = (r: Raw) => r.n * 12 + r.b.length + r.w.length;
  list.sort((x, y) => weight(x) - weight(y));
  // Keep an even spread of difficulty when there are more than we need.
  const step = Math.max(1, list.length / CAP[t]);
  for (let i = 0, k = 0; i < list.length && k < CAP[t]; i += step, k++) {
    const r = list[Math.floor(i)];
    const d = k < CAP[t] / 3 ? 1 : k < (CAP[t] * 2) / 3 ? 2 : 3;
    lines.push(JSON.stringify({ id: `${t}-${k + 1}`, t, d, p: r.p, n: r.n, s: r.s, b: r.b, w: r.w }));
  }
  console.log(t, Math.min(list.length, CAP[t]), 'of', list.length);
}
writeFileSync(new URL('../src/content/puzzles.json', import.meta.url), `[\n${lines.join(',\n')}\n]\n`);
