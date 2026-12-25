# DillyDaily visual design

Decided with the product owner over several rounds of demos (Dec 2026).

## Direction

- **The daily hand** (cues from Balatro, not a copy). Today's dailies are a hand of illustrated
  playing cards: face-up with the score when played, face-down with a game-name ribbon when not.
- Chunky shapes: 3px ink outlines, hard offset shadows (`0 4px 0 ink`), rounded 10–14px corners,
  subtle felt grain + vignette on the table.
- Type: **Lilita One** (display, numbers, buttons) + **Rubik** (body). Bundled via @fontsource.
- Game art: detailed flat vector illustrations with ink outlines and one highlight
  (see `hand-prototype.html` symbols `tiles`, `krill`, `hourglass`, `globe`). Not pixel art.
- **No pickle.** The owner disliked it. A mascot is still to be designed: the UI has a `MascotSlot`
  that shows the "DD" two-card mark until then.
- Reference prototypes: `hand-prototype.html` (layout + art), `hand-palettes.html` (the 4 themes).

## Themes (user-switchable, stored in settings.theme)

| token                              | pocket-light                | pocket-dark                 | ink-paper                   | midnight                    |
| ---------------------------------- | --------------------------- | --------------------------- | --------------------------- | --------------------------- |
| table                              | #f4ecd2                     | #15122a                     | #141414                     | #1f3340                     |
| card / panel                       | #fffaf0                     | #fff7f8                     | #fafafa                     | #f2efe6                     |
| ink (outline, text on cards)       | #1d1b16                     | #07060f                     | #000000                     | #101820                     |
| title (text on table)              | #1d1b16                     | #fff7f8                     | #fafafa                     | #f2efe6                     |
| muted (secondary text on cards)    | #5a5242                     | #5c5670                     | #555555                     | #4f5a61                     |
| chip 1 (streak) / on-chip          | #3d6620 / #f4ecd2           | #33e1ff / #07060f           | #fafafa / #000000           | #2b8ad9 / #f2efe6           |
| chip 2 (cleared) / on-chip         | #c8462f / #fff7e0           | #ff3d9a / #07060f           | #e63a2e / #fafafa           | #ec4b3c / #f2efe6           |
| accent / on-accent                 | #e3c45a / #1d1b16           | #ffd23f / #07060f           | #e63a2e / #fafafa           | #f4a62a / #101820           |
| card back / back lines             | #3d6620 / #2f4f16           | #2a2547 / #ff3d9a           | #e63a2e / #b52a20           | #ec4b3c / #b8352a           |
| ribbon                             | #c8462f                     | #ff3d9a                     | #141414                     | #101820                     |
| button / active button / on-button | #3d6620 / #c8462f / #f4ecd2 | #2a2547 / #ff3d9a / #fff7f8 | #2a2a2a / #e63a2e / #fafafa | #2b8ad9 / #ec4b3c / #f2efe6 |
| stat tile                          | #efe5c8                     | #ece6f5                     | #ececec                     | #e4dfd2                     |
| grain opacity / vignette           | .10 / .12                   | .25 / .45                   | .28 / .40                   | .25 / .45                   |

Check every text/background pair at 4.5:1 (3:1 for 24px+ display text) and adjust shades within
the same hue if one fails; note any change here.

### Contrast adjustments (Dec 2026)

`src/ui/theme/themes.css` is the implementation and `src/ui/theme/themes.test.ts` checks every text
pair at 4.5:1 and the focus rings at 3:1. These shades were darkened within their hue to pass:

| theme        | token(s)                      | was     | now     | pair that failed         |
| ------------ | ----------------------------- | ------- | ------- | ------------------------ |
| pocket-light | chip 2, ribbon, active button | #c8462f | #b53d27 | on-button #f4ecd2 (4.06) |
| pocket-dark  | active button                 | #ff3d9a | #c81d76 | on-button #fff7f8 (3.12) |
| ink-paper    | chip 2, accent, active button | #e63a2e | #cf2e24 | #fafafa (4.02)           |
| midnight     | chip 1, button                | #2b8ad9 | #1f6db0 | #f2efe6 (3.18)           |
| midnight     | chip 2, active button         | #ec4b3c | #c23628 | #f2efe6 (3.24)           |

Card backs keep the original shades (no text sits on them). Tokens added beyond the table above:
`--dd-on-ribbon` (pocket-light #fffaf0, pocket-dark #07060f, ink-paper #fafafa, midnight #f2efe6),
`--dd-focus` (ring on the table: #1d1b16 / #33e1ff / #fafafa / #f4a62a), `--dd-focus-card` (ring
inside cards and panels: #1d1b16 / #c81d76 / #cf2e24 / #1f6db0), `--dd-played` (face of a played
card, a light tint of the card back: #dde8c8 / #ddd6f0 / #f8d9d5 / #f6d5cc) and `--dd-title-shadow`.
