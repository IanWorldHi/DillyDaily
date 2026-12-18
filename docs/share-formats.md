# Share-text formats (research, Dec 2026)

Reference for `src/lib/parsers`. Sources: game pages, real shares in public posts, and the
open-source tracker thedailies (`server/parsers.js`). Small sites change punctuation often:
parse loosely — game name, puzzle number shortly after, then the score's shape.

**Copy mechanism:** varies. Tradle uses `execCommand('copy')`; Globle uses `navigator.share` on
mobile and `navigator.clipboard.writeText` on desktop. The content script hooks all three plus the
`copy` event, and the popup keeps a paste box as fallback.

| Game            | Host                                 | Score    | Better | Max                |
| --------------- | ------------------------------------ | -------- | ------ | ------------------ |
| Wordle          | www.nytimes.com/games/wordle         | guesses  | lower  | 6 (X = fail)       |
| Worldle         | worldle.teuteuf.fr                   | guesses  | lower  | 6 (X or 😛 = fail) |
| Connections     | www.nytimes.com/games/connections    | mistakes | lower  | 4 (4 = fail)       |
| Strands         | www.nytimes.com/games/strands        | hints    | lower  | —                  |
| The Mini        | www.nytimes.com/crosswords/game/mini | seconds  | lower  | —                  |
| Krillion        | krillion.io                          | points   | higher | 700                |
| TimeGuessr      | timeguessr.com                       | points   | higher | 50,000             |
| GeoGuessr Daily | www.geoguessr.com                    | points   | higher | 25,000             |
| Framed          | framed.wtf                           | guesses  | lower  | 6                  |
| Costcodle       | costcodle.com                        | guesses  | lower  | 6                  |
| Bandle          | bandle.app                           | guesses  | lower  | 6                  |
| Globle          | globle-game.com                      | guesses  | lower  | —                  |
| Tradle          | oec.world, games.oec.world           | guesses  | lower  | 6                  |

## Examples (verbatim where verified)

**Wordle** — `*` = hard mode, `X/6` = fail. Puzzle number is locale formatted (`1,971` / `1.971` / `1 971`). #0 = 2021-06-19. Light mode uses ⬜.

```
Wordle 1,971 4/6*

⬛🟨⬛⬛⬛
⬛🟩🟨⬛⬛
🟩🟩⬛🟩⬛
🟩🟩🟩🟩🟩
```

Global: NYT counts a fail as 7.5 in its averages; typical overall ≈ 3.97 guesses (TechRadar tally,
not official) — https://www.techradar.com/computing/websites-apps/last-month-was-officially-wordles-toughest-month-ever-but-it-could-get-harder-still-heres-why

**Worldle** — `#Worldle #100 1/6 (100%)` then `https://worldle.teuteuf.fr`. Newer: `#Worldle #N (DD.MM.YYYY) N/6 (P%)` + emoji rows. `X/6` fail; `😛` instead of a number = lifesaver used (count as miss). #1 = 2022-01-22.

**Connections** — each row is a guess; single-colour row = solved group, mixed = mistake. 4 mistakes = fail. #1 = 2023-06-12.

```
Connections
Puzzle #1249
🟨🟨🟨🟨
🟩🟪🟩🟩
🟩🟩🟩🟩
🟦🟦🟦🟦
🟪🟪🟪🟪
```

**Strands** — 🔵 theme word, 🟡 spangram, 💡 hint. Curly quotes on theme line. No fail. #1 = 2024-03-04.

```
Strands #8
“To put it mildly”
🔵🔵🔵💡
🔵🔵🔵🔵
🟡
```

**The Mini** — `I solved the 4/29/2026 New York Times Mini Crossword in 0:31! https://www.nytimes.com/crosswords/game/mini` (M/D/YYYY, M:SS). Link form: `mini.html?d=YYYY-MM-DD&t=<seconds>`. Do NOT match the Bonus "Mystery Mini" (`...Mini in 42 seconds!`).

**Krillion** — daily "rarest answer" trivia, 7 prompts, higher is better, max 700. #1 = 2026-07-16. Ignore archive (`Krillion ⟲ #`) and unlimited (`Krillion ∞ #`).

```
Krillion #103 🦐
365

🏮🦑🫧🐟🦑🦑🦑
```

Current one-line: `Krillion #119 🦐 365  🏮🦑…  https://krillion.io`

**TimeGuessr** — `TimeGuessr #1245 — 28,325/50,000` then per-round lines. Only the daily has `#N`; ignore un-numbered modes. #1245 = 2026-10-27.

**GeoGuessr Daily** — `GeoGuessr Daily · 11/11/2026 · 18,234 🥈` (perfect: `🌟 25,000 🌟`), round squares, `Now it's your turn! 👇`, `www.geoguessr.com/dc/<code>`. Date follows account locale. (From parser comments, not a verified share.)

**Framed** — `Framed #N` then `🎥 🟥 🟥 🟩 ⬛ ⬛ ⬛`; index of 🟩 (1-based) = score; no 🟩 = fail.

**Costcodle** — `Costcodle Classic #1149 3/6` (older: no "Classic"), ⬆️/⬇️/✅ rows. Ignore `Costcodle Checkout #N`. #1 = 2023-09-20.

**Bandle** — `Bandle #1210 5/6`, `🟥🟥🟥🟥🟩⬜`, `Found: ...`, `Current Streak: ...`, `#Bandle`.

**Globle** — `🌎 Dec 17, 2026 🌍` / `🔥 {streak} | Avg. Guesses: {avg}` / `{emoji} = {N}` / `#globle`. No puzzle number; date is the puzzle id. Live site may say `Today's guesses: N`. Don't take "Avg. Guesses" as the score.

**Tradle** — `#Tradle #{day} {N|X}/6` (optional ` 🙈`/` 🌀` hard modes), rows, `https://oec.world/en/games/tradle`. day = days since 2022-03-06.

## Published averages

Only Wordle has a usable figure (≈3.97 overall; WordleBot shows per-puzzle averages in-game).
Krillion shows "Better than X% of today's players" on its results page (not in share text).
Everything else: none found — the UI shows "no global data yet" rather than an invented number.
