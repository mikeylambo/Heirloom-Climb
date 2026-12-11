# Heirloom Climb — Agent Instructions

The shared SLU constitution lives in `mikeylambo/Web-Game-Shell-v1.02/AGENTS.md` and applies here.
The rules below are stricter, project-specific additions.

## The heirloom rule

A feature ships only if it **writes to**, **reads from**, or **threatens** the heirloom's history.

- Writes: reforging, curses, titles, awakenings.
- Reads: classes, enemies and bosses that react to what the item has done, Legend Cards.
- Threatens: nemeses, rivals who steal the item, curses that can turn on the bearer.

If a proposal does none of the three, say so and do not build it unless the developer overrides.
Depth on the one object beats another system beside it.

## Invariants

- A drop never replaces an heirloom. It is reforge material.
- History mostly changes how an item behaves (trait sockets, titles, awakenings), with modest raw stats.
- No single simple loot rule may do as well as thoughtful play (`tests/sim.balance.test.ts`).
- Combat is a pure auto-battler. Player decisions happen before and between fights.
