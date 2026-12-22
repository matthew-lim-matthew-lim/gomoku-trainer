import { Theme } from '../engine/puzzles';
import { Skill } from './themes';

export type Check = 'five' | 'block' | 'openfour' | 'openthree' | 'hold' | 'fork';
export interface Task {
  ask: string;
  as: 1 | 2;
  check: Check;       // the engine rule that tests hold `ans` to
  ans: string;        // every right answer
  done: string;       // shown once solved
  no?: string;        // shown after a wrong move
}
export interface Step {
  text: string;       // paragraphs split by blank lines, **bold** allowed
  b?: string; w?: string;
  marks?: Record<string, string>; // coordinate -> label ('' draws a ring)
  numbered?: string;  // stones to number in order, black first
  task?: Task;
  puzzle?: Theme;     // play out the easiest puzzle of this theme
}
export interface Lesson { id: string; title: string; sum: string; unit: string; steps: Step[]; drills: Skill[] }

export const UNITS = ['Foundations', 'Defence', 'Attack', 'Position and planning', 'Openings and rules'];

export const LESSONS: Lesson[] = [
  {
    id: 'basics', unit: 'Foundations', title: 'How the game works', sum: 'Rules, coordinates and what a threat is.', drills: ['five'],
    steps: [
      { text: 'Black and White take turns placing a stone on any empty point. Black goes first. **Five in a row wins**, across, down or on a diagonal. Stones never move and are never captured.\n\nThis trainer uses freestyle rules on a 15 by 15 board, so six or more in a row also wins.', b: 'F6 G7 H8 I9 J10', w: 'G8 H7 I8 H9', marks: { F6: '', G7: '', H8: '', I9: '', J10: '' } },
      { text: 'Points are named by column letter and row number. The centre is **H8**. You will see these names in every explanation.', b: 'H8', marks: { H8: '', A1: 'A1', O15: 'O15', D12: 'D12' } },
      { text: 'Almost everything in Gomoku is about **threats**. A threat is a shape that wins next turn, or in two turns, unless the opponent answers it.\n\nA player who keeps making threats decides where every stone goes. That is called having the initiative.', b: 'F8 G8 H8 I8', w: 'E8 G9 H7', task: { ask: 'Black has four in a row. Finish it.', as: 1, check: 'five', ans: 'J8', done: 'Five in a row. White had E8 covered but not J8.' } },
    ],
  },
  {
    id: 'fours', unit: 'Foundations', title: 'Fours', sum: 'Simple fours, gapped fours and the open four.', drills: ['scan4', 'openfour', 'block'],
    steps: [
      { text: 'A **four** needs one more stone to make five. The opponent has to answer it straight away. A four with only one finishing point is called a simple four, and one stone stops it.', b: 'F8 G8 H8 I8', w: 'E8 H9 G7', marks: { J8: '' }, task: { ask: 'You are White. Stop the five.', as: 2, check: 'block', ans: 'J8', done: 'J8 was the only point. A simple four gives you no choice.' } },
      { text: 'A four does not have to be solid. A **gapped four** has its finishing point in the middle. These are the ones people miss.', b: 'F6 G7 I9 J10 H6', w: 'E5 K11 H7 I8', task: { ask: 'Black to play and win at once.', as: 1, check: 'five', ans: 'H8', done: 'The gap on the diagonal. Look along diagonals twice, because they are harder to see.' } },
      { text: 'An **open four** has both ends free. It has two finishing points and the opponent has one move. An open four wins unless the opponent can make five first.', b: 'F8 G8 H8 I8', w: 'F9 G7 H9', marks: { E8: '', J8: '' } },
      { text: 'So the real aim is to reach an open four. From an open three, you are one move away.', b: 'G8 H8 I8', w: 'G9 I7', task: { ask: 'Make an open four.', as: 1, check: 'openfour', ans: 'F8 J8', done: 'Two finishing points. White can only fill one of them.' } },
      { text: 'Two simple fours made with one stone work just as well. A **double four** also leaves two finishing points.', b: 'G8 H8 I8 J9 J10 J11 H6', w: 'F8 J12 H9 I10 G6 I6', task: { ask: 'Make two fours with one stone.', as: 1, check: 'openfour', ans: 'J8', done: 'White cannot fill K8 and J7 in one turn.' } },
    ],
  },
  {
    id: 'threes', unit: 'Foundations', title: 'Threes', sum: 'Open, broken, closed and false threes.', drills: ['shapes', 'scan3'],
    steps: [
      { text: 'An **open three** becomes an open four next turn. The opponent must react now, because next turn is too late.\n\nThe solid kind is three together with room on both sides.', b: 'G8 H8 I8', w: 'H9 G7', marks: { F8: '', J8: '' } },
      { text: 'A **broken three** has a gap: two stones, a space, then one more. It threatens exactly the same thing. The gap is its strongest point.', b: 'G8 H8 J8', w: 'H9 G7', task: { ask: 'Fill in the broken three to make an open four.', as: 1, check: 'openfour', ans: 'I8', done: 'Only the gap gives an open four here. Extending at the end leaves a hole.' } },
      { text: 'A **closed three** is blocked on one side. It can only become a simple four, so the opponent can usually ignore it. Do not waste a move blocking one unless it is part of something bigger.', b: 'G8 H8 I8', w: 'F8 H9', marks: { F8: '' } },
      { text: 'A **false three** looks open but has too little room. Here White stones at E8 and K8 leave only five points, so Black can never get a four with both ends free.\n\nBefore you answer a three, check that it is real.', b: 'G8 H8 I8 G11 H11 I11', w: 'E8 K8 H10 G12 H7', task: { ask: 'Black has two rows of three. Only one is real. Make the open four.', as: 1, check: 'openfour', ans: 'F11 J11', done: 'The top row has room. The bottom row is squeezed between E8 and K8.' } },
      { text: 'Threes grow from **open twos**. A good two has room on both sides, and the stones may be next to each other or have a gap.', b: 'H8 I9', w: 'H9', task: { ask: 'Extend the diagonal two into any open three.', as: 1, check: 'openthree', ans: 'F6 G7 J10 K11', done: 'Solid or broken, both are open threes and both must be answered.' } },
    ],
  },
  {
    id: 'ladder', unit: 'Foundations', title: 'What to check before every move', sum: 'The order of urgency that decides most games.', drills: ['five', 'block', 'hold'],
    steps: [
      { text: 'Run through the same list every turn, in this order.\n\n**1.** Can I make five? Play it.\n**2.** Can they make five? Block it.\n**3.** Can I make an open four or a double four? Play it.\n**4.** Can I win with a run of fours? Play it.\n**5.** Do they have an open three? Answer it.\n**6.** Do they have a winning run coming? Stop it.\n**7.** Otherwise, build.' },
      { text: 'The order matters. Here White has an open three, but it is Black to play and Black has something faster.', b: 'F8 G8 H8 I8 K10', w: 'E8 G11 H11 I11 J7', task: { ask: 'Black to play. What comes first?', as: 1, check: 'five', ans: 'J8', done: 'Five beats everything. Blocking the three would have thrown the win away.' } },
      { text: 'Now both sides have an open three, and it is Black to play.', b: 'G8 H8 I8 J6', w: 'G11 H11 I11 F6', task: { ask: 'Attack or defend?', as: 1, check: 'openfour', ans: 'F8 J8', done: 'Your open four is a move faster than White’s. Whoever moves first with matching threats wins.' } },
      { text: 'This time White threatens five. Black’s own three has to wait.', b: 'G8 H8 I8 J11', w: 'F11 G11 H11 I11 G7', task: { ask: 'Black to play.', as: 1, check: 'block', ans: 'E11', done: 'Fives come before open fours. Stop it first, then look again.' } },
    ],
  },
  {
    id: 'blocking', unit: 'Defence', title: 'Blocking a three', sum: 'Which end, which gap, and why it matters.', drills: ['hold'],
    steps: [
      { text: 'Block a three **while it is a three**. Once it is an open four, blocking is too late.', b: 'F6 E9', w: 'G8 H8 I8', task: { ask: 'You are Black. Stop White’s open three.', as: 1, check: 'hold', ans: 'F8 J8', done: 'Either side of a solid three with plenty of room works.', no: 'After that, White still gets an open four.' } },
      { text: 'When one side is short of room, there is a third block: the far point on the roomy side. It keeps your stone away from theirs and often leaves them less to work with.', b: 'E8 F6', w: 'G8 H8 I8', marks: { F8: 'A', J8: 'B', K8: 'C' }, task: { ask: 'Black to play. Any of the three blocks will do. Find one.', as: 1, check: 'hold', ans: 'F8 J8 K8', done: 'All three stop the open four. In a real game you pick the one that suits the rest of the board.' } },
      { text: 'A broken three also has three blocks: the gap and both ends. The gap is the natural choice, but the ends can be better if you want your stone on that side.', b: 'E6 G10', w: 'G8 H8 J8', task: { ask: 'Block the broken three.', as: 1, check: 'hold', ans: 'F8 I8 K8', done: 'Right. The gap or either end stops it.' } },
      { text: 'How do you choose? Ask two questions about each block.\n\n**What does it leave them?** Avoid the block that lets them turn round and attack on another line.\n\n**What does it give me?** A block that also builds your own two or three is worth more than one that only blocks.' },
      { text: 'Here is a real case where some blocks lose.', puzzle: 'hold' },
    ],
  },
  {
    id: 'active', unit: 'Defence', title: 'Blocks that do two jobs', sum: 'Defend and attack with the same stone.', drills: ['hold', 'defend'],
    steps: [
      { text: 'A stone that only blocks gives the initiative back. A stone that blocks **and makes a threat** takes it away from the attacker.\n\nHere Black has to answer a three. One block also makes an open three.', b: 'J9 J10 F6', w: 'G8 H8 I8 H10', marks: { F8: '', J8: '' }, task: { ask: 'Block, and make your own three.', as: 1, check: 'openthree', ans: 'J8 J11 J12 J7', done: 'Good, that makes a three. J8 is the one that also blocks, so White has to answer you.' } },
      { text: 'Look along your own stones before choosing a side. The lines that pass through each blocking point tell you what the block is worth.\n\nIf two blocks look equal, take the one nearer the centre or nearer your own stones.' },
      { text: 'The same idea works without a direct threat. The best quiet moves sit where **your lines and their lines cross**. A stone there builds yours and breaks theirs.', b: 'H8 G7 J8', w: 'H9 I9 I7 G9', marks: { F9: '', J9: '' } },
    ],
  },
  {
    id: 'counter', unit: 'Defence', title: 'Defending with fours', sum: 'Win time with a four when a plain block fails.', drills: ['counter'],
    steps: [
      { text: 'A four outranks an open three. If they make a three, you may play a four first. They have to answer it, and then it is your turn again.\n\nThat free move only helps if the new stone does something: it sits in the way of their attack, or it builds your own.', b: 'F10 G10 H10 J6', w: 'E10 G8 H8 I8 J5', marks: { I10: '', J10: '' } },
      { text: 'Do not play fours just because you can. Each four you spend is gone, and the forced reply gives your opponent a stone. **Keep a four until it changes the result.**' },
      { text: 'In this position every plain block loses. A four is the only way out.', puzzle: 'counter' },
    ],
  },
  {
    id: 'defend-vcf', unit: 'Defence', title: 'Stopping an attack before it starts', sum: 'Find the key point of a winning run.', drills: ['defend'],
    steps: [
      { text: 'Strong players often lose without ever seeing an open three. The attacker plays four after four, each forced, and the last one is a fork.\n\nSo when it is quiet, ask: **if I passed, could they win with fours?**' },
      { text: 'If the answer is yes, find their line and break it. The useful points are\n\n**The fork point**, where their last double threat happens.\n**A point the run needs**, such as an end of one of their closed threes.\n**A forced reply point that gives you a four**, which wrecks their timing.' },
      { text: 'Black has two closed threes that cross at J8. Nothing is forced yet, but Black is one move from winning.', b: 'G8 H8 I8 J9 J10 J11', w: 'F8 J12 E6 I7 K10 I9', task: { ask: 'White to play. Take the key point.', as: 2, check: 'hold', ans: 'J8', done: 'One stone breaks both lines. The crossing point is nearly always the best defence.', no: 'Black can still make a double four.' } },
      { text: 'Now a position from a game.', puzzle: 'defend' },
    ],
  },
  {
    id: 'forks', unit: 'Attack', title: 'Forks', sum: 'Double four, four-three and double three.', drills: ['fork', 'openfour'],
    steps: [
      { text: 'A **fork** makes two threats with one stone. The opponent can answer only one. Nearly every win ends with a fork.\n\nThe strongest is the double four, then the **four-three**, then the double three.' },
      { text: 'A four-three makes a four and an open three together. They must stop the four, so the three grows into an open four.', b: 'G8 H8 I8 J9 J10', w: 'F8 H9 G10 I6', task: { ask: 'Make the four-three.', as: 1, check: 'fork', ans: 'J8', done: 'White has to play K8. Then you extend the column to an open four.' } },
      { text: 'A double three makes two open threes. It usually wins, but it is the weakest fork, because the defender may have a four to play first or a block that hits both lines.', b: 'G8 H8 I10 I9', w: 'H9 G9 J11', task: { ask: 'Find a fork that wins.', as: 1, check: 'fork', ans: 'I8', done: 'Row and column together. White can block only one of them.' } },
      { text: 'To find forks, look for the **points where two of your lines cross**. Each line needs two stones and enough room. Then ask what a stone on the crossing makes in each direction.' },
      { text: 'Try one from a game.', puzzle: 'fork' },
    ],
  },
  {
    id: 'vcf', unit: 'Attack', title: 'Winning with fours', sum: 'VCF: victory by continuous fours.', drills: ['vcf', 'scan4'],
    steps: [
      { text: 'If every move you play is a four, the opponent never gets a free turn. This is called **VCF**, victory by continuous fours. It is the most reliable way to win, because each reply is forced and you can read the whole thing in advance.' },
      { text: 'How to read one:\n\n**1.** List all your fours.\n**2.** For each, place the forced reply in your head.\n**3.** See what the new stone adds: a new closed three, or a new crossing.\n**4.** Stop when you reach a double four, an open four or a four-three.' },
      { text: 'Watch the replies. If the forced stone gives **them** a four, you have to answer it, and your run is over unless your answer is also a four.\n\nWhen a line has two possible four points, the order and the side you choose decide where their stone lands. Pick the side that leaves their stone doing nothing.', b: 'G8 H8 I8', w: 'F8', marks: { J8: 'A', K8: 'B' } },
      { text: 'Play this one all the way. White’s replies are played for you.', puzzle: 'vcf' },
    ],
  },
  {
    id: 'vct', unit: 'Attack', title: 'Winning with threats', sum: 'VCT: mixing threes and fours.', drills: ['vct', 'fork'],
    steps: [
      { text: '**VCT**, victory by continuous threats, uses open threes as well as fours. It reaches much further than fours alone, but threes give the defender two or three blocks, so you must check **every** reply.' },
      { text: 'Two things break a VCT.\n\n**A block with a threat.** If their block makes a four or a three of their own, they may take over.\n**A four in between.** They can always play a four before answering your three, so look for their closed threes before you start.' },
      { text: 'Good habits:\n\nStart with the three that leaves them the fewest useful blocks.\nKeep your fours in reserve. They are the finish.\nPrefer threes that build a second line at the same time.\nBefore each three, check again for a plain VCF.' },
      { text: 'Play it out against the toughest defence.', puzzle: 'vct' },
    ],
  },
  {
    id: 'tempo', unit: 'Attack', title: 'Initiative and saving your fours', sum: 'When to force and when to wait.', drills: ['vcf', 'counter'],
    steps: [
      { text: 'The player making threats has the **initiative**. Forcing moves keep it. But each one also uses up a line, and the reply gives your opponent a stone.\n\nBad attack: play every three you see, get blocked every time, and end with nothing left. Good attack: build quietly until a run of threats works, then play it all at once.' },
      { text: 'Black has a closed three on the row. The four at J8 or K8 will still be there later, and it may be the last piece of a four-three. Playing it now only gives White a free stone.', b: 'G8 H8 I8 G6', w: 'F8 H9 I7', marks: { J8: '', K8: '' } },
      { text: 'Before a forcing move, ask what is **better for you afterwards**. If the answer is nothing, keep it.\n\nForce when the run wins, when it saves you, or when it puts a stone exactly where you want one.' },
      { text: 'If neither side can force anything, the best move is often a **quiet move that threatens to start a winning run**. The opponent has to see it to stop it.' },
    ],
  },
  {
    id: 'shape', unit: 'Position and planning', title: 'Building good shape', sum: 'Connected stones that threaten in many directions.', drills: ['scan3', 'fork'],
    steps: [
      { text: 'Strong attacks come from stones that share many lines. Two stones **next to each other, diagonal, or one space apart** work together. Stones further away mostly do not.\n\nPlace new stones so they form open twos with more than one of your stones.', b: 'H8 I9 G9', w: 'H9 I8', marks: { H10: '', F8: '' } },
      { text: 'Compact triangles and squares hide many crossings. Here three Black stones already make three separate twos, so nearly every nearby stone makes a three.', b: 'H8 I7 H6', w: 'G7 I8', marks: { G8: '', J7: '', H7: '' } },
      { text: '**Do not chase a single long line.** One row is easy to block. Spread your potential over two or three directions, so that a block in one leaves the others.' },
      { text: 'Diagonals deserve extra care. People see rows and columns first, so diagonal twos are blocked late, both by you and by your opponent. Scan them on purpose.', b: 'G7 H8 J9', w: 'H7 I8 G9', task: { ask: 'Black to play. Make an open three on the long diagonal.', as: 1, check: 'openthree', ans: 'E5 F6 I9 J10', done: 'Good. Solid or broken, White now has to answer it.' } },
    ],
  },
  {
    id: 'break', unit: 'Position and planning', title: 'Breaking up their shape', sum: 'Quiet defence before there is a threat.', drills: ['defend', 'hold'],
    steps: [
      { text: 'Waiting for an open three before you defend is often too late. **Block open twos when they start to cross**, especially when two of them meet at one point.' },
      { text: 'The best defensive stone is usually the point your opponent would most like to have. If you cannot find a good attacking move, ask where they would play, and play there.', b: 'H8 I8 H10 G9', w: 'H9 J8 G7', marks: { I10: '', F8: '' } },
      { text: 'Stay close. A stone touching their group cuts more lines than one far away. Diagonal contact is especially good, because it blocks one line and starts your own.' },
      { text: 'Keep your own stones **connected while you defend**. Four scattered blocks do nothing later. Four connected blocks are an attack waiting for one free move.' },
    ],
  },
  {
    id: 'space', unit: 'Position and planning', title: 'Centre, edge and direction', sum: 'Play where there is room for five.', drills: ['shapes'],
    steps: [
      { text: 'A stone in the centre can be part of twenty different fives. A stone in the corner can be part of three. Early on, stay near the middle.', b: 'H8 A15', marks: { H8: '20', A15: '3' } },
      { text: 'Near an edge, open shapes turn into closed ones. This three is only one point from the edge, so it cannot make an open four on that side.', b: 'B4 C4 D4', w: 'F4 C5', marks: { A4: '', E4: '' } },
      { text: 'Attack **towards open space** and away from their stones. When you block, push them towards the edge or towards your own stones.' },
      { text: 'Before a long attack, look at where it is heading. If the last threes need points on the edge or next to a wall of enemy stones, the run will fail.' },
    ],
  },
  {
    id: 'plan', unit: 'Position and planning', title: 'Planning and reviewing a game', sum: 'Turn mistakes into practice.', drills: ['defend', 'vct'],
    steps: [
      { text: 'A game has three phases.\n\n**Opening**, about six moves: take the centre and keep stones connected.\n**Middle**: build crossing twos, break theirs, and check for forced wins on both sides every turn.\n**Finish**: someone has a forced win. Read it to the end before you start.' },
      { text: 'Spend your thinking time where it counts. Check for forced wins **after every move by either side**. One new stone can turn a harmless position into a lost one.' },
      { text: 'After a game, find the first move where the result changed. That is the one to study. In **Play**, the coach marks it for you as a blunder or a missed win, shows what was better, and adds the position to your own drill set.' },
      { text: 'When you lose, ask which it was: a threat you did not **see**, a run you did not **read**, or a position that was already **worse**. Each has its own drills here.' },
    ],
  },
  {
    id: 'openings', unit: 'Openings and rules', title: 'Opening principles', sum: 'Direct, indirect and why Black is ahead.', drills: ['fork'],
    steps: [
      { text: 'Black’s first stone goes in the centre. White’s best replies touch it. If White plays straight next to it, the opening is **direct**. If White plays diagonally, it is **indirect**.', b: 'H8', w: 'H9', marks: { I9: '' } },
      { text: 'Black’s second stone decides the character of the game. Within two points of the centre there are 26 different patterns, 13 direct and 13 indirect. Each has a traditional name.\n\nTwo famous ones are **Kagetsu**, shown here, and **Hogetsu**. Both are extremely strong for Black.', b: 'H8 I9', w: 'H9' },
      { text: 'As Black, keep the pressure on. Build an open two with every stone and make White react. Black’s advantage is one tempo, and a slow move gives it back.' },
      { text: 'As White, survive first. **Stay in contact, block the open side, and break crossings early.** Do not start your own attack until Black has no forced win.\n\nOpen the opening explorer from the Learn page to see all 26 patterns and play from any of them.' },
    ],
  },
  {
    id: 'fair', unit: 'Openings and rules', title: 'Making the game fair', sum: 'Swap, swap2 and pro rules.', drills: [],
    steps: [
      { text: 'On an empty 15 by 15 board with freestyle rules, Black can always win. Victor Allis proved it by computer in 1994. So serious games use an opening rule to balance things.' },
      { text: '**Swap2** is the common tournament rule. The first player places two black stones and one white stone. The second player then picks one:\n\nTake Black.\nTake White and add a white stone.\nAdd one black and one white stone, and let the first player choose colours.', b: 'H8 K10', w: 'J7' },
      { text: 'The strategy is to place three stones that look **as even as possible**. If you make a position that favours one side, your opponent simply takes that side.' },
      { text: '**Swap** is simpler: one player opens and the other may switch colours.\n\n**Pro**: Black’s first stone is the centre and the second must be at least three points away from it. **Long pro** makes that four.' },
    ],
  },
  {
    id: 'renju', unit: 'Openings and rules', title: 'Renju and other rule sets', sum: 'Forbidden moves, and how they change strategy.', drills: ['fork', 'vcf'],
    steps: [
      { text: '**Renju** limits Black to balance the game. Black may not make a double three, a double four, or six or more in a row. White may do all of these.' },
      { text: 'So in Renju, Black’s only winning fork is the **four-three**. White gets an extra weapon: forcing Black to a point where Black is **not allowed** to play. If the only block for a White four is a forbidden point, White wins.', b: 'G8 H8 I9 I10', w: 'H9 G9 J11', marks: { I8: '×' } },
      { text: 'Other rule sets you may meet:\n\n**Standard Gomoku**: exactly five wins, and six does not count.\n**Caro**: a five blocked at both ends does not win.\n**Omok**: a double three is not allowed.\n\nAsk which rules are in use before you play. A winning fork in one is an illegal move in another.' },
    ],
  },
];
export const lesson = (id: string) => LESSONS.find((l) => l.id === id);
