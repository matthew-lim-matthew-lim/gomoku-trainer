import { KeyboardEvent, PointerEvent, useEffect, useRef, useState } from 'react';
import { Board as Cells, CELLS, CENTRE, N, Player, at, colOf, colourName, coord, rowOf } from '../engine/board';

export interface Mark { i: number; kind: 'ring' | 'label' | 'best' | 'good' | 'bad' | 'badge'; text?: string; tone?: string }
interface Props {
  cells: Cells;
  toPlay?: Player | null;            // set while the person may place a stone
  onPlay?: (i: number) => void;
  last?: number | null;
  marks?: Mark[];
  line?: number[];                   // stones shown numbered on top, `lineFrom` plays first
  lineFrom?: Player;
  win?: number[] | null;
  confirm?: boolean;                 // on touch, first tap aims and the button places
  coords?: boolean;
  label: string;
}
const U = 40, PAD = 34, FULL = U * 14 + PAD * 2;
const x = (i: number) => PAD + colOf(i) * U, y = (i: number) => PAD + rowOf(i) * U;
const STARS = [48, 56, 112, 168, 176];

export function Board({ cells, toPlay, onPlay, last, marks = [], line = [], lineFrom = 1, win, confirm = false, coords = true, label }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [aim, setAim] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const live = !!toPlay && !!onPlay;
  useEffect(() => setAim(null), [cells, toPlay]);

  const locate = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect(), k = FULL / r.width;
    const c = Math.round(((e.clientX - r.left) * k - PAD) / U), row = Math.round(((e.clientY - r.top) * k - PAD) / U);
    return c >= 0 && c < N && row >= 0 && row < N ? at(c, row) : null;
  };
  const play = (i: number) => { if (live && !cells[i]) { setAim(null); onPlay!(i); } };
  const touched = useRef(false);
  const up = (e: PointerEvent) => {
    if (!live || e.button > 0) return;
    const i = locate(e);
    if (i === null || cells[i]) return setAim(null);
    if (e.pointerType !== 'mouse' && confirm && aim !== i) { touched.current = true; return setAim(i); }
    play(i);
  };
  const key = (e: KeyboardEvent) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const cur = cursor ?? last ?? CENTRE;
    if (step[e.key]) {
      e.preventDefault();
      const c = Math.min(N - 1, Math.max(0, colOf(cur) + step[e.key][0])), r = Math.min(N - 1, Math.max(0, rowOf(cur) + step[e.key][1]));
      setCursor(at(c, r));
    } else if ((e.key === 'Enter' || e.key === ' ') && cursor !== null) { e.preventDefault(); play(cursor); }
  };
  const what = (i: number) => `${coord(i)}, ${cells[i] ? colourName(cells[i] as Player) : 'empty'}`;
  const shown = new Map(line.map((c, k) => [c, k]));
  const stone = (i: number, p: number, cls = '') => <circle key={`s${i}`} className={`stone p${p} ${cls}`} cx={x(i)} cy={y(i)} r={17.6} />;

  return (
    <div className="boardwrap">
      <svg ref={svg} className={`board ${live ? 'live' : ''}`} viewBox={`0 0 ${FULL} ${FULL}`} role="application" tabIndex={live ? 0 : -1}
        aria-label={`${label}${live ? '. Arrow keys move, Enter places a stone.' : ''}`}
        onPointerUp={up} onKeyDown={key} onBlur={() => setCursor(null)}
        onPointerMove={(e) => { if (live && e.pointerType === 'mouse') { const i = locate(e); setAim(i !== null && !cells[i] ? i : null); } }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAim(null); }}>
        <rect className="wood" width={FULL} height={FULL} rx={6} />
        <g className="grid">
          {Array.from({ length: N }, (_, k) => (
            <path key={k} d={`M${PAD} ${PAD + k * U}H${PAD + 14 * U}M${PAD + k * U} ${PAD}V${PAD + 14 * U}`} />
          ))}
          {STARS.map((i) => <circle key={i} className="star" cx={x(i)} cy={y(i)} r={4} />)}
        </g>
        {coords && <g className="coords">{Array.from({ length: N }, (_, k) => (
          <g key={k}><text x={PAD + k * U} y={FULL - 6}>{String.fromCharCode(65 + k)}</text><text x={9} y={PAD + k * U + 5}>{N - k}</text></g>
        ))}</g>}
        {Array.from({ length: CELLS }, (_, i) => (cells[i] ? stone(i, cells[i], shown.size && !shown.has(i) ? 'back' : '') : null))}
        {last != null && cells[last] ? <circle className={`last on${cells[last]}`} cx={x(last)} cy={y(last)} r={5.5} /> : null}
        {win && win.length > 1 && <line className="winline" x1={x(win[0])} y1={y(win[0])} x2={x(win[win.length - 1])} y2={y(win[win.length - 1])} />}
        {line.map((c, k) => {
          const p = k % 2 === 0 ? lineFrom : 3 - lineFrom;
          return <g key={`l${c}`}>{stone(c, p)}<text className={`num on${p}`} x={x(c)} y={y(c) + 6}>{k + 1}</text></g>;
        })}
        {marks.map((m, k) => {
          if (m.kind === 'badge') return (
            <g key={k} className={`badge ${m.tone}`}><circle cx={x(m.i) + 14} cy={y(m.i) - 14} r={11.5} /><text x={x(m.i) + 14} y={y(m.i) - 9}>{m.text}</text></g>
          );
          if (m.kind === 'label') return <g key={k} className="label"><circle cx={x(m.i)} cy={y(m.i)} r={14} /><text x={x(m.i)} y={y(m.i) + 6}>{m.text}</text></g>;
          return <circle key={k} className={`mark ${m.kind}`} cx={x(m.i)} cy={y(m.i)} r={cells[m.i] ? 10 : 13} />;
        })}
        {aim !== null && live && !cells[aim] && <>
          {touched.current && <path className="cross" d={`M${PAD} ${y(aim)}H${PAD + 14 * U}M${x(aim)} ${PAD}V${PAD + 14 * U}`} />}
          {stone(aim, toPlay!, 'ghost')}
        </>}
        {cursor !== null && <rect className="cursor" x={x(cursor) - 19} y={y(cursor) - 19} width={38} height={38} rx={4} />}
      </svg>
      <span className="sr" aria-live="polite">{cursor !== null ? what(cursor) : ''}</span>
      {live && confirm && (
        <div className="confirmbar touch">
          {aim !== null && touched.current
            ? <button className="btn main" onClick={() => play(aim)}>Place at {coord(aim)}</button>
            : <span>Tap a point to aim, then place.</span>}
        </div>
      )}
    </div>
  );
}
