# Roadmap

Where the game stands (`claude/five-panes`): a complete, playable loop. One heirloom of five panes, three classes,
20 floors, four bosses, thefts and recoveries, forge, save and reload, keyboard, touch and gamepad paths, two art styles.
21 tests pass and the balance bot wins 100% of dynasties with thoughtful play.

Every milestone below is one session, one intent, one commit. Each starts from a measured problem and ends on a number.
Work that doesn't pass the heirloom rule (`AGENTS.md`) isn't on this list; see `parked.md` for those.

## M1. Boss pass (rules built, targets not met)

Built: stake, telegraph, return-all, cracked pane and loss notice, with rule tests. Measure with `npx vite-node tuning/boss.ts 300 9000`.
Result (300 dynasties, seed 9000): smart boss-floor deaths 89.9%, `first` 3-straight 85.3%, lost for good 6.1% smart / 23.3% `first`.
Tried and reverted: a boss weakened by each pane it holds (-20% health per pane, held panes firing for the heir) brought `first`
streaks to 7.5% and losses to 9%, but lifted `first` to an 84% win rate, breaking the balance test. The targets need that kind of
help plus a cost for careless play elsewhere; that is the next decision.

Original brief:

The problem, measured over 200 simulated dynasties:

- With thoughtful play, 91% of deaths are on boss floors, where there is only one door and no choice.
- Careless play hits 3+ straight deaths to the same boss in 45-57% of houses.
- A boss can hold two panes but returns only one per kill (`run.ts`, `winFight`, one `theft` per boss door).
- `MAX_THEFTS = 3` silently erases the oldest stolen pane. About a quarter of stolen panes are lost this way, with no on-screen warning.

Build:

1. **Stake a pane.** Before a boss, pick one pane to put on the line: it fires stronger this fight, and it is what the boss takes if you fall. Replaces "newest earned pane" for boss deaths only.
2. **Telegraph.** The boss door states, in at most eight words, what its special does (Bone Storm, Lament, Unmaking, Heartbeat). Deaths should teach.
3. **Return everything.** Killing a boss returns every pane it holds, each one tier deeper.
4. **No silent loss.** A pane about to fall off the thief list is shown cracked on the heir screen, and its loss is shown once when it happens.

Done when (`tuning/`, 300 dynasties, same seeds): boss-floor deaths from thoughtful play at or below 70%; 3-straight-death houses for `first` under 20%; stolen panes lost for good under 10%; `tests/sim.balance.test.ts` still passes (no lazy policy beats thoughtful play); new rule tests for stake, return-all and loss notice.

## M2. Build variety

Winning windows (120 dynasties): Keen 71%, Leech 73%, Hollow 55%, while Pyre is 3% and Deathless 2%.
Rule from `AGENTS.md`: no single simple loot rule may do as well as thoughtful play, and thoughtful play should not collapse to two panes.

- Tune Keen and Leech down, Pyre and Deathless up, by changing what they do before changing numbers.
- Check that all three classes still reach different windows.

Done when no pane appears in more than 50% of winning windows and none in fewer than 8%, with the win rate unchanged.

## M3. Feel and presentation (can run alongside M1 and M2)

- Each pane flashes, sounds and shakes in its own way when it fires, through semantic audio events (`pane.fire.<id>`), not asset names.
- Redraw the Headsman icon (reads as the letter "P").
- Hit-stop and damage-number pass at real gameplay speed, not in debug views.
- Music: Mike supplies tracks into `public/audio/` (`title_hall`, `crypt_battle`, `catacomb_battle`, `boss_battle`, `ending`). No code needed.
- Art direction: glass vs ink is still open. Decide after M1, because the boss screen is where the style has to hold up.

Done when someone watching a fight with the sound off can still tell which pane just fired.

## M4. Depth for a 15-30 hour game

Today a winning dynasty is about 7 heirs and roughly an hour of fights. To get long, deepen the one object; don't bolt on systems.

- **Ages.** Beating the Heart starts the next age: harder foes, new biome, a pane set that changes. Per-age content, not a stat multiplier (difficulty scales information and execution first).
- **Pane memory.** Slayer titles etched onto the pane that earned them. This is the first parked concept to bring back.
- **Second tier of panes.** Panes that read the window (neighbours, empty slots, cursed panes) instead of acting alone.
- **Classes.** Duelist and Templar once the three current heirs feel distinct.

Each is its own milestone and needs a measured reason before it starts. M2 should be done first.

## M5. Devices

Not tested yet: real phone, real controller, real GPU frame rate.

- Touch: thumb reach, safe areas, 44 px targets, landscape and portrait, full loop with touch only.
- Gamepad: full loop on hardware, focus visible, no double activation.
- Performance at the worst case (boss floor, most foes, heaviest effects) on a mid phone.

Mike plays on the devices; the session fixes what he reports. Done when the full loop is playable on each.

## M6. Release readiness

Run the constitution's `release-readiness-pass`: boot, menus, settings, save and migration, pause, game over, results, retry, audio, accessibility (shape before colour), debug UI absent, credits and version accurate, CI green.
Then web deploy. Steam later, as a wrapper around the web build.

## Housekeeping (small, do whenever)

- Move the measurement scripts that live outside the repo (`wall`, `variety`, `sweep`, `death`) into `tuning/` so the numbers above can be reproduced.
- Code-split the 942 KB bundle.
- Keep `main` untouched until Mike says a branch is ready to merge.

## Working within a usage budget

- One milestone per session. Start it with: "Do M1 from `docs/roadmap.md` on `claude/five-panes`."
- Ask for the plan in one message and the build in the next only if the decision is expensive to undo; otherwise build.
- Tests and the balance bot are the gate, so there is no need to re-read the whole codebase to check a change.
- Playtesting is free and is the best input: a screenshot like the Ossuary King one found M1.
- Music, art choices and device testing are Mike's; they cost no tokens.
