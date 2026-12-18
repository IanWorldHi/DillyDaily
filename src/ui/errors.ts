import type { CommandError } from '../shared/messages';

/** A sentence a person can act on, for any command failure. */
export function friendlyError(error: CommandError): string {
  switch (error.code) {
    case 'unrecognized':
      return "That doesn't look like a share from a game DillyDaily knows. Copy the game's Share text and try again.";
    case 'unknown-game':
      return "That game isn't on your list any more.";
    case 'invalid-input':
      return 'Something in that input is not valid. Check it and try again.';
    case 'invalid-import':
      return "That file isn't a DillyDaily export.";
    case 'quota':
      return "Chrome's storage for DillyDaily is full. Export your data, then delete old results.";
    case 'host-mismatch':
    case 'forbidden':
    case 'invalid-message':
      return 'DillyDaily refused that request.';
    case 'internal':
    default:
      return "Couldn't reach DillyDaily's background. Close and reopen this page, then try again.";
  }
}
