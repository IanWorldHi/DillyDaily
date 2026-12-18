// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useToday } from './useToday';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useToday', () => {
  it('rolls over at local midnight while open', () => {
    vi.setSystemTime(new Date(2026, 11, 18, 23, 59, 30));
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe('2026-12-18');

    act(() => vi.advanceTimersByTime(20_000));
    expect(result.current).toBe('2026-12-18');

    act(() => vi.advanceTimersByTime(11_000));
    expect(result.current).toBe('2026-12-19');

    // And again the next night.
    act(() => vi.advanceTimersByTime(24 * 60 * 60 * 1000));
    expect(result.current).toBe('2026-12-20');
  });

  it('re-checks the day when the window regains focus', () => {
    vi.setSystemTime(new Date(2026, 11, 18, 12, 0, 0));
    const { result } = renderHook(() => useToday());
    vi.setSystemTime(new Date(2026, 11, 21, 9, 0, 0)); // e.g. after the laptop slept
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(result.current).toBe('2026-12-21');
  });
});
