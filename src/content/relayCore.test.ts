// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installRelay, showToast } from './relayCore';

const send = vi.fn();
const share = { source: 'dilly-hook', type: 'share', text: 'Wordle 1 971 2/6', percentile: null };
const post = (data: unknown, init: MessageEventInit = {}) =>
  window.dispatchEvent(
    new MessageEvent('message', { data, origin: location.origin, source: window, ...init }),
  );

beforeAll(() => installRelay(window, send));
afterEach(() => {
  send.mockReset();
  vi.useRealTimers();
});

describe('relay', () => {
  it('sends a ShareCaptured for a valid hook message, without a URL', async () => {
    send.mockResolvedValue({ ok: false, error: { code: 'unrecognized', message: '' } });
    post({ ...share, url: 'https://evil.example' });
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledWith({
      type: 'SHARE_CAPTURED',
      text: share.text,
      percentile: null,
    });
  });

  it('ignores messages from other windows or origins, and malformed ones', () => {
    post(share, { origin: 'https://evil.example' });
    post(share, { source: null });
    post({ ...share, source: 'someone' });
    post('Wordle 1 971 2/6');
    expect(send).not.toHaveBeenCalled();
  });

  it('shows a toast for a saved share and survives a dead extension', async () => {
    send.mockResolvedValueOnce({
      ok: true,
      data: { name: 'Wordle', display: '2/6', duplicate: false },
    });
    const count = document.documentElement.children.length;
    post(share);
    await vi.waitFor(() => expect(document.documentElement.children.length).toBe(count + 1));

    send.mockRejectedValueOnce(new Error('Extension context invalidated.'));
    expect(() => post({ ...share, text: 'Wordle 1 972 3/6' })).not.toThrow();
  });
});

describe('showToast', () => {
  it('renders text only, in a closed shadow root, politely, and removes itself', () => {
    vi.useFakeTimers();
    const attach = vi.spyOn(Element.prototype, 'attachShadow');
    const host = showToast(document, '<img src=x onerror=alert(1)> Dilly saved Wordle');
    expect(attach).toHaveBeenCalledWith({ mode: 'closed' });
    const root = attach.mock.results[0]!.value as ShadowRoot;
    const box = root.querySelector('div')!;
    expect(box.textContent).toBe('<img src=x onerror=alert(1)> Dilly saved Wordle');
    expect(root.querySelector('img')).toBeNull();
    expect(box.getAttribute('aria-live')).toBe('polite');
    expect(root.querySelector('style')!.textContent).toContain('prefers-reduced-motion');
    expect(host.isConnected).toBe(true);
    vi.advanceTimersByTime(2500);
    expect(host.isConnected).toBe(false);
  });
});
