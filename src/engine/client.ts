import EngineWorker from './worker?worker&inline';
import { Api, Call, run } from './api';

type Waiting = { call: Call; ok: (v: unknown) => void; no: (e: Error) => void };
const waiting = new Map<number, Waiting>();
let worker: Worker | null = null, next = 1;

function fallBack() {
  worker = null;
  for (const [id, w] of waiting) { waiting.delete(id); onPage(w); }
}
const onPage = (w: Waiting) => setTimeout(() => { try { w.ok(run(w.call)); } catch (e) { w.no(e as Error); } }, 20);

try {
  worker = new EngineWorker();
  worker.onmessage = (e: MessageEvent<{ id: number; value?: unknown; error?: string }>) => {
    const w = waiting.get(e.data.id);
    waiting.delete(e.data.id);
    if (e.data.error) w?.no(new Error(e.data.error)); else w?.ok(e.data.value);
  };
  worker.onerror = fallBack; // Workers blocked here: run on the page instead.
} catch { worker = null; }

export function ask<K extends keyof Api>(fn: K, ...args: Parameters<Api[K]>): Promise<ReturnType<Api[K]>> {
  return new Promise((ok, no) => {
    const call = { id: next++, fn, args } as unknown as Call;
    const w: Waiting = { call, ok: ok as (v: unknown) => void, no };
    if (!worker) return void onPage(w);
    waiting.set(call.id, w);
    worker.postMessage(call);
  });
}
