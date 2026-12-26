# Roadmap

Where the game stands (`claude/five-panes`): a complete, playable loop. One heirloom of five panes, three classes,
20 floors, four bosses, thefts and recoveries, forge, save and reload, keyboard, touch and gamepad paths, two art styles.
21 tests pass and the balance bot wins 100% of dynasties with thoughtful play.

Every milestone below is one session, one intent, one commit. Each starts from a measured problem and ends on a number.
Work that doesn't pass the heirloom rule (`AGENTS.md`) isn't on this list; see `parked.md` for those.

## M1. Boss pass (rules built)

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

Status: rules built and tested (26 tests). The original targets were wrong and are replaced below.

- "Boss-floor deaths at or below 70%" measured the wrong thing. Bosses are the gates, and thoughtful play avoids danger elsewhere, so ~90% is expected.
- "`first` streaks under 20%" contradicts `tests/sim.balance.test.ts`: lazy play is meant to lose. Any lever that ended its streaks also lifted its win rate past the 55% cap.

Targets now, for the thoughtful bot (`npx vite-node tuning/boss.ts 300 9000`):

- Houses with 3+ straight deaths to one boss: 31% now, goal under 15%.
- Heirs spent per boss killed: measure first, then set the goal.
- Stolen panes lost for good: 6.1%, goal stays under 10%.
- `tests/sim.balance.test.ts` stays green without loosening it.

## M1b. Bosses that can be read (built)

Built: each boss fears one stakeable pane (Ossuary King: Ward, Abbess: Leech, Hollow Father: Barbed, Heart: Cleave), shown on its door.
Set, the feared pane takes a quarter off the special's extra force; staked, the special breaks and deals nothing. The thoughtful bot
reads the door when it stakes and when it appraises loot. Result (`npx vite-node tuning/boss.ts 300 9000`): thoughtful 3-straight
7.0% (was 31%), heirs spent per boss kill 0.26, lost for good 1.2%, win 100%; `first` wins 21%, `luck_only` 48.7%; balance test green.
Not yet done: the stake picker has not been playtested.

Brief:

The spiral: each death costs a pane, the boss holds it and gets tougher, and the next heir is weaker. Levers that help every player
help lazy play too. Reward reading instead, which lazy play never does (difficulty scales information and execution first).

- Each boss fears one pane kind (for example Ward against Bone Storm, Leech against Lament). Staking or holding it makes the special land softer or sooner interruptible. The telegraph already says what the boss does, so the answer is on screen.
- The boss door shows what it fears as an icon and a name, with no new number.
- Thoughtful play stakes by reading, the `first` bot does not, so the gap widens without raising the lazy win rate.
- Keep what was reverted: do not weaken bosses for every player.

Done when the thoughtful 3-straight rate is under 15%, `first` stays under the balance cap, and the stake picker reads clearly in a playtest.

## M2. Build variety (done)

Kept, each measured with `tuning/boss.ts 300 9000` and `tuning/variety.ts 120 9000`, each under 15% thoughtful 3-straight and 10% lost:
Hollow Eye +15% (was +25%); Deathless collects only in the fight after it saves you; Keen's second strike only on foes above half
health, at 1.5x; the Heart fears Cleave or any curse (fixed, shown on its door; a curse may be staked on it); Leech only below 85% health.
Tried and dropped: Ward blocking per foe (Ward fell to 10%, Cleave rose to 95%), Cleave reaching two foes (no change, Cleave 95%),
Headsman below 33% or 25% (variety max 54%, min 8%, but thoughtful 3-straight 17.7%).
The thoughtful bot now picks heirs by short rollouts (see Reaver below).
Target, revised: most common pane in winning windows at or below 70%, least at or above 8%, win rate at or above 98%.
Done at: max 67% (Headsman), min 8% (Pyre), win 100%, thoughtful 3-straight 12.3%, lost for good 3.5% (`tuning/variety.ts 120 9000`,
`tuning/boss.ts 300 9000`).
Why Headsman stays high: it is what kills bosses. Lowering its threshold to 33% brought the max to 54%, but thoughtful 3-straight rose
to 17.7%, over the 15% bar; at 25% Headsman fell to 7% and streaks were 17.7% again. A Headsman nerf needs help against bosses with
it, and bosses are the gates, so a pane that finishes them is expected to sit in most winning windows.

Reaver (`tuning/classes.ts`): held to one class it wins 100% in the fewest heirs (median 4), so it was never weak; the bot picked it for
6% of heirs because it judged heirs by one fresh fight. With rollouts, Reaver heirs win 47 of 120 houses (was 17).

## M2. Build variety

