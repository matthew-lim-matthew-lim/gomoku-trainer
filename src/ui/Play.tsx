import { useEffect, useMemo, useRef, useState } from 'react';
import { CELLS, Player, boardFromMoves, colourName, coord, winningLine } from '../engine/board';
import { Critique, LEVELS, Level, RATINGS, Rating } from '../engine/analysis';
import { ask } from '../engine/client';
import { SavedGame, addOwn, getStore, markDay, update, useStore } from '../store';
import { collect } from '../nav';
import { Board, Mark } from './Board';

const turnOf = (n: number): Player => (n % 2 === 0 ? 1 : 2);
const SERIOUS: Rating[] = ['blunder', 'miss', 'mistake'];
const ORDER: Rating[] = ['brilliant', 'best', 'good', 'forced', 'inaccuracy', 'mistake', 'miss', 'blunder'];
const WORTH: Record<Rating, number> = { brilliant: 100, best: 100, forced: 100, good: 85, inaccuracy: 60, mistake: 30, miss: 20, blunder: 0 };

export const Badge = ({ r }: { r: Rating }) => <span className={`rate ${r}`}><i aria-hidden>{RATINGS[r].mark}</i>{RATINGS[r].label}</span>;

function Setup({ opening, onStart }: { opening: number[]; onStart: (g: SavedGame) => void }) {
  const [level, setLevel] = useState<Level>(getStore().game?.level ?? 2);
  const [me, setMe] = useState<Player | 0>(getStore().game?.me ?? 1);
  return (
    <section className="page narrow">
      <h1>Free play</h1>
      <p className="lead">The coach rates every move you make, shows the best one and tells you why.</p>
      <div className="panel form">
        <fieldset><legend>You play</legend><div className="seg">
          {([[1, 'Black'], [2, 'White'], [0, 'Both sides']] as const).map(([v, t]) => <button key={v} aria-pressed={me === v} onClick={() => setMe(v)}>{t}</button>)}
        </div></fieldset>
        {me !== 0 && <fieldset><legend>Opponent</legend><div className="levels">
          {LEVELS.map((l) => <button key={l.level} aria-pressed={level === l.level} onClick={() => setLevel(l.level)}><b>{l.name}</b><small>{l.note}</small></button>)}
        </div></fieldset>}
        {opening.length > 0 && <p>Starting from {opening.map(coord).join(', ')}.</p>}
        <button className="btn main" onClick={() => onStart({ moves: opening, me, level, start: opening.length, ratings: {}, over: false })}>Start game</button>
      </div>
      <details className="panel"><summary>What the ratings mean</summary>
        <dl className="key">{ORDER.map((r) => <div key={r}><dt><Badge r={r} /></dt><dd>{RATINGS[r].about}</dd></div>)}</dl>
      </details>
    </section>
  );
}

export function Play() {
  const { game, settings } = useStore();
  const [opening, setOpening] = useState(() => collect().opening ?? []);
  const [fresh, setFresh] = useState(opening.length > 0);
  if (!game || fresh) return <Setup opening={opening} onStart={(g) => { update(() => ({ game: g })); setFresh(false); }} />;
  return <Game game={game} settings={settings} onNew={() => { setOpening([]); setFresh(true); }} />;
}

