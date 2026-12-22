# Playtest sheet

Build: the newest `claude/*` branch's Vercel preview (link in its PR). Locally: `npm ci && npm run dev`, then open the printed address.

## Play this (about 60-90 min)
1. **Copy your own save first.** Pause menu, Save code, Copy. Keep it somewhere safe.
2. **Your own house, Ages 2-4.** The new boss of each age now fights like a boss from higher up the tower. Do they feel like the age's wall?
   Try the Duelist and Templar at least once each.
3. **The fusion.** Pause, Save code, paste the "Age 5" code from `playtest-saves.md` in the project files and load it. Climb to the First
   Bearer on floor 20 and break the curse. Watch the window when the heirloom becomes whole.
4. **The vows.** Swear Vow I and play its five ages, or load the "Whole" code to start there. Get as far as you can in the time left.
5. **Paste the run log** (Pause, Run log, Copy) when you're done.

## What to answer (a sentence each is plenty; screen-record anything odd)

**1. Age walls.** Did the Bellwright, Ashen Cantor and Gravedigger each feel like the age's new question, or just a harder fight? Is the First Bearer a finale or a wall?

**2. Classes.** Did you ever pick the Templar or Hexblade because you wanted to, not to test them? What would make you pick one?

**3. The fusion.** Did the heirloom becoming whole feel like a payoff? Did you notice the rose, the gold stars and what "hallowed" means?

**4. The rose.** Once whole, did you protect the five hallowed panes, or break one for something better? Did losing the rose's light feel like a loss?

**5. Vows.** Does each vow feel like a new problem or only a harder one? At which vow did it start to feel like a grind?

**6. Losses.** Under the vows about half of stolen panes are lost for good (bot measure). Did that feel fair, or like the window was crumbling?

## Bot numbers to compare against (`npx vite-node tuning/pace.ts 150`, 2x, thoughtful bot)
| | Fight median | p90 |
|---|---|---|
| Floors 1-4 | 2.5 s | 5.2 s |
| Floors 6-19 | 4-5 s | 7-8 s |
| Boss | 8-10 s | 14-16 s |

A heir climbing again from floor 1 fights a median of 20 times, about 1.6 min of fights before the menus (p90 2.3 min). A heir starting past the last boss fights about 5 times, 37 s.
The menus (doors, forge) are not counted, so a real re-climb probably runs 4-6 minutes.

## Known gaps (not bugs, don't spend time on them)
- **Audio** has no new sounds for landings, staggers or knockdowns; they reuse the hit sounds.
- **Vows I and II** barely slow the bot, because the lit rose makes the window stronger than any Age 5 window. Treat them as a lap of honour.

## Endgame bot numbers (`npx vite-node tuning/vows.ts 16 9000 8`, heirs per stage, median / p90)
whole 18/30, then Vows I-VIII: 18/26, 17/25, 20/29, 20/35, 24/43, 25/35, 27/95, 45/170. Codes to jump there: `npx vite-node tuning/playtest-saves.ts`.
