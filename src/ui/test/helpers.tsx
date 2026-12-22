// Shared setup for UI tests: seed storage through the memory backend and render with providers.
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import type { Command } from '../../shared/messages';
import type { ArcadeStats, Result, Settings } from '../../shared/types';
import { defaultSettings } from '../../data/read';
// eslint-disable-next-line no-restricted-imports -- tests seed storage directly; the app never does
import { __setBackend, createMemoryBackend } from '../../data/storage';
import { localDayKey } from '../../lib/dates';
import { ToastProvider } from '../components/Toast';
import { __resetSnapshotStore } from '../hooks/useSnapshot';

export async function seed({
  settings = {},
  results = [],
  arcade,
  images,
}: {
  settings?: Partial<Settings>;
  results?: Result[];
  arcade?: ArcadeStats;
  images?: Record<string, string>;
} = {}): Promise<void> {
  const backend = createMemoryBackend();
  __setBackend(backend);
  __resetSnapshotStore();
  await backend.set('sync', 'settings', { ...defaultSettings(), onboarded: true, ...settings });
  await backend.set('local', 'results', results);
  if (arcade) await backend.set('local', 'arcade', arcade);
  if (images) await backend.set('local', 'images', images);
}

let n = 0;
export function makeResult(partial: Partial<Result> & { gameId: string }): Result {
  n += 1;
  return {
    id: `r${n}`,
    playerId: 'p1',
    puzzleId: String(1000 + n),
    dayKey: localDayKey(),
    score: 3,
    failed: false,
    display: '3/6',
    raw: null,
    source: 'auto',
    percentile: null,
    createdAt: n,
    v: 1,
    ...partial,
  };
}

export const renderWithToasts = (ui: ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);

/** A fake `send` that answers every command with `data` (or a per-type override). */
export function fakeReplies(overrides: Partial<Record<Command['type'], unknown>> = {}) {
  return async (cmd: Command) => {
    if (cmd.type in overrides) return overrides[cmd.type];
    return { ok: true, data: {} };
  };
}
