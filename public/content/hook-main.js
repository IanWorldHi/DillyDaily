// DillyDaily share hook. Runs in the PAGE's world on game sites, so it must never break the page:
// every wrapper calls through to the original and returns its value, and our own work is in try/catch.
// It only forwards text that looks like a game share; content/relay.js passes it to the extension.
(() => {
  const GAME_WORDS = [
    'wordle', 'worldle', 'connections', 'strands', 'mini crossword', 'krillion', 'timeguessr',
    'geoguessr', 'framed', 'costcodle', 'bandle', 'globle', 'tradle',
  ];
  const MAX_TEXT = 5000;
  const DEBOUNCE_MS = 2000;
  let lastText = '';
  let lastAt = 0;

  const looksLikeShare = (text) => {
    if (typeof text !== 'string' || !text || text.length > MAX_TEXT) return false;
    const lower = text.toLowerCase();
    return GAME_WORDS.some((word) => lower.includes(word));
  };

  // Krillion shows "Better than X% of today's players" on the page, not in the share text.
  // Only read it there, so an unrelated "better than 50%" on another site isn't stored.
  const readPercentile = () => {
    if (!/(^|\.)krillion\.io$/.test(location.hostname)) return null;
    const match = /better than\s+(\d{1,3})%/i.exec(document.body ? document.body.innerText : '');
    const p = match ? Number(match[1]) : NaN;
    return p >= 0 && p <= 100 ? p : null;
  };

  const forward = (text) => {
    try {
      if (!looksLikeShare(text)) return;
      const now = Date.now();
      if (text === lastText && now - lastAt < DEBOUNCE_MS) return;
      lastText = text;
      lastAt = now;
      window.postMessage(
        { source: 'dilly-hook', type: 'share', text, percentile: readPercentile() },
        location.origin,
      );
    } catch {
      // never let our code surface in the page
    }
  };

  const wrap = (proto, name, before) => {
    const original = proto && proto[name];
    if (typeof original !== 'function') return;
    proto[name] = function (...args) {
      try {
        before.apply(this, args);
      } catch {
        // ignore
      }
      return original.apply(this, args);
    };
  };

  wrap(window.Clipboard && Clipboard.prototype, 'writeText', (text) => forward(text));

  wrap(window.Navigator && Navigator.prototype, 'share', (data) => {
    if (!data) return;
    forward([data.text, data.url].filter((part) => typeof part === 'string').join(' '));
  });

  const selectedText = () => {
    const el = document.activeElement;
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && typeof el.value === 'string') {
      return el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? el.value.length);
    }
    const selection = window.getSelection();
    return selection ? selection.toString() : '';
  };

  wrap(Document.prototype, 'execCommand', (command) => {
    if (typeof command === 'string' && command.toLowerCase() === 'copy') forward(selectedText());
  });

  // Copy events: the page's own handler may replace the copied text with setData('text/plain').
  // We can't read clipboardData after dispatch, so record setData calls made during the event and
  // fall back to the selection (what the browser copies when nobody calls setData).
  let inCopy = false;
  let copiedText = null;

  wrap(window.DataTransfer && DataTransfer.prototype, 'setData', (format, data) => {
    if (inCopy && (format === 'text/plain' || format === 'text')) copiedText = String(data);
  });

  document.addEventListener(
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
})();
