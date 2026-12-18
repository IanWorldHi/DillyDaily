// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
// eslint-disable-next-line no-restricted-imports -- the test plays the background's part
import { sync } from '../../data/storage';
import { seed } from '../test/helpers';
import { useSnapshot } from './useSnapshot';

describe('useSnapshot', () => {
  it('starts loading, then follows storage changes', async () => {
    await seed({ settings: { theme: 'midnight' } });
    const { result } = renderHook(() => useSnapshot());
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.snapshot?.settings.theme).toBe('midnight');

    const before = result.current;
    await sync.set('settings', { ...result.current.snapshot!.settings, theme: 'ink-paper' });
    await waitFor(() => expect(result.current.snapshot?.settings.theme).toBe('ink-paper'));
    expect(result.current).not.toBe(before);
  });

  it('gives every component the same cached snapshot', async () => {
    await seed();
    const a = renderHook(() => useSnapshot());
    const b = renderHook(() => useSnapshot());
    await waitFor(() => expect(a.result.current.status).toBe('ready'));
    expect(b.result.current).toBe(a.result.current);
  });
});
