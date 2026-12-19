# DillyDaily privacy policy

_Last updated: December 2026_

DillyDaily is a Chrome extension that keeps track of the daily web games you play (Wordle,
Krillion, TimeGuessr and others): streaks, best scores, and how your average compares with
published figures.

**In short: your data stays in your browser. DillyDaily has no server, sends nothing to its
developer or anyone else, and contains no analytics, ads or trackers.**

## What DillyDaily stores

Everything is kept in Chrome's extension storage on your device.

| What                                                                                                                                                                                       | Where                  | Why                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Your game results: game, puzzle number, date, score, whether it was a fail, how it was recorded (auto / paste / manual), the time it was saved, and the **original share text** you copied | `chrome.storage.local` | Streaks, stats and history. The original text is kept so results can be re-read if a parser is improved.                                                                                   |
| The "better than X% of players" figure Krillion shows on its results page, when present                                                                                                    | `chrome.storage.local` | Shown next to that result.                                                                                                                                                                 |
| Arcade mini-game high score and number of plays                                                                                                                                            | `chrome.storage.local` | Shown in the arcade.                                                                                                                                                                       |
| A random player id (a UUID created on install) and the install time                                                                                                                        | `chrome.storage.local` | Labels your results so a future, opt-in "compare with friends" feature could tell records apart. It is not linked to your name, email or Google account, and is never sent anywhere today. |
| Settings: your list of dailies and its order, any custom games you add (name, optional link, scoring direction), theme, and whether you finished the welcome tour                          | `chrome.storage.sync`  | So your setup follows you between computers.                                                                                                                                               |

### Settings sync

If you are signed in to Chrome with sync turned on, Chrome copies your **settings** (only the row
marked `chrome.storage.sync` above) to your other computers through your Google account. This is
Chrome's own sync, covered by Google's privacy policy; DillyDaily never sees or handles it.
Results, the player id and arcade scores stay on the device where they were recorded.

## What DillyDaily reads

- **Share text on game sites you allow.** When you click a game's Share / Copy button, the game
  puts its result on your clipboard. On sites you have granted, DillyDaily notices that copy and,
  if the text is a recognised share for that site's game, saves the result. It does not read your
  clipboard at any other time, and it does not read anything on sites you haven't granted.
- **Krillion's percentile.** On krillion.io only, it reads the "better than X%" line from the
  results page.
- **Text you paste** into the popup's paste box, to record a result by hand.

DillyDaily does not record your browsing history, the pages you visit, keystrokes, or anything
from sites that aren't game sites you've allowed.

## What DillyDaily never does

- Send any data over the network. The extension makes no network requests; published averages
  are bundled with the extension.
- Sell, rent or share data with anyone.
- Use data for advertising, profiling, credit or lending decisions, or anything other than
  showing you your own game stats.
- Load or run code from the internet.

## Permissions

| Permission                           | Why it's needed                                                                                                                                                                                                                                                                                |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                            | Save your results and settings in your browser.                                                                                                                                                                                                                                                |
| `alarms`                             | Reset the "dailies left today" badge at local midnight.                                                                                                                                                                                                                                        |
| `scripting`                          | Turn on share capture only for the game sites you've allowed, and turn it off again when you remove a game.                                                                                                                                                                                    |
| Site access for each game (optional) | Requested one game at a time, when you add a game and choose automatic capture. Declining is fine: paste and manual check-off still work. You can revoke access at any time from `chrome://extensions`, and removing a game releases its site access when no other game on your list needs it. |

## Your control over your data

- **Export:** on the options page (the **+** button in the popup), **Your data → Export** saves everything as a JSON file.
- **Import:** load an export file to restore or move your data. Imported files are checked
  field by field; anything malformed is skipped.
- **Delete:** **Your data → Delete all data** (type DELETE to confirm) erases your results, settings and arcade
  stats from this browser and gives up site access. Uninstalling the extension also deletes
  everything it stored locally.
- **Undo:** any result can be removed from the popup.

## Children

DillyDaily is a general-audience tool and does not knowingly collect any personal information from
anyone, including children.

## Changes

If this policy changes, the new version will be published with the extension's source code and
the "Last updated" date above will change. A change that sends data off your device would only
ever be opt-in.

## Contact

Questions or requests: open an issue at https://github.com/IanWorldHi/DillyDaily/issues, or
contact the maintainer privately through the [@IanWorldHi](https://github.com/IanWorldHi) GitHub profile.
