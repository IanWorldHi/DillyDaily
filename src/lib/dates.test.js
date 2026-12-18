import { describe, it, expect } from 'vitest';
import { localDayKey, parseDayKey, addDays, daysBetween, msUntilNextLocalMidnight } from './dates.js';

describe('dates', () => {
  it('localDayKey uses local fields, not UTC', () => {
    expect(localDayKey(new Date(2026, 11, 17, 23, 59))).toBe('2026-12-17');
    expect(localDayKey(new Date(2026, 0, 5, 0, 0))).toBe('2026-01-05');
  });

  it('parseDayKey gives local midnight', () => {
    const d = parseDayKey('2026-03-08');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 8, 0]);
  });

  it('addDays crosses months, years, leap days and DST days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02');
    expect(addDays('2026-11-02', -1)).toBe('2026-11-01');
    expect(addDays('2021-06-19', 1971)).toBe('2026-11-11');
  });

  it('daysBetween is whole days, signed', () => {
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
    expect(daysBetween('2026-11-02', '2026-10-31')).toBe(-2);
    expect(daysBetween('2021-06-19', '2026-11-11')).toBe(1971);
  });

  it('msUntilNextLocalMidnight', () => {
    expect(msUntilNextLocalMidnight(new Date(2026, 11, 17, 23, 0))).toBe(3_600_000);
  });
});
