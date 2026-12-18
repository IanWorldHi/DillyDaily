// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { installHook, wrapMethod } from './hook';

describe('wrapMethod', () => {
  class Target {
    calls: unknown[][] = [];
    run(...args: unknown[]) {
      this.calls.push(args);
      return Promise.resolve(args.length);
    }
    fail(): never {
      throw new Error('page error');
    }
  }

  it('keeps this, arguments and the return value (a promise here)', async () => {
    const before = vi.fn();
    wrapMethod(Target.prototype, 'run', before);
    const t = new Target();
    const out = t.run('a', 2);
    expect(out).toBeInstanceOf(Promise);
    expect(await out).toBe(2);
    expect(t.calls).toEqual([['a', 2]]);
    expect(before).toHaveBeenCalledWith('a', 2);
    expect(before.mock.contexts[0]).toBe(t);
  });

  it('swallows its own errors but not the original method’s', () => {
    class T2 {
      ok() {
        return 'fine';
      }
    }
    wrapMethod(T2.prototype, 'ok', () => {
      throw new Error('ours');
    });
    expect(new T2().ok()).toBe('fine');
    wrapMethod(Target.prototype, 'fail', () => undefined);
    expect(() => new Target().fail()).toThrow('page error');
  });

  it('does nothing when the method is missing', () => {
    const proto = { notAFunction: 1 };
    wrapMethod(proto, 'notAFunction', vi.fn());
    wrapMethod(undefined, 'x', vi.fn());
    expect(proto.notAFunction).toBe(1);
  });
});

describe('installHook', () => {
  // jsdom has no Clipboard or DataTransfer; stand-ins let the real wrappers run.
  class FakeClipboard {
    writeText(text: string) {
      return Promise.resolve(text.length);
    }
  }
  class FakeDataTransfer {
    setData(_format: string, _data: string) {}
  }
  const post = vi.fn();

  beforeAll(() => {
    Object.assign(window, { Clipboard: FakeClipboard, DataTransfer: FakeDataTransfer });
    window.postMessage = post as typeof window.postMessage; // captured by installHook
    installHook(window);
  });
  beforeEach(() => post.mockClear());

  const posted = () => post.mock.calls.map(([msg, origin]) => ({ msg, origin }));

  it('forwards a share written to the clipboard, once per 2s, and returns the original result', async () => {
    const clipboard = new FakeClipboard();
    expect(await clipboard.writeText('Wordle 1 971 2/6')).toBe(16);
    await clipboard.writeText('Wordle 1 971 2/6');
    expect(posted()).toEqual([
      {
        msg: { source: 'dilly-hook', type: 'share', text: 'Wordle 1 971 2/6', percentile: null },
        origin: location.origin,
      },
    ]);
  });

  it('ignores ordinary copies', async () => {
    await new FakeClipboard().writeText('my shopping list');
    expect(post).not.toHaveBeenCalled();
  });

  it('forwards the text a page sets during a copy event', async () => {
    const pageHandler = (e: Event) => {
      new FakeDataTransfer().setData('text/plain', 'Bandle #1210 5/6');
      e.preventDefault();
    };
    document.addEventListener('copy', pageHandler);
    document.dispatchEvent(new Event('copy'));
    document.removeEventListener('copy', pageHandler);
    await vi.waitFor(() => expect(posted()[0]?.msg).toMatchObject({ text: 'Bandle #1210 5/6' }));
  });

  it('falls back to the selected text of a focused textarea on copy', async () => {
    const area = document.createElement('textarea');
    area.value = 'junk Connections\nPuzzle #1 junk';
    document.body.append(area);
    area.focus();
    area.setSelectionRange(5, 26);
    document.dispatchEvent(new Event('copy'));
    await vi.waitFor(() =>
      expect(posted()[0]?.msg).toMatchObject({ text: 'Connections\nPuzzle #1' }),
    );
    area.remove();
  });

  it('setData outside a copy event is ignored', () => {
    new FakeDataTransfer().setData('text/plain', 'Tradle #1 2/6');
    expect(post).not.toHaveBeenCalled();
  });
});
