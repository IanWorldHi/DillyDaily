import { useCallback, useState } from 'react';
import type { Command, CommandData } from '../../shared/messages';
import { send } from '../api';
import { friendlyError } from '../errors';
import { useToast } from '../components/Toast';

/**
 * Sends commands with a pending flag (to disable buttons against double clicks) and turns any
 * failure into an error toast. Resolves to the reply data, or null when the command failed.
 */
export function useSend() {
  const toast = useToast();
  const [pending, setPending] = useState(false);

  const run = useCallback(
    async <C extends Command>(command: C): Promise<CommandData[C['type']] | null> => {
      setPending(true);
      try {
        const reply = await send(command);
        if (!reply.ok) {
          toast(friendlyError(reply.error), { tone: 'error' });
          return null;
        }
        return reply.data;
      } finally {
        setPending(false);
      }
    },
    [toast],
  );

  return { pending, run };
}
