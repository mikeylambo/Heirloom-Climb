# Heirloom Climb — Agent Instructions

The shared SLU constitution lives in `mikeylambo/Web-Game-Shell-v1.02/AGENTS.md` and applies here.
The rules below are stricter, project-specific additions.

## The heirloom rule

A feature ships only if it **writes to**, **reads from**, or **threatens** the heirloom's history.

- Writes: setting, deepening and breaking panes; curses.
- Reads: classes, foes and bosses that react to what is in the window, Legend Cards.
- Threatens: killers who take a pane and hold it, curses that can turn on the bearer.

If a proposal does none of the three, say so and do not build it unless the developer overrides.
Depth on the one object beats another system beside it.

## Invariants

- There is one heirloom and it is never replaced. It is a window of five panes, and every effect it has is a visible pane.
- Panes mostly change how the heirloom behaves, with modest raw stats (Attack, Health, Speed, Luck).
- No single simple loot rule may do as well as thoughtful play (`tests/sim.balance.test.ts`).
- Combat is a pure auto-battler. Player decisions happen before and between fights.
- A choice reads as a name and one line of at most eight words. Numbers appear on inspect.