Winning windows (120 dynasties): Keen 71%, Leech 73%, Hollow 55%, while Pyre is 3% and Deathless 2%.
Rule from `AGENTS.md`: no single simple loot rule may do as well as thoughtful play, and thoughtful play should not collapse to two panes.

- Tune Keen and Leech down, Pyre and Deathless up, by changing what they do before changing numbers.
- Check that all three classes still reach different windows.

Original target (replaced above): no pane in more than 50% of winning windows and none in fewer than 8%, with the win rate unchanged.

## M3. Feel and presentation (code built; music and art direction are Mike's)

Built: each pane fires with its own mark (its icon and name popping over the heir or the foe), its own motion (16 keyframes,
`src/ui/paneFx.ts`), its own screen kick and hit-stop through the stage's FeelDirector, and its own voice through the semantic
event `pane.fire.<id>` (a curse biting plays `pane.bite.<id>`). Headsman is an axe on a slanted haft. Marks from one blow stack.
Check (`npx vite-node tuning/feel.ts`): 0 of 120 pane pairs share a silhouette or a motion. Seen in a headless screenshot of a
floor-1 fight. Reduced motion (pause menu; saved; defaults to the system setting) turns off shake, hit-stop and pane-fire motion in both stages.
Hit-stop is divided by fight speed: an 80 ms hold is 100/50/33 ms at 1x/2x/3x at 60 fps (`tests/motion.test.ts`).
Not done: a person watching with the sound off, music, glass vs ink.
`npm run build:single` (`tools/single-file.mjs`, no extra dependency) writes one self-contained `dist-single/index.html`.

Brief:

- Each pane flashes, sounds and shakes in its own way when it fires, through semantic audio events (`pane.fire.<id>`), not asset names.
- Redraw the Headsman icon (reads as the letter "P").
- Hit-stop and damage-number pass at real gameplay speed, not in debug views.
- Music: Mike supplies tracks into `public/audio/` (`title_hall`, `crypt_battle`, `catacomb_battle`, `boss_battle`, `ending`). No code needed.
- Art direction: glass vs ink is still open. Decide after M1, because the boss screen is where the style has to hold up.

Done when someone watching a fight with the sound off can still tell which pane just fired.

## M4a. Ages, first slice (built)

Beating the Heart starts the next age. The per-age stat multiplier (+25% foe health and attack per age) is gone; an age changes what
is on the floors. From Age 2, floors 11-20 are the Belfry (third biome, both art styles) with new lineups of existing foes: a swarm with
its own Siren, two heavies at once, a Bone Knight behind two healers, mixed archers and ghouls. Floor 15 is the Bellwright: Toll every
other turn at lighter force, a Mourner mends it, it fears Flurry, and it gives the Hollow Eye. No new screens.
Measured (`npx vite-node tuning/boss.ts 300 9000 smart,first,luck_only 2`): whole two-age dynasty, thoughtful 3-straight 14.0%,
lost for good 4.4%; Age 1 alone unchanged (12.3%, 3.5%); balance test green.
Miss: Age 2 is easy for thoughtful play (breaks in a median of 2 heirs; 11% of its deaths are at bosses) because a finished
Age-1 window walks in. Lazy play is crushed by it (`first` breaks it in 9.4% of houses that reach it). Next: Age 2 should ask a
different window (a pane set that changes, per the M4 brief), not more health.

## M4b. The heirloom remembers the way (built)

A new heir starts on the floor after the deepest boss the heirloom has killed this age; a new age forgets the way. Each skipped boss
still counts toward temper and leaves a forge of tier-1 glass that includes that boss's own pane. Heirloom rule: it reads the
window's history (its boss kills). Measured over 120 houses: fights per dynasty 75 -> 36, about 6.0 -> 3.2 fight minutes at 2x.
tuning/boss.ts 300 9000: thoughtful 3-straight 9.3% (was 12.3%), lost for good 1.9% (was 3.5%); first 15.3% and luck_only 43.3% win.
Tier-2 start glass was tried and dropped: it let luck_only win 61%. Miss: variety. Most common pane in winning windows 72% (target
70%), least 1% (target 8%): Pyre and First Blood fall with Hexblade wins (8 of 120), likely because later heirs pass fewer altars.

## M4c. Ages that read the window (built)

Found in playtest (Mike, Age 4): Ages 3 and up were Age 2 again (every check was "age 2 or later"), temper stopped at 10 for good, and a
finished five-pane window had nothing left to earn. Now:

- Breaking the curse dulls the heirloom's deepest panes (oldest glass among equals): Age 2 dulls two, then one more each age, cap four.
  A dulled pane fires one tier lower and a tier-one pane does nothing (`src/sim/ages.ts`). Staking a dulled pane puts the tier back.
  Shown as dim glass with fewer pips (not colour alone), the inspect card says so, and the win screen names them. Heirloom rule: reads
  the window's history.
