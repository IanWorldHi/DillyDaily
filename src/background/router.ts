// Decides who may say what. Extension pages may send any Command; content scripts (which run in
// third-party pages) may only report a share, and only from a top frame of the game's own site.

import type { ErrorCode, ShareReply } from '../shared/messages';
import { isShareCaptured, parseCommand } from '../shared/validate';
import { getCatalogGame } from '../lib/catalog';
import { handleCommand } from './commands';
import { ingestShare } from './ingest';
import { flashCaptured } from './badge';
import { enqueueWrite } from './queue';

type Sender = chrome.runtime.MessageSender;

const fail = (code: ErrorCode, message: string) => ({
  ok: false as const,
  error: { code, message },
});

export function isExtensionPage(sender: Sender): boolean {
  return typeof sender.url === 'string' && sender.url.startsWith(chrome.runtime.getURL(''));
}

function pageOrigin(sender: Sender): string | null {
  if (sender.origin) return sender.origin;
  try {
    return new URL(sender.url ?? '').origin;
  } catch {
    return null;
  }
}

const SHARE_ERRORS = {
  unrecognized: "DillyDaily doesn't recognise that share.",
  'host-mismatch': "That share doesn't belong to this site's game.",
} as const;

async function routeShare(msg: unknown, sender: Sender): Promise<ShareReply> {
  if (!isShareCaptured(msg)) {
    const looksLikeShare =
      typeof msg === 'object' && msg !== null && 'type' in msg && msg.type === 'SHARE_CAPTURED';
    if (looksLikeShare) return fail('invalid-message', 'Malformed share.');
    console.warn('DillyDaily: blocked a message from a content script', sender.url);
    return fail('forbidden', 'Not allowed.');
  }
  // Only a tab's top frame: an embedded third-party frame must not report shares for the page.
  const origin = sender.tab && sender.frameId === 0 ? pageOrigin(sender) : null;
  if (!origin) return fail('forbidden', 'Shares are only accepted from a game page.');

  try {
    const res = await enqueueWrite(() =>
      ingestShare(msg.text, { source: 'auto', url: origin, percentile: msg.percentile }),
    );
    if (!res.ok) return fail(res.reason, SHARE_ERRORS[res.reason]);
    if (!res.duplicate) flashCaptured();
    const { gameId, display } = res.result;
    return {
      ok: true,
      data: { name: getCatalogGame(gameId)?.name ?? gameId, display, duplicate: res.duplicate },
    };
  } catch (err) {
    console.error('DillyDaily: share ingest failed', err);
    // Content scripts get a bare code: no error details leave the extension.
    return fail('internal', 'Could not save the share.');
  }
}

/**
 * Handles one runtime message. Returns null for messages that aren't ours to answer (another
 * extension), otherwise a promise of the reply. Never rejects.
 */
export function route(msg: unknown, sender: Sender): Promise<unknown> | null {
  if (sender.id !== chrome.runtime.id) return null;
  if (!isExtensionPage(sender)) return routeShare(msg, sender);
  const cmd = parseCommand(msg);
  if (!cmd) return Promise.resolve(fail('invalid-message', 'Unknown or malformed command.'));
  return enqueueWrite(() => handleCommand(cmd));
}
