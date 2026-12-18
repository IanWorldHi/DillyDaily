# Testing

```
            ▲  e2e (Playwright + real Chromium, the built extension)      e2e/*.spec.ts
           ▲▲▲   a handful of user journeys and security boundaries
         ▲▲▲▲▲▲▲  component tests (Vitest + jsdom + Testing Library)    src/**/*.test.tsx
       ▲▲▲▲▲▲▲▲▲▲▲  unit tests (Vitest, Node): parsers, streaks, stats,  src/**/*.test.ts
                    validators, repo/background with a fake chrome.*
```

Most behaviour is pure logic and is tested at the bottom, where tests are fast and exact (every
share format, DST-safe dates, quota and corrupt-storage handling, message validation). The e2e
layer only proves the pieces work together in a real browser: content scripts inject on the right
sites, messages cross the trust boundaries, storage and the badge update, and the main UI flows
work end to end.

## Commands

| Command                | What it runs                                                                                                                                             |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`             | All unit and component tests once (Vitest).                                                                                                              |
| `npm run test:watch`   | Vitest in watch mode.                                                                                                                                    |
| `npm run typecheck`    | `tsc` over `src`, `e2e` and the config files.                                                                                                            |
| `npm run lint`         | ESLint, including the layering and security rules (no `innerHTML`/`eval`; content scripts import only `src/shared`; only the background writes storage). |
| `npm run format:check` | Prettier.                                                                                                                                                |
| `npm run check`        | All four above: what CI's `check` job runs.                                                                                                              |
| `npm run e2e:install`  | One-time: downloads Playwright's Chromium **into `node_modules`** (`PLAYWRIGHT_BROWSERS_PATH=0`; nothing is installed globally).                         |
| `npm run e2e`          | Builds the e2e variant of the extension and runs the Playwright suite.                                                                                   |

## Unit and component tests

- Live next to the code (`foo.ts` → `foo.test.ts`).
- Run in Node by default; UI tests opt in to a DOM with `// @vitest-environment jsdom`.
- Code that calls `chrome.*` is tested against the in-memory fake in `src/test/fakeChrome.ts`.
- The UI talks to the background only through `src/ui/api.ts`, whose transport can be swapped
  (`__setTransport`) for a fake background.

## End-to-end tests

### How it works

1. **Build** — `e2e/global-setup.ts` runs `vite build --outDir dist-e2e` with `DILLY_E2E=1`. That
   flag adds every catalog site to `host_permissions`, because automation can't click Chrome's
   permission prompt. The output lives in `dist-e2e/`, separate from `dist/`, and
   `npm run package` refuses any manifest with `host_permissions`, so it can't be released.
   Set `DILLY_E2E_SKIP_BUILD=1` to reuse the last build while iterating on tests.
2. **Launch** — each test gets a fresh persistent Chromium profile (under `test-results/`) with
   `--load-extension=dist-e2e`. This must be Playwright's bundled Chromium (`channel: 'chromium'`):
   branded Google Chrome ignores `--load-extension`, and the old headless shell can't run
   extensions. The new headless mode can, so tests run headless by default; add `--headed` to
   watch.
3. **Hermetic network** — every http(s) request is blocked except fixture pages, which are served
   with `context.route()` **at the real game URLs** (e.g. `https://worldle.teuteuf.fr/`). The
   extension's real match patterns therefore decide where content scripts run, exactly as on the
   live sites. Fixtures (`e2e/fixtures/`) use real share formats from
   [share-formats.md](share-formats.md) with today's puzzle numbers (`e2e/support/shares.ts`) and
   copy them the three ways real games do: `navigator.clipboard.writeText`,
   `document.execCommand('copy')`, and a `copy` event handler calling `setData`.
4. **State** — `e2e/support/extension.ts` finds the extension id from the service worker URL, and
   reads storage, the badge (`chrome.action.getBadgeText`) and registered content scripts by
   evaluating in the service worker. Commands used for setup go through an extension page and the
   real router. The popup is opened as a tab at `chrome-extension://<id>/index.html`, sized
   360×560.

### What the suite covers

| Spec              | Journeys                                                                                                                                                                                                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `capture.spec.ts` | Capture on Worldle (clipboard API), Wordle (copy event + `setData`), Connections (`execCommand`) → result stored with the raw text, badge drops by one, on-page toast; Krillion percentile; duplicate share stored once; an ungranted site forging the hook message captures nothing; a game site can't report another game's score. |
| `popup.spec.ts`   | Paste fallback, undo, theme persists across popup reloads.                                                                                                                                                                                                                                                                           |
| `options.spec.ts` | Onboarding; export → delete all → import round trip; removing a daily.                                                                                                                                                                                                                                                               |
| `arcade.spec.ts`  | Playing the arcade with simulated keys records a high score.                                                                                                                                                                                                                                                                         |

### Known limits

- **Permission prompts.** Chrome's site-access prompt can't be automated, so the e2e build grants
  every game site at install. The request → grant → register flow is covered by unit tests with
  the fake `chrome.permissions`; in e2e, removing a daily checks the list, badge and stability,
  but origins granted in the manifest can't be released, so the "access released" assertion is
  unit-level only.
- **Real sites.** Fixtures copy the real share formats, but a game can change its page or copy
  mechanism at any time. When one breaks, add the new share text to the parser tests first.
- **Toolbar popup.** The popup is tested as a tab; the toolbar-anchored window itself isn't
  scriptable.

### Debugging

- `npm run e2e -- --headed` — watch the browser.
- `npm run e2e -- --debug capture.spec.ts` — step through with the Playwright inspector.
- Failed tests keep a trace: `node scripts/playwright.mjs show-trace test-results/<test>/trace.zip`.
- In CI, the HTML report and traces are uploaded as the `playwright-report` artifact.