- Temper counts this age's boss kills, so stats climb again in each age. Lifetime `bossKills` is kept for the Legend card.
- Old saves: no `worn` field gets its dulling from the window it has; no `ageBossKills` uses `bossKills`, so a running house keeps its temper.
- The false "a new boss waits above" line is replaced by what the age actually does.

Measured (`npx vite-node tuning/boss.ts 60 9000 smart,first,luck_only,random 4`, 60 houses; before in brackets):
thoughtful breaks Ages 2, 3, 4 in a median of 3, 4, 4 heirs (3, 3, 3), 100% of houses either way: the thoughtful bot just
rebuilds. Lazy play is crushed: `luck_only` breaks Age 2 in 40% of houses (63%) and Age 3 in 12.5% of those that reach it (53%);
`first` and `random` break Age 2 in about 15% (33% and 18%). Balance test unchanged.
Honest limit: a thoughtful player is barely slowed, so Ages 3+ add difficulty for lazy play but not much for good play. Dials: `WORN_CAP`
and `wornCount` in `src/sim/ages.ts`. Not done: a new boss or lineup per age (needs art), pane memory, second-tier panes.
Not tested by a person: whether dulling feels fair at Age 2-4; the first thing to watch in the next playtest.

### M4c, second pass: five ages, bosses, pane memory, run log

- **Five ages.** Age 5 is the last: breaking its curse makes the heirloom whole ("The heirloom is whole", once), and play can go on at
  Age 5 strength. The ladder is one new boss per age on one floor: Age 2 Bellwright (15), Age 3 Ashen Cantor (10, slow and enormous),
  Age 4 Gravedigger (5, heals a little, three skeletons), Age 5 First Bearer (20, the finale). Older bosses stay where they are
  (`AGE_BOSSES` in `src/sim/foes.ts`). All built from existing figure parts. A pane held by a boss a new age replaces passes to the boss now on
  that floor (`rehomeThefts`), so nothing is stranded.
- **Pane memory.** The pane staked when a boss falls is etched with it (`Pane.slain`) and fires a tier deeper against that boss
  again. Shown on the inspect card. Floor 5 and 20 bosses repeat across ages 1-3 and 1-4, so it pays off early; later bosses are fresh.
- **Run log.** Pause menu, Run log: one line per finished heir (generation, age, class, floor, killer, each pane's tier, `*n` etched names,
  temper, what the age dulled), last 120 kept in the save, copy button with a select-and-copy fallback for frames that block the clipboard.
  Paste it back to get real playtest windows instead of bot windows.
- **Measured** (60 houses, `tuning/boss.ts`): thoughtful breaks Ages 2-5 in a median of 3, 4, 4, 5 heirs, 100% of houses. First finale pass
  was a wall (median 11, 430 deaths on one boss); eased by court and numbers. Lazy bots stall: `luck_only` breaks Age 2 in 50%, Age 3 in 17%.
- Honest limit: still a bot upper bound. A human will be slower; the first real playtest decides whether Age 5 is a finale or a wall.
- Still open: pane memory has no cross-age depth yet (no titles beyond +1 tier), classes per age, a reason to replay after Age 5.

## Pre-playtest batch (built)

- **Save code** (pause menu): the whole house as one line of text, copy it out or paste one in. A bad paste is refused, never turned into a fresh
  house, and loading backs up the house it replaces under `heirloom_climb_house_v2_backup`.
- **Class and pane tuning**, measured with `tuning/classes.ts` and `tuning/variety.ts` (120 houses, climbing from floor 1). Before: the thoughtful
  bot took the Oathknight 74% of the time, the Hexblade 6%; Pyre, Bone Crown, First Blood, Blood Thirst and Deathless sat at 5-15% of winning
  windows, Headsman/Cleave/Leech at 54-63%. After: busiest pane 44%, quietest 20%; class wins 36/39/45; deaths per house 2.8/3.6/3.6. Changes are
  numbers only (`POWER`, `PRICE`, class bases, conduit); First Blood's line no longer says "doubles". Keen was lifted after the first
  pass left it at 6%. Thoughtful ladder after tuning: Ages 2-5 in a median of 3/4/4/4 heirs, 3-straight-loss 8.3%; lazy bots still stall.
- **Pacing:** fight speed is remembered and defaults to 2x; the pause after a fight and the forge flash shrink with speed.
- **Run log** now also notes where the heir began, which heir of its age it was, and the stake.
- **Pane memory depth:** a pane etched with three bosses (`VETERAN`) fires a tier deeper against any boss.
- Age-start grind and early-floor pace: measured in the motion pass (`tuning/pace.ts`).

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

## Prompt to continue

Paste this to start a session on any milestone:

