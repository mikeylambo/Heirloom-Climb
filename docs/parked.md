# Parked concepts

Cut from the five-pane rebuild so the heirloom could be read. None are rejected, and none are promised.
A concept comes back only if it **writes to**, **reads from** or **threatens** the heirloom's history (`AGENTS.md`).

The working code for everything below is at commit `0fb25a6` (branch `claude/styles-ink-and-glass`):

```
git show 0fb25a6:src/sim/data/cursesTitles.ts
```

It was built on six stats (VIT, POW, SPD, DEF, CRIT, RES). The numbers here are a record of what it did,
not values to paste into today's four (Attack, Health, Speed, Luck).

"Way back" is a sketch of how a concept could earn its place, not a design decision.

## Heir variety

| Concept | What it did | Way back | Old code |
|---|---|---|---|
| Stances | Chosen before a floor. **Aggressive** +25% power, −15% defence, takes 8% more. **Guarded** +35% defence, +15% thorns, −12% speed, takes 16% less. **Reckless** +28% speed, +15 crit, takes 22% more. **Steady** none. | A stance that changes how the panes fire: Guarded doubles Ward, Reckless doubles Flurry. | `data/classes.ts` |
| Bloodlines | Six inherited traits (Ironblood, Ancestral Fury, Keen-Eyed, Cursed Blood, Graveborn, Sanctified Vein). The first heir offered kept the last heir's line; others had a 45% chance. | The line comes from what the window held when the parent died. | `data/dynasty.ts` |
| Marriages | Pick a house (Ashgrove, Corvane, Whitlow, Mireborn) to steer the next heirs' class and bloodline. | The spouse's house brings one pane of its own into the window, and may want it back. | `data/dynasty.ts`, `dynasty.ts` |
| Duelist | Starts with the first blow nearly ready; heavier crits; double First Blood. | Class that reads First Blood and Keen. Figure kept: `hero.duelist`. | `data/classes.ts` |
| Templar | Heals on crits and kills; stronger for each curse purified. | Class that reads cleansed curses. Figure kept: `hero.templar`. | `data/classes.ts` |

## The heirloom's growth

| Concept | What it did | Way back | Old code |
|---|---|---|---|
| Slayer titles | Earned at 20 kills of one family (Bonebane, Ghoulsbane, Wraithcutter, Knightbreaker: +25% damage to it); at 20, 75, 175 kills (Bloodied, Storied, Mythic); at 2, 4, 7 bearers; Bossbane on a boss kill; Avenger for beating a family's killer. | A pane remembers what it has killed and is etched with the title. No second list to read. | `data/cursesTitles.ts`, `heirloom.ts` |
| Awakenings | One per heirloom, after an embraced tier III curse, 3 bearers and 60 kills, 2 bearers and Avenger, or 100 kills. Soul Cleave, Grave Echo, Crimson Tithe, Aegis of Ash, Oathbreaker's Wrath. | Five full panes with enough history fuse into a rose window with one new behaviour. | `data/cursesTitles.ts`, `heirloom.ts` |
| Rarity | Common, rare (carried a trait), cursed (stats ×1.32 with a curse), legendary (×1.45), awakened. | Shown by the glass itself (clear, deep, flawed), never by a stat multiplier. | `data/items.ts` |
| Renown | Dynasty currency: floor ×3 + kills + 12 per boss, +60 for breaking the curse. Bought heir rerolls (60), Templar (80), a fourth heir (110), extra vault slots (90, 160). | Renown earned by the window's history, spent on choice, never on raw power. | `data/dynasty.ts`, `dynasty.ts` |

## Threats and the house

| Concept | What it did | Way back | Old code |
|---|---|---|---|
| House Morrow | A named rival knight (floor 4+, once a climb, 14% chance, 28% once they had killed an heir). Cleave every third turn. | A human thief who takes a pane and visibly fights with it. Figure kept: `enemy.morrow_rival`. | `data/enemies.ts`, `combat.ts` |
| Nemesis | Whatever killed an heir returned up to 40% stronger, wearing their name. | Mostly replaced by thieves holding panes. | `combat.ts`, `dynasty.ts` |
| Poison | Plague and Bilge Ghouls stacked it (cap 15); it hurt for the stack each second and fell by one. | A foe that clouds a pane, so it stops working until cleared. Figure kept: `enemy.plague_ghoul`. | `data/enemies.ts`, `combat.ts` |
| Vault | Kept up to three heirlooms. | Conflicts with "one heirloom, never replaced". Would need that rule changed first. | `dynasty.ts`, `ui/RenderScreens.ts` |
| Family tree and Vane Hall | A lineage screen and a hub between climbs. | A gallery of the window as each heir left it. | `ui/RenderScreens.ts` |
| First-run tips | A banner of advice on five screens. | Teach in play instead; add a line only where playtests show confusion. | `game/GameController.ts` |

## Dropped

The relic slot and run charms. One object carries the history.
