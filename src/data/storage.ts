// The only module that touches chrome.storage. Everything else goes through `local`, `sync`
// and `onChange`, so the popup also runs under `vite dev` (localStorage) and in tests (memory).

export type Area = 'local' | 'sync';

/** `area` is a string because chrome.storage also reports its 'session' and 'managed' areas. */
export type ChangeListener = (area: string, key: string, newValue: unknown) => void;

export interface StorageBackend {
  get(area: Area, key: string): Promise<unknown>;
  set(area: Area, key: string, value: unknown): Promise<void>;
  /** Removes every key in the area (DELETE_ALL_DATA). */
  clear(area: Area): Promise<void>;
  /** Returns an unsubscribe function. */
  onChange(cb: ChangeListener): () => void;
}

export interface AreaStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  clear(): Promise<void>;
}

const hasChromeStorage = () => typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);

function chromeBackend(): StorageBackend {
  return {
    async get(area, key) {
      const data = await chrome.storage[area].get(key);
      return data[key];
    },
    set: (area, key, value) => chrome.storage[area].set({ [key]: value }),
    clear: (area) => chrome.storage[area].clear(),
    onChange(cb) {
      const listener = (
        changes: Record<string, chrome.storage.StorageChange>,
        area: chrome.storage.AreaName,
      ) => {
        for (const [key, change] of Object.entries(changes)) cb(area, key, change.newValue);
      };
      chrome.storage.onChanged.addListener(listener);
      return () => chrome.storage.onChanged.removeListener(listener);
    },
  };
}

// Same-tab writes don't fire the 'storage' event, hence the in-process listener list.
function localStorageBackend(): StorageBackend {
  const PREFIX = 'dilly:';
  const listeners = new Set<ChangeListener>();
  const read = (raw: string | null): unknown => (raw == null ? undefined : JSON.parse(raw));

  window.addEventListener('storage', (event) => {
    if (!event.key?.startsWith(PREFIX)) return;
    // split() always returns at least one element, so the default never applies.
    const [area = '', ...rest] = event.key.slice(PREFIX.length).split(':');
    listeners.forEach((cb) => cb(area, rest.join(':'), read(event.newValue)));
  });

  return {
    get: async (area, key) => read(window.localStorage.getItem(`${PREFIX}${area}:${key}`)),
    async set(area, key, value) {
      window.localStorage.setItem(`${PREFIX}${area}:${key}`, JSON.stringify(value));
      listeners.forEach((cb) => cb(area, key, value));
    },
    async clear(area) {
      const prefix = `${PREFIX}${area}:`;
      const keys = Object.keys(window.localStorage).filter((k) => k.startsWith(prefix));
      for (const k of keys) {
        window.localStorage.removeItem(k);
        listeners.forEach((cb) => cb(area, k.slice(prefix.length), undefined));
      }
    },
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

// For tests. Values are cloned so callers can't mutate stored state by reference.
export function createMemoryBackend(): StorageBackend {
  const data: Record<Area, Map<string, unknown>> = { local: new Map(), sync: new Map() };
  const listeners = new Set<ChangeListener>();
  return {
    get: async (area, key) => structuredClone(data[area].get(key)),
    async set(area, key, value) {
      data[area].set(key, structuredClone(value));
      listeners.forEach((cb) => cb(area, key, value));
    },
    async clear(area) {
      const keys = [...data[area].keys()];
      data[area].clear();
      for (const key of keys) listeners.forEach((cb) => cb(area, key, undefined));
    },
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

function defaultBackend(): StorageBackend {
  if (hasChromeStorage()) return chromeBackend();
  if (typeof window !== 'undefined' && window.localStorage) return localStorageBackend();
  return createMemoryBackend();
}

let backend: StorageBackend | null = null;
const current = () => (backend ??= defaultBackend());

export function __setBackend(next: StorageBackend | null): void {
  backend = next;
}

const areaApi = (area: Area): AreaStore => ({
  get: (key) => current().get(area, key),
  set: (key, value) => current().set(area, key, value),
  clear: () => current().clear(area),
});

export const local = areaApi('local');
export const sync = areaApi('sync');

export function onChange(cb: ChangeListener): () => void {
  return current().onChange(cb);
}
