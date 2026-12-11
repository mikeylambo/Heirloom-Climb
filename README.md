# Heirloom Climb

A browser auto-battler about one heirloom: a stained-glass window of five panes that outlives everyone who carries it.
Built on `@slu/web-shell` 1.3.0.

## The game

- **One heirloom, five panes.** Everything it does is a pane you can see.
  - *Forged* panes come from the forge. A repeat deepens the one you have, up to III.
  - *Earned* panes come from the four bosses.
  - *Cursed* panes come from altars. The power always works; the price is a roll.
- A full window means breaking a pane to set a new one.
- **Whatever kills the heir takes a pane** and holds it where they fell. Win it back and it returns a tier deeper.
- **Four stats:** Attack, Health, Speed, Luck. Luck is better crits and kinder curses, and nothing else.
- **Three heirs:** Oathknight, Reaver, Hexblade.
- **Twenty floors.** Pick a door: each shows who is behind it and what it pays. Breaking the curse starts a harder age.
- **Six screens:** title, heir, door, fight, forge, grave.
- **Two visual styles**, switchable at any time (or open with `?style=ink` / `?style=glass`): *Cut ink* and *Glass HD-2D*.
- Keyboard, mouse, gamepad and touch, landscape and portrait.

## Scripts

```bash
npm run dev          # dev server (add ?tune for the SLU tuning panel)
npm run build        # typecheck + production build
npm test             # rules tests + headless balance simulation
npm run sim:balance  # balance simulation only
```

Rules live in `src/sim/` (no DOM, seeded, fixed-step). The game and the headless bot run the same code.

## Parked, to return as the design asks for them

Nothing here is rejected. Each has to pass the heirloom rule in `AGENTS.md` when it comes back.

- Stances
- Bloodlines
- Marriages
- Renown
- Rarity
- Duelist and Templar, once the first three heirs feel distinct (their figures are still in `src/art/figures/`)

Also set aside in the five-pane rebuild, with the code in git history before it:
the House Morrow rival, slayer titles and awakenings as separate systems, the vault, family tree and hall screens,
first-run tips, and poison.

Dropped: the relic slot and run charms.

## Saves

The five-pane rules save under `heirloom_climb_house_v2`. Saves from earlier builds are not read; they are left untouched.

## Custom music

Drop `.ogg`, `.mp3` or `.wav` files in `public/audio/` named `title_hall`, `crypt_battle`, `catacomb_battle`,
`boss_battle` or `ending` to replace the built-in synth.
