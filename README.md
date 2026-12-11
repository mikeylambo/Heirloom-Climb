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

## Parked concepts

Plan: [`docs/roadmap.md`](docs/roadmap.md).

Stances, bloodlines, marriages, renown, rarity, Duelist and Templar, slayer titles, awakenings, House Morrow,
poison and the family screens are recorded in [`docs/parked.md`](docs/parked.md): what each did, where its code is,
and how it could come back. The relic slot and run charms are dropped.

## Saves

The five-pane rules save under `heirloom_climb_house_v2`. Saves from earlier builds are not read; they are left untouched.

## Custom music

Drop `.ogg`, `.mp3` or `.wav` files in `public/audio/` named `title_hall`, `crypt_battle`, `catacomb_battle`,
`boss_battle` or `ending` to replace the built-in synth.