function Game({ game, settings, onNew }: { game: SavedGame; settings: ReturnType<typeof getStore>['settings']; onNew: () => void }) {
  const { moves, me, level, start, ratings, over } = game;
  const [notes, setNotes] = useState<Record<number, Critique>>({});
  const [busy, setBusy] = useState<'' | 'coach' | 'opponent' | 'hint'>('');
  const [held, setHeld] = useState(false);           // coach has stopped the game to point something out
  const [view, setView] = useState<number | null>(null); // stones shown, or null for the live position
  const [show, setShow] = useState<'' | 'best' | 'punish'>('');
  const [hint, setHint] = useState<{ move: number; text: string } | null>(null);
  const token = useRef(0);
  const strip = useRef<HTMLOListElement>(null);
  useEffect(() => () => { token.current++; }, []);

  const shown = view ?? moves.length;
  const cells = useMemo(() => boardFromMoves(moves.slice(0, shown)), [moves, shown]);
  const mine = (k: number) => k >= start && (me === 0 || turnOf(k) === me);
  // Which move the coach panel is about: the one on show, or my latest.
  const focus = useMemo(() => {
    if (view !== null) return mine(view - 1) ? view - 1 : -1;
    for (let k = moves.length - 1; k >= Math.max(start, moves.length - 2); k--) if (mine(k)) return k;
    return -1;
  }, [view, moves, start, me]);
  const note = notes[focus];
  const finished = over;
  const myTurn = !finished && !held && !busy && (me === 0 || turnOf(moves.length) === me);
  const wonBy = moves.length && winningLine(boardFromMoves(moves), moves[moves.length - 1]) ? turnOf(moves.length - 1) : null;

  const save = (g: Partial<SavedGame>) => update((s) => ({ game: s.game && { ...s.game, ...g } }));
  const append = (m: number) => {
    const next = [...getStore().game!.moves, m], b = boardFromMoves(next);
    const end = !!winningLine(b, m) || next.length === CELLS;
    save({ moves: next, over: end });
    if (end) markDay();
    return end;
  };

  // The opponent moves whenever it is their turn and the coach is not holding the game.
  useEffect(() => {
    if (finished || held || busy || view !== null || me === 0 || turnOf(moves.length) === me) return;
    const t = ++token.current;
    setBusy('opponent');
    const began = Date.now();
    ask('choose', boardFromMoves(moves), turnOf(moves.length), level).then(async (m) => {
      await new Promise((r) => setTimeout(r, Math.max(0, 350 - (Date.now() - began))));
      if (t === token.current) { setBusy(''); append(m); }
    }).catch(() => { if (t === token.current) setBusy(''); });
  }, [moves, held, busy, finished, view]);

  // Looking back at a move the coach has not explained yet (after a reload, or with the coach off).
  useEffect(() => {
    if (focus < 0 || notes[focus] || busy || (!settings.coach && view === null)) return;
    let live = true;
    ask('critique', boardFromMoves(moves.slice(0, focus)), turnOf(focus), moves[focus]).then((c) => { if (live) keep(focus, c); }).catch(() => {});
    return () => { live = false; };
  }, [focus, busy, view, moves]);
  useEffect(() => { strip.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [shown]);

  const keep = (k: number, c: Critique) => {
    setNotes((n) => ({ ...n, [k]: c }));
    const g = getStore().game!;
    save({ ratings: { ...g.ratings, [k]: c.rating } });
    if (c.rating === 'blunder' || c.rating === 'miss') {
      const b = boardFromMoves(g.moves.slice(0, k)), of = (p: Player) => [...b.keys()].filter((i) => b[i] === p);
      const goal = c.bestLine.length ? 'win' : 'hold';
      ask('skillOf', b, c.player, goal, c.best).catch(() => undefined)
        .then((skill) => addOwn({ b: of(1), w: of(2), p: c.player, goal, s: [c.best], skill }));
    }
  };

  const play = (m: number) => {
    const k = moves.length, before = cells;
    setHint(null); setShow('');
    if (!settings.coach) { append(m); return; }
    const t = ++token.current;
    setBusy('coach');
    const end = append(m);
    ask('critique', before, turnOf(k), m).then((c) => {
      if (t !== token.current) return;
      keep(k, c);
      if (settings.pause && !end && SERIOUS.includes(c.rating)) setHeld(true);
    }).catch(() => {}).finally(() => { if (t === token.current) setBusy(''); });
  };
  const rewind = (to: number) => {
    token.current++;
    const keepR: Record<number, Rating> = {};
    Object.entries(getStore().game!.ratings).forEach(([k, r]) => { if (+k < to) keepR[+k] = r; });
    setNotes((n) => Object.fromEntries(Object.entries(n).filter(([k]) => +k < to)));
    save({ moves: moves.slice(0, to), over: false, ratings: keepR });
    setBusy(''); setHeld(false); setView(null); setShow(''); setHint(null);
  };
  const lastMine = (() => { for (let k = moves.length - 1; k >= start; k--) if (mine(k)) return k; return -1; })();
  const getHint = () => {
    const t = ++token.current;
    setBusy('hint');
    ask('hint', cells, turnOf(moves.length)).then((h) => { if (t === token.current) setHint(h); }).catch(() => {}).finally(() => { if (t === token.current) setBusy(''); });
  };
  const look = (n: number | null) => { setShow(''); setHint(null); setView(n === null || n >= moves.length ? null : Math.max(1, n)); };

  /* what the board shows */
  let on = cells, line: number[] = [], from: Player = 1, marks: Mark[] = [];
  if (note && show) {
    const base = boardFromMoves(moves.slice(0, focus));
    from = note.player;
    if (show === 'best') { on = base; line = note.bestLine.length ? note.bestLine : [note.best]; }
    else { base[note.move] = note.player; on = base; line = note.punishLine; from = (3 - note.player) as Player; }
    marks = show === 'best' ? [] : [{ i: note.move, kind: 'badge', text: RATINGS[note.rating].mark, tone: note.rating }];
  } else {
    if (note && focus < shown) {
      marks.push({ i: note.move, kind: 'badge', text: RATINGS[note.rating].mark, tone: note.rating });
      if (note.best !== note.move && !cells[note.best] && !['best', 'brilliant', 'forced'].includes(note.rating)) marks.push({ i: note.best, kind: 'best' });
    }
    if (hint) marks.push({ i: hint.move, kind: 'best' });
  }
  const winLine = !show && shown === moves.length && moves.length ? winningLine(cells, moves[moves.length - 1]) : null;

  const rated = Object.entries(ratings).filter(([k]) => mine(+k));
  const count = (r: Rating) => rated.filter(([, x]) => x === r).length;
  const quality = rated.length ? Math.round(rated.reduce((n, [, r]) => n + WORTH[r], 0) / rated.length) : null;
  const turning = Object.entries(ratings).find(([k, r]) => mine(+k) && (r === 'blunder' || r === 'miss'));
  const status = finished ? (wonBy ? (me === 0 ? `${colourName(wonBy)} wins` : wonBy === me ? 'You win' : 'You lose') : 'A draw')
    : busy === 'opponent' ? `${LEVELS[level - 1].name} is thinking` : busy === 'coach' ? 'Checking your move' : busy === 'hint' ? 'Looking for the best move'
      : held ? 'Worth another look' : me === 0 ? `${colourName(turnOf(moves.length))} to play` : 'Your move';

  return (
    <section className="page">
      <header className="bar">
        <span className={`turn p${finished && wonBy ? wonBy : turnOf(moves.length)}`} aria-hidden /><h1 aria-live="polite">{status}</h1>
        <button className="btn slim" onClick={onNew}>New game</button>
      </header>
      <div className="stage">
        <Board label="Game board" cells={on} last={show ? null : moves[shown - 1]} toPlay={myTurn && view === null && !show ? turnOf(moves.length) : null} onPlay={play}
          marks={marks} line={line} lineFrom={from} win={winLine} confirm={settings.confirm} coords={settings.coords} />
        <div className="side">
          {finished && view === null && rated.length > 0 && (
            <div className="panel tally">
              <p><b className="big">{quality}</b> out of 100 for move quality, over {rated.length} moves.</p>
              <div className="counts">{ORDER.filter(count).map((r) => <span key={r}><Badge r={r} /> {count(r)}</span>)}</div>
              {turning && <button className="btn" onClick={() => look(+turning[0] + 1)}>Go to the turning point</button>}
            </div>
          )}
          {note ? (
            <div className={`coach ${note.rating}`} aria-live="polite">
              <h2><Badge r={note.rating} /></h2>
              <p>{note.played}</p>
              <p>{note.why}</p>
              {held && <div className="row"><button className="btn main" onClick={() => rewind(focus)}>Take it back</button><button className="btn" onClick={() => { setShow(''); setHeld(false); }}>Play on</button></div>}
              {(note.best !== note.move || note.bestLine.length > 1 || note.punishLine.length > 0) && <div className="row">
                {(note.best !== note.move || note.bestLine.length > 1) && <button className="btn" aria-pressed={show === 'best'} onClick={() => setShow(show === 'best' ? '' : 'best')}>{note.best === note.move ? 'Show the win' : `Show best: ${coord(note.best)}`}</button>}
                {note.punishLine.length > 0 && <button className="btn" aria-pressed={show === 'punish'} onClick={() => setShow(show === 'punish' ? '' : 'punish')}>Show how it loses</button>}
              </div>}
            </div>
          ) : busy === 'coach' ? <div className="coach"><p>Checking your move.</p></div>
            : view !== null && focus < 0 ? <div className="coach"><p>{shown <= start ? 'Part of the starting position.' : 'The opponent’s move. Step to one of yours to see its rating.'}</p></div>
              : !hint && focus < 0 && <div className="coach"><p>{settings.coach ? 'Place a stone. The coach will rate it and show you anything better.' : 'The coach is off. You can still step back through the game to see ratings.'}</p></div>}
          {hint && <div className="coach"><h2>Try {coord(hint.move)}</h2><p>It {hint.text}</p></div>}

          {moves.length > 0 && <ol className="moves" ref={strip} aria-label="Moves">
            {moves.map((m, k) => <li key={k}><button aria-current={shown === k + 1} onClick={() => look(k + 1)}>
              <span className={`dot p${turnOf(k)}`} aria-hidden />{coord(m)}{ratings[k] && mine(k) && <i className={`rate ${ratings[k]}`} aria-label={RATINGS[ratings[k]].label}>{RATINGS[ratings[k]].mark}</i>}
            </button></li>)}
          </ol>}
          <div className="tools">
            <button className="btn" disabled={shown <= 1} onClick={() => look(shown - 1)} aria-label="Previous move">◀</button>
            <button className="btn" disabled={view === null} onClick={() => look(shown + 1)} aria-label="Next move">▶</button>
            <button className="btn" disabled={lastMine < 0} onClick={() => rewind(view !== null ? shown : lastMine)}>{view !== null ? 'Play from here' : 'Undo'}</button>
            <button className="btn" disabled={!myTurn || view !== null} onClick={getHint}>Hint</button>
          </div>
          <div className="checks">
            <label><input type="checkbox" checked={settings.coach} onChange={(e) => update((s) => ({ settings: { ...s.settings, coach: e.target.checked } }))} /> Rate my moves</label>
            <label><input type="checkbox" disabled={!settings.coach} checked={settings.pause} onChange={(e) => update((s) => ({ settings: { ...s.settings, pause: e.target.checked } }))} /> Stop on mistakes</label>
          </div>
        </div>
      </div>
    </section>
  );
}
