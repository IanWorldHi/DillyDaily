# Changelog

All notable changes to DillyDaily are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 1.1.0 - Unreleased

The first full tracker release.

### Added

- Automatic share capture on 13 games (Wordle, Connections, Strands, The Mini, Krillion,
  TimeGuessr, GeoGuessr Daily, Worldle, Framed, Costcodle, Bandle, Globle, Tradle): clicking a
  game's own Share button records the result, with a confirmation toast on the page.
- Paste box in the popup for any share text, and manual check-off for games without a parser and
  for custom games.
- Undo for today's result of any game.
- Streaks (per game and "all cleared"), win rate, best, average and score distribution.
- Comparison with published averages where they exist (Wordle), and Krillion's "better than X%".
- Toolbar badge with the number of dailies left today, reset at local midnight.
- Options page: onboarding, add/remove/reorder dailies, custom games, settings.
- Four themes: Pocket light, Pocket dark, Ink & paper, Midnight table.
- Arcade mini-game with a stored high score.
- Export to JSON, import (validated, merged) and delete all data.

### Changed

- Open source under the MIT License, with contributing guide, code of conduct and issue templates.

- Rewritten in strict TypeScript with React 19 and Vite.
- The background service worker is the single writer of storage; extension pages send typed,
  validated commands.

### Security

- No host permissions at install: site access is requested per game as an optional permission,
  content scripts are registered at runtime only for granted sites, and removing a game releases
  its access.
- Strict extension CSP (`script-src 'self'; object-src 'none'; base-uri 'none'`).
- Content scripts may only report shares, only from a tab's top frame, and only for the game that
  belongs to the sending site.
- All messages, stored data and import files are validated field by field.
- CI with typecheck, lint, unit and end-to-end tests, dependency audit, CodeQL, SHA-pinned
  actions and Dependabot; reproducible release zips with manifest policy checks.

## 1.0.0

- Milestone 1: a hard-coded list of dailies with done checkboxes.
