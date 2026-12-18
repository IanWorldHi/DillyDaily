// Display helpers shared by the parsers and stats, so a parsed `display` and
// formatScore() always agree. Fixed 'en-US' style: the UI shouldn't change with browser locale.

export function formatPoints(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// Seconds -> 'M:SS'.
export function formatClock(seconds) {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatCount(n, singular, plural) {
  return `${n} ${n === 1 ? singular : plural}`;
}

export function formatHints(n) {
  return n === 0 ? 'no hints' : formatCount(n, 'hint', 'hints');
}

export function formatMistakes(n) {
  return formatCount(n, 'mistake', 'mistakes');
}

export function formatGuesses(n) {
  return formatCount(n, 'guess', 'guesses');
}
