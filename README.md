# DillyDaily

Your daily dilly tracker: a Chrome extension that keeps score for the daily web games you play —
Wordle, Connections, Krillion, TimeGuessr, GeoGuessr and more.

Press a game's own **Share** button and DillyDaily records the result. Today's games show as a hand
of cards, face-up once played; the toolbar badge counts what's left. No account, no server: your
data stays in your browser.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/IanWorldHi/DillyDaily/actions/workflows/ci.yml/badge.svg)](https://github.com/IanWorldHi/DillyDaily/actions/workflows/ci.yml)

## Features

- **Automatic capture** on 13 games, from the game's Share button, with an on-page confirmation.
- **Paste or tick off**: paste any share text, or mark games done by hand (custom games too).
- **Streaks** per game and "all cleared" days, plus win rate, best, average and score distribution.
- **How you stack up**: your average vs published figures where they exist — never invented ones.
- **Your list**: add, remove and reorder dailies, or add custom games.
- **Badge** with the number of dailies left today, reset at local midnight.
- **Four themes** (Pocket light, Pocket dark, Ink & paper, Midnight table) and a small arcade game.
- **Your data**: export to JSON, import, or delete everything.
- **Privacy first**: no network requests, no analytics; site access is asked for one game at a time.

## Screenshots

_Coming soon_ (1280×800, captured from the e2e build with sample data — see
[STORE_LISTING.md](STORE_LISTING.md#graphics)):

1. Popup — today's hand with played and unplayed cards
2. A game page showing the "Dilly saved …" toast
3. Stats — streaks and score distribution
4. Vs — your average against the published one
5. Options — manage dailies and per-game site access
6. The four themes
7. The arcade

## Supported games

| Game            | Site                             | Score                                     | Capture                                                  |
| --------------- | -------------------------------- | ----------------------------------------- | -------------------------------------------------------- |
| Wordle          | nytimes.com/games/wordle         | guesses (X = fail)                        | Share button                                             |
| Connections     | nytimes.com/games/connections    | mistakes                                  | Share button                                             |
| Strands         | nytimes.com/games/strands        | hints                                     | Share button                                             |
| The Mini        | nytimes.com/crosswords/game/mini | time                                      | Share button                                             |
| Krillion        | krillion.io                      | points (+ "better than X%" from the page) | Share button                                             |
| TimeGuessr      | timeguessr.com                   | points                                    | Share button                                             |
| GeoGuessr Daily | geoguessr.com                    | points                                    | Share button                                             |
| Worldle         | worldle.teuteuf.fr               | guesses                                   | Share button                                             |
| Framed          | framed.wtf                       | guesses                                   | Share button                                             |
| Costcodle       | costcodle.com                    | guesses                                   | Share button                                             |
| Bandle          | bandle.app                       | guesses                                   | Share button                                             |
| Globle          | globle-game.com                  | guesses                                   | Share button (clipboard on desktop, Web Share on mobile) |
| Tradle          | oec.world                        | guesses                                   | Share button (`execCommand('copy')`)                     |

Capture works whichever way a game copies its result — `navigator.clipboard.writeText`,
`document.execCommand('copy')`, a `copy` event handler, or `navigator.share` — and **paste always
works**, with or without site access. Share formats and sources:
[docs/share-formats.md](docs/share-formats.md).

## Install from source

Requires Node.js 24 and Chrome (or another Chromium browser) 120+.

```sh
npm ci
npm run build
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the
`dist/` folder. The options page opens for first-run setup.

## Development

| Script                            | What it does                                                                                               |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `npm run dev`                     | Vite dev server for the UI (uses a `localStorage` fallback instead of `chrome.storage`).                   |
| `npm run build`                   | Production build of the whole extension into `dist/`.                                                      |
| `npm run watch`                   | Rebuild `dist/` on every save; reopen the popup (or reload the extension for background/manifest changes). |
| `npm test` / `npm run test:watch` | Unit and component tests (Vitest).                                                                         |
| `npm run typecheck`               | TypeScript, strict.                                                                                        |
| `npm run lint`                    | ESLint, including layering and security rules.                                                             |
| `npm run format` / `format:check` | Prettier.                                                                                                  |
| `npm run check`                   | typecheck + lint + format:check + test — what CI runs.                                                     |
| `npm run e2e:install`             | One-time download of Playwright's Chromium into `node_modules` (nothing global).                           |
| `npm run e2e`                     | Build the e2e variant and run the Playwright suite against the real extension.                             |
| `npm run package`                 | Production build, manifest policy checks, and `release/dillydaily-<version>.zip`.                          |

## Architecture

```
 game site (granted)                          extension
┌──────────────────────────────┐   ┌──────────────────────────────────────────────────┐
│ hook-main.js  (page world)   │   │ background.js (service worker, single writer)    │
│   sees the Share copy        │   │   router ─ validate ─ ingest ─ repo ─ storage    │
│        │ postMessage         │   │   badge · midnight alarm · content-script        │
│ relay.js (isolated world) ───┼──►│   registration per granted site                  │
└──────────────────────────────┘   └───────────▲─────────────────────────┬────────────┘
                                   commands    │                         │ chrome.storage
                                   (validated) │                         ▼ onChanged
                                   ┌───────────┴─────────────────────────────────────┐
                                   │ popup (index.html)   ·   options (options.html) │
                                   │ React 19 — read storage directly, write by       │
                                   │ sending commands to the background               │
                                   └──────────────────────────────────────────────────┘
```

Details, layers and contracts: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Security and privacy

- **No site access at install.** Each game's site is an optional permission, asked for when you add
  the game; capture scripts are registered only on granted sites and removed with them.
- **Nothing leaves your browser.** No server, no analytics, no remote code. Settings sync through
  your own Chrome account if you use Chrome sync.
- **Untrusted pages stay untrusted.** Content scripts can only report a share, only from the top
  frame, and only for the game that belongs to that site; every message, stored value and import
  file is validated. Strict CSP: `script-src 'self'; object-src 'none'; base-uri 'none'`.
- **Supply chain:** locked dependencies, `npm audit` and signature checks, CodeQL, Dependabot and
  SHA-pinned GitHub Actions.

Read more: [PRIVACY.md](PRIVACY.md) · [SECURITY.md](SECURITY.md) (threat model and how to report a
vulnerability).

## Testing

Unit tests cover the parsers (every share format), dates, streaks, stats, validation and the
background with a fake `chrome.*`; component tests cover the UI; Playwright drives the built
extension in real Chromium against local copies of the game pages served at their real URLs.
See [docs/TESTING.md](docs/TESTING.md).

## Releasing

1. Bump `version` in `package.json` and date the section in [CHANGELOG.md](CHANGELOG.md).
2. `npm run check && npm run e2e`
3. `npm run package` → `release/dillydaily-<version>.zip` (prints its SHA-256).
4. Upload to the Chrome Web Store dashboard using [STORE_LISTING.md](STORE_LISTING.md), then tag
   `v<version>` and attach the zip to a GitHub release. CI also builds the zip as an artifact on
   every push.

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md). Want a game supported? Open a
[game request](https://github.com/IanWorldHi/DillyDaily/issues/new/choose) with a few real share texts.

## License

[MIT](LICENSE). Bundled fonts and libraries keep their own licenses — see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). DillyDaily is not affiliated with any of the games it
tracks.
