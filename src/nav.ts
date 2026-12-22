import { useSyncExternalStore } from 'react';
export const route = () => (typeof location === 'undefined' ? '' : location.hash.slice(1)) || 'train';
export const useRoute = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, route);
/** Something for the next screen to pick up once, such as an opening to play from. */
let parcel: { opening?: number[] } = {};
export const collect = () => { const p = parcel; parcel = {}; return p; };
export function go(to: string, extra: typeof parcel = {}) { parcel = extra; location.hash = to; }
