import { Call, run } from './api';
const scope = self as unknown as { onmessage: (e: MessageEvent<Call>) => void; postMessage(m: unknown): void };
scope.onmessage = (e) => {
  try { scope.postMessage({ id: e.data.id, value: run(e.data) }); }
  catch (err) { scope.postMessage({ id: e.data.id, error: String(err) }); }
};