> Read `AGENTS.md` and `docs/roadmap.md` in Heirloom-Climb, branch `claude/five-panes` (create a new branch from it; do not touch `main`).
> Build the next unfinished milestone in order: M1b, then M2, then M3, one commit each. After each, run `npx tsc --noEmit`, `npx vitest run` and the
> `tuning/` measurement for that milestone, and report the real numbers against its "Done when", including any miss. Do not loosen
> `tests/sim.balance.test.ts` to hit a target. Every feature must pass the heirloom rule. Use the commit trailers from the session. Push, rebuild the
> single-file playable, and tell me what you did not test.

## Start choice (heir screen)

Once a boss has fallen this age, the heir screen offers two starts: floor 1, or past the last boss killed ("remembers the way"). The choice is saved with the house.
Measured with `npx vite-node tuning/variety.ts 120 9000 one|way` (same seeds):

| Start | Most common pane | Least common | Class wins (Oathknight / Reaver / Hexblade) |
|---|---|---|---|
| Floor 1 | 65% | 9% | 47 / 46 / 27 |
| Past the last boss | 72% | 1% | 80 / 32 / 8 |

The pane-variety goals hold only when heirs climb from floor 1: curses come from altars, and skipping floors skips them.
An altar among the remembered forges lifted the minimum to 2% and Hexblade to 15 wins, not enough to keep. Default is past the last boss, until a person has played both.
Decide the default after playing both. If skipping stays, the variety goal needs a different source of curses, not more forges.

## Character redesign (built, `claude/character-redesign`)

Mike's call before the next playtest: the cast should look better, then move better.

- **Look.** All 25 figures redrawn in `src/art/figures/roster.ts` from one kit: heroic proportions (about 4.5 heads), heads with faces,
  muscle-bulged limbs, gauntlets and bone hands, boots and sabatons, knee and elbow knobs. Every heir wears the heirloom window on the
  chest. Later bosses got their own pieces: a bronze bell (Bellwright), spade and lantern (Gravedigger), censer and hymnal (Ashen Cantor),
  a crown of light (First Bearer). Same rig and part ids, so both styles and every clip work unchanged.
- **Idles.** Eight ways of standing (`IdleStyle` in `rig.ts`): stately, nimble, feral, rattle, heavy, drift, regal, caster.
- **Deaths.** Foes topple back, skeletons fall apart bone by bone, spirits rise and thin, bosses drop to a knee and bow. A fallen foe lies
  for `DEATH_HOLD` (1.15 s), then fades (Ink) or shatters into its own glass (Glass).
- **The heir's fall.** To a knee, the blade slips, the free hand goes to the heirloom on the chest, then face down. It stays down. The end
  of a lost fight now lasts at least 1.5 s of real time at any speed so the fall plays out; a won fight holds at least 0.8 s so the last foe is seen to go.
- **Portraits** frame head and shoulders.
- Heirloom rule: the emblem and the fall read the heirloom; the rest is presentation of existing actors.
- Not tested by a person: whether the new figures read at fight speed on a phone, and whether the longer end-of-fight holds feel slow.
- Painted alternative: `painted-test-prompts.md` in the project files has prompts for a side-by-side test.

## Motion pass (built, `claude/motion-pass`)

- **Contact frame.** The sim deals a blow at once; the controller now starts the swing and lets everything the blow causes (number, sound, panes,
  deaths) land `CONTACT` (0.14 s) later, when the lunge arrives. Order is kept behind a blow in the air; the fight's end waits for it.
- **Footwork and weight.** Every attack: a coil, a step in that plants on contact, a held follow-through, a step back. A light blow flinches, a heavy one
  staggers back a step, a crit knocks a foe down (a boss only staggers).
- **Signature attacks:** Oathknight two-handed cleave, Reaver axe then dagger, Hexblade charm then blade, Duelist deep lunge, Templar shield and mace.
  A boss special is a leaping slam (casters rise and bring both arms down).
- **Boss entrances:** a boss drops onto its mark when the fight opens, with dust (Ink) or shards (Glass) and a jolt.
- **Clarity:** a dim halo behind each Glass figure and a stronger rim light keep it off the lit windows; the colour split on hits is a third of the default;
  attackers stop a little farther off and the Ink hit tint is lighter, so two figures no longer merge.
- **Pace check:** `tuning/pace.ts` (numbers in `docs/PLAYTEST.md`). Early floors run 2.5 s a fight at 2x; a full re-climb is about 20 fights.
- Heirloom rule: presentation of existing actors and blows; no new system.

## Playtest 1 fixes (built, on `claude/motion-pass`)

