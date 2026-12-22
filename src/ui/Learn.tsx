import { useMemo, useState } from 'react';
import { Board as Cells, boardFrom, coord, parseCoord } from '../engine/board';
import { LESSONS, Step, UNITS, lesson } from '../content/lessons';
import { OPENINGS, Opening } from '../content/openings';
import { theme } from '../content/themes';
import { describe } from '../engine/analysis';
import { easiest } from '../drills';
import { markDay, update, useStore } from '../store';
import { go } from '../nav';
import { Board, Mark } from './Board';
import { Drill } from './Drill';

export function Rich({ text }: { text: string }) {
  return <>{text.split('\n\n').map((p, i) => (
    <p key={i}>{p.split('\n').map((l, j) => <span key={j}>{j > 0 && <br />}{l.split('**').map((t, k) => (k % 2 ? <b key={k}>{t}</b> : t))}</span>)}</p>
  ))}</>;
}

export function Learn() {
  const { lessons } = useStore();
  const next = LESSONS.find((l) => !lessons[l.id]);
  return (
    <section className="page">
      <h1>Learn</h1>
      <p className="lead">Nineteen short lessons, from your first four to full attacks. Each one ends with drills on the same idea.</p>
      <div className="units">
        {UNITS.map((u) => (
          <section key={u} className="panel">
            <h2>{u}</h2>
            <ul className="list">{LESSONS.filter((l) => l.unit === u).map((l) => (
              <li key={l.id}><a href={`#learn-${l.id}`} className={l === next ? 'here' : ''}>
                <span className={`tick ${lessons[l.id] ? 'on' : ''}`} aria-label={lessons[l.id] ? 'Done' : 'Not done'}>{lessons[l.id] ? '✓' : ''}</span>
                <span><b>{l.title}</b><small>{l.sum}</small></span>
              </a></li>
            ))}
              {u === UNITS[4] && <li><a href="#openings"><span className="tick" aria-hidden /><span><b>Opening explorer</b><small>All 26 named patterns. Play from any of them.</small></span></a></li>}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}

function TaskStep({ step, onSolved }: { step: Step; onSolved: () => void }) {
  const { settings } = useStore();
  const base = useMemo(() => boardFrom(step.b ?? '', step.w ?? ''), [step]);
  const marks = useMemo(() => Object.entries(step.marks ?? {}).map(([c, t]): Mark => ({ i: parseCoord(c), kind: t ? 'label' : 'ring', text: t })), [step]);
  const t = step.task, ans = useMemo(() => (t ? t.ans.split(' ').map(parseCoord) : []), [t]);
  const [cells, setCells] = useState<Cells>(base);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [wrong, setWrong] = useState<Mark[]>([]);
  const solved = !!note?.ok;
  const play = (m: number) => {
    if (!t) return;
    if (ans.includes(m)) {
      const n = base.slice(); n[m] = t.as;
      setCells(n); setWrong([]); setNote({ ok: true, text: t.done }); onSolved();
    } else {
      setWrong([{ i: m, kind: 'bad' }]);
      setNote({ ok: false, text: `${coord(m)} ${describe(base, m, t.as)}. ${t.no ?? 'Look again.'}` });
    }
  };
  const reveal = () => { setWrong(ans.map((i) => ({ i, kind: 'best' }))); setNote({ ok: true, text: `${ans.map(coord).join(' or ')}. ${t!.done}` }); onSolved(); };
  if (!step.b && !step.w) return <div className="prose wide"><Rich text={step.text} /></div>;
  return (
    <div className="stage">
      <Board label="Lesson board" cells={cells} toPlay={t && !solved ? t.as : null} onPlay={play} confirm={settings.confirm} coords={settings.coords} marks={t && note ? wrong : marks} />
      <div className="side">
        <div className="prose"><Rich text={step.text} /></div>
        {t && <div className={`say ${note ? (note.ok ? 'right' : 'wrong') : 'ask'}`} aria-live="polite">
          {!note && <span className={`turn p${t.as}`} aria-hidden />}
          <div><h2>{note ? (note.ok ? 'Correct' : 'Not that one') : t.ask}</h2>{note && <p>{note.text}</p>}</div>
        </div>}
        {t && note && !solved && <button className="btn" onClick={reveal}>Show the answer</button>}
      </div>
    </div>
  );
}
function PuzzleStep({ step, onSolved }: { step: Step; onSolved: () => void }) {
  const item = useMemo(() => easiest(step.puzzle!), [step]);
  return <><div className="prose wide"><Rich text={step.text} /></div><Drill item={item} onDone={onSolved} /></>;
}

export function LessonView({ id }: { id: string }) {
  const l = lesson(id);
  const [k, setK] = useState(0);
  const [solved, setSolved] = useState<Record<number, true>>({});
  if (!l) return <Learn />;
  const finish = () => { update((s) => ({ lessons: { ...s.lessons, [l.id]: true } })); markDay(); setK(l.steps.length); scrollTo(0, 0); };
  const following = LESSONS[LESSONS.indexOf(l) + 1];
  if (k >= l.steps.length) return (
    <section className="page narrow done">
      <h1>{l.title}: done</h1>
      <p>{l.drills.length ? 'Practise it while it is fresh.' : 'No drill for this one. On to the next.'}</p>
      {l.drills.map((d) => <a key={d} className="btn main" href={`#drill-${d}`}>{theme(d).name}</a>)}
      <div className="row">{following && <a className="btn" href={`#learn-${following.id}`}>Next: {following.title}</a>}<a className="btn" href="#learn">All lessons</a></div>
    </section>
  );
  const step = l.steps[k], needs = !!(step.task || step.puzzle);
  const move = (n: number) => { setK(n); scrollTo(0, 0); };
  return (
    <section className="page">
      <header className="bar"><a className="btn slim" href="#learn">Lessons</a><h1>{l.title}</h1><span className="count">{k + 1} / {l.steps.length}</span></header>
      {step.puzzle ? <PuzzleStep key={k} step={step} onSolved={() => setSolved((s) => ({ ...s, [k]: true }))} /> : <TaskStep key={k} step={step} onSolved={() => setSolved((s) => ({ ...s, [k]: true }))} />}
      <div className="next two">
        <button className="btn" disabled={!k} onClick={() => move(k - 1)}>Previous</button>
        <button className={`btn ${!needs || solved[k] ? 'main' : ''}`} onClick={() => (k + 1 < l.steps.length ? move(k + 1) : finish())}>{needs && !solved[k] ? 'Skip' : k + 1 < l.steps.length ? 'Next' : 'Finish'}</button>
      </div>
    </section>
  );
}

export function Openings() {
  const [sel, setSel] = useState<Opening>(OPENINGS[3]);
  const cells = useMemo(() => boardFrom(`H8 ${sel.b}`, sel.w), [sel]);
  const seq = useMemo(() => ['H8', sel.w, sel.b].map(parseCoord), [sel]);
  return (
    <section className="page">
      <header className="bar"><a className="btn slim" href="#learn">Lessons</a><h1>Opening explorer</h1></header>
      <div className="stage">
        <Board label={`${sel.name} opening`} cells={cells} line={seq} />
        <div className="side">
          <div className="say ask"><div><h2>{sel.name} <span lang="ja">{sel.kanji}</span></h2><p>{sel.code[0] === 'D' ? 'Direct' : 'Indirect'} opening {sel.code}. {sel.view} in traditional Renju analysis. Freestyle, as played here, leans further towards Black.</p></div></div>
          <button className="btn main" onClick={() => go('play', { opening: seq })}>Play from here</button>
          {(['D', 'I'] as const).map((g) => (
            <div key={g}><h3>{g === 'D' ? 'Direct' : 'Indirect'}</h3>
              <div className="chips">{OPENINGS.filter((o) => o.code[0] === g).map((o) => <button key={o.code} aria-pressed={o === sel} className="chip" onClick={() => setSel(o)}>{o.name}</button>)}</div></div>
          ))}
        </div>
      </div>
    </section>
  );
}
