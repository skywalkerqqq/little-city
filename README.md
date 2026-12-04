# Little City · Real-life Replica

[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-r187-000000?logo=three.js&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-3DA639?logo=opensourceinitiative&logoColor=white)](LICENSE)
[![Node](https://img.shields.io/badge/Node-%E2%89%A522.12-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Replica](https://img.shields.io/badge/type-replica%20%2F%20study-8A2BE2)](#-about-this-replica--关于这个复刻)

**English** | [简体中文](README.zh-CN.md)

A hand-drawn, sandbox **city builder** that runs entirely in the browser. Place a few blocks and
they become a town; then people move in — the miller carries flour to the bakery, boats go out for
fish — and the seasons turn until the lamps come on at dusk. Every line of the town is drawn in
code: there are no model or texture files for the buildings.

![A grown Little City island town with a castle, lighthouse, windmills and harbours](docs/readme/replica-running.jpg)

## 📌 About this replica / 关于这个复刻

> [!NOTE]
> **This is a replica, not the original.** All credit for the game itself belongs to its author.
>
> - **Original project:** [yaoderek/littlecity.io](https://github.com/yaoderek/littlecity.io) by
>   **Derek Yao** ([@yaoderek](https://github.com/yaoderek))
> - **Play the original:** [littlecity.io](https://littlecity.io/)
> - **Catalogue entry:** [threejs.cc/item/little-city-threejs](https://threejs.cc/item/little-city-threejs/)
> - **Upstream licence:** MIT (see [LICENSE](LICENSE) — the original copyright notice is retained)
>
> This repository is published by **skywalkerqqq** as a **study / replica copy**: it reproduces the
> upstream source so it can be run, read and learned from locally. It is **not affiliated with,
> endorsed by, or maintained by Derek Yao**. For the live, always-up-to-date game, use the original
> site. If you like it, star the [original repo](https://github.com/yaoderek/littlecity.io).

## ✨ Features

- 🏘️ **Place to build** — a house next to a tall tower becomes a chapel; a house opening onto a
  square becomes a shop; four blocks stacked by the sea become a lighthouse. There are **200+
  special building rules** to discover.
- 🎲 **Grow a town** — one click grows a whole town: harbour town, marble city, castle town, market
  town, river town, farming village, hill town or garden town.
- 🌦️ **A town that lives** — market days, weddings with processions, beach days, picnics, snow days,
  harvest suppers; people walk the streets and boats leave the quay.
- 🍂 **Seasons and light** — day turns to dusk to night, and the seasons change the palette.
- 💾 **Saves itself** — towns persist in the browser and can be shared as a link or a postcard.
- 🌍 **Internationalized** — 9 languages out of the box (English, 简体中文, Español, Français,
  Português, 日本語, 한국어, Deutsch, Türkçe).
- ✏️ **No art files** — every building, tree and wave is drawn by code at runtime.

## 🚀 Run it locally

Requires **Node.js ≥ 22.12**.

```sh
git clone https://github.com/skywalkerqqq/<your-repo-name>.git
cd <your-repo-name>
npm install
npm run dev
```

Then open **http://127.0.0.1:5173/**.

## 🧰 Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server on `127.0.0.1:5173` |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript, no emit |
| `npm run lint` | ESLint, zero warnings tolerated |
| `npm run test` | Unit tests (Vitest) |
| `npm run e2e` | Browser tests (Vitest + Playwright) |
| `npm run check` | Typecheck + lint + unit tests |

## 🗂️ Project layout

```text
src/
  app/        boot, analytics, scene notes
  core/       frozen contracts: world, grid, kinds, rand, style
  gen/        procedural geometry: meshes, stairs, terrain, trees
  parts/      the drawn pieces: houses, actors, ground, people
  rules/      219 building rules (roles, life, decoration, joinery, urban)
  resolve/    the rule engine that turns blocks into buildings
  life/       the town living: people, birds, raid, mischief, seasons, sound
  render/     the Three.js renderer, shaders, styling
  terrain/    land shaping
  ui/         the interface and the almanac
  i18n/       translations and 8 locale files
server/       optional town-forum server (Node, no dependencies)
tests/        cross-cutting tests
tools/        CLI helpers: shots, guide, bench, seo, music, translate
```

## 🌐 Languages / 语言

The UI is fully internationalized; English strings are the lookup keys and the other locales are
JSON files under `src/i18n/locales/`. Switch language with the `?lang=` query parameter or the
in-game menu.

## ⚠️ What differs from upstream

This replica keeps the code intact but removes or neutralizes the parts that belong to the
original deployment:

- **Analytics is off.** `VITE_POSTHOG_KEY` is left empty in `.env.production`; the upstream key was
  removed so plays of this copy are not sent to the original author's analytics project. Add your
  own key to turn it on.
- **The town forum is off.** `VITE_FORUM_URL` is empty, so no forum button and no network calls.
- **Deployment scripts removed.** The upstream `tools/deploy-*.sh` scripts pushed to the original
  author's repositories and were removed on purpose.
- **Internal planning docs removed.** `docs/swarm/**` and `docs/superpowers/**` were upstream's
  internal AI-assisted development logs, not documentation of the game, and are not shipped here.
- **Attribution added** in the page footer, `llms.txt` and all 9 locales.

## 📄 License

[MIT](LICENSE) © skywalkerqqq · original work © 2026 **Derek Yao** and contributors.

The MIT licence requires the original copyright notice to be kept — it is, in [LICENSE](LICENSE).
