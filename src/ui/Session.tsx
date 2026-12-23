import { useEffect, useRef, useState } from 'react';
import { Item } from '../drills';
import { THEMES } from '../content/themes';
import { Store, getStore, levelOf, ratingOf, update, useStore } from '../store';
import { Drill } from './Drill';

/** How each skill in the set moved. */
function Changes({ before, items, res }: { before: Store; items: Item[]; res: boolean[] }) {
  const s = useStore();
  const skills = THEMES.filter((t) => items.some((i) => i.skill === t.id));
  if (!skills.length) return null;
  return (
    <ul className="panel list changes">{skills.map((t) => {
      const was = levelOf(ratingOf(before, t.id)), is = levelOf(ratingOf(s, t.id));
      const missed = items.filter((i, n) => i.skill === t.id && !res[n]).length;
      return (
        <li key={t.id}><a href={missed ? `#learn-${t.lesson}` : `#drill-${t.id}`}>
          <span><b>{t.name}</b><small>{missed ? `${missed} missed. Read the lesson` : 'All right. Practise more'}</small></span>
          <span className="lvl">{is === was ? `Level ${is}` : `Level ${was} to ${is}`}</span>
        </a></li>
      );
    })}</ul>
  );
}

/** Runs a set of drills one after another. */
export function Session({ title, make, back }: { title: string; make: () => Item[]; back: () => void }) {
  const [items, setItems] = useState(make);
  const [k, setK] = useState(0);
  const [res, setRes] = useState<boolean[]>([]);
  const [before, setBefore] = useState(getStore);
  const next = useRef<HTMLButtonElement>(null);
  const answered = res.length > k;
  useEffect(() => { if (answered && res[k]) next.current?.focus({ preventScroll: true }); }, [answered, res, k]);
  if (!items.length) return <section className="page narrow"><h1>{title}</h1><p>Nothing to practise here yet. Play a game with the coach on, and positions you get wrong will land here.</p><button className="btn main" onClick={back}>Back</button></section>;
  const start = (set: Item[]) => { setBefore(getStore()); setItems(set); setK(0); setRes([]); scrollTo(0, 0); };
  if (k >= items.length) {
    const right = res.filter(Boolean).length, missed = items.filter((_, n) => !res[n]), again = items[0].again;
    return (
      <section className="page narrow done">
        <h1>{right} of {items.length} right</h1>
        <p>{again ? 'These still come back over the next days, until they stick.' : !missed.length ? 'A clean set. The next one will be harder.' : missed.some((i) => i.mode !== 'shape') ? 'The ones you missed will come back tomorrow in your daily mix.' : 'Try another set while it is fresh.'}</p>
        {!again && <Changes before={before} items={items} res={res} />}
        <div className="row">
          {missed.length > 0 && <button className="btn main" onClick={() => start(missed.map((i) => ({ ...i, again: true })))}>Retry the {missed.length} you missed</button>}
          <button className={`btn ${missed.length ? '' : 'main'}`} onClick={() => start(make())}>Another set</button>
          <button className="btn" onClick={back}>Done</button>
        </div>
      </section>
    );
  }
  return (
    <section className="page">
      <header className="bar">
        <button className="btn slim" onClick={back}>Back</button><h1>{title}</h1>
        <ol className="pips" aria-label={`Drill ${k + 1} of ${items.length}`}>{items.map((_, i) => <li key={i} className={i < res.length ? (res[i] ? 'y' : 'n') : i === k ? 'now' : ''} />)}</ol>
      </header>
      <Drill key={`${k}${items[k].id}${items[k].again ?? ''}`} item={items[k]} onDone={(r) => setRes((x) => [...x, r])} />
      {answered && <div className="next"><button ref={next} className="btn main" onClick={() => setK(k + 1)}>{k + 1 < items.length ? 'Next' : 'Finish'}</button></div>}
    </section>
  );
}

const TIME = 180;
/** Three minutes, as many as possible. */
export function Sprint({ make, back }: { make: () => Item[]; back: () => void }) {
  const [items, setItems] = useState(make);
  const [k, setK] = useState(0);
  const [score, setScore] = useState(0);
  const [miss, setMiss] = useState(0);
  const [end, setEnd] = useState<number | null>(null);
  const [left, setLeft] = useState(TIME);
  const [best, setBest] = useState(getStore().sprint);
  const over = end !== null && left <= 0;
  useEffect(() => {
    if (end === null) return;
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 250);
    return () => clearInterval(t);
  }, [end]);
  useEffect(() => { if (over && score > getStore().sprint) update(() => ({ sprint: score })); }, [over, score]);
  const start = () => { setItems(make()); setK(0); setScore(0); setMiss(0); setBest(getStore().sprint); setLeft(TIME); setEnd(Date.now() + TIME * 1000); };

  if (end === null || over) return (
    <section className="page narrow done">
      <h1>{over ? `${score} solved` : 'Three-minute sprint'}</h1>
      <p>{over ? `${miss} missed. ${score > best ? 'That is your new best.' : `Your best is ${best}.`}` : `Quick wins, blocks and forks, one try each. ${best ? `Your best is ${best}.` : 'The clock starts when you do.'}`}</p>
      <div className="row"><button className="btn main" onClick={start}>{over ? 'Go again' : 'Start'}</button><button className="btn" onClick={back}>Back</button></div>
    </section>
  );
  const item = items[k % items.length];
  return (
    <section className="page">
      <header className="bar">
        <button className="btn slim" onClick={back}>Quit</button><h1>{score} solved</h1>
        <b className={`clock ${left <= 20 ? 'low' : ''}`} role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>
      </header>
      <Drill key={k} quick item={item} onDone={(r) => { if (r) setScore((s) => s + 1); else setMiss((m) => m + 1); setTimeout(() => setK((x) => x + 1), r ? 450 : 1500); }} />
    </section>
  );
}
