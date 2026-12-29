# Paper Fury

> **Your keyboard. Their problem.**

[![Deploy to GitHub Pages](https://github.com/loharswapnil807-source/stickman.-io/actions/workflows/pages.yml/badge.svg)](https://github.com/loharswapnil807-source/stickman.-io/actions/workflows/pages.yml)
[![License: MIT + NO CLAUDE](https://img.shields.io/badge/License-MIT%20%2B%20NO%20CLAUDE-blue.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live-Demo-brightgreen)](https://loharswapnil807-source.github.io/stickman.-io/)
[![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla%20ES%20Modules-f7df1e?logo=javascript&logoColor=black)](package.json)
[![Canvas 2D](https://img.shields.io/badge/Rendering-Canvas%202D-2b2b2b)](src/renderer.js)

<p align="center">
  <img src="docs/readme/hero.jpg" alt="Paper Fury title screen" width="900">
</p>

<p align="center">
  <img src="docs/readme/menu.jpg" alt="Desktop-inspired game menu" width="290">
  <img src="docs/readme/dojo.jpg" alt="Dojo training mode" width="290">
  <img src="docs/readme/combat.jpg" alt="Typing combat gameplay" width="290">
</p>

<details>
<summary><b>Watch a real gameplay capture (GIF)</b></summary>

<p align="center">
  <img src="docs/readme/preview.gif" alt="Paper Fury arcade run showing word typing and attacks" width="900">
</p>

</details>

Paper Fury is an open-source **typing beat 'em up** built as a dependency-light browser game. Type words to attack, choose your next move, launch and juggle paper fighters, dash through incoming swings, and build a stylish run through three original desktop-inspired worlds.

The project is a clean-room implementation of gameplay ideas in the typing-action and stick-fighter genres. It does not use the source code, assets, branding, copy, or private APIs of any other game.

## Play it now

**[Play Paper Fury in your browser](https://loharswapnil807-source.github.io/stickman.-io/)** — no download or account needed. Also published on [itch.io](https://arc-4585.itch.io/paper-fury).

### Run locally

The game is a static site, but ES modules require an HTTP server (opening `index.html` via `file://` will not work):

```bash
npm install
npm run dev
```

Then open **`http://localhost:4173`** (override with `PORT=5000 npm run dev`).

## What makes it fun

- **Type to fight** — words are your weapon; speed and accuracy drive your style rank.
- **Four combo moves** — Rush, Breaker, Skyward, and Full stop, selected with `1`–`4`.
- **Five ways to play** — Dojo (no damage, no timer), Arcade (9 waves across 3 intensity levels), 90-second Rush, 2-player local pass-and-play, and Online room (peer-to-peer with an invite code).
- **Three desktop-inspired worlds** — Hillside, Deskspace, and Afterhours, drawn entirely on Canvas 2D.
- **Zero media downloads** — sound effects are synthesized live with Web Audio; no external art or audio files.
- **Light/dark desktop theme**, local personal bests, PWA manifest, and service worker.

## Controls

| Input | Action |
| --- | --- |
| `A`–`Z` | Type the current attack word |
| `1` / `2` / `3` / `4` | Rush, Breaker, Skyward, Full stop |
| `Left` / `Right` | Move and choose a direction |
| `Space` | Dodge; hold a direction to choose the dash direction |
| `Shift` | Guard while held |
| `Tab` | Cycle the target |
| `Escape` | Pause |
| Theme button | Switch dark/light desktop theme |

The **dojo** teaches the combat loop without damage or a time limit. **Arcade** has nine waves across three intensity levels. **90-second rush** scores as much style as possible before time expires. **2-player local** gives each player a 45-second pass-and-play turn, while **Online room** uses a peer-to-peer 45-second race with an invite code. Online results are saved locally and are not a globally verified leaderboard.

## Play and install on your phone

Paper Fury is an installable PWA. Open it in Chrome or Safari on your phone and use **Install on your phone** (Android/Chrome) or **Share → Add to Home Screen** (iOS). It works offline once loaded.

On touch screens the game uses your phone's keyboard for words, with large on-screen buttons for movement, guard, dodge, target, and the four moves (1–4). Personal bests can be filtered by **All time**, **This week**, and **This month**; peer results from Online rooms are stored on each device and labeled as peer-reported.

## Architecture

- `src/engine.js` — deterministic, fixed-step combat simulation.
- `src/renderer.js` — all environments, paper fighters, effects, and HUD art drawn locally on canvas.
- `src/audio.js` — layered sound effects synthesized with Web Audio; no local media files required.
- `src/content.js` — data-driven stages, attacks, enemy types, words, and lessons.
- `game.js` — connects the simulation to browser UI, keyboard, touch controls, dialogs, local/online competition, records, and theme preferences.
- `portal/portal.js` + `portal/portal.css` — the itch.io / web portal shell.
- `sw.js`, `manifest.webmanifest`, `assets/icon.svg` — PWA installability and offline shell.

Gameplay rules are independent of rendering, so contributors can add moves and enemy behaviors without rewriting the art layer. Online rooms load PeerJS only when requested; peer matches require an internet connection and report scores from the players' browsers.

## Project structure

```text
index.html                  Markup, HUD, dialogs, and portal entry
game.js                     Browser controller and input handling
style.css                   Desktop-window UI and responsive styles
src/engine.js               Fixed-step combat simulation
src/renderer.js             Canvas 2D renderer
src/audio.js                Web Audio synthesis
src/content.js              Stages, moves, enemies, words, lessons
tools/serve.mjs             Static dev server (port 4173)
tools/build.mjs             Build helper
tools/verify-build.mjs      Build verification
tests/engine.test.js        Node unit tests
tests/browser/smoke.spec.js Playwright browser smoke test
docs/screenshots/           Real UI screenshots
docs/readme/                Optimized README screenshots and capture GIF
```

## Tests and checks

```bash
npm test          # node --test tests/engine.test.js
npm run check     # syntax check of game.js and src modules
npm run test:browser   # Playwright browser smoke test (requires npx playwright install chromium)
```

CI deploys the repository root to GitHub Pages on every push to `main` via `.github/workflows/pages.yml`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Small changes are welcome: new words, move definitions, enemy patterns, environment motifs, accessibility improvements, and performance fixes.

## License

Released under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE).

---

Built by [Swapnil Lohar](https://github.com/loharswapnil807-source) · [More projects](https://github.com/loharswapnil807-source?tab=repositories)
