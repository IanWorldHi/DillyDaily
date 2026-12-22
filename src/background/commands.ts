// One handler per Command from an extension page. Callers run handleCommand inside the write
// queue (see ./index.ts), so handlers must not enqueue writes themselves.

import type {
  Command,
  CommandError,
  CommandReply,
  CommandType,
  ErrorCode,
  Reply,
} from '../shared/messages';
import { LIMITS } from '../shared/messages';
import { hostsNeeded, originFor } from '../shared/hosts';
import { toExportFile } from '../shared/validate';
import type { ExportFile, Settings } from '../shared/types';
import { getCatalogGame } from '../lib/catalog';
import { defaultSettings } from '../data/read';
import {
  addCustomGame,
  addDaily,
  allGames,
  clearAll,
  deleteImage,
  getArcade,
  getImages,
  getProfile,
  getResults,
  getSettings,
  isQuotaError,
  mergeArcade,
  mergeResults,
  moveDaily,
  recordArcadeRun,
  removeDaily,
  replaceImagesFor,
  saveSettings,
  setCustomIcon,
  setImage,
  updateSettings,
} from '../data/repo';
import { ingestShare, markDone, undoToday } from './ingest';
import { grantedGameHosts, reconcileContentScripts } from './contentScripts';
import { updateBadge } from './badge';

type CommandOf<T extends CommandType> = Extract<Command, { type: T }>;
type Handlers = { [T in CommandType]: (cmd: CommandOf<T>) => Promise<CommandReply<T>> };

const ok = <T>(data: T): Reply<T> => ({ ok: true, data });
const fail = (code: ErrorCode, message: string): { ok: false; error: CommandError } => ({
  ok: false,
  error: { code, message },
});

const gameName = (id: string) => getCatalogGame(id)?.name ?? id;

/** Gives up site access; never throws (Chrome refuses to remove required origins in E2E builds). */
async function releaseOrigins(origins: string[]): Promise<void> {
  if (!origins.length) return;
  try {
    await chrome.permissions.remove({ origins });
  } catch (err) {
    console.warn('DillyDaily: could not release site access', err);
  }
}

/** Origins of `gameId` that no game left on the list still needs (NYT hosts four games). */
async function unneededOrigins(gameId: string, settings: Settings): Promise<string[]> {
  const game = getCatalogGame(gameId);
  if (!game) return [];
  const tracked = settings.dailies.map(getCatalogGame).filter((g) => g !== null);
  const needed = hostsNeeded(tracked);
  const granted = new Set(await grantedGameHosts());
  return game.hosts.filter((h) => !needed.has(h) && granted.has(h)).map(originFor);
}

