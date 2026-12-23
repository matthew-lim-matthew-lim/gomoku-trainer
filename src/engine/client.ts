import EngineWorker from './worker?worker&inline';
import { Api, Call, run } from './api';

type Waiting = { call: Call; ok: (v: unknown) => void; no: (e: Error) => void };
export type Ask = <K extends keyof Api>(fn: K, ...args: Parameters<Api[K]>) => Promise<ReturnType<Api[K]>>;

const onPage = (w: Waiting) => setTimeout(() => { try { w.ok(run(w.call)); } catch (e) { w.no(e as Error); } }, 20);

/** Starts an engine worker. `instead` handles calls when workers are blocked in this browser. */
function connect(instead: (w: Waiting) => void): Ask {
  const waiting = new Map<number, Waiting>();
  let worker: Worker | null = null, next = 1;
  try {
    worker = new EngineWorker();
    worker.onmessage = (e: MessageEvent<{ id: number; value?: unknown; error?: string }>) => {
      const w = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      if (e.data.error) w?.no(new Error(e.data.error)); else w?.ok(e.data.value);
    };
    worker.onerror = () => {
      worker = null;
      for (const [id, w] of waiting) { waiting.delete(id); instead(w); }
    };
  } catch { worker = null; }
  return (fn, ...args) => new Promise((ok, no) => {
    const call = { id: next++, fn, args } as unknown as Call;
    const w: Waiting = { call, ok: ok as (v: unknown) => void, no };
    if (!worker) return void instead(w);
    waiting.set(call.id, w);
    worker.postMessage(call);
  });
}

/** Answers the person is waiting for. Falls back to running on the page. */
export const ask: Ask = connect(onPage);

/** Slow work nobody is waiting for. It has its own worker, and is skipped where workers are blocked. */
let spare: Ask | null = null;
export const askLater: Ask = (fn, ...args) => (spare ??= connect((w) => w.no(new Error('No worker'))))(fn, ...args);
