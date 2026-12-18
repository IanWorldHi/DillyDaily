// An in-memory `chrome` for unit tests: storage (with onChanged and the sync per-item quota),
// runtime messaging, permissions, scripting, action badge and alarms. Only the API surface
// DillyDaily uses, with Chrome's behaviour where it matters (errors on duplicate script ids,
// quota errors, async storage so read-modify-write races are real).
//
//   const fake = installFakeChrome();          // in beforeEach
//   await fake.grant(['https://krillion.io/*']); // like the user accepting the permission prompt
//   await chrome.runtime.sendMessage(cmd)        // delivered to onMessage listeners as an extension page

import { vi } from 'vitest';
import { __setBackend } from '../data/storage';

type Listener<A extends unknown[]> = (...args: A) => unknown;

export interface FakeEvent<A extends unknown[]> {
  addListener(cb: Listener<A>): void;
  removeListener(cb: Listener<A>): void;
  hasListener(cb: Listener<A>): boolean;
  /** Test helper: calls every listener and returns their return values. */
  dispatch(...args: A): unknown[];
}

function createEvent<A extends unknown[]>(): FakeEvent<A> {
  const listeners = new Set<Listener<A>>();
  return {
    addListener: (cb) => void listeners.add(cb),
    removeListener: (cb) => void listeners.delete(cb),
    hasListener: (cb) => listeners.has(cb),
    dispatch: (...args) => [...listeners].map((cb) => cb(...args)),
  };
}

// A microtask, not a timer, so tests using fake timers don't hang.
const tick = () => Promise.resolve();

type Change = { oldValue?: unknown; newValue?: unknown };
type ChangedArgs = [Record<string, Change>, string];

function createArea(
  name: 'local' | 'sync',
  onChanged: FakeEvent<ChangedArgs>,
  itemQuota: number | null,
) {
  const data = new Map<string, unknown>();
  const notify = (changes: Record<string, Change>) => {
    if (Object.keys(changes).length) onChanged.dispatch(changes, name);
  };
  return {
    data,
    get: vi.fn(async (keys?: string | string[] | null) => {
      await tick();
      const wanted = keys == null ? [...data.keys()] : Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const k of wanted) if (data.has(k)) out[k] = structuredClone(data.get(k));
      return out;
    }),
    set: vi.fn(async (items: Record<string, unknown>) => {
      await tick();
      for (const [k, v] of Object.entries(items)) {
        if (itemQuota !== null && k.length + JSON.stringify(v).length > itemQuota) {
          throw new Error('QUOTA_BYTES_PER_ITEM quota exceeded');
        }
      }
      const changes: Record<string, Change> = {};
      for (const [k, v] of Object.entries(items)) {
        changes[k] = { oldValue: data.get(k), newValue: structuredClone(v) };
        data.set(k, structuredClone(v));
      }
      notify(changes);
    }),
    remove: vi.fn(async (keys: string | string[]) => {
      await tick();
      const changes: Record<string, Change> = {};
      for (const k of Array.isArray(keys) ? keys : [keys]) {
        if (data.has(k)) changes[k] = { oldValue: data.get(k) };
        data.delete(k);
      }
      notify(changes);
    }),
    clear: vi.fn(async () => {
      await tick();
      const changes: Record<string, Change> = {};
      for (const [k, v] of data) changes[k] = { oldValue: v };
      data.clear();
      notify(changes);
    }),
  };
}

type Script = chrome.scripting.RegisteredContentScript;
type Sender = chrome.runtime.MessageSender;
type MessageListener = (
  msg: unknown,
  sender: Sender,
  sendResponse: (r: unknown) => void,
) => unknown;

export interface FakeChromeOptions {
  id?: string;
  /** Origins granted before the test starts. */
  origins?: string[];
}