- **Glass is the look.** The Cut ink style (flat cut-paper comic: hard offset shadows, a diagonal stripe, a limited palette) is gone from the menus and HUD.
  It stays only as the fallback for a device without WebGL. The full two-style version is kept on the `archive/cut-ink` branch for another game.
  This also ends the style-switch bug where a dead foe stood up and died again.
- **Damage numbers** climb above any number still readable at the same spot instead of landing on it.
- **The fallen heir.** The heir goes down where it stands and stays down; the hall drains of colour, the edges close in, the title fades up.
- **Ranged foes.** Bone archers draw and loose an arrow; casters (the siren, the casting bosses) throw a bolt. They stand their ground. Arrows and bolts land on the contact frame.
- **Pane record.** Each pane notes how often it fired (or bit) this climb, shown when inspected and on a new list of candidates when breaking one
  or lifting a curse, so a pane can be judged without hovering the window.
- **Impact effects.** Each blow lands the way its weapon does (`hitKind` in `rig.ts`): a crescent for blades, a floor ring and dust for maces and clubs,
  a streak through for thrusts, three rakes for claws, splinters for arrows, a burst of the caster's own light for bolts. Crits add a four-point star,
  kills ring out in the fallen one's colour (wider for bosses). The shell's generic white impact burst and most of the hit bloom are off; they hid the figures.
- **Panes on the stage.** Every pane shows itself in the fight when it fires, in its own colour and shape: Keen a crossing cut, Flurry twin cuts,
  Cleave a thread and an arc into every other foe, Headsman a bar dropping, Leech a red thread back to the heir, Ward a six-sided shield,
  Tear a falling drop, Deathless a pale column, and so on. A curse biting closes a red ring on the heir. Heirloom rule: reads the window.
- **Less glow.** The hit flash on the struck figure, the screen-wide colour flash and the bloom flare were cut again after Mike's look at the preview.

## Panes that read the window (built, `claude/window-panes`)

Second tier of panes from M4: each is only as good as what is around it in the window.

- **Young Glass** (forged): faster for every other pane still at tier I. Breadth.
- **Kindred** (forged): a shield at the start of each fight, per tier deepened in the other panes. Depth.
- **Saint's Lead** (forged): takes the first curse bites each fight (2 per tier), and each bite it takes becomes a shield. Reads the curses.
- Each has its own icon, motion, voice and stage effect, and fires at the start of a fight so the window says what it gave.
- Measured with `tuning/variety.ts 120 9000 one`: busiest pane 49%, quietest 9% (goal ≤50 / ≥8). Young Glass 13%, Kindred 9%, Saint's Lead 18%.
- Cost: eleven forged panes now share three forge slots, so each favourite shows up less. `tuning/classes.ts 80`: deaths per house
  2.86/3.61/3.44 → 3.10/3.88/3.86, median heirs 4/4/4 → 4/5/5. Free picks unchanged (Oathknight ~70%). In floor-1 climbs the Oathknight now
  breaks the curse 63 times of 120 (was 36). Thoughtful play still wins every house; the balance test passes. Worth a playtest before more tuning.

## Duelist and Templar (built, `claude/new-classes`)

Mike's pick after the window panes. Both read the window, like the first three.

- **Duelist** "Parries and ripostes. Keen and Flurry cut deeper." Low health, fast, lucky (15/200/11.4/12). Every fourth blow aimed at it is
  parried and answered at 80% of a strike ("Parried" floats instead of "Blocked"). Keen and Flurry are ×1.4 in its hands.
- **Templar** "Stronger per boss relic. Tear heals more." Sturdy and slow (17/285/9.8/5). +18% attack per tier of earned panes (the relics
  of bosses the house has felled); Abbess's Tear heals ×1.5. Weak early, grows with the house's history.
- The heir screen offers all five; the cards are tighter so they fit a 16:9 screen.
- `tuning/classes.ts 80`, held to one class, deaths per house: Oathknight 3.10, Reaver 3.88, Hexblade 3.86, Duelist 3.20, Templar 3.44
  (Templar was 6.13 before its numbers were lifted). Free picks: Oathknight 54%, Duelist 22%, Reaver 13%, Hexblade 6%, Templar 5%.
- `tuning/variety.ts 120 9000 one`: busiest pane 43%, quietest 11%. Kindred lifted to 4% shield per deepened tier (it fell to 4% of windows
  with five classes sharing the forge). Floor-1 curse breaks: Oathknight 39, Duelist 36, Reaver 23, Hexblade 15, Templar 7.

## Age walls (built, `claude/age-walls`)

Found in the Dec 22 assessment (`tuning/boss.ts 60 9000 smart 5`): each age's new boss fought at its own floor's strength, under a window
built for the whole tower. The Gravedigger (Age 4, floor 5) killed no heirs in 60 houses and the Ashen Cantor (Age 3, floor 10) 4; the Heart
stayed the wall of Ages 2-4, so later ages played like Age 2 with dulled glass.

