# Heirloom Climb

**Gothic auto-battler roguelite built on `@slu/web-shell` 1.3.0, playable in two visual styles.**

> *"Every heir dies. Every heirloom remembers."*

## Highlights
- **Interlocking Heirloom History:** Weapons & relics accumulate kills, enemy-family slayer titles (*Bonebane*, *Wraithcutter*, *Avenger*), bearer lineage, deepening Curses I–III (*Purify* at Shrines vs. *Embrace* at Cursed Altars), and Mythic **Awakenings**.
- **5 Playable Classes & 6 Stats:** *Oathknight*, *Reaver*, *Hexblade*, *Duelist*, and unlockable *Templar* — each transforming how heirlooms and curses behave in ATB auto-combat.
- **20-Floor Full Dynasty Arc & 2 HD-2D Biomes:** *The Candlelit Crypt* (Floors 1–10) and *The Flooded Catacombs* (Floors 11–20 with dark reflective rippling water shader), 4 bosses with Nemesis memory, House Morrow Rival Champions, Marriages, Manor Vault, Family Tree, Dynasty Age II+, and **Legend Card PNG Export**.
- **Two Visual Styles (`src/stage/`):** *Cut Ink* (flat 2D canvas) and *Glass HD-2D* (jointed stained-glass figures in a lit Three.js room). Switch from the title screen, the pause menu or the battle HUD, or open with `?style=ink` / `?style=glass`. Both draw the same simulation and the same figure rig (`src/art/figures/`).
- **Input Parity:** Keyboard, Mouse, Gamepad, and Mobile Touch (landscape and portrait).

## Scripts
```bash
npm run dev          # Launch local dev server (add ?tune for live SLU tuning panel)
npm run build        # Typecheck + production Vite build
npm test             # Run unit tests + 120-house headless balance simulation
npm run sim:balance  # Run headless multi-generation balance simulation
```

## Custom Music Drop-In
- **Music:** Drop `.ogg`, `.mp3`, or `.wav` tracks in `public/audio/` named `title_hall`, `crypt_battle`, `catacomb_battle`, `boss_battle`, or `ending` — automatically overrides the built-in synth with zero code changes.
