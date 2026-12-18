// React view of stored data. A module-level cache feeds useSyncExternalStore, so every component
// sees the same snapshot and it is read once per storage change, not once per component.

import { useSyncExternalStore } from 'react';
import { readSnapshot, subscribe as subscribeStorage, type Snapshot } from '../../data/read';

export type SnapshotState =
  | { status: 'loading'; snapshot: null }
  | { status: 'ready'; snapshot: Snapshot }
  | { status: 'error'; snapshot: null };

const LOADING: SnapshotState = { status: 'loading', snapshot: null };

let state: SnapshotState = LOADING;
let readSeq = 0;
let stopWatching: (() => void) | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((cb) => cb());

async function refresh(): Promise<void> {
  const seq = ++readSeq;
  try {
    const snapshot = await readSnapshot();
    if (seq !== readSeq) return; // a newer read started; let it win
    state = { status: 'ready', snapshot };
  } catch {
    if (seq !== readSeq) return;
    // Keep showing the last good data if there is some.
    if (state.status !== 'ready') state = { status: 'error', snapshot: null };
  }
  emit();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  if (!stopWatching) {
    stopWatching = subscribeStorage(() => void refresh());
    void refresh();
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && stopWatching) {
      stopWatching();
      stopWatching = null;
    }
  };
}

const getSnapshot = () => state;

export function useSnapshot(): SnapshotState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Tests: forget the cached snapshot so the next render reads storage again. */
export function __resetSnapshotStore(): void {
  stopWatching?.();
  stopWatching = null;
  listeners.clear();
  readSeq += 1;
  state = LOADING;
}
