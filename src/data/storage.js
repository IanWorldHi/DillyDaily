// The only module that touches chrome.storage. Everything else goes through `local`, `sync`
// and `onChange`, so the popup also runs under `vite dev` (localStorage) and in tests (memory).

const hasChromeStorage = () => typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);

function chromeBackend() {
  return {
    async get(area, key) {
      const data = await chrome.storage[area].get(key);
      return data[key];
    },
    set: (area, key, value) => chrome.storage[area].set({ [key]: value }),
    onChange(cb) {
      const listener = (changes, area) => {
        for (const [key, change] of Object.entries(changes)) cb(area, key, change.newValue);
      };
      chrome.storage.onChanged.addListener(listener);
      return () => chrome.storage.onChanged.removeListener(listener);
    },
  };
}

// Same-tab writes don't fire the 'storage' event, hence the in-process listener list.
function localStorageBackend() {
  const PREFIX = 'dilly:';
  const listeners = new Set();
  const read = (raw) => (raw == null ? undefined : JSON.parse(raw));

  window.addEventListener('storage', (event) => {
    if (!event.key?.startsWith(PREFIX)) return;
    const [area, ...rest] = event.key.slice(PREFIX.length).split(':');
    listeners.forEach((cb) => cb(area, rest.join(':'), read(event.newValue)));
  });

  return {
    get: async (area, key) => read(window.localStorage.getItem(`${PREFIX}${area}:${key}`)),
    async set(area, key, value) {
      window.localStorage.setItem(`${PREFIX}${area}:${key}`, JSON.stringify(value));
      listeners.forEach((cb) => cb(area, key, value));
    },
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

// For tests. Values are cloned so callers can't mutate stored state by reference.
export function createMemoryBackend() {
  const data = { local: new Map(), sync: new Map() };
  const listeners = new Set();
  return {
    get: async (area, key) => structuredClone(data[area].get(key)),
    async set(area, key, value) {
      data[area].set(key, structuredClone(value));
      listeners.forEach((cb) => cb(area, key, value));
    },
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

function defaultBackend() {
  if (hasChromeStorage()) return chromeBackend();
  if (typeof window !== 'undefined' && window.localStorage) return localStorageBackend();
  return createMemoryBackend();
}

let backend = null;
const current = () => (backend ??= defaultBackend());

export function __setBackend(next) {
  backend = next;
}

const areaApi = (area) => ({
  get: (key) => current().get(area, key),
  set: (key, value) => current().set(area, key, value),
});

export const local = areaApi('local');
export const sync = areaApi('sync');

export function onChange(cb) {
  return current().onChange(cb);
}
