import type { DayKey } from '../shared/types';
import { parseDayKey } from '../lib/dates';

/** 'Thu · Dec 18' */
export function dayLabel(key: DayKey): string {
  const date = parseDayKey(key);
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
  const monthDay = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${weekday} · ${monthDay}`;
}
