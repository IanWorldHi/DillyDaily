# Contributing to DillyDaily

Thanks for helping! Bug reports, new game parsers and fixes are all welcome.

## Before you start

- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- Security problems: please follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
- Be kind: this project follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Setup

Node 24 and npm. Everything installs inside the repo.

```sh
npm ci
npm run dev        # popup in a normal browser tab (storage falls back to localStorage)
npm run build      # build dist/, then load it at chrome://extensions → "Load unpacked"
```

## Before you open a pull request

```sh
npm run check      # typecheck + lint + format check + unit tests
npm run e2e:install && npm run e2e   # end-to-end tests in a bundled Chromium
```

- Keep changes focused: one feature or fix per pull request.
- Add or update tests with your change (see [docs/TESTING.md](docs/TESTING.md)).
- Follow the existing style; Prettier and ESLint settle formatting questions.
- Commit messages: a short imperative subject line ("Add Globle parser"), then a body that says
  why when it isn't obvious.

## Adding a game

1. Add the game to `src/lib/catalog.ts` (id, name, url, hosts, scoring).
2. Write a parser in `src/lib/parsers/` with tests that use **real** share texts, and register it in
   `src/lib/parsers/index.ts`. Document the share format in `docs/share-formats.md`.
3. Add card art and an icon in `src/ui/components/art/`.
4. Run `npm run check` — the manifest's optional host permissions are generated from the catalog.

## Ground rules for the extension

These keep the store listing and users' trust intact; pull requests that break them can't be
merged:

- No network requests, analytics or remote code. Fonts and art are bundled.
- Site access stays optional and per game; never add `host_permissions` or static content scripts.
- Everything that crosses a trust boundary (page → content script → background, imports, storage)
  is validated in `src/shared/validate.ts`.
- No `innerHTML`, `dangerouslySetInnerHTML` or `eval`.

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).
