# Playtest sheet

Build: the Vercel preview of `claude/motion-pass` (link in the PR). Locally: `npm ci && npm run dev`, then open the printed address.
Add `?style=ink` or `?style=glass` to the address to start in one style; the button at the top right flips between them mid-fight.

## Play this (about 30-45 min)
1. **A fresh house.** Open the build in a private window so the first heir starts on floor 1.
2. **Each class once:** Oathknight, Reaver, Hexblade. Get at least one of them to the first boss (floor 5).
3. **Lose one heir on purpose** and send the next one up. Once a boss has fallen, try both starts on the heir screen (floor 1, and past the last boss).
4. **Half the time in Glass, half in Ink.** Try 1x, 2x and 3x at least once each.
5. **One session on a phone** if you can, held upright.

## What to answer (a sentence each is plenty; screen-record anything odd)

**1. Look.** Do the new figures read at fight size, in both styles? Can you tell every foe apart at a glance? Does any figure blend into the windows (Glass) or into another figure (Ink)?

**2. Blows.** Does each swing land on the number and the sound, or does one come early? Do heavy blows (stagger) and crits (knocked down) feel different from a light hit? Can you tell the three classes apart by how they swing alone?

**3. Bosses.** Does the drop-in at the start of a boss fight land well, or does it delay the fight? After the wind-up banner, does the leaping slam read as the blow you were warned about?

**4. Deaths.** Foes topple, skeletons fall apart, spirits rise and thin, bosses kneel. Do they read, and is the pause after the last foe right? Does the heir's fall land, or feel slow at 3x?

**5. Pace.** Are floors 1-4 too quick to watch? How does a whole climb from floor 1 feel the second and third time? See the bot numbers below.

**6. The heirloom.** At any point, did you lose track of what is in the window or what a pane did in a fight?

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
- **The Duelist and Templar** figures exist with their own attacks but are not playable classes.
