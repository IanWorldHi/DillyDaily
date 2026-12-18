// Day keys are 'YYYY-MM-DD' in the user's LOCAL time zone.
// Never use toISOString() for this: it is UTC, so late-evening plays land on tomorrow.

const pad = (n) => String(n).padStart(2, '0');

export function localDayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// Works on calendar fields, so a 23- or 25-hour DST day still moves exactly one day.
export function addDays(key, n) {
  const date = parseDayKey(key);
  date.setDate(date.getDate() + n);
  return localDayKey(date);
}

// Compare as UTC dates so DST hours can't produce fractional days.
export function daysBetween(fromKey, toKey) {
  const toUtc = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(toKey) - toUtc(fromKey)) / 86_400_000);
}

export function msUntilNextLocalMidnight(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}
