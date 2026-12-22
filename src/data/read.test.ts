import { beforeEach, describe, expect, it, vi } from 'vitest';
import { __setBackend, createMemoryBackend, local, sync } from './storage';
import {
  defaultSettings,
  readArcade,
  readImages,
  readResults,
  readSettings,
  readSnapshot,
  subscribe,
} from './read';

const good = {
  id: 'r1',
  playerId: 'p1',
  gameId: 'wordle',
  puzzleId: '1971',
  dayKey: '2026-12-18',
  score: 3,
  failed: false,
  display: '3/6',
  raw: null,
  source: 'auto',
  percentile: null,
  createdAt: 1,
  v: 1,
};

beforeEach(() => {
  __setBackend(createMemoryBackend());
});

describe('read', () => {
  it('returns defaults without writing when nothing is stored', async () => {
    expect(await readSettings()).toEqual(defaultSettings());
    expect(await sync.get('settings')).toBeUndefined();
  });

  it('recovers from corrupt storage', async () => {
    await sync.set('settings', 'garbage');
    await local.set('results', [good, { id: 'half' }, null, 42]);
    await local.set('arcade', { high: 'lots' });
    expect(await readSettings()).toEqual(defaultSettings());
    expect(await readResults()).toEqual([good]);
    expect(await readArcade()).toEqual({ high: 0, plays: 0 });
  });

  it('validates stored pictures, dropping bad entries', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    await local.set('images', {
      'custom-a-1': png,
      'custom-b-2': 'javascript:alert(1)',
      'custom-c-3': 'data:image/svg+xml;base64,PHN2Zz4=',
      wordle: png,
    });
    expect(await readImages()).toEqual({ 'custom-a-1': png });
    expect((await readSnapshot()).images).toEqual({ 'custom-a-1': png });
    await local.set('images', 'garbage');
    expect(await readImages()).toEqual({});
  });

  it('treats a non-array results value as empty', async () => {
    await local.set('results', { not: 'an array' });
    expect(await readResults()).toEqual([]);
  });

  it('migrates unversioned results', async () => {
    const { v: _v, ...old } = good;
    await local.set('results', [old]);
    expect(await readResults()).toEqual([good]);
  });

  it('notifies only for watched keys', async () => {
    const cb = vi.fn();
    const off = subscribe(cb);
    await local.set('profile', { playerId: 'x', createdAt: 1 });
    expect(cb).not.toHaveBeenCalled();
    await local.set('results', []);
    expect(cb).toHaveBeenCalledTimes(1);
    await local.set('images', {});
    expect(cb).toHaveBeenCalledTimes(2);
    off();
    await local.set('results', []);
    expect(cb).toHaveBeenCalledTimes(2);
  });
});
