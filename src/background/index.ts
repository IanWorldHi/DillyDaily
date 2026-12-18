// Module service worker: the single writer of extension storage. Registers listeners only; the
// logic lives in router.ts (messages), commands.ts, contentScripts.ts and badge.ts.

import { getProfile, getSettings } from '../data/repo';
import { onChange } from '../data/storage';
import { msUntilNextLocalMidnight } from '../lib/dates';
import { setBadgeColor, updateBadge } from './badge';
import { reconcileContentScripts } from './contentScripts';
import { enqueueWrite } from './queue';
import { route } from './router';

const MIDNIGHT_ALARM = 'dilly-midnight';

// `when` rather than periodInMinutes: a DST day is 23 or 25 hours long.
function scheduleMidnight(): void {
  void chrome.alarms.create(MIDNIGHT_ALARM, {
    when: Date.now() + msUntilNextLocalMidnight() + 1000,
  });
}

async function init(): Promise<void> {
  setBadgeColor();
  scheduleMidnight();
  await reconcileContentScripts();
  await updateBadge();
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  // Create the player id and default list here, once, so nothing else races to make them.
  void enqueueWrite(async () => {
    await getProfile();
    await getSettings();
  })
    .catch((err: unknown) => console.error('DillyDaily: install setup failed', err))
    .then(init);
  if (reason === 'install') void chrome.runtime.openOptionsPage();
});

chrome.runtime.onStartup.addListener(() => void init());

// The user can grant or revoke site access from Chrome's own UI at any time.
chrome.permissions.onAdded.addListener(() => void reconcileContentScripts());
chrome.permissions.onRemoved.addListener(() => void reconcileContentScripts());

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== MIDNIGHT_ALARM) return;
  scheduleMidnight();
  void updateBadge();
});

onChange((_area, key) => {
  if (key === 'results' || key === 'settings') void updateBadge();
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const reply = route(msg, sender);
  if (!reply) return false;
  void reply.then(sendResponse);
  return true; // keep the channel open for the async reply
});
