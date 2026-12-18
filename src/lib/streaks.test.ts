import { describe, it, expect } from 'vitest';
import { currentStreak, bestStreak, allClearedStreak } from './streaks';

// Day keys are calendar dates, so these hold in any time zone (no TZ juggling needed).
describe('currentStreak', () => {
  const today = '2026-12-17';

  it('is 0 with no plays', () => {
    expect(currentStreak([], today)).toBe(0);
  });

  it('counts a single play today or yesterday', () => {
    expect(currentStreak([today], today)).toBe(1);
    expect(currentStreak(['2026-12-16'], today)).toBe(1);
  });

  it('is dead when the last play was two days ago', () => {
    expect(currentStreak(['2026-12-14', '2026-12-15'], today)).toBe(0);
  });

  it('stops at a gap', () => {
    expect(currentStreak(['2026-12-13', '2026-12-15', '2026-12-16', today], today)).toBe(3);
  });

  it('ignores duplicates and order', () => {
    expect(currentStreak([today, '2026-12-15', today, '2026-12-16', '2026-12-16'], today)).toBe(3);
  });

  it('runs across month and year boundaries', () => {
    expect(currentStreak(['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01')).toBe(3);
    expect(currentStreak(['2028-02-28', '2028-02-29', '2028-03-01'], '2028-03-01')).toBe(3);
  });

  it('runs across DST transition days (US spring forward / fall back)', () => {
    expect(currentStreak(['2026-03-07', '2026-03-08', '2026-03-09'], '2026-03-09')).toBe(3);
    expect(currentStreak(['2026-10-31', '2026-11-01', '2026-11-02'], '2026-11-02')).toBe(3);
  });
});

describe('bestStreak', () => {
  it('is 0 with no plays and 1 for a single day', () => {
    expect(bestStreak([])).toBe(0);
    expect(bestStreak(['2026-12-17'])).toBe(1);
  });

  it('finds the longest run in unordered input with duplicates', () => {
    const days = [
      '2026-12-10',
      '2026-12-02',
      '2026-12-01',
      '2026-12-03',
      '2026-12-02',
      '2026-12-11',
    ];
    expect(bestStreak(days)).toBe(3);
  });

  it('runs across DST days', () => {
    expect(bestStreak(['2026-03-08', '2026-03-07', '2026-11-01', '2026-03-09', '2026-10-31'])).toBe(
      3,
    );
  });
});

describe('allClearedStreak', () => {
  const today = '2026-12-17';
  const byGame = {
    wordle: ['2026-12-14', '2026-12-15', '2026-12-16', today],
    mini: ['2026-12-15', '2026-12-16', today],
    krillion: ['2026-12-16'],
  };

  it('counts days on which every listed game was played', () => {
    expect(allClearedStreak(byGame, ['wordle', 'mini'], today)).toBe(3);
  });

  it('stays alive through yesterday until today is cleared', () => {
    expect(allClearedStreak(byGame, ['wordle', 'mini', 'krillion'], today)).toBe(1);
  });

  it('is 0 for no games or a game never played', () => {
    expect(allClearedStreak(byGame, [], today)).toBe(0);
    expect(allClearedStreak(byGame, ['wordle', 'tradle'], today)).toBe(0);
  });
});
