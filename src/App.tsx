import { useEffect } from 'react';
import { theme } from './content/themes';
import { dailySet, mistakeSet, noHintSet, practiceSet, sprintSet } from './drills';
import { makeFresh } from './fresh';
import { useRoute } from './nav';
import { getStore } from './store';
import { LessonView, Learn, Openings } from './ui/Learn';
import { Play } from './ui/Play';
import { Session, Sprint } from './ui/Session';
import { Drills, Train } from './ui/Train';

const TABS = [['train', 'Train'], ['learn', 'Learn'], ['drills', 'Drills'], ['play', 'Play']] as const;

function Screen({ at }: { at: string }) {
  const [head, ...rest] = at.split('-'), id = rest.join('-');
  const toDrills = () => { location.hash = 'drills'; };
  if (at === 'learn') return <Learn />;
  if (head === 'learn') return <LessonView key={id} id={id} />;
  if (at === 'openings') return <Openings />;
  if (at === 'drills') return <Drills />;
  if (at === 'play') return <Play />;
  if (head === 'drill') {
    if (id === 'daily') return <Session key={id} title="Today’s mix" make={() => dailySet(getStore())} back={toDrills} />;
    if (id === 'mine') return <Session key={id} title="My mistakes" make={() => mistakeSet(getStore())} back={toDrills} />;
    if (id === 'nohints') return <Session key={id} title="No hints" make={() => noHintSet(getStore())} back={toDrills} />;
    if (id === 'sprint') return <Sprint make={sprintSet} back={toDrills} />;
    const t = theme(id);
    if (t) return <Session key={id} title={t.name} make={() => practiceSet(getStore(), t.id)} back={toDrills} />;
  }
  return <Train />;
}

export function App() {
  const at = useRoute();
  useEffect(() => { scrollTo(0, 0); }, [at]);
  const tab = at.startsWith('learn') || at === 'openings' ? 'learn' : at.startsWith('drill') ? 'drills' : at === 'play' ? 'play' : 'train';
  // New positions are made while practising, never during a game, where the engine needs the processor.
  useEffect(() => { makeFresh(tab === 'drills' || tab === 'train'); }, [tab]);
  return (
    <>
      <main><Screen at={at} /></main>
      <nav aria-label="Main">{TABS.map(([id, name]) => <a key={id} href={`#${id}`} aria-current={tab === id ? 'page' : undefined}>{name}</a>)}</nav>
    </>
  );
}
