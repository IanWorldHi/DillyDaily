// The only way extension pages change data: a typed command to the background, which is the
// single writer. Reads go straight to storage through ui/hooks.

import type { Command, CommandData, CommandReply } from '../shared/messages';

type Transport = (message: Command) => Promise<unknown>;

let transport: Transport = (message) => chrome.runtime.sendMessage(message);

/** Tests and `vite dev` swap in a fake background. */
export function __setTransport(next: Transport): void {
  transport = next;
}

/**
 * Sends a command and resolves to its typed reply. Never throws: a missing or broken background
 * becomes `{ ok: false, error: { code: 'internal' } }`, so every caller handles failure the same way.
 */
export async function send<C extends Command>(command: C): Promise<CommandReply<C['type']>> {
  try {
    const reply = await transport(command);
    if (reply && typeof reply === 'object' && 'ok' in reply) {
      return reply as CommandReply<C['type']>;
    }
    return { ok: false, error: { code: 'internal', message: 'No reply from the background.' } };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: { code: 'internal', message } };
  }
}

export type { CommandData };
