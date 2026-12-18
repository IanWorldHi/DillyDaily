# Chrome Web Store listing

Working copy of everything the Chrome Web Store developer dashboard asks for. Keep it in step
with `manifest.config.ts` and [PRIVACY.md](PRIVACY.md).

## Single purpose

> DillyDaily tracks the results of the daily web games the user plays (such as Wordle, Krillion
> and TimeGuessr), showing which of today's games are done, streaks, personal stats and how the
> user's average compares with published averages.

Everything in the extension serves that purpose: capturing shares, the stats views, the toolbar
badge of games left today, themes, and the small arcade game shown as a reward when the day's list
is cleared.

## Name and descriptions

**Name:** DillyDaily

**Short description** (max 132 characters; must match the manifest `description`):

> Tracks your daily web games: streaks, best scores and how you stack up.

**Detailed description:**

> Play Wordle, Connections, Krillion, TimeGuessr, GeoGuessr and friends every day? DillyDaily
> keeps score for you.
>
> • Today at a glance — your dailies as a hand of cards: face-up with your score once played,
> face-down until you do. The toolbar badge counts how many are left.
> • Automatic capture — click the game's own Share button and DillyDaily records the result.
> No typing, no accounts.
> • Paste or tick off — paste any share text, or check off games DillyDaily can't read.
> • Streaks and stats — current and best streaks per game, "all cleared" streaks, win rate,
> best score, average and score distribution.
> • How you stack up — compare your average with published figures where they exist (we never
> invent numbers).
> • Your list, your way — add or remove games, reorder them, or add your own custom dailies.
> • Four themes and a tiny arcade game for when the hand is cleared.
>
> Private by design: no account, no server, no ads, no analytics. Your results stay in your
> browser. Site access is asked for one game at a time, only if you want automatic capture —
> paste and check-off work without it. Export or delete your data at any time.
>
> Supported games: Wordle, Connections, Strands, The Mini, Krillion, TimeGuessr, GeoGuessr Daily,
> Worldle, Framed, Costcodle, Bandle, Globle, Tradle.
>
> DillyDaily is an independent project and is not affiliated with or endorsed by any of the
> games or their publishers.

**Category:** Productivity → Tools (alternative: Fun)  
**Language:** English

## Permission justifications

| Permission                             | Justification (paste into the dashboard)                                                                                                                                                                                                                                         |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                              | Saves the user's game results, settings and arcade score locally in the browser, and syncs the small settings object (list of games, theme) through Chrome sync.                                                                                                                 |
| `alarms`                               | Schedules one alarm at local midnight so the toolbar badge ("games left today") resets for the new day while the service worker is asleep.                                                                                                                                       |
| `scripting`                            | Registers the share-capture content script at runtime only on the game sites the user has granted, and unregisters it when access is removed. No content scripts are declared in the manifest.                                                                                   |
| Optional host permissions (game sites) | Requested per game, only when the user adds that game and opts into automatic capture. On those sites a small script notices when the game's Share button copies a result and saves it. Not required: users can paste results instead. Removing a game releases its site access. |
| Remote code                            | **No.** All code is bundled in the package; CSP is `script-src 'self'; object-src 'none'; base-uri 'none'`.                                                                                                                                                                      |

## Privacy practices (data-usage form)

DillyDaily never transmits data off the device (no server, no network requests). Only the
settings object is copied between the user's own computers by Chrome sync.

Conservative answers, so the listing stays accurate even under a strict reading of "collects":

| Data type                           | Answer  | Note                                                                                                                       |
| ----------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------- |
| Personally identifiable information | No      |                                                                                                                            |
| Health information                  | No      |                                                                                                                            |
| Financial and payment information   | No      |                                                                                                                            |
| Authentication information          | No      |                                                                                                                            |
| Personal communications             | No      |                                                                                                                            |
| Location                            | No      |                                                                                                                            |
| Web history                         | No      | Only the game site's own share text is read, never the list of pages visited.                                              |
| User activity                       | No      | No clicks, keystrokes or scrolling are recorded; the extension reacts only to the game's copy action.                      |
| Website content                     | **Yes** | The share text copied on granted game sites (and Krillion's "better than X%" line) is stored locally as the user's result. |

Certify all three:

- [x] I do not sell or transfer user data to third parties, outside of the approved use cases.
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single
      purpose.
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** host [PRIVACY.md](PRIVACY.md) at a stable public URL (e.g. the GitHub
file view or GitHub Pages) and paste it here.

## Graphics

All screenshots 1280×800 PNG, no device frames, real UI from the e2e build with sample data:

1. Popup — today's hand, mix of played (face-up) and unplayed cards, badge visible.
2. Share capture — a game page with the "Dilly saved Wordle 3/6" toast.
3. Game stats — streaks, distribution, best and average.
4. Compare — your Wordle average vs the published average.
5. Options — "Manage dailies" with the per-game site-access toggle.
6. Themes — the same popup in all four themes side by side.
7. Arcade — the mini-game with a new high score.

**Small promo tile** (440×280, required): DD card mark + "Your daily games, kept score." on the
pocket-light table colour. No screenshots in the tile, minimal text.  
**Marquee** (1400×560, optional): the hand of cards fanned out, logo left.  
**Icon:** 128×128 PNG with ~16 px transparent padding (store requirement: 96×96 artwork).

Don't use game logos or trademarks in the graphics beyond plain game names.

## Pre-submission checklist

- [ ] `npm run check` and `npm run e2e` pass; CI is green on the release commit.
- [ ] `version` bumped in `package.json`; `CHANGELOG.md` section dated.
- [ ] `npm run package` succeeds (manifest policy checks pass) and the zip's SHA-256 is recorded
      in the release notes.
- [ ] Load the zip's contents unpacked in a clean Chrome profile: onboarding opens, adding a game
      asks for that site only, capture works on a live game, removing it releases access.
- [ ] `chrome://extensions` → Details shows **no** site access until a game is granted.
- [ ] No console errors in the service worker, popup or options page.
- [ ] Short description matches the manifest; listing text matches the features in this version.
- [ ] Permission justifications and data-usage answers above still match `manifest.config.ts`.
- [ ] Privacy policy URL is live and matches [PRIVACY.md](PRIVACY.md); contact email filled in.
- [ ] Screenshots and promo tile are current.
- [ ] Tag the release (`vX.Y.Z`) and attach the zip to a GitHub release.
