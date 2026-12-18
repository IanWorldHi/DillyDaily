// Relay (isolated world): passes share text from the page hook to the background, and shows a
// small toast with the result. Window messages are untrusted; the background parses the text
// and checks it belongs to this site's game.

import type { ShareCaptured, ShareReply } from '../shared/messages';
import { readHookMessage } from './share';

const TOAST_MS = 2500;

type Send = (msg: ShareCaptured) => Promise<unknown>;

export function installRelay(
  win: Window = window,
  send: Send = (msg) => chrome.runtime.sendMessage(msg),
): void {
  win.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== win || event.origin !== win.location.origin) return;
    const share = readHookMessage(event.data);
    if (!share) return;
    void forward(win.document, send, { type: 'SHARE_CAPTURED', ...share });
  });
}

async function forward(doc: Document, send: Send, msg: ShareCaptured): Promise<void> {
  try {
    const reply = (await send(msg)) as ShareReply | undefined;
    if (!reply?.ok) return;
    const { name, display, duplicate } = reply.data;
    showToast(
      doc,
      duplicate ? `Dilly already has ${name} ${display}` : `Dilly saved ${name} ${display}`,
    );
  } catch {
    // extension reloaded or worker unavailable: the popup paste box still works
  }
}

/** A toast in a closed shadow root (page CSS/JS can't reach it), text only, auto-removed. */
export function showToast(doc: Document, text: string): HTMLElement {
  const host = doc.createElement('div');
  const root = host.attachShadow({ mode: 'closed' });
  const box = doc.createElement('div');
  box.setAttribute('role', 'status');
  box.setAttribute('aria-live', 'polite');
  box.textContent = text;
  const style = doc.createElement('style');
  style.textContent = `div {
    position: fixed; right: 16px; bottom: 16px; z-index: 2147483647;
    padding: 8px 12px; border: 2px solid #1b1b1b; border-radius: 6px;
    background: #2d6a2d; color: #fff; box-shadow: 3px 3px 0 #1b1b1b;
    font: 600 13px/1.2 system-ui, sans-serif; pointer-events: none;
    animation: dilly-in 160ms ease-out;
  }
  @keyframes dilly-in { from { opacity: 0; transform: translateY(8px); } }
  @media (prefers-reduced-motion: reduce) { div { animation: none; } }`;
  root.append(style, box);
  doc.documentElement.append(host);
  setTimeout(() => host.remove(), TOAST_MS);
  return host;
}