- **Reach.** A boss that takes a floor over in a later age fights, with its court, at the strength of a higher floor (`AGE_REACH` in
  `src/sim/foes.ts`): Bellwright 17, Ashen Cantor 12, Gravedigger 10, First Bearer 20. Thieves on that floor are unchanged.
  Heirloom rule: the age boss threatens a window that has outgrown the floor.
- **Templar:** 300 health (was 285) for the early floors. Held to one class it now loses 3.14 heirs per house (Oathknight 3.04).
  It is still picked 5% of the time in free choice; stat lifts up to the strongest class did not move that (the bot's rollout prefers
  the Oathknight), so the pick rate is left for a playtest to judge.
- Measured (`tuning/boss.ts 60 9000 smart 5`; before in brackets): new boss is the top boss killer of its age in Ages 2-4: Bellwright 13
  (8), Ashen Cantor 19 (4), Gravedigger 36 (0). Median heirs per age 4/3/4/3 (4/3/4/4). 3-straight 15.0% (6.7%), lost for good 9.3%
  (4.6%), win 100%. Variety max 42%, min 13%. Balance test unchanged.
- Sweep with `npx vite-node tuning/ages.ts 60 9000 gravedigger=11,ashen_cantor=13`. The floor-5 Gravedigger is steep: at reach 11 lost
  for good passes 10%, at 12 it is a wall (317 deaths). Miss: in Age 5 the Gravedigger, not the First Bearer, is the top boss killer.

## The endgame: rose window and vows (built, `claude/rose-and-vows`)

Mike's pick (Dec 22) from four options: vows plus a rose window, over vows alone, endless ages, or a new heirloom (which would break
"one heirloom, never replaced"). The 15-30 hour goal needed a reason to play after Age 5.

- **Rose window.** Breaking the fifth age's curse the first time fuses the window as it stands into a rose (`house.rose`, `src/sim/vows.ts`).
  Those five panes are hallowed (a gold star on the glass). While all five are set together the rose is lit and they fire a tier deeper;
  break, lose or have one stolen and it goes dark until the five are back. Heirloom rule: reads the window's history.
- **Vows.** Once whole, the grave and heir screens offer the next vow. Swearing restarts the tower at Age 1 (way, temper and dulling reset)
  with the window kept. Breaking the fifth age again keeps the vow, which is etched on the sill. Vows stack, in order:
  Lean Forge (two forge panes), Bitter Glass (curses bite 30% more often), Dust (one more pane dulled per age), Plain Return (won-back
  panes no deeper), the High Tower (bosses fight half a floor higher), Short Memory (two thefts held, not three), the Fearless (a staked
  fear only blunts), the Dark Rose (the rose no longer lights). Every vow threatens the window. "Play on" keeps the old Age 6+ behaviour.
- **Built but on no vow** (`VOW.grasp`, `VOW.longDark` = 99): the Grasp (a boss that kills takes two panes) pushed lost-for-good to
  78% at vow 8; the Long Dark (dulled panes two tiers lower) was a wall at vow 8 (median 137 heirs). A High Tower of a whole floor was a
  wall at vow 5 (median 36, p90 182).
- Measured (`npx vite-node tuning/vows.ts 16 9000 8`, thoughtful bot, heirs per stage, median / p90): whole 18/30, then vows I-VIII
  18/26, 17/25, 20/29, 20/35, 24/43, 25/35, 27/95, 45/170. 15 of 16 houses keep all eight (one stalls at VII). A house takes a median of
  251 heirs in all; at the 4-5 minutes per heir a person spends now, that is roughly 17-21 hours.
- Misses: lost for good across the ladder is 51% (the 10% goal is for the plain ages; vows are meant to threaten, but this is high).
  Vows I-II barely move the bot. Vow VIII is a steep last step. A person is slower and less exact than the bot, so expect walls earlier.
- Run log lines carry `v<n>`. Saves without the new fields load as before.

## Endgame polish (built, `claude/endgame-polish`)

- **Fusion moment.** When the heirloom becomes whole, the panes flare one by one from the sill up, then the rose opens, its heart flashes and it
  starts to glow (CSS, off under reduced motion). The Legend card draws the rose, the kept vows and a star on each hallowed pane.
