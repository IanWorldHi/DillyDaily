import { addDays, daysBetween } from './dates.js';

// Streaks are "play streaks": any recorded day counts, fail or not. All inputs are day keys,
// so the math is calendar based and unaffected by DST or the time of day.

// Length of the run of consecutive days ending today, or yesterday if today isn't played yet.
export function currentStreak(dayKeys, todayKey) {
  const days = new Set(dayKeys);
  let day = days.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

export function bestStreak(dayKeys) {
  const days = [...new Set(dayKeys)].sort();
  let best = 0;
  let run = 0;
  days.forEach((day, i) => {
    run = i > 0 && daysBetween(days[i - 1], day) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

// Current streak of days on which every game in `gameIds` was played.
export function allClearedStreak(dayKeysByGame, gameIds, todayKey) {
  if (gameIds.length === 0) return 0;
  const sets = gameIds.map((id) => new Set(dayKeysByGame[id] ?? []));
  const cleared = [...sets[0]].filter((day) => sets.every((set) => set.has(day)));
  return currentStreak(cleared, todayKey);
}
