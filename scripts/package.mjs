// Builds a clean production bundle, checks the manifest against our store/security rules, and
// zips dist/ into release/dillydaily-<version>.zip for the Chrome Web Store.
// Pure Node (no zip tool needed), and reproducible: entries are sorted and carry a fixed timestamp.
//
// Usage: npm run package            (build + verify + zip)
//        node scripts/package.mjs --no-build   (verify + zip an existing dist/)
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const releaseDir = join(root, 'release');

/** Permissions the extension is allowed to request. Anything else needs a deliberate review. */
const ALLOWED_PERMISSIONS = new Set(['storage', 'alarms', 'scripting']);

const log = (msg) => process.stdout.write(`${msg}\n`);
const fail = (msg) => {
  process.stderr.write(`package: ${msg}\n`);
  process.exit(1);
};

// ---------- build ----------

function build() {
  // Never let an e2e build (which adds host_permissions) leak into a release.
  const env = { ...process.env };
  delete env.DILLY_E2E;
  const npm = process.env.npm_execpath;
  const { status, error } = npm
    ? spawnSync(process.execPath, [npm, 'run', 'build'], { cwd: root, env, stdio: 'inherit' })
    : spawnSync('npm', ['run', 'build'], { cwd: root, env, stdio: 'inherit', shell: true });
  if (error) throw error;
  if (status !== 0) fail('build failed');
}

// ---------- verify ----------