export function createFakeChrome({ id = 'fakeextensionid', origins = [] }: FakeChromeOptions = {}) {
  const onChanged = createEvent<ChangedArgs>();
  const granted = new Set(origins);
  const scripts = new Map<string, Script>();
  const alarms = new Map<string, chrome.alarms.Alarm>();
  const badge = { text: '', color: '' as unknown };
  const base = `chrome-extension://${id}/`;

  const onMessage = createEvent<Parameters<MessageListener>>();
  const permissionsAdded = createEvent<[chrome.permissions.Permissions]>();
  const permissionsRemoved = createEvent<[chrome.permissions.Permissions]>();

  /** Delivers like Chrome: the first listener that responds (sync or after returning true) wins. */
  function deliver(msg: unknown, sender: Sender): Promise<unknown> {
    return new Promise((resolve) => {
      const results = onMessage.dispatch(structuredClone(msg), sender, (r) => resolve(r));
      if (!results.some((r) => r === true)) resolve(undefined);
    });
  }

  const missing = (ids: string[]) => ids.filter((i) => !scripts.has(i));

  const fake = {
    storage: {
      local: createArea('local', onChanged, null),
      sync: createArea('sync', onChanged, 8192),
      onChanged,
    },
    runtime: {
      id,
      lastError: undefined,
      getURL: (path: string) => base + path.replace(/^\//, ''),
      getManifest: () => ({ manifest_version: 3, name: 'DillyDaily', version: '0.0.0' }),
      openOptionsPage: vi.fn(async () => undefined),
      /** Sends as an extension page (the popup). Use `deliver` to send as anyone else. */
      sendMessage: vi.fn((msg: unknown) =>
        deliver(msg, { id, url: `${base}index.html`, origin: base.slice(0, -1) }),
      ),
      onMessage,
      onInstalled: createEvent<[{ reason: string; previousVersion?: string }]>(),
      onStartup: createEvent<[]>(),
    },
    permissions: {
      getAll: vi.fn(async () => ({
        origins: [...granted],
        permissions: ['storage', 'alarms', 'scripting'],
      })),
      contains: vi.fn(async (p: chrome.permissions.Permissions) =>
        (p.origins ?? []).every((o) => granted.has(o)),
      ),
      request: vi.fn(async (p: chrome.permissions.Permissions) => {
        await fake.grant(p.origins ?? []);
        return true;
      }),
      remove: vi.fn(async (p: chrome.permissions.Permissions) => {
        const removed = (p.origins ?? []).filter((o) => granted.delete(o));
        if (removed.length) permissionsRemoved.dispatch({ origins: removed });
        return true;
      }),
      onAdded: permissionsAdded,
      onRemoved: permissionsRemoved,
    },
    scripting: {
      registerContentScripts: vi.fn(async (list: Script[]) => {
        const dupe = list.find((s) => scripts.has(s.id));
        if (dupe) throw new Error(`Duplicate script ID '${dupe.id}'`);
        for (const s of list) scripts.set(s.id, structuredClone(s));
      }),
      updateContentScripts: vi.fn(async (list: Script[]) => {
        const gone = missing(list.map((s) => s.id));
        if (gone.length) throw new Error(`Nonexistent script ID '${gone[0]}'`);
        for (const s of list) scripts.set(s.id, { ...scripts.get(s.id), ...structuredClone(s) });
      }),
      unregisterContentScripts: vi.fn(async (filter?: { ids?: string[] }) => {
        const ids = filter?.ids ?? [...scripts.keys()];
        const gone = missing(ids);
        if (gone.length) throw new Error(`Nonexistent script ID '${gone[0]}'`);
        for (const i of ids) scripts.delete(i);
      }),
      getRegisteredContentScripts: vi.fn(async (filter?: { ids?: string[] }) =>
        [...scripts.values()]
          .filter((s) => !filter?.ids || filter.ids.includes(s.id))
          .map((s) => structuredClone(s)),
      ),
    },
    action: {
      setBadgeText: vi.fn(async ({ text }: { text: string }) => void (badge.text = text)),
      getBadgeText: vi.fn(async () => badge.text),
      setBadgeBackgroundColor: vi.fn(
        async ({ color }: { color: unknown }) => void (badge.color = color),
      ),
    },
    alarms: {
      create: vi.fn(async (name: string, info: { when?: number; periodInMinutes?: number }) => {
        alarms.set(name, {
          name,
          scheduledTime: info.when ?? Date.now(),
          periodInMinutes: info.periodInMinutes,
          persistAcrossSessions: false,
        });
      }),
      get: vi.fn(async (name: string) => alarms.get(name)),
      clear: vi.fn(async (name: string) => alarms.delete(name)),
      onAlarm: createEvent<[chrome.alarms.Alarm]>(),
    },

    // ---- test helpers ----
    badge,
    alarmsByName: alarms,
    scriptsById: scripts,
    granted,
    /** Grants origins as if the user accepted the prompt, firing permissions.onAdded. */
    async grant(list: string[]) {
      const added = list.filter((o) => !granted.has(o));
      added.forEach((o) => granted.add(o));
      if (added.length) await Promise.all(permissionsAdded.dispatch({ origins: added }));
    },
    /** Revokes origins as if the user removed site access in Chrome, firing onRemoved. */
    async revoke(list: string[]) {
      const removed = list.filter((o) => granted.delete(o));
      if (removed.length) await Promise.all(permissionsRemoved.dispatch({ origins: removed }));
    },
    /** Sends a message with any sender, e.g. a content script on a game page. */
    deliver,
    /** Sender for a content script in a tab's top frame at `url`. */
    contentSender(url: string, over: Partial<Sender> = {}): Sender {
      return {
        id,
        url,
        origin: new URL(url).origin,
        frameId: 0,
        tab: { id: 7, index: 0, url } as chrome.tabs.Tab,
        ...over,
      };
    },
    pageSender(path = 'index.html'): Sender {
      return { id, url: base + path, origin: base.slice(0, -1) };
    },
  };
  return fake;
}

export type FakeChrome = ReturnType<typeof createFakeChrome>;

/** Installs a fresh fake as `globalThis.chrome` and points data/storage at it. */
export function installFakeChrome(options?: FakeChromeOptions): FakeChrome {
  const fake = createFakeChrome(options);
  (globalThis as { chrome?: unknown }).chrome = fake;
  __setBackend(null);
  return fake;
}

export function uninstallFakeChrome(): void {
  delete (globalThis as { chrome?: unknown }).chrome;
  __setBackend(null);
}
