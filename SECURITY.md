# Security

## Reporting a vulnerability

Please report security problems privately, not in a public issue:

- GitHub: **Security → Report a vulnerability** on this repository (private vulnerability
  reporting), or
- email [YOUR EMAIL] with "DillyDaily security" in the subject.

Include the version (`chrome://extensions` shows it), steps to reproduce and the impact you
expect. You should get an acknowledgement within 3 working days and a fix or a plan within 30
days. Please give us a reasonable chance to ship a fix before disclosing publicly; we're happy to
credit you in the changelog.

Only the latest released version is supported with security fixes.

## Threat model

DillyDaily runs inside other people's web pages and stores a user's data, so it treats every
page, message and file as untrusted until checked. The design goal: **a hostile page can at worst
record a fake score for that site's own game — never read the user's data, run code in the
extension, or touch other sites.**

### Assets

- The user's results, settings and arcade stats (extension storage).
- The extension's privileges: site access to granted game sites, and its storage.
- The pages the user visits: the extension must never break or leak from them.

### Adversaries

1. A malicious or compromised **web page**, including a game site itself, ads and third-party
   frames embedded in it.
2. A crafted **import file** the user is tricked into loading.
3. **Other extensions** sending messages.
4. **Supply chain:** a compromised npm package, GitHub Action or build.

### Trust boundaries and controls

```
 web page (untrusted)              extension (trusted)
 ┌───────────────────────────┐     ┌────────────────────────────────────────────┐
 │ hook-main.js (MAIN world) │     │ background service worker (single writer)  │
 │  wraps clipboard/share/   │     │  router: who may say what                  │
 │  copy, forwards share-    │     │  validate.ts: every message, stored value, │
 │  like text                │     │  import file                               │
 │        │ window.postMessage│    │        ▲                       ▲           │
 │        ▼                  │     │        │ SHARE_CAPTURED only   │ Commands  │
 │ relay.js (ISOLATED world) ├─────┼────────┘                       │           │
 └───────────────────────────┘     │        popup / options pages ──┘           │
                                   └────────────────────────────────────────────┘
```

| Boundary                                | Risk                                                             | Controls                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site access                             | Extension reads pages it shouldn't                               | No `host_permissions` at install. Site access is an optional permission requested **per game** when the user adds it. Content scripts are registered at runtime (`chrome.scripting`) only for granted hosts; nytimes.com is narrowed to `/games/*` and `/crosswords/*`. Removing a game releases origins no other listed game needs; revoking access in Chrome unregisters the scripts. Release builds are rejected if the manifest has any `host_permissions` (`scripts/package.mjs`). |
| MAIN-world hook (`src/content/hook.ts`) | Page tampers with or impersonates the hook; hook breaks the page | Treated as fully untrusted: it holds no secrets and no extension APIs. It captures `postMessage` and the origin at `document_start`, before page scripts run. Every wrapper calls the original with the same arguments and returns its result; our code is wrapped in `try/catch`. Only text that looks like a game share is forwarded, with a repeat filter.                                                                                                                           |
| Page → relay (`window.postMessage`)     | Any script on the page (or a frame) forges a share               | The relay accepts only same-window, same-origin messages of the exact shape, with a length limit. It runs only in top frames. It may send only `SHARE_CAPTURED`.                                                                                                                                                                                                                                                                                                                        |
| Content script → background             | Compromised renderer or page sends commands                      | The router checks `sender.id`, classifies the sender by URL (extension page vs content script), and lets content scripts send **only** `SHARE_CAPTURED`, only from a tab's top frame. The share must parse as a known game **and** the sender's origin must be one of that game's hosts (`host-mismatch` otherwise). Percentile is range-checked; replies carry no internal details.                                                                                                    |
| Accepted residual risk                  | —                                                                | A game site can forge a share for **its own** game (e.g. worldle.teuteuf.fr can make DillyDaily record a fake Worldle score). Impact is limited to that game's local stats.                                                                                                                                                                                                                                                                                                             |
| Other extensions / web pages            | Unsolicited messages                                             | No `externally_connectable`, no `onMessageExternal` listener, no `web_accessible_resources`: nothing outside the extension can message it or load its pages.                                                                                                                                                                                                                                                                                                                            |
| Extension pages (popup, options)        | XSS via stored data (game names, share text, custom URLs)        | React rendering only; ESLint bans `innerHTML`, `eval` and `new Function`. CSP `script-src 'self'; object-src 'none'; base-uri 'none'` (no inline or remote script). Custom game links must be `http(s)` (`isHttpUrl`), so `javascript:`/`data:` URLs can't become links.                                                                                                                                                                                                                |
| Storage                                 | Old or corrupt data crashes the UI                               | All reads go through validators that rebuild objects field by field and fall back to defaults; only the background writes, through a serial queue.                                                                                                                                                                                                                                                                                                                                      |
| Import files                            | Prototype pollution, oversized or malformed data                 | Size limit (5 MB), shape check (`app`, `exportVersion`), each result rebuilt field by field with length and range limits, unknown keys dropped, invalid entries skipped and counted.                                                                                                                                                                                                                                                                                                    |
| Network                                 | Data exfiltration, remote code                                   | The extension makes no network requests and loads no remote code (MV3 + CSP).                                                                                                                                                                                                                                                                                                                                                                                                           |

### Supply chain and release

- Dependencies are locked (`package-lock.json`) and installed with `npm ci`.
- CI runs `npm audit --audit-level=high` (blocking) and `npm audit signatures` (registry
  signatures / provenance), plus CodeQL static analysis.
- Dependabot opens weekly update PRs for npm packages and GitHub Actions.
- Every third-party GitHub Action is pinned to a full commit SHA; workflows run with a read-only
  `GITHUB_TOKEN` and don't persist checkout credentials.
- Release zips are built by `npm run package` from a clean production build. It fails if the
  manifest has `host_permissions`, broad host patterns, `externally_connectable`, unexpected
  permissions, or a CSP allowing `unsafe-eval`/`unsafe-inline`/remote origins; source maps are
  left out. The zip is reproducible (sorted entries, fixed timestamps) and its SHA-256 is printed.
- The e2e build (`DILLY_E2E=1`, which grants all game sites up front so tests can skip Chrome's
  permission prompt) goes to `dist-e2e/` and can't pass the release checks.
