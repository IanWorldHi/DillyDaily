import type { DayKey } from '../shared/types';
import { addDays, daysBetween } from './dates';

// Streaks are "play streaks": any recorded day counts, fail or not. All inputs are day keys,
// so the math is calendar based and unaffected by DST or the time of day.

// Length of the run of consecutive days ending today, or yesterday if today isn't played yet.
export function currentStreak(dayKeys: readonly DayKey[], todayKey: DayKey): number {
  const days = new Set(dayKeys);
  let day = days.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

export function bestStreak(dayKeys: readonly DayKey[]): number {
  const days = [...new Set(dayKeys)].sort();
  let best = 0;
  let run = 0;
  days.forEach((day, i) => {
    const prev = days[i - 1];
    run = prev !== undefined && daysBetween(prev, day) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

// Current streak of days on which every game in `gameIds` was played.
export function allClearedStreak(
  dayKeysByGame: Readonly<Record<string, readonly DayKey[]>>,
  gameIds: readonly string[],
  todayKey: DayKey,
): number {
  const sets = gameIds.map((id) => new Set(dayKeysByGame[id] ?? []));
  const [first] = sets;
  if (!first) return 0; // no games
  const cleared = [...first].filter((day) => sets.every((set) => set.has(day)));
  return currentStreak(cleared, todayKey);
}
