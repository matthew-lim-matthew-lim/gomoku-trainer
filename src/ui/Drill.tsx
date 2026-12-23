import { useEffect, useMemo, useRef, useState } from 'react';
import { Board as Cells, Player, colourName, coord, other, winningLine } from '../engine/board';
import { Pos, moveKind } from '../engine/shapes';
import { describe, lineText } from '../engine/analysis';
import { ask } from '../engine/client';
import { theme } from '../content/themes';
import { Item, SHAPE_NAMES, ShapeName, isSlow } from '../drills';
import { dropFresh } from '../fresh';
import { record, useStore } from '../store';
import { Board, Mark } from './Board';

type Tone = 'ask' | 'right' | 'wrong' | 'note';
interface Say { tone: Tone; head: string; text?: string }

export const fill = (s: string, p: Player) => s.replaceAll('{me}', colourName(p)).replaceAll('{you}', colourName(other(p)));

export function question(item: Item): string {
  if (item.own) return item.own === 'win' ? `From your game. ${colourName(item.p)} has a forced win. Find it.` : `From your game. ${colourName(item.p)} to play. Avoid the forced loss.`;
  if (item.blind) return `${colourName(item.p)} to play. Find the best move.`;
  return fill(theme(item.skill!).ask, item.p);
}

/** One drill, start to finish. Calls onDone once, with whether the first attempt was right. */
export function Drill({ item, onDone, quick = false }: { item: Item; onDone: (right: boolean) => void; quick?: boolean }) {
  const { settings } = useStore();
  const me = item.p, you = other(me);
  const [cells, setCells] = useState<Cells>(item.cells);
  const [last, setLast] = useState<number | null>(null);
  const [say, setSay] = useState<Say>({ tone: 'ask', head: question(item) });
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [line, setLine] = useState<{ on: Cells; seq: number[]; from: Player } | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [guess, setGuess] = useState<ShapeName | null>(null);
  const [failed, setFailed] = useState(false);
  const began = useRef(Date.now()), reported = useRef(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const report = (right: boolean) => {
    if (reported.current) return;
    reported.current = true;
    if (!item.again) {
      record(item.skill, item.mode === 'shape' ? null : item.id, right, Date.now(), { puzzle: item.r, slow: isSlow(item, Date.now() - began.current), keep: item.fresh });
      if (item.fresh) dropFresh(item.id);
    }
    onDone(right);
  };
  const win = (text: string, on: Cells, m: number | null, head = 'Correct') => {
    setCells(on); setLast(m); setOver(true); setFailed(false); setSay({ tone: 'right', head: reported.current ? 'That is it' : head, text });
    report(true);
  };
  const lose = (text: string, m: number, seq?: number[] | null) => {
    setSay({ tone: 'wrong', head: `${coord(m)} is not it`, text });
    setMarks([{ i: m, kind: 'bad' }]);
    if (seq?.length) { const on = item.cells.slice(); on[m] = me; setLine({ on, seq, from: you }); }
    setFailed(true); setBusy(false);
    report(false);
  };
  const put = (b: Cells, m: number, p: Player) => { const n = b.slice(); n[m] = p; return n; };

  const answer = async (m: number) => {
    if (busy || over) return;
    setMarks([]); setLine(null); setFailed(false);
    const next = put(cells, m, me);
    if (item.mode === 'point') {
      if (item.s.includes(m)) return win(`${coord(m)} ${describe(cells, m, me)}.`, next, m);
      setBusy(true);
      const also = await ask('winsWith', cells, me, m).catch(() => null);
      if (!alive.current) return;
      setBusy(false);
      if (also && !quick) return setSay({ tone: 'note', head: `${coord(m)} wins too, but more slowly`, text: `There is something stronger. ${question(item)}` });
      return lose(`${coord(m)} ${describe(cells, m, me)}. That is not enough here.`, m);
    }
    if (item.mode === 'hold') {
      if (!item.own && item.s.includes(m)) return win(`${coord(m)} ${describe(cells, m, me)}, and ${colourName(you)} has no forced win left.`, next, m);
      setBusy(true); setSay({ tone: 'note', head: 'Checking that defence' });
      const loss = await ask('punish', cells, me, m).catch(() => null);
      if (!alive.current) return;
      setBusy(false);
      if (!loss && item.own) return win(`${coord(m)} ${describe(cells, m, me)}, and ${colourName(you)} has no forced win left.`, next, m);
      return lose(loss ? `${colourName(you)} still wins: ${lineText(loss)}. Follow the numbers on the board.` : `${colourName(you)}'s threat is still there.`, m, loss);
    }
    // Attack: play it out against the toughest defence.
    setBusy(true); setSay({ tone: 'note', head: 'Checking that move' });
    const proof = await ask('winsWith', cells, me, m).catch(() => null);
    if (!alive.current) return;
    if (!proof) {
      const kind = moveKind(cells, m, me);
      const forcing = kind !== 'quiet' && kind !== 'open two' && kind !== 'closed three';
      return lose(forcing ? `${colourName(you)} can answer this and the win is gone.` : `This is not a threat, so ${colourName(you)} gets a free move.`, m);
    }
    const ends = new Pos(next).fivePoints(m, me);
    if (winningLine(next, m) || ends.length > 1) {
      setBusy(false);
      return win(ends.length > 1 ? `${coord(m)} leaves two finishing points, ${ends.slice(0, 2).map(coord).join(' and ')}. No single stone stops both.` : 'Five in a row.', next, m);
    }
    const r = await ask('reply', next, me, m);
    if (!alive.current) return;
    const after = put(next, r, you);
    setCells(after); setLast(r); setBusy(false);
    setSay({ tone: 'note', head: `Good. ${colourName(you)} answers at ${coord(r)}`, text: 'Keep going.' });
  };

  const check = () => {
    const missed = item.s.filter((c) => !picked.includes(c)), extra = picked.filter((c) => !item.s.includes(c));
    setMarks([...item.s.map((i): Mark => ({ i, kind: picked.includes(i) ? 'good' : 'best' })), ...extra.map((i): Mark => ({ i, kind: 'bad' }))]);
    setOver(true);
    const right = !missed.length && !extra.length;
    const bits = [missed.length ? `You missed ${missed.map(coord).join(', ')}.` : '', extra.length ? `${extra.map(coord).join(', ')} ${extra.length > 1 ? 'do' : 'does'} not make one.` : ''];
    setSay(right ? { tone: 'right', head: 'All of them', text: `You found all ${item.s.length}.` } : { tone: 'wrong', head: 'Not quite', text: bits.filter(Boolean).join(' ') });
    report(right);
  };
  const name = (g: ShapeName) => {
    const c = item.shape!, right = g === c.answer;
    setGuess(g); setOver(true);
    setSay({ tone: right ? 'right' : 'wrong', head: right ? 'Correct' : `It is ${c.answer === 'Dead' ? 'dead' : (/^[AEIO]/.test(c.answer) ? 'an ' : 'a ') + c.answer.toLowerCase()}`, text: c.why });
    report(right);
  };
  const reveal = async () => {
    setMarks([]); setLine(null); report(false); setOver(true); setFailed(false);
    if (item.mode === 'attack') {
      setBusy(true);
      const seq = await ask('win', item.cells, me);
      if (!alive.current) return;
      setBusy(false);
      if (seq) { setLine({ on: item.cells, seq, from: me }); return setSay({ tone: 'note', head: `It starts at ${coord(seq[0])}`, text: `The whole line: ${lineText(seq, 20)}.` }); }
    }
    setCells(item.cells); setLast(null);
    setMarks(item.s.map((i) => ({ i, kind: 'best' })));
    setSay({ tone: 'note', head: `The answer is ${item.s.slice(0, 6).map(coord).join(' or ')}`, text: `${coord(item.s[0])} ${describe(item.cells, item.s[0], me)}.` });
  };
  const retry = () => { setCells(item.cells); setLast(null); setMarks([]); setLine(null); setFailed(false); setSay({ tone: 'ask', head: question(item) }); };

  const scanMarks = useMemo<Mark[]>(() => picked.map((i) => ({ i, kind: 'ring' })), [picked]);
  const shapeMarks = useMemo<Mark[]>(() => (item.shape ? item.shape.stones.map((i) => ({ i, kind: 'ring' })) : []), [item]);
  const interactive = !over && !busy && !failed && item.mode !== 'shape';
  const scan = item.mode === 'scan';

  return (
    <div className="stage">
      <Board label="Drill board" cells={line ? line.on : cells} last={line ? null : last}
        toPlay={interactive ? me : null}
        onPlay={scan ? (i) => setPicked((p) => (p.includes(i) ? p.filter((c) => c !== i) : [...p, i])) : answer}
        confirm={settings.confirm && !scan} coords={settings.coords}
        line={line?.seq} lineFrom={line?.from}
        marks={scan && !over ? scanMarks : item.mode === 'shape' ? shapeMarks : marks} />
      <div className="side">
        <div className={`say ${say.tone}`} aria-live="polite">
          {say.tone === 'ask' && item.mode !== 'shape' && <span className={`turn p${me}`} aria-hidden />}
          <div><h2>{say.head}</h2>{say.text && <p>{say.text}</p>}{item.blind && reported.current && <p className="fine">Skill: {theme(item.skill!).name}</p>}</div>
        </div>
        {item.mode === 'shape' && (
          <div className="choices">{SHAPE_NAMES.map((g) => (
            <button key={g} disabled={over} className={`btn ${over && g === item.shape!.answer ? 'yes' : over && g === guess ? 'no' : ''}`} onClick={() => name(g)}>{g}</button>
          ))}</div>
        )}
        {scan && !over && <button className="btn main" disabled={!picked.length} onClick={check}>Check {picked.length} marked</button>}
        {!quick && !over && !scan && item.mode !== 'shape' && (
          <div className="row">
            {(failed || cells !== item.cells) && <button className="btn" onClick={retry}>{failed ? 'Try again' : 'Start over'}</button>}
            <button className="btn" disabled={busy} onClick={reveal}>Show the answer</button>
          </div>
        )}
      </div>
    </div>
  );
}
