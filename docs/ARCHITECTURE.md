# DillyDaily architecture

Chrome MV3 extension. Popup = React 19 app built by Vite. A module service worker and two tiny
content scripts capture share text from game pages.

```
game page ──(Share click)──► content/hook-main.js (MAIN world: wraps clipboard/share/copy)
                                   │ window.postMessage
                                   ▼
                             content/relay.js (isolated world) ──runtime.sendMessage──► background
                                                                                         │ ingestShare()
popup PasteBox ─────────────────────────────────────────────────────────────────────────► │
                                                                                         ▼
                                                          chrome.storage (local: results, sync: settings)
                                                                                         │ onChanged
                                                                                         ▼
                                                                                 popup re-renders live
```

## Layers (each only imports from the layers below it)

| Layer | Folder | Knows about chrome.*? | Tested |
|---|---|---|---|
| UI | `src/ui` | no (goes through `useDilly`) | dev preview |
| Compare | `src/compare` | no | unit |
| Data | `src/data` | only `storage.js` | unit (with fake storage) |
| Logic | `src/lib` | no — pure functions | unit |

## Contracts

### `src/lib/dates.js`
- `localDayKey(date = new Date()) -> 'YYYY-MM-DD'` in LOCAL time (never `toISOString`, it's UTC)
- `parseDayKey(key) -> Date` at local midnight
- `addDays(key, n) -> key` (DST-safe: works on calendar fields, not ms)
- `daysBetween(fromKey, toKey) -> integer` (to − from)
- `msUntilNextLocalMidnight(now = new Date()) -> number`

### `src/lib/catalog.js`
- `CATALOG: Game[]`, `DEFAULT_DAILY_IDS: string[]`, `getCatalogGame(id)`
- `Game = { id, name, short, url, hosts: string[], color, scoring, globalAvg, custom? }`
- `scoring = { kind: 'guesses'|'points'|'time'|'mistakes'|'hints'|'check', better: 'lower'|'higher', max: number|null, failValue: number|null }`
  - `failValue` is the number a fail counts as in averages (Wordle 7, like NYT's 7.5 convention rounded to max+1); `null` = no fail state
- `globalAvg = { value: number, label: string, source: string } | null` — null when no published figure exists. Never invent one.
- Custom games (user-made) have the same shape with `custom: true`, `hosts: []`, `scoring.kind` usually `'check'`.

### `src/lib/parsers/index.js`
- `parseShare(text) -> Parsed | null`
- `Parsed = { gameId, puzzleId: string, dayKey: string|null, score: number|null, failed: boolean, display: string, hard?: boolean }`
  - `score` is null only when `failed` (or kind 'check')
  - `dayKey` = the puzzle's own date when derivable (epoch + number, or a date in the text); else null and the caller uses the capture day
  - `display` is what the UI shows: `'3/6'`, `'X/6'`, `'28,325'`, `'0:31'`, `'1 mistake'`
- One file per game (`wordle.js`, ...), each exporting `{ gameId, parse(text) }`. Archive/unlimited/bonus modes must return null.

### `src/lib/streaks.js`
- `currentStreak(dayKeys: string[], todayKey) -> number` — alive if the run ends today OR yesterday (you haven't played yet today)
- `bestStreak(dayKeys) -> number`
- `allClearedStreak(dayKeysByGame: Record<gameId, string[]>, gameIds, todayKey) -> number` — days on which every game in `gameIds` was played
- A played day counts even if the result was a fail ("play streak", not "win streak").

### `src/lib/stats.js`
- `summarize(results: Result[], game) -> { played, wins, winRate, best, bestDisplay, average, distribution, recent }`
  - `best` respects `scoring.better`; fails never count as best; `average` counts fails as `failValue`
  - `distribution`: for guesses games `{1:n,…,6:n, X:n}`; for points/time games, 5 buckets
- `compare(myValue, refValue, better) -> { delta, verdict: 'better'|'worse'|'even' }`
- `formatScore(game, score) -> string`

### `src/data/storage.js`
- `local`, `sync`: `{ get(key) -> Promise<any>, set(key, value) -> Promise<void> }`
- `onChange(cb: (area, key, newValue) => void) -> unsubscribe`
- Falls back to `localStorage` + `storage` event when `chrome.storage` is missing (`vite dev`)

### `src/data/schema.js`
- `SCHEMA_VERSION`, `newId()`, `makeResult(parsedOrManual, { playerId, source, now }) -> Result`
- `Result = { id, playerId, gameId, puzzleId, dayKey, score, failed, display, raw, source: 'auto'|'paste'|'manual', percentile: number|null, createdAt, v }`
- `migrate(state) -> state`

### `src/data/repo.js` (the only module that touches storage keys)
- sync `settings = { dailies: string[] (ordered game ids), customGames: Game[] }`
- local `results: Result[]`, `profile: { playerId, createdAt }`, `arcade: { high, plays }`
- `getSettings()`, `saveSettings(s)`, `addDaily(id)`, `removeDaily(id)`, `moveDaily(id, dir)`, `addCustomGame({ name, url, better })`
- `getResults()`, `addResult(result) -> { added, duplicate }` (dedupe on `gameId + puzzleId`, plus `gameId + dayKey` for manual), `removeResult(id)`
- `getProfile()` (creates playerId on first call), `getArcade()`, `recordArcadeRun(score) -> { high, isNew }`
- `allGames(settings) -> Game[]` (catalog + custom)

### `src/data/ingest.js`
- `ingestShare(text, { source, url?, percentile?, now? }) -> { ok, reason?, result? }` — used by BOTH the background (auto) and the popup (paste). If `url` is given its host must belong to the parsed game.
- `markDone(gameId, { now? })` / `undoToday(gameId)` for check-only and manual games

### `src/compare/`
- `provider.js`: `getComparison({ game, results, todayKey }) -> Promise<{ title, rows: { label, mine, theirs, verdict }[], note }>`; `PROVIDERS` registry, `getProvider(id = 'global')`
- `globalAverages.js`: v1 — compares your average to `game.globalAvg` and shows your captured percentile
- `friends.js` (future): same shape, reads a group's results from a server. Results already carry `id` + `playerId`, so sync is "upload records you don't have yet".

### Messages
- content → background: `{ type: 'DILLY_SHARE', text, url, percentile }`
- background → sender: `{ ok, gameId?, display?, reason? }`
- Badge = number of tracked dailies without a result today; refreshed on storage change, on startup, and by a `chrome.alarms` alarm at the next local midnight.