function verifyManifest() {
  const manifestPath = join(dist, 'manifest.json');
  if (!existsSync(manifestPath)) fail('dist/manifest.json is missing; did the build run?');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const problems = [];
  const check = (ok, msg) => {
    if (!ok) problems.push(msg);
  };

  check(manifest.manifest_version === 3, 'manifest_version must be 3');
  check(
    manifest.version === pkg.version,
    `manifest version ${manifest.version} != package.json version ${pkg.version}`,
  );
  check(
    !manifest.host_permissions || manifest.host_permissions.length === 0,
    'host_permissions must be empty in a release (site access is requested per game at runtime); ' +
      'was this an e2e build?',
  );
  for (const p of manifest.permissions ?? []) {
    check(
      ALLOWED_PERMISSIONS.has(p),
      `unexpected permission "${p}" (allowed: ${[...ALLOWED_PERMISSIONS].join(', ')})`,
    );
  }
  const everyMatch = JSON.stringify([
    manifest.permissions,
    manifest.optional_host_permissions,
    manifest.content_scripts,
  ]);
  check(
    !/<all_urls>|"\*:\/\/\*\/\*"|"https?:\/\/\*\/\*"/.test(everyMatch),
    'broad host access (<all_urls> or *://*/*) is not allowed',
  );
  check(
    !manifest.externally_connectable,
    'externally_connectable must not be set: web pages may not message the extension',
  );

  const csp = manifest.content_security_policy?.extension_pages;
  check(typeof csp === 'string', 'content_security_policy.extension_pages must be set explicitly');
  if (typeof csp === 'string') {
    check(
      !/unsafe-eval|unsafe-inline/.test(csp),
      `CSP must not allow unsafe-eval/unsafe-inline: "${csp}"`,
    );
    check(/script-src 'self'/.test(csp), `CSP must restrict scripts to 'self': "${csp}"`);
    check(/object-src 'none'/.test(csp), `CSP must set object-src 'none': "${csp}"`);
    check(!/https?:/.test(csp), `CSP must not allow remote origins: "${csp}"`);
  }

  // Every file the manifest points at must exist in the bundle.
  const referenced = [
    manifest.background?.service_worker,
    manifest.action?.default_popup,
    manifest.options_page,
    manifest.options_ui?.page,
    ...Object.values(manifest.icons ?? {}),
    ...Object.values(manifest.action?.default_icon ?? {}),
  ].filter((f) => typeof f === 'string');
  check(Boolean(manifest.background?.service_worker), 'background.service_worker is missing');
  for (const file of referenced) {
    check(existsSync(join(dist, file)), `manifest references ${file}, which is not in dist/`);
  }

  // MV3 forbids remotely hosted code; catch a stray <script src="https://..."> in our pages.
  for (const file of listFiles(dist).filter((f) => f.endsWith('.html'))) {
    const html = readFileSync(join(dist, file), 'utf8');
    check(!/<script[^>]+src=["']?(?:https?:)?\/\//i.test(html), `${file} loads a remote script`);
    check(
      !/<script(?![^>]*\bsrc=)[^>]*>\s*\S/i.test(html),
      `${file} has an inline script (blocked by CSP)`,
    );
  }

  if (problems.length) fail(`manifest checks failed:\n  - ${problems.join('\n  - ')}`);
  log(
    `manifest ok: v${manifest.version}, permissions [${(manifest.permissions ?? []).join(', ')}], ` +
      `${(manifest.optional_host_permissions ?? []).length} optional host permissions`,
  );
  return manifest.version;
}

// ---------- zip ----------

function listFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const full = join(d, name);
      if (statSync(full).isDirectory()) walk(full);
      else out.push(relative(dir, full).split(sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

// Fixed DOS timestamp (1980-01-01 00:00) so the same dist/ always gives the same zip bytes.
const DOS_TIME = 0;
const DOS_DATE = (0 << 9) | (1 << 5) | 1;
const UTF8_FLAG = 0x0800;

function zip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of files) {
    const nameBuf = Buffer.from(name, 'utf8');
    const deflated = deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const body = useDeflate ? deflated : data;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed: 2.0
    local.writeUInt16LE(UTF8_FLAG, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28); // extra length
    locals.push(local, nameBuf, body);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // version made by
    central.writeUInt16LE(20, 6); // version needed
    central.writeUInt16LE(UTF8_FLAG, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    // extra, comment, disk start, internal attrs, external attrs: all 0
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);

    offset += local.length + nameBuf.length + body.length;
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

/** Reads the archive back and checks every entry inflates to the original bytes. */
function verifyZip(buf, files) {
  const end = buf.length - 22;
  if (buf.readUInt32LE(end) !== 0x06054b50)
    fail('zip self-check: no end-of-central-directory record');
  const count = buf.readUInt16LE(end + 10);
  if (count !== files.length) fail(`zip self-check: ${count} entries, expected ${files.length}`);
  let p = buf.readUInt32LE(end + 16);
  for (const { name, data } of files) {
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const localAt = buf.readUInt32LE(p + 42);
    const entryName = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const localNameLen = buf.readUInt16LE(localAt + 26);
    const start = localAt + 30 + localNameLen + buf.readUInt16LE(localAt + 28);
    const body = buf.subarray(start, start + size);
    const out = method === 8 ? inflateRawSync(body) : body;
    if (entryName !== name || !out.equals(data))
      fail(`zip self-check: ${name} does not round-trip`);
    p += 46 + nameLen;
  }
}

// ---------- main ----------

if (!process.argv.includes('--no-build')) build();
const version = verifyManifest();

// Source maps would publish our sources for no benefit to users; OS junk never belongs in a release.
const names = listFiles(dist).filter(
  (f) => !f.endsWith('.map') && !/(^|\/)(\.DS_Store|Thumbs\.db)$/.test(f),
);
const files = names.map((name) => ({ name, data: readFileSync(join(dist, name)) }));
const archive = zip(files);
verifyZip(archive, files);

mkdirSync(releaseDir, { recursive: true });
const out = join(releaseDir, `dillydaily-${version}.zip`);
writeFileSync(out, archive);
const sha = createHash('sha256').update(archive).digest('hex');
log(
  `wrote ${relative(root, out)} (${files.length} files, ${(archive.length / 1024).toFixed(1)} KiB)`,
);
log(`sha256 ${sha}`);
