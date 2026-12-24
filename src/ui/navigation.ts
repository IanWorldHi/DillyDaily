// Opening extension pages. Falls back to a plain tab under `vite dev`, where chrome.runtime is missing.

import { isHttpUrl } from '../shared/validate';

/** Opens a game's site in a new tab; does nothing for a missing or non-http(s) URL. */
export function openGame(url: string): void {
  if (isHttpUrl(url)) window.open(url, '_blank', 'noopener,noreferrer');
}

export function openOptions(): void {
  if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
    void chrome.runtime.openOptionsPage();
  } else {
    window.open('/options.html', '_blank', 'noopener,noreferrer');
  }
}

export function extensionVersion(): string {
  try {
    return chrome.runtime.getManifest().version;
  } catch {
    return 'dev';
  }
}
