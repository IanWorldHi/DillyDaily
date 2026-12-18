// Real share-text formats (docs/share-formats.md) with TODAY's puzzle numbers, so a capture
// counts for today and moves the badge. Dates use local time, like the extension does.

const DAY_MS = 86_400_000;

/** Days from `epoch` (YYYY-MM-DD) to today, on the local calendar (DST-safe). */
function daysSince(epoch: string, now = new Date()): number {
  const [y, m, d] = epoch.split('-').map(Number) as [number, number, number];
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - Date.UTC(y, m - 1, d)) / DAY_MS);
}

function todayParts(now = new Date()) {
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return { dd, mm, yyyy: String(now.getFullYear()) };
}

/** Wordle: #0 = 2021-06-19, locale-formatted number, `*` = hard mode. Score 4/6. */
export function wordleShare(): string {
  const n = daysSince('2021-06-19').toLocaleString('en-US');
  return [`Wordle ${n} 4/6*`, '', '⬛🟨⬛⬛⬛', '⬛🟩🟨⬛⬛', '🟩🟩⬛🟩⬛', '🟩🟩🟩🟩🟩'].join(
    '\n',
  );
}

/** Worldle (newer format with the date): #1 = 2022-01-22. Score 3/6. */
export function worldleShare(): string {
  const n = daysSince('2022-01-22') + 1;
  const { dd, mm, yyyy } = todayParts();
  return [
    `#Worldle #${n} (${dd}.${mm}.${yyyy}) 3/6 (100%)`,
    '🟩🟩🟩🟨⬜⬅️',
    '🟩🟩🟩🟩🟨↖️',
    '🟩🟩🟩🟩🟩🎉',
    'https://worldle.teuteuf.fr',
  ].join('\n');
}

/** Connections: #1 = 2023-06-12. One mixed row = 1 mistake. */
export function connectionsShare(): string {
  const n = daysSince('2023-06-12') + 1;
  return [
    'Connections',
    `Puzzle #${n}`,
    '🟨🟨🟨🟨',
    '🟩🟪🟩🟩',
    '🟩🟩🟩🟩',
    '🟦🟦🟦🟦',
    '🟪🟪🟪🟪',
  ].join('\n');
}

/** Krillion: #1 = 2026-07-16. Score 365 of 700. */
export function krillionShare(): string {
  const n = daysSince('2026-07-16') + 1;
  return [`Krillion #${n} 🦐`, '365', '', '🏮🦑🫧🐟🦑🦑🦑', 'https://krillion.io'].join('\n');
}

/** Today's key, as the extension computes it (local time). */
export function todayKey(now = new Date()): string {
  const { dd, mm, yyyy } = todayParts(now);
  return `${yyyy}-${mm}-${dd}`;
}
