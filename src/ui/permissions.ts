// Site access for auto-capture. Every request must start inside a click handler (Chrome only
// shows the prompt during a user gesture), so callers invoke these first, before any await.

const api = () => (typeof chrome !== 'undefined' ? chrome.permissions : undefined);

/** Asks for the origins. Resolves false when denied, unavailable (vite dev) or on error. */
export function requestOrigins(origins: string[]): Promise<boolean> {
  const permissions = api();
  if (origins.length === 0) return Promise.resolve(true);
  if (!permissions?.request) return Promise.resolve(false);
  try {
    return permissions.request({ origins }).catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}

export async function hasOrigins(origins: string[]): Promise<boolean> {
  const permissions = api();
  if (origins.length === 0) return true;
  if (!permissions?.contains) return false;
  try {
    return await permissions.contains({ origins });
  } catch {
    return false;
  }
}

/** Calls `cb` when the user grants or revokes site access anywhere (e.g. chrome://extensions). */
export function onPermissionsChanged(cb: () => void): () => void {
  const permissions = api();
  if (!permissions?.onAdded) return () => {};
  permissions.onAdded.addListener(cb);
  permissions.onRemoved.addListener(cb);
  return () => {
    permissions.onAdded.removeListener(cb);
    permissions.onRemoved.removeListener(cb);
  };
}
