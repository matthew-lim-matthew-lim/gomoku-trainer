import { useMemo, useState } from 'react';
import { THEMES } from '../content/themes';
import { LESSONS } from '../content/lessons';
import { boardFrom, parseCoord } from '../engine/board';
import { dueCount, weakest } from '../drills';
import { Store, resetProgress, streak, strength, update, useStore } from '../store';
import { Board } from './Board';

const HERO = boardFrom('G8 H8 I8 J9 J10 G6 H10', 'F8 H9 I6 G10 I10 K11');

export function Strength({ s, id }: { s: Store; id: (typeof THEMES)[number]['id'] }) {
  const v = strength(s, id);
  return <span className="meter" role="img" aria-label={v === null ? 'Not enough practice yet' : `${Math.round(v * 100)} percent right lately`}><i style={{ width: `${Math.round((v ?? 0) * 100)}%` }} /></span>;
}

export function Train() {
  const s = useStore();
  const next = LESSONS.find((l) => !s.lessons[l.id]);
  const weak = THEMES.find((t) => t.id === weakest(s)[0])!;
  const due = dueCount(s), run = streak(s.days), done = Object.keys(s.lessons).length;
  const marks = useMemo(() => [{ i: parseCoord('J8'), kind: 'best' as const }], []);
  const [sure, setSure] = useState(false);
  return (
    <section className="page">
      <div className="hero">
        <div>
          <h1>Gomoku trainer</h1>
          <p className="lead">Learn one idea, drill it until you see it, then use it in a game with a coach.</p>
          <a className="btn main large" href="#drill-daily">Start today’s mix</a>
          <p className="fine">Ten drills{due ? `, including ${due > 5 ? 5 : due} to review` : ''}. {run ? `${run} ${run > 1 ? 'days' : 'day'} in a row.` : ''}</p>
          <div className="links">
            {next && <a href={`#learn-${next.id}`}><b>{next.title}</b><small>{done ? 'Next lesson' : 'First lesson'}</small></a>}
            <a href={`#drill-${weak.id}`}><b>{weak.name}</b><small>{strength(s, weak.id) === null ? 'Skill to try next' : 'Your weakest skill'}</small></a>
            <a href="#play"><b>{s.game && !s.game.over ? 'Continue your game' : 'Free play'}</b><small>With a rating for every move</small></a>
          </div>
        </div>
        <figure><Board label="Example position. Black wins by playing J8, a four and an open three together" cells={HERO} marks={marks} coords={s.settings.coords} />
          <figcaption>Black to play. J8 makes a four and an open three at once.</figcaption></figure>
      </div>
      <h2>Your skills</h2>
      <SkillList s={s} />
      <details className="panel settings"><summary>Settings</summary>
        <label><input type="checkbox" checked={s.settings.confirm} onChange={(e) => update((x) => ({ settings: { ...x.settings, confirm: e.target.checked } }))} /> On touch screens, aim first and then confirm each stone</label>
        <label><input type="checkbox" checked={s.settings.coords} onChange={(e) => update((x) => ({ settings: { ...x.settings, coords: e.target.checked } }))} /> Show board coordinates</label>
        <p className="fine">Progress is kept in this browser only.</p>
        <div className="row">{sure
          ? <><button className="btn danger" onClick={() => { resetProgress(); setSure(false); }}>Yes, erase everything</button><button className="btn" onClick={() => setSure(false)}>Keep it</button></>
          : <button className="btn" onClick={() => setSure(true)}>Erase my progress</button>}</div>
      </details>
    </section>
  );
}

function SkillList({ s }: { s: Store }) {
  return <div className="units three">{(['See', 'Defend', 'Attack'] as const).map((g) => (
    <section key={g} className="panel"><h3>{g}</h3><ul className="list">{THEMES.filter((t) => t.group === g).map((t) => (
      <li key={t.id}><a href={`#drill-${t.id}`}><span><b>{t.name}</b><small>{t.about}</small></span><Strength s={s} id={t.id} /></a></li>
    ))}</ul></section>
  ))}</div>;
}

export function Drills() {
  const s = useStore();
  return (
    <section className="page">
      <h1>Drills</h1>
      <p className="lead">Pick a skill to work on. Drills get harder as you improve, and anything you miss comes back later.</p>
      <div className="cards">
        <a href="#drill-daily"><b>Today’s mix</b><small>Ten drills chosen for you</small></a>
        <a href="#drill-sprint"><b>Three-minute sprint</b><small>{s.sprint ? `Your best is ${s.sprint}` : 'Speed and pattern sight'}</small></a>
        <a href="#drill-mine"><b>My mistakes</b><small>{s.mine.length ? `${s.mine.length} from your own games` : 'Collected from your games'}</small></a>
      </div>
      <SkillList s={s} />
    </section>
  );
}