const handlers: Handlers = {
  async PASTE_SHARE({ text }) {
    const res = await ingestShare(text, { source: 'paste' });
    if (!res.ok)
      return fail('unrecognized', "That doesn't look like a share from a game DillyDaily knows.");
    return ok({ result: res.result, duplicate: res.duplicate, name: gameName(res.result.gameId) });
  },

  async MARK_DONE({ gameId, score }) {
    const res = await markDone(gameId, { score: score ?? null });
    if (!res.ok) return fail('unknown-game', 'That game is not on your list.');
    return ok({ result: res.result, duplicate: res.duplicate });
  },

  async UNDO_TODAY({ gameId }) {
    const { removed } = await undoToday(gameId);
    return ok({ removed });
  },

  // Site access is requested by the page beforehand; the game is added even if it was declined,
  // because paste and manual check-off still work without it.
  async ADD_DAILY({ gameId }) {
    if (!allGames(await getSettings()).some((g) => g.id === gameId)) {
      return fail('unknown-game', 'DillyDaily does not know that game.');
    }
    return ok({ settings: await addDaily(gameId) });
  },

  async REMOVE_DAILY({ gameId }) {
    const settings = await removeDaily(gameId);
    await releaseOrigins(await unneededOrigins(gameId, settings));
    await reconcileContentScripts();
    return ok({ settings });
  },

  async MOVE_DAILY({ gameId, dir }) {
    return ok({ settings: await moveDaily(gameId, dir) });
  },

  async ADD_CUSTOM_GAME({ name, url, better, icon, image }) {
    if ((await getSettings()).customGames.length >= LIMITS.customGames) {
      return fail('invalid-input', `You can have up to ${LIMITS.customGames} custom games.`);
    }
    // The game first: it's the write that can hit the sync quota.
    const game = await addCustomGame({ name, url, better, icon });
    if (image) await setImage(game.id, image);
    return ok({ game, settings: await getSettings() });
  },

  async SET_CUSTOM_ICON({ id, icon, image }) {
    const settings = await setCustomIcon(id, icon);
    if (!settings) return fail('unknown-game', 'That is not one of your custom games.');
    const images = image ? await setImage(id, image) : await deleteImage(id);
    return ok({ settings, images });
  },

  async SET_THEME({ theme }) {
    return ok({ settings: await updateSettings((s) => ({ ...s, theme })) });
  },

  async COMPLETE_ONBOARDING() {
    return ok({ settings: await updateSettings((s) => ({ ...s, onboarded: true })) });
  },

  async RECORD_ARCADE_RUN({ score }) {
    const { isNew } = await recordArcadeRun(score);
    return ok({ arcade: await getArcade(), isNew });
  },

  async EXPORT_DATA() {
    const [settings, results, arcade, images] = await Promise.all([
      getSettings(),
      getResults(),
      getArcade(),
      getImages(),
    ]);
    const file: ExportFile = {
      app: 'dillydaily',
      exportVersion: 1,
      exportedAt: Date.now(),
      settings,
      results,
      arcade,
      images,
    };
    return ok({ file });
  },

  async IMPORT_DATA({ file }) {
    let bytes: number;
    try {
      bytes = JSON.stringify(file)?.length ?? 0;
    } catch {
      return fail('invalid-import', "That isn't a DillyDaily export file.");
    }
    if (bytes > LIMITS.importBytes)
      return fail('invalid-import', 'That file is too large to import.');
    const parsed = toExportFile(file, defaultSettings());
    if (!parsed) return fail('invalid-import', "That isn't a DillyDaily export file.");

    const { settings, results, arcade, images = {} } = parsed.file;
    const known = new Set(allGames(settings).map((g) => g.id));
    // Settings first: it's the write that can hit the sync quota, and then nothing has changed.
    await saveSettings({ ...settings, dailies: settings.dailies.filter((id) => known.has(id)) });
    await replaceImagesFor(new Set(settings.customGames.map((g) => g.id)), images);
    const added = await mergeResults(results);
    await mergeArcade(arcade);
    await reconcileContentScripts();
    return ok({ results: added });
  },

  async DELETE_ALL_DATA() {
    const hosts = await grantedGameHosts();
    await clearAll();
    await getProfile();
    await releaseOrigins(hosts.map(originFor));
    await reconcileContentScripts();
    await updateBadge();
    return ok({});
  },

  async SYNC_CONTENT_SCRIPTS() {
    return ok({ registeredHosts: await reconcileContentScripts() });
  },
};

/** Runs a validated command. Never throws: failures become `{ ok: false, error }`. */
export async function handleCommand<C extends Command>(cmd: C): Promise<CommandReply<C['type']>> {
  const handler = handlers[cmd.type] as (cmd: C) => Promise<CommandReply<C['type']>>;
  try {
    return await handler(cmd);
  } catch (err) {
    if (isQuotaError(err)) {
      // Settings live in one sync item (8 KB): custom games with long URLs are what fill it.
      return fail('quota', 'Not enough Chrome storage to save that. Try removing a custom game.');
    }
    console.error(`DillyDaily: ${cmd.type} failed`, err);
    return fail('internal', err instanceof Error ? err.message : 'Something went wrong.');
  }
}
