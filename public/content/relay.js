// DillyDaily relay (isolated world). Passes share text from content/hook-main.js to the extension.
// Page messages are untrusted: only the shape is checked here; the background parses and verifies
// the text belongs to this site's game.
(() => {
  const MAX_TEXT = 5000;

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (event.source !== window || event.origin !== location.origin) return;
    if (!data || data.source !== 'dilly-hook' || data.type !== 'share') return;
    if (typeof data.text !== 'string' || !data.text || data.text.length > MAX_TEXT) return;
    const percentile = typeof data.percentile === 'number' ? data.percentile : null;
    send({ type: 'DILLY_SHARE', text: data.text, url: location.href, percentile });
  });

  async function send(message) {
    try {
      const res = await chrome.runtime.sendMessage(message);
      if (res && res.ok) {
        toast(res.duplicate ? `Dilly already has ${res.name} ${res.display}` : `Dilly saved ${res.name} ${res.display}`);
      }
    } catch {
      // extension reloaded or worker unavailable: the popup paste box still works
    }
  }

  function toast(text) {
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'closed' });
    const box = document.createElement('div');
    box.textContent = text;
    const style = document.createElement('style');
    style.textContent = `div {
      position: fixed; right: 16px; bottom: 16px; z-index: 2147483647;
      padding: 8px 12px; border: 2px solid #1b1b1b; border-radius: 6px;
      background: #2d6a2d; color: #fff; box-shadow: 3px 3px 0 #1b1b1b;
      font: 600 13px/1.2 system-ui, sans-serif; pointer-events: none;
    }`;
    root.append(style, box);
    document.documentElement.append(host);
    setTimeout(() => host.remove(), 2500);
  }
})();
