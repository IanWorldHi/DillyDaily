// Day keys are 'YYYY-MM-DD' in the user's LOCAL time zone.
// Never use toISOString() for this: it is UTC, so late-evening plays land on tomorrow.

import type { DayKey } from '../shared/types';

const pad = (n: number) => String(n).padStart(2, '0');

// [year, month (1-12), day]. A malformed key gives NaN fields, i.e. an Invalid Date downstream.
function fields(key: DayKey): [number, number, number] {
  const [y = NaN, m = NaN, d = NaN] = key.split('-').map(Number);
  return [y, m, d];
}

export function localDayKey(date: Date = new Date()): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDayKey(key: DayKey): Date {
  const [y, m, d] = fields(key);
  return new Date(y, m - 1, d);
}

// Works on calendar fields, so a 23- or 25-hour DST day still moves exactly one day.
export function addDays(key: DayKey, n: number): DayKey {
  const date = parseDayKey(key);
  date.setDate(date.getDate() + n);
  return localDayKey(date);
}

// Compare as UTC dates so DST hours can't produce fractional days.
export function daysBetween(fromKey: DayKey, toKey: DayKey): number {
  const toUtc = (key: DayKey) => {
    const [y, m, d] = fields(key);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(toKey) - toUtc(fromKey)) / 86_400_000);
}

export function msUntilNextLocalMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}
