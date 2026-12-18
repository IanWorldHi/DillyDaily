# DillyDaily architecture

A Chrome Manifest V3 extension in strict TypeScript. React 19 renders the two extension pages;
Vite builds everything into `dist/`. The background service worker is the **only writer** of
storage; every other context either reads storage or sends it a validated message.

## Runtime contexts

```
 game site the user granted (untrusted)            extension (trusted)
┌─────────────────────────────────────┐   ┌───────────────────────────────────────────────────┐
│ content/hook-main.js   MAIN world   │   │ background.js   module service worker             │
│  wraps clipboard.writeText,         │   │                                                   │
│  navigator.share, execCommand(copy),│   │  router.ts ── who may say what                    │
│  copy events; forwards share-like   │   │    ├─ content script → SHARE_CAPTURED only        │
│  text                               │   │    │     └─ ingest.ts: parse, host check, save     │
│          │ window.postMessage       │   │    └─ extension page → any Command                │
│          ▼                          │   │          └─ commands.ts                           │
│ content/relay.js   ISOLATED world   │   │  queue.ts ── serial write queue                   │
│  checks shape/origin, sends         ├──►│  badge.ts ── "N left today", midnight alarm       │
│  SHARE_CAPTURED, shows toast        │   │  contentScripts.ts ── register scripts only on    │
└─────────────────────────────────────┘   │      granted sites (chrome.scripting)             │
                                          └──────────▲──────────────────────────┬─────────────┘
                                   Command (validated)│                          │ writes
                                                      │                          ▼
┌─────────────────────────────────────────────────────┴──┐   ┌──────────────────────────────────┐
│ popup  index.html   (Hand · Stats · Vs · Arcade)       │   │ chrome.storage                    │
│ options options.html (onboarding · manage · theme ·    │◄──┤  sync:  settings                  │
│                       custom games · data)             │   │  local: results, profile, arcade  │
│ React; reads storage via data/read.ts, re-renders on   │   └──────────────────────────────────┘
│ storage.onChanged; writes only via ui/api.ts → send()  │        onChanged
└────────────────────────────────────────────────────────┘
```

| Context                         | Entry (`src/`)                              | Output (`dist/`)              | Chrome APIs                                              |
| ------------------------------- | ------------------------------------------- | ----------------------------- | -------------------------------------------------------- |
| Service worker                  | `background/index.ts`                       | `background.js` (ES module)   | storage, alarms, scripting, permissions, action, runtime |
| Page hook (MAIN world)          | `content/hookMain.ts` → `content/hook.ts`   | `content/hook-main.js` (IIFE) | none (runs as page script)                               |
| Relay (isolated world)          | `content/relay.ts` → `content/relayCore.ts` | `content/relay.js` (IIFE)     | `runtime.sendMessage`                                    |
| Popup                           | `index.html` → `popup/main.tsx`             | `index.html` + `assets/`      | storage (read), runtime, permissions                     |
| Options (onboarding + settings) | `options.html` → `options/main.tsx`         | `options.html` + `assets/`    | storage (read), runtime, permissions                     |

## Source layout and layering

Each layer imports only from the layers below it. ESLint enforces the important edges.

| Layer            | Folder                     | Role                                                                                                                                         | Talks to `chrome.*`?                        |
| ---------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Pages            | `src/popup`, `src/options` | App shells for the two extension pages                                                                                                       | via `ui/` only                              |
| UI               | `src/ui`, `src/arcade`     | Components, views, hooks, themes; the arcade game (canvas, lazy-loaded)                                                                      | `ui/api.ts` (messages), `ui/permissions.ts` |
| Background       | `src/background`           | Router, commands, ingest, badge, content-script registration, write queue                                                                    | yes                                         |
| Content          | `src/content`              | Page hook and relay. **May import only `src/shared`** (lint rule)                                                                            | relay only                                  |
| Compare          | `src/compare`              | Comparison providers (`global` = published averages)                                                                                         | no                                          |
| Data             | `src/data`                 | `storage.ts` (the only `chrome.storage` user), `read.ts` (validated reads), `repo.ts` (writes, **background only** — lint rule), `schema.ts` | `storage.ts` only                           |
| Logic            | `src/lib`                  | Catalog, parsers, dates, streaks, stats, formatting — pure functions                                                                         | no                                          |
| Shared contracts | `src/shared`               | Types, message protocol, validators, host/permission helpers                                                                                 | no                                          |

Build: `vite.config.ts` builds the two pages, then three single-file builds (the worker as an ES
module, both content scripts as classic IIFEs, since registered content scripts can't use
`import`). `manifest.config.ts` generates `manifest.json` from the catalog and `package.json`
version.

## Key flows

### Capture a share

1. The user presses a game's Share button. `hook.ts` (MAIN world, `document_start`) sees the text
   through one of its wrappers, applies a cheap "looks like a game share" filter and a 2 s repeat
   filter, and posts `{ source: 'dilly-hook', type: 'share', text, percentile }` to its own window.
   (`percentile` is read from the page on krillion.io only.)
2. `relayCore.ts` accepts only same-window, same-origin messages of exactly that shape and sends
   `SHARE_CAPTURED` to the background.
3. `router.ts`: sender must be this extension; a non-extension-page sender may only send
   `SHARE_CAPTURED`, only from a tab's top frame. `ingest.ts` parses the text (`lib/parsers`),
   checks the sender's origin is one of the parsed game's hosts, and stores the result through the
   write queue (deduped on game + puzzle).
4. The reply drives the relay's on-page toast; `badge.ts` flashes ✓ then shows the new count;
   open extension pages re-render from `storage.onChanged`.

