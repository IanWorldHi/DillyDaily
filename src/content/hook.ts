// Share hook. Runs in the PAGE's world on granted game sites, so it must never break the page:
// every wrapper calls the original with the same `this` and arguments and returns its result
// (promises included), and our own work is in try/catch. It only forwards text that looks like
// a game share; relay.ts passes it on to the extension.

import { HOOK_SOURCE, createRepeatFilter, looksLikeShare, readPercentile } from './share';

const DEBOUNCE_MS = 2000;

type AnyFn = (...args: unknown[]) => unknown;

/** Runs `before` (errors swallowed), then the original. No-op if `proto[name]` isn't a function. */
export function wrapMethod(proto: object | undefined, name: string, before: AnyFn): void {
  if (!proto) return;
  const target = proto as Record<string, unknown>;
  const original = target[name];
  if (typeof original !== 'function') return;
  target[name] = function (this: unknown, ...args: unknown[]) {
    try {
      before.apply(this, args);
    } catch {
      // never let our code surface in the page
    }
    return (original as AnyFn).apply(this, args);
  };
}

export function installHook(win: Window & typeof globalThis = window): void {
  const doc = win.document;
  // Captured now, at document_start, before page scripts can replace them.
  const post = win.postMessage.bind(win);
  const origin = win.location.origin;
  const isRepeat = createRepeatFilter(DEBOUNCE_MS);

  const forward = (text: unknown) => {
    try {
      if (!looksLikeShare(text) || isRepeat(text, Date.now())) return;
      const percentile = readPercentile(win.location.hostname, () => doc.body?.innerText ?? '');
      post({ source: HOOK_SOURCE, type: 'share', text, percentile }, origin);
    } catch {
      // never let our code surface in the page
    }
  };

  wrapMethod(win.Clipboard?.prototype, 'writeText', (text) => forward(text));

  wrapMethod(win.Navigator?.prototype, 'share', (data) => {
    if (!data || typeof data !== 'object') return;
    const { text, url } = data as ShareData;
    forward([text, url].filter((part) => typeof part === 'string').join(' '));
  });

  const selectedText = (): string => {
    const el = doc.activeElement;
    if (el instanceof win.HTMLTextAreaElement || el instanceof win.HTMLInputElement) {
      return el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? el.value.length);
    }
    return win.getSelection()?.toString() ?? '';
  };

  wrapMethod(win.Document?.prototype, 'execCommand', (command) => {
    if (typeof command === 'string' && command.toLowerCase() === 'copy') forward(selectedText());
  });

  // Copy events: the page's own handler may replace the copied text with setData('text/plain').
  // clipboardData can't be read after dispatch, so record setData calls made during the event and
  // fall back to the selection (what the browser copies when nobody calls setData).
  let inCopy = false;
  let copiedText: string | null = null;

  wrapMethod(win.DataTransfer?.prototype, 'setData', (format, data) => {
    if (inCopy && (format === 'text/plain' || format === 'text')) copiedText = String(data);
  });

  doc.addEventListener(
    'copy',
    () => {
      inCopy = true;
      copiedText = null;
      let selection = '';
      try {
        selection = selectedText();
      } catch {
        // some input types have no selection API
      }
      setTimeout(() => {
        inCopy = false;
        forward(copiedText ?? selection);
      }, 0);
    },
    true,
  );
}
