// Display helpers shared by the parsers and stats, so a parsed `display` and
// formatScore() always agree. Fixed 'en-US' style: the UI shouldn't change with browser locale.

export function formatPoints(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// Seconds -> 'M:SS'.
export function formatClock(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatCount(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

export function formatHints(n: number): string {
  return n === 0 ? 'no hints' : formatCount(n, 'hint', 'hints');
}

export function formatMistakes(n: number): string {
  return formatCount(n, 'mistake', 'mistakes');
}

export function formatGuesses(n: number): string {
  return formatCount(n, 'guess', 'guesses');
}
