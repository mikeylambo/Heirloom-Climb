# Heirloom Climb

**HD-2D gothic auto-battler roguelite RPG built on `@slu/web-shell` 1.3.0.**

> *"Every heir dies. Every heirloom remembers."*

## Highlights
- **Interlocking Heirloom History:** Weapons & relics accumulate kills, enemy-family slayer titles (*Bonebane*, *Wraithcutter*, *Avenger*), bearer lineage, deepening Curses I–III (*Purify* at Shrines vs. *Embrace* at Cursed Altars), and Mythic **Awakenings**.
- **5 Playable Classes & 6 Stats:** *Oathknight*, *Reaver*, *Hexblade*, *Duelist*, and unlockable *Templar* — each transforming how heirlooms and curses behave in ATB auto-combat.
- **20-Floor Full Dynasty Arc & 2 HD-2D Biomes:** *The Candlelit Crypt* (Floors 1–10) and *The Flooded Catacombs* (Floors 11–20 with dark reflective rippling water shader), 4 bosses with Nemesis memory, House Morrow Rival Champions, Marriages, Manor Vault, Family Tree, Dynasty Age II+, and **Legend Card PNG Export**.
- **Reusable HD-2D Module (`src/hd2d/`):** Tilt-shift bokeh DoF pass, lit `NearestFilter` pixel billboards, flickering candle rigs, and reflective water shader built cleanly on `@slu/web-shell/look/three` and `FeelDirector`.
- **Input Parity:** Keyboard, Mouse, Gamepad, and Mobile Touch (landscape-ready).

## Scripts
```bash
npm run dev          # Launch local dev server (add ?tune for live SLU tuning panel)
npm run build        # Typecheck + production Vite build
npm test             # Run unit tests + 120-house headless balance simulation
npm run sim:balance  # Run headless multi-generation balance simulation
```

## Custom Music & Sprite Drop-In
- **Music:** Drop `.ogg`, `.mp3`, or `.wav` tracks in `public/audio/` named `title_hall`, `crypt_battle`, `catacomb_battle`, `boss_battle`, or `ending` — automatically overrides the built-in synth with zero code changes.
- **Sprites:** Drop custom pixel PNGs in `public/sprites/` named `<key>.png` with hyphens (e.g., `hero-oathknight.png`, `boss-ossuary_king.png`) to override any procedural sprite.
