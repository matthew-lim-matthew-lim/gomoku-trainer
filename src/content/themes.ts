import { Theme } from '../engine/puzzles';

export type Skill = Theme | 'shapes';
export interface ThemeInfo { id: Skill; name: string; group: 'See' | 'Defend' | 'Attack'; ask: string; about: string; lesson: string }

/** `{me}` and `{you}` become the colour to move and the opponent. */
export const THEMES: ThemeInfo[] = [
  { id: 'shapes', name: 'Name the shape', group: 'See', ask: 'What is this shape?', about: 'Tell open, closed and broken shapes apart at a glance.', lesson: 'threes' },
  { id: 'scan3', name: 'Find every three', group: 'See', ask: 'Mark every point where {me} makes an open three.', about: 'Scan the whole board for threes you could make.', lesson: 'threes' },
  { id: 'scan4', name: 'Find every four', group: 'See', ask: 'Mark every point where {me} makes a four.', about: 'Fours are your forcing moves. Know where all of them are.', lesson: 'fours' },
  { id: 'five', name: 'Finish it', group: 'See', ask: '{me} to play and win at once.', about: 'Spot five, including the gapped ones that are easy to miss.', lesson: 'fours' },
  { id: 'block', name: 'Stop the five', group: 'Defend', ask: '{you} threatens five. Stop it.', about: 'One point saves you. Find it fast.', lesson: 'fours' },
  { id: 'hold', name: 'Answer the three', group: 'Defend', ask: '{you} has an open three. Find a block that really holds.', about: 'Every three has two or three blocks. Some of them lose.', lesson: 'blocking' },
  { id: 'counter', name: 'Counter with a four', group: 'Defend', ask: 'Every plain block loses. Find the four that saves {me}.', about: 'Use a four of your own to win time, then defend.', lesson: 'counter' },
  { id: 'defend', name: 'Kill the attack', group: 'Defend', ask: '{you} is ready to win with fours. Find a move that stops it.', about: 'No threat is on the board yet, but one is coming.', lesson: 'defend-vcf' },
  { id: 'openfour', name: 'Two points at once', group: 'Attack', ask: '{me} to play. Make a four that one stone cannot stop.', about: 'Open fours and double fours end the game.', lesson: 'fours' },
  { id: 'fork', name: 'Forks', group: 'Attack', ask: '{me} to play. Find the stone that makes two threats.', about: 'Four-threes and double threes, the heart of winning.', lesson: 'forks' },
  { id: 'vcf', name: 'Win with fours', group: 'Attack', ask: '{me} to play and win with a run of fours.', about: 'Every move is a four, so every reply is forced. Play it out.', lesson: 'vcf' },
  { id: 'vct', name: 'Win with threats', group: 'Attack', ask: '{me} to play and win by force. You will need open threes as well as fours.', about: 'Mix threes and fours and check every defence.', lesson: 'vct' },
];
/** Skills that work as a bare "find the best move", with no clue about what to look for. */
export const NO_HINT: Skill[] = ['five', 'openfour', 'fork', 'vcf', 'vct', 'block', 'hold', 'counter', 'defend'];
export const theme = (id: string) => THEMES.find((t) => t.id === id)!;
