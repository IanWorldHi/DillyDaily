// Module service worker: receives share text from content/relay.js and keeps the badge current.

import { ingestShare } from '../data/ingest.js';
import { allGames, getProfile, getResults, getSettings } from '../data/repo.js';
import { onChange } from '../data/storage.js';
import { getCatalogGame } from '../lib/catalog.js';
import { localDayKey, msUntilNextLocalMidnight } from '../lib/dates.js';

const MAX_TEXT = 5000;
const MIDNIGHT_ALARM = 'dilly-midnight';
const FLASH_MS = 2000;

let flashUntil = 0;

async function updateBadge() {
  const [settings, results] = await Promise.all([getSettings(), getResults()]);
  const today = localDayKey();
  const known = new Set(allGames(settings).map((g) => g.id));
  const doneToday = new Set(results.filter((r) => r.dayKey === today).map((r) => r.gameId));
  const left = settings.dailies.filter((id) => known.has(id) && !doneToday.has(id)).length;
  if (Date.now() < flashUntil) return;
  await chrome.action.setBadgeText({ text: left ? String(left) : '' });
}

function flashCaptured() {
  flashUntil = Date.now() + FLASH_MS;
  chrome.action.setBadgeText({ text: '✓' });
  setTimeout(updateBadge, FLASH_MS + 50);
}

// `when` rather than periodInMinutes: a DST day is 23 or 25 hours long.
function scheduleMidnight() {
  chrome.alarms.create(MIDNIGHT_ALARM, { when: Date.now() + msUntilNextLocalMidnight() + 1000 });
}

function init() {
  chrome.action.setBadgeBackgroundColor({ color: '#2d6a2d' });
  scheduleMidnight();
  updateBadge();
}

chrome.runtime.onInstalled.addListener(() => {
  getProfile(); // create the player id here so popup and worker never race to make two
  init();
});
chrome.runtime.onStartup.addListener(init);

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== MIDNIGHT_ALARM) return;
  scheduleMidnight();
  updateBadge();
});

onChange((area, key) => {
  if (key === 'results' || key === 'settings') updateBadge();
});

function isShareMessage(msg, sender) {
  return (
    sender.id === chrome.runtime.id &&
    msg?.type === 'DILLY_SHARE' &&
    typeof msg.text === 'string' &&
    msg.text.length > 0 &&
    msg.text.length <= MAX_TEXT
  );
}

async function handleShare(msg, sender) {
  const url = sender.tab?.url ?? (typeof msg.url === 'string' ? msg.url : undefined);
  const res = await ingestShare(msg.text, { source: 'auto', url, percentile: msg.percentile });
  if (!res.ok) return { ok: false, reason: res.reason };
  if (!res.duplicate) flashCaptured();
  return {
    ok: true,
    gameId: res.result.gameId,
    name: getCatalogGame(res.result.gameId)?.name ?? res.result.gameId,
    display: res.result.display,
    duplicate: res.duplicate,
  };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!isShareMessage(msg, sender)) return false;
  handleShare(msg, sender)
    .catch((err) => {
      console.error('DillyDaily: share ingest failed', err);
      return { ok: false, reason: 'error' };
    })
    .then(sendResponse);
  return true;
});