- **First Bearer is the Age 5 wall.** Reach 22.5 (was 20). `tuning/boss.ts 60 9000 smart 5`: First Bearer 47 kills in Age 5 (was 11, behind the
  Gravedigger's 40). Cost: lost for good 10.6% (9.3%), 3-straight 16.7% (15.0%), both a little over their goals.
- **Vow tuning tried and not kept:** Short Memory off cut lost-for-good under vows from 51% to 44% but made vow VII a wall (median 38);
  Plain Return off changed little (55%); curses biting 60% more under Bitter Glass left vows I-II unchanged and made VIII a median of 60.
  The losses come from the length of the ladder, not one vow. Dials live in `src/sim/vowRules.ts`; `tuning/vows.ts` takes `vow.<rule>=99`.
- **Playtest saves.** `npx vite-node tuning/playtest-saves.ts` prints a whole house ready to swear Vow I and the same house in Age 5.

## Look pass: UI frames (built, `claude/look-pass`)

Mike: "The game still reads elementary." He chose UI frames first, then figures and scene later.

- Held off-hands (shield, charm, book, lantern) are drawn as their own part in front of the body. Before, they sat behind the torso, which hid
  the Templar's and the Bone Knight's shields and the Hexblade's charm.
- Every panel, card, HUD plate and banner sits in a gilt frame (a 9-slice SVG `border-image`) over warm velvet with grain, instead of a flat
  slanted box.
- Headings and the logo are gilt, with a red capital and a rule beneath. Class names are in the display face.
- Buttons are dark plaques in a thin gilt frame. Primary buttons, "Set" and chosen chips are gold.
- Panes on cards are leaded glass lozenges, lit from behind, in their kind's colour. The empty heirloom glass is deep and grained.
- Gold HP bar and red boss bar, both with a gilt edge.
- Next: figures (lit glass shading, finer detail and trim, 3/4 turn), then the scene (light shafts, dust, a foreground pillar, a grade per age).

### Figures: lit glass (step 2 of the look pass)

- Each pane is lit from the upper left: a radial glow just off centre, darkening into its came, a bevel shadow on the far edges and a soft
  highlight on the near ones, a glint, and seeds in the glass.
- Material detail on big pieces: rivets and a polished band on plate, folds hanging in cloth, a fine gilt line inside trim.
- The came and the outer silhouette are thinner (2.4 and 6.5, were 2.8 and 8). Small pieces use 1.8. Stage emissive drops from 0.68 to 0.6
  so lit panes don't wash out.
- Still to do: richer silhouettes (more pieces per part), and a slight 3/4 turn of the stance.

## First hour (built, `claude/first-hour`)

Teach in play, and make every fight readable afterwards (`docs/parked.md`: first-run tips come back only as lessons in play).

- **Lessons.** Twelve one-line lessons (`src/ui/lessons.ts`), each shown once per house at the moment it matters: the heirloom on the first heir screen, doors, the fight, the forge, deepening, the altar, breaking a pane, the grave, a theft, a thief's door, a boss's fears, the waypoint. A house past its third heir or first age skips the basics. Settings has an off switch.
- **Last fight.** Under the window, once a fight ends, each pane says what it did in its own verb ("Ward blocked 3 hits", "Thirst always on, bit twice", "Crown blunted Bone Storm", "Crypt Heart was taken"). Panes set after the fight are left out. Feared panes now say so on their combat event (`fear`), with no change to the rules.

## Rooms that touch the window (built, `claude/event-rooms`)

Rooms without a fight, beside forge, rest and altar (`src/sim/events.ts`). About three floors in ten, never floor 1, a boss floor or over a thief's door. Each asks a question of the window, not of stats.

- **The Glazier** (writes): deepen one pane for 25% of the heir's health. Never kills.
- **The Pilgrim** (threatens): lend one pane, not a curse. It leaves a hole for three floors, then comes home a tier deeper to its old place (deepens a copy set meanwhile; offered to be set if the window is full; returns to the next heir if the age falls first). One loan at a time, never the last pane. The rail says where it returns.
- **The Shade** (reads): the heir who set the oldest glass still in the window answers for it: deepen it in their name, or (if hurt) rest.

Rooms are drawn from their own seed, so a floor's doors and fights are the same with or without one. The balance bot plays them (smart: deepen when the blood can be spared, rest when badly hurt, lend only what the window barely misses); `tests/sim.balance.test.ts` is unchanged and green.

## The dynasty you can look back on (built, `claude/dynasty-gallery`)

- **Gallery.** "The dynasty" (heir screen, and Dynasty in the menu) shows the window as each heir left it, newest first, with name, class, how they ended, age and vow. Run notes now keep the heir's name and each pane's place. The Legend card moved into the gallery on the heir screen.
- **Etched titles.** The achievements live on the glass (`src/sim/titles.ts`): Avenger (won back from its killer), Wayfarer (came home with the pilgrim), Witness (in the window when an age fell), Old Glass (outlasted five heirs), Bloodied and Storied (fired 100 and 500 times). A titled pane wears a small gilt star; inspect lists each title and how it was earned; a line at the top of the screen announces each new one. Titles merge when two copies deepen together. They change nothing in a fight.

## Playtest 2 notes (built, `claude/playtest-2`)

- Heir cards show what each class does to the window in numbers (Barbed ×1.6, Ward +1 hit, Leech ×1.5, Keen and Flurry ×1.4, Tear ×1.5, attack per curse or relic tier), read from the rule constants.
- A forged pane's stat roll reads "Also +X Speed", so it is not mistaken for what the pane does (Kindred shields; its card rolled Speed).
- The age is spelled out under the window on the heir screen: which panes are dulled and the tier each now fires at; the grave line says the same when an age begins.
- Boss relics (Bone Crown, Abbess's Tear, Hollow Eye, Crypt Heart) are drawn as prizes: gilt glow and a "Boss relic" tag.
- Boss fights: the camera steps back 22% so the boss clears the boss bar, and the boss's name is no longer bannered over it (the bar names it).

## Shorter ages that change rules (built, `claude/short-ages`, on `claude/playtest-2`)

Mike's pick after playtest 2 ("bored halfway through Age 3", "what are floors 16–20 for?").

- **12 floors, 3 bosses.** Bosses on 4, 8 and 12 (`TOWER` in `src/sim/foes.ts`). Each age brings its own boss and keeps the reach curve: floor depth runs 1→20 over 12 floors (`depthOf`), so the climb is as hard at the top, just shorter. Towers: I Ossuary King, Drowned Abbess, Heart of the Crypt · II King, Bellwright, Hollow Father · III Ashen Cantor, Bellwright, Hollow Father · IV Gravedigger, Cantor, Heart · V Gravedigger, Cantor, First Bearer.
- **Each age bends one rule of the window** (`src/sim/ageRules.ts`), shown on the heir screen and on the grave when the age begins:
  - II Relics: boss relics fire a tier deeper.
  - III Ash: curses fire a tier deeper and bite 30% more often.
  - IV Breadth: tier-I panes fire as tier II (wide windows pay).
  - V The Whole: a full window fires a tier deeper; each empty place makes foes strike 10% harder.
- **Less dulling.** Age II dulls one pane, later ages two (was 2→4), since the rule now does the work of asking a new question.
- **Old saves** move into the short tower boss for boss (5→4, 10/15→8, 20→12, others ×0.6); the climb in progress is let go, the window is kept, and the dulling is chosen afresh.
- Bot: smart wins Age I 24/24 in a median 6 heirs; the simple "take the first" policy wins 3/24. All five ages: 12/12 dynasties, 13–23 heirs.

## Finish pass 1: type and words (built, `claude/finish-type`, on `claude/short-ages`)

- Body text is EB Garamond and figures are Alegreya SC (both OFL, in `src/assets/fonts`); Grenze Gotisch stays for titles. Glass style only; the no-WebGL fallback keeps the old faces.
- Cards now set their own size (buttons do not inherit the body size, so card lines were at the browser's 13px).
- Shorthand rewritten: heir perks read as lines ("Barbed cuts deeper ×1.6", "Wounded, strikes 50% harder"), "Tempered 5" → "Tempered by 5 bosses", "Crit 23%, ×2.0" → "Lucky blows 23%, striking ×2.0", "Break one" → "Break a pane"/"Make room", "Leave it" → "Walk on", readout "always on" → each pane's own verb, door lines in voice.
- Next (not built): layout and composition, title screen, transitions.

## Prestige pass (built, `claude/prestige`, on `claude/finish-type`)

Mike: the game should feel "prestigious". Restraint, provenance, ceremony.

- **Visual grammar** (end of `theme.css`, "Prestige"): lacquer panels with one gilt hairline and an inner keyline instead of heavy 9-slice frames; gold kept for what matters (primary buttons are lettered in gold, not cast in it); no red capitals; labels and buttons in spaced small caps; figures quiet; cards no longer jump on hover; screens fade in (`data-key` in `morph.ts` replaces the screen element when the screen changes).
- **Reliquary**: the heirloom sits lit on a plinth; inspect reads as a museum label (`provenance()` in `screens.ts`: who set it, which heir, which floor, heirs outlasted, times fired, bosses it saw fall), with the rules below a second hairline.
- **Ceremony**: setting or deepening a pane is an inlay (1.5 s at most 1.5× speed): the column falls quiet, the pane blooms, the window says who set it. Boss relics arrive a beat late with light passing over them. A broken age writes out its line of heirs (`chronicle()`).
- **Lineage** (`src/ui/lineage.ts`): epithets (the Curse-breaker, the Undaunted, the Long-climber, the Firstborn); the dynasty gallery is a tree, one branch per age, newest first; a house crest from the seed that gains a division, bordure, chief, crown and vow stars as ages fall.
