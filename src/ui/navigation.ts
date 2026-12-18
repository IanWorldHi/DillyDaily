// Opening extension pages. Falls back to a plain tab under `vite dev`, where chrome.runtime is missing.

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
