// Content scripts are registered at runtime, and only on sites the user has granted. The
// manifest declares none, so the extension never touches a page the user didn't allow.

import { CATALOG } from '../lib/catalog';
import { hostOfOrigin, hostsNeeded, matchPatternsFor } from '../shared/hosts';
import { createQueue } from './queue';

export const HOOK_ID = 'dilly-hook';
export const RELAY_ID = 'dilly-relay';
const IDS = [HOOK_ID, RELAY_ID];

type Script = chrome.scripting.RegisteredContentScript;

function scriptsFor(matches: string[]): Script[] {
  return [
    {
      id: HOOK_ID,
      js: ['content/hook-main.js'],
      matches,
      world: 'MAIN',
      runAt: 'document_start',
      allFrames: false,
      persistAcrossSessions: true,
    },
    {
      id: RELAY_ID,
      js: ['content/relay.js'],
      matches,
      world: 'ISOLATED',
      runAt: 'document_start',
      allFrames: false,
      persistAcrossSessions: true,
    },
  ];
}

/** Granted catalog hosts, sorted. */
export async function grantedGameHosts(): Promise<string[]> {
  const { origins = [] } = await chrome.permissions.getAll();
  const known = hostsNeeded(CATALOG);
  const hosts = origins.map(hostOfOrigin).filter((h): h is string => h !== null && known.has(h));
  return [...new Set(hosts)].sort();
}

// Match lists never hold duplicates, so equal length + containment means the same set.
const sameMatches = (a: string[] = [], b: string[]) =>
  a.length === b.length && a.every((m) => b.includes(m));

async function reconcile(): Promise<string[]> {
  const hosts = await grantedGameHosts();
  const matches = hosts.flatMap(matchPatternsFor);
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: IDS });

  if (!matches.length) {
    if (existing.length) {
      await chrome.scripting.unregisterContentScripts({ ids: existing.map((s) => s.id) });
    }
    return [];
  }

  const byId = new Map(existing.map((s) => [s.id, s]));
  const wanted = scriptsFor(matches);
  const toRegister = wanted.filter((s) => !byId.has(s.id));
  const toUpdate = wanted.filter((s) => {
    const current = byId.get(s.id);
    return current !== undefined && !sameMatches(current.matches, matches);
  });
  if (toRegister.length) await chrome.scripting.registerContentScripts(toRegister);
  if (toUpdate.length) await chrome.scripting.updateContentScripts(toUpdate);
  return hosts;
}

// Own queue (not the write queue): it's called from inside write-queue tasks, and permission
// events can fire while a command is running. Serial so two calls can't both register an id.
const serial = createQueue();

/**
 * Makes the registered content scripts match the granted game sites.
 * Never throws: failures are logged and resolve to [].
 * @returns the hosts scripts are registered on
 */
export function reconcileContentScripts(): Promise<string[]> {
  return serial(reconcile).catch((err: unknown) => {
    console.error('DillyDaily: could not update content scripts', err);
    return [];
  });
}
