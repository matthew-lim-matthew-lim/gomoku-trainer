# Gomoku trainer

Learn Gomoku strategy one idea at a time, drill it, then use it in a game with a coach that rates every move. Works on phones and computers, needs no account, and keeps progress in the browser.

## What is in it

- **19 lessons** on threats, blocking, counter-fours, forks, winning with fours (VCF), winning with threats (VCT), initiative, shape, planning, openings and rule sets. Most have positions to solve.
- **Opening explorer** with the 26 traditional opening patterns.
- **12 drill skills** with 329 positions, plus a shape quiz. Attack drills are played out against the toughest defence, and wrong defences show how they lose. Missed drills come back after 1, 3, 7, 16 and 35 days.
- **A level from 1 to 10 for each skill.** Right answers raise it, slow ones by less, and drills are picked around it.
- **New positions made on your device** while you practise. Each one is solved before it is shown, by the same check as the built-in ones.
- **No hints**: attack and defence mixed, without being told what to look for.
- **Daily mix**: what is due for review, then the skills that need work most, counting mistakes in your games. The last few come without hints.
- **My mistakes** collects positions from your own games and keeps each until you solve it three times, days apart.
- **Three-minute sprint** for speed.
- **Free play** against four levels, or both sides yourself. Each move is rated Brilliant, Best, Good, Forced, Inaccuracy, Mistake, Missed win or Blunder, with the best move and the reason. You can take moves back, ask for a hint, and step through the game afterwards.

Rules are freestyle on 15 by 15: five or more in a row wins.

## Run it

```
npm install
npm run dev      # local site
npm test         # engine, lessons and every stored puzzle
npm run build    # static site in dist/
```

To publish on GitHub Pages, set Settings > Pages > Source to GitHub Actions once. After that, every push to `main` publishes the site.

## How it works

| Path | What it does |
| --- | --- |
| `src/engine/shapes.ts` | Classifies lines (open three, four and so on) from a precomputed table |
| `src/engine/solver.ts` | Searches for forced wins with fours, and with fours and threes |
| `src/engine/analysis.ts` | Ranks moves, plays the computer's side and writes the coach's critique |
| `src/engine/puzzles.ts` | Decides which skill a position trains and what the right answers are |
| `src/engine/generate.ts` | Plays the engine against itself to find new positions |
| `src/drills.ts` | Rates positions and builds practice sets |
| `src/fresh.ts` | Keeps a stock of new positions, made in the background |
| `src/content/` | Lessons, openings, skills and puzzles |
| `src/ui/` | The screens |

Forced wins reported by the solver are proved against every defence. The search has a size limit, so "no forced win" means none was found within it. Ratings between Good and Mistake compare positions by a scoring formula and are a guide, not a proof.

### Making more puzzles

```
npm run puzzles -- 7 60 /tmp/a.json                      # seed, seconds, output
npx vite-node scripts/merge-puzzles.ts /tmp/a.json ...   # replaces src/content/puzzles.json
```

`npm test` then solves every puzzle again and fails if a stored answer is wrong.
