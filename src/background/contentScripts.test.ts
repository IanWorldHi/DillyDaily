import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeChrome, type FakeChrome } from '../test/fakeChrome';
import { originFor } from '../shared/hosts';
import { HOOK_ID, RELAY_ID, reconcileContentScripts } from './contentScripts';

let fake: FakeChrome;
beforeEach(() => {
  fake = installFakeChrome();
});

describe('reconcileContentScripts', () => {
  it('registers nothing until a game site is granted', async () => {
    expect(await reconcileContentScripts()).toEqual([]);
    expect(fake.scriptsById.size).toBe(0);
  });

  it('registers both scripts on granted sites, narrowing NYT to its game paths', async () => {
    await fake.grant([originFor('www.nytimes.com'), originFor('bandle.app')]);
    expect(await reconcileContentScripts()).toEqual(['bandle.app', 'www.nytimes.com']);
    const matches = [
      'https://bandle.app/*',
      'https://www.nytimes.com/games/*',
      'https://www.nytimes.com/crosswords/*',
    ];
    expect(fake.scriptsById.get(HOOK_ID)).toEqual({
      id: HOOK_ID,
      js: ['content/hook-main.js'],
      matches,
      world: 'MAIN',
      runAt: 'document_start',
      allFrames: false,
      persistAcrossSessions: true,
    });
    expect(fake.scriptsById.get(RELAY_ID)).toMatchObject({
      js: ['content/relay.js'],
      matches,
      world: 'ISOLATED',
    });
  });

  it('ignores granted origins that are not game sites', async () => {
    await fake.grant(['https://example.com/*', 'https://*/*']);
    expect(await reconcileContentScripts()).toEqual([]);
  });

  it('updates matches as access changes and unregisters when none is left', async () => {
    await fake.grant([originFor('bandle.app')]);
    await reconcileContentScripts();
    await fake.grant([originFor('framed.wtf')]);
    await reconcileContentScripts();
    expect(fake.scripting.updateContentScripts).toHaveBeenCalledTimes(1);
    expect(fake.scriptsById.get(RELAY_ID)?.matches).toEqual([
      'https://bandle.app/*',
      'https://framed.wtf/*',
    ]);

    await reconcileContentScripts();
    expect(fake.scripting.updateContentScripts).toHaveBeenCalledTimes(1); // nothing changed

    await fake.revoke([originFor('bandle.app'), originFor('framed.wtf')]);
    expect(await reconcileContentScripts()).toEqual([]);
    expect(fake.scriptsById.size).toBe(0);
  });

  it('is safe to call concurrently', async () => {
    await fake.grant([originFor('bandle.app')]);
    await Promise.all([reconcileContentScripts(), reconcileContentScripts()]);
    expect(fake.scripting.registerContentScripts).toHaveBeenCalledTimes(1);
  });

  it('logs instead of throwing when Chrome fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await fake.grant([originFor('bandle.app')]);
    fake.scripting.registerContentScripts.mockRejectedValueOnce(new Error('nope'));
    expect(await reconcileContentScripts()).toEqual([]);
    expect(error).toHaveBeenCalled();
  });
});
