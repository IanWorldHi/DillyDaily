import { describe, expect, it } from 'vitest';
import { createManifest, gameOrigins } from '../../manifest.config';
import { CATALOG } from '../lib/catalog';

describe('manifest', () => {
  const manifest = createManifest({ version: '1.2.3' });

  it('asks for no site access up front and declares no static content scripts', () => {
    expect(manifest).not.toHaveProperty('host_permissions');
    expect(manifest).not.toHaveProperty('content_scripts');
    expect(manifest).not.toHaveProperty('web_accessible_resources');
    expect(manifest).not.toHaveProperty('externally_connectable');
    expect(manifest.permissions).toEqual(['storage', 'alarms', 'scripting']);
  });

  it('offers every catalog site as optional, https only, nothing broad', () => {
    const origins = manifest.optional_host_permissions ?? [];
    for (const host of CATALOG.flatMap((g) => g.hosts))
      expect(origins).toContain(`https://${host}/*`);
    for (const o of origins) expect(o).toMatch(/^https:\/\/[a-z0-9.-]+\/\*$/);
    expect(new Set(origins).size).toBe(origins.length);
  });

  it('has the pages, worker and CSP the build produces', () => {
    expect(manifest).toMatchObject({
      manifest_version: 3,
      version: '1.2.3',
      minimum_chrome_version: '120',
      action: { default_popup: 'index.html' },
      options_ui: { page: 'options.html', open_in_tab: true },
      background: { service_worker: 'background.js', type: 'module' },
      content_security_policy: {
        extension_pages: "script-src 'self'; object-src 'none'; base-uri 'none'",
      },
    });
  });

  it('grants all game sites up front only in an E2E build', () => {
    expect(createManifest({ version: '1', e2e: false })).not.toHaveProperty('host_permissions');
    expect(createManifest({ version: '1', e2e: true }).host_permissions).toEqual(gameOrigins());
  });
});