### Site access (optional host permissions)

- The manifest has **no** `host_permissions` and no static content scripts. Every catalog origin
  is listed in `optional_host_permissions`.
- Onboarding and "Add a daily" call `chrome.permissions.request` first thing in the click handler
  (a user gesture is required), then send `ADD_DAILY`. Declining still adds the game; paste and
  manual check-off work without access.
- `contentScripts.ts` reconciles registered scripts with granted catalog hosts on install,
  startup, `permissions.onAdded/onRemoved`, and after list changes. nytimes.com is narrowed to
  `/games/*` and `/crosswords/*`.
- `REMOVE_DAILY` releases origins no remaining daily needs (several NYT games share one host);
  `DELETE_ALL_DATA` releases all of them.

### Commands from extension pages

`ui/api.ts` `send(command)` → `router.ts` → `parseCommand` (rebuilds the command field by field)
→ `commands.ts` handler inside the write queue → `Reply<T> = { ok: true, data } | { ok: false,
error: { code, message } }`. `send` never throws; a missing background becomes an `internal`
error. The full list lives in `shared/messages.ts`: `PASTE_SHARE`, `MARK_DONE`, `UNDO_TODAY`,
`ADD_DAILY`, `REMOVE_DAILY`, `MOVE_DAILY`, `ADD_CUSTOM_GAME`, `SET_THEME`,
`COMPLETE_ONBOARDING`, `RECORD_ARCADE_RUN`, `EXPORT_DATA`, `IMPORT_DATA`, `DELETE_ALL_DATA`,
`SYNC_CONTENT_SCRIPTS`.

### Reading data in the UI

`ui/hooks/useSnapshot.ts` keeps one module-level snapshot (`data/read.ts` `readSnapshot()`:
settings, results, arcade — each validated, results migrated to the current schema) and feeds it
to components through `useSyncExternalStore`, refreshing on `storage.onChanged` for the watched
keys. `useToday` re-renders at local midnight.

### Badge and midnight

The badge shows how many listed dailies have no result for today's local day key. It is refreshed
on install/startup, on any `results`/`settings` change, and by a one-shot `chrome.alarms` alarm
scheduled for the next local midnight (rescheduled each time, so DST days work).

## Data model

| Area    | Key        | Shape (`shared/types.ts`)                                                                                                |
| ------- | ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| `sync`  | `settings` | `Settings { dailies: string[]; customGames: Game[]; theme: ThemeId; onboarded: boolean }` (≤ 8 KB, checked before write) |
| `local` | `results`  | `Result[]` — `{ id, playerId, gameId, puzzleId, dayKey, score, failed, display, raw, source, percentile, createdAt, v }` |
| `local` | `profile`  | `{ playerId, createdAt }` — random id created on install                                                                 |
| `local` | `arcade`   | `{ high, plays }`                                                                                                        |

- `dayKey` is `YYYY-MM-DD` in **local** time: the puzzle's own date when the share reveals it,
  otherwise the capture day.
- `raw` keeps the original share text so results can be re-parsed when a parser improves.
- `v` is the record's schema version; `data/schema.ts` `migrate()` upgrades old records on read.
- Export file: `ExportFile { app: 'dillydaily', exportVersion: 1, exportedAt, settings, results,
arcade }`. Import validates with `toExportFile` and merges (existing results win; duplicates
  skipped).

## Contracts worth knowing

- **Catalog** (`lib/catalog.ts`): `Game { id, name, short, url, hosts, color, scoring: { kind,
better, max, failValue }, globalAvg }`. `globalAvg` is `null` unless a published figure exists —
  never invent one. Custom games have `custom: true` and no hosts.
- **Parsers** (`lib/parsers/`): one file per game exporting `{ gameId, parse(text) }`;
  `parseShare(text) → Parsed | null`. Archive, unlimited and bonus modes must return `null`.
  Formats and sources: [share-formats.md](share-formats.md).
- **Streaks** (`lib/streaks.ts`): a played day counts even if failed; the current streak is alive
  if the run ends today or yesterday.
- **Stats** (`lib/stats.ts`): `summarize(results, game)`; fails count as `failValue` in averages
  and never as a best.
- **Compare** (`compare/provider.ts`): providers share `getComparison({ game, results, todayKey })
→ { title, rows: { label, mine, theirs, verdict }[], note }`. A future "friends" provider would
  sync results by `id` + `playerId`.
- **Limits** (`shared/messages.ts` `LIMITS`): share text 5 000 chars, game name 40, URL 500,
  30 custom games, import 5 MB, arcade score 10 M.

## Security model (summary)

Untrusted: web pages (including the MAIN-world hook's environment), messages from content
scripts, stored data (may be old or corrupt), import files. Every boundary is validated in
`shared/validate.ts`; the CSP is `script-src 'self'; object-src 'none'; base-uri 'none'`; there is
no `externally_connectable` and no `web_accessible_resources`. Full threat model:
[SECURITY.md](../SECURITY.md).

## Builds

| Command                      | Output                             | Manifest                                                                                                    |
| ---------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `npm run build`              | `dist/`                            | Release manifest: no `host_permissions`                                                                     |
| `npm run e2e` (global setup) | `dist-e2e/`                        | `DILLY_E2E=1`: every catalog origin in `host_permissions`, so tests skip the permission prompt. Never ship. |
| `npm run package`            | `release/dillydaily-<version>.zip` | Rebuilds `dist/`, enforces the manifest policy, zips reproducibly                                           |

Testing strategy: [TESTING.md](TESTING.md).
