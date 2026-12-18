import { describe, expect, it, vi } from 'vitest';
import { installFakeChrome } from '../test/fakeChrome';
import { originFor } from '../shared/hosts';

// Loads the worker entry against a fresh fake chrome, as Chrome does on each worker start.
async function boot() {
  const fake = installFakeChrome();
  vi.resetModules();
  await import('./index');
  return fake;
}

describe('service worker', () => {
  it('on first install: creates the profile and list, opens onboarding, schedules midnight', async () => {
    const fake = await boot();
    fake.runtime.onInstalled.dispatch({ reason: 'install' });
    await vi.waitFor(() => expect(fake.badge.text).toBe('7'));
    expect(fake.runtime.openOptionsPage).toHaveBeenCalledTimes(1);
    expect(fake.storage.local.data.get('profile')).toMatchObject({ playerId: expect.any(String) });
    expect(fake.storage.sync.data.get('settings')).toMatchObject({ onboarded: false });
    const alarm = fake.alarmsByName.get('dilly-midnight');
    expect(alarm?.scheduledTime).toBeGreaterThan(Date.now());
    expect(alarm?.periodInMinutes).toBeUndefined();
  });

  it('does not reopen onboarding on update', async () => {
    const fake = await boot();
    fake.runtime.onInstalled.dispatch({ reason: 'update', previousVersion: '1.0.0' });
    await vi.waitFor(() => expect(fake.alarmsByName.has('dilly-midnight')).toBe(true));
    expect(fake.runtime.openOptionsPage).not.toHaveBeenCalled();
  });

  it('registers content scripts when the user grants a site, and drops them on revoke', async () => {
    const fake = await boot();
    await fake.grant([originFor('bandle.app')]);
    await vi.waitFor(() => expect(fake.scriptsById.size).toBe(2));
    await fake.revoke([originFor('bandle.app')]);
    await vi.waitFor(() => expect(fake.scriptsById.size).toBe(0));
  });

  it('answers commands from extension pages and updates the badge on change', async () => {
    const fake = await boot();
    const reply = await chrome.runtime.sendMessage({ type: 'MARK_DONE', gameId: 'wordle' });
    expect(reply).toMatchObject({ ok: true, data: { duplicate: false } });
    await vi.waitFor(() => expect(fake.badge.text).toBe('6'));
  });

  it('does not answer other extensions', async () => {
    const fake = await boot();
    expect(
      await fake.deliver(
        { type: 'EXPORT_DATA' },
        { id: 'other', url: 'chrome-extension://other/x' },
      ),
    ).toBeUndefined();
  });

  it('reschedules and refreshes at midnight', async () => {
    const fake = await boot();
    fake.alarms.onAlarm.dispatch({
      name: 'dilly-midnight',
      scheduledTime: 0,
      persistAcrossSessions: false,
    });
    await vi.waitFor(() => expect(fake.badge.text).toBe('7'));
    expect(fake.alarms.create).toHaveBeenCalledWith('dilly-midnight', { when: expect.any(Number) });
  });
});
