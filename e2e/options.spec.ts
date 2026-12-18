// Options page journeys: onboarding, managing the list, and the export -> delete -> import round trip.

import { readFileSync, writeFileSync } from 'node:fs';
import type { ExportFile } from '../src/shared/types';
import { expect, test } from './support/extension';
import { wordleShare, worldleShare } from './support/shares';

test('installing opens onboarding, and finishing it saves the picked games', async ({ ext }) => {
  // The background opens the options page on first install.
  await expect
    .poll(() => ext.context.pages().some((p) => p.url().startsWith(ext.url('options.html'))))
    .toBe(true);

  const options = await ext.openOptions();
  await expect(options.getByRole('heading', { name: 'Pick your dailies' })).toBeVisible();
  // The default list is pre-ticked.
  await expect(options.getByRole('checkbox', { name: 'Wordle' })).toBeChecked();
  await expect(options.getByText('7 selected')).toBeVisible();

  await options.getByRole('checkbox', { name: 'GeoGuessr Daily' }).uncheck();
  await options.getByRole('checkbox', { name: 'Tradle' }).check();
  await options.getByRole('button', { name: 'Continue' }).click();

  // E2E builds hold every site permission already, so the request resolves as granted.
  await expect(
    options.getByText('All set! Results will be saved when you press Share in a game.'),
  ).toBeVisible();
  await expect(options.getByRole('heading', { name: 'Your dailies' })).toBeVisible();
  const settings = await ext.settings();
  expect(settings?.onboarded).toBe(true);
  expect(settings?.dailies).toContain('tradle');
  expect(settings?.dailies).not.toContain('geoguessr');

  const popup = await ext.openPopup();
  await expect(popup.getByRole('tab', { name: /^Tradle:/ })).toBeVisible();
  await expect(popup.getByRole('tab', { name: /^GeoGuessr Daily:/ })).toHaveCount(0);
});

test.describe('after onboarding', () => {
  test.beforeEach(async ({ ext }) => {
    await ext.send({ type: 'COMPLETE_ONBOARDING' });
  });

  test('removing a daily takes it off the list and the badge', async ({ ext }) => {
    await ext.waitForCapture('worldle.teuteuf.fr');
    await expect.poll(() => ext.badge()).toBe('7');
    const options = await ext.openOptions();

    await options.getByRole('button', { name: 'Remove Worldle' }).click();

    await expect(options.getByText('Removed Worldle. Its results are kept.')).toBeVisible();
    await expect(options.getByRole('button', { name: 'Add Worldle' })).toBeVisible();
    expect((await ext.settings())?.dailies).not.toContain('worldle');
    await expect.poll(() => ext.badge()).toBe('6');

    // Limit of e2e builds: every game origin is a *required* permission here (granted at
    // install), so Chrome refuses to release it and capture stays registered. The release path
    // (optional permission removed, scripts unregistered) is covered by the background unit tests.
    // What we can check: the background survived the refused release and still answers.
    expect(await ext.send({ type: 'SYNC_CONTENT_SCRIPTS' })).toMatchObject({ ok: true });

    // Adding it back works and puts it at the end of the list.
    await options.getByRole('button', { name: 'Add Worldle' }).click();
    await expect(options.getByRole('button', { name: 'Remove Worldle' })).toBeVisible();
    expect((await ext.settings())?.dailies.at(-1)).toBe('worldle');
  });

  test('export -> delete all -> import restores everything', async ({ ext }, testInfo) => {
    await ext.send({ type: 'PASTE_SHARE', text: wordleShare() });
    await ext.send({ type: 'PASTE_SHARE', text: worldleShare() });
    await ext.send({ type: 'SET_THEME', theme: 'ink-paper' });
    const before = await ext.results();
    expect(before).toHaveLength(2);

    const options = await ext.openOptions();

    // Export
    const downloading = options.waitForEvent('download');
    await options.getByRole('button', { name: 'Export', exact: true }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(/^dillydaily-\d{4}-\d{2}-\d{2}\.json$/);
    const file = testInfo.outputPath('export.json');
    await download.saveAs(file);
    const exported = JSON.parse(readFileSync(file, 'utf8')) as ExportFile;
    expect(exported).toMatchObject({ app: 'dillydaily', exportVersion: 1 });
    expect(exported.results.map((r) => r.id).sort()).toEqual(before.map((r) => r.id).sort());
    await expect(options.getByText('Exported 2 results.')).toBeVisible();

    // Delete all, behind a typed confirmation
    await options.getByRole('button', { name: 'Delete all data' }).click();
    const dialog = options.getByRole('dialog', { name: 'Delete all data?' });
    const confirm = dialog.getByRole('button', { name: 'Delete everything' });
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel('Type DELETE to confirm').fill('DELETE');
    await confirm.click();
    await expect(options.getByText('All DillyDaily data was deleted.')).toBeVisible();
    expect(await ext.results()).toEqual([]);
    await expect.poll(async () => (await ext.settings())?.onboarded ?? false).toBe(false);

    // After a wipe the page is back to onboarding; finish it to reach "Your data".
    await options.getByRole('button', { name: 'Continue' }).click();
    await expect(options.getByRole('heading', { name: 'Your data' })).toBeVisible();

    // Import
    await options.getByLabel('Import a DillyDaily export file').setInputFiles(file);
    await expect(options.getByText('Imported 2 new results.')).toBeVisible();
    const after = await ext.results();
    expect(after.map((r) => r.id).sort()).toEqual(before.map((r) => r.id).sort());
    expect((await ext.settings())?.theme).toBe('ink-paper');

    // Importing the same file again adds nothing.
    await options.getByLabel('Import a DillyDaily export file').setInputFiles(file);
    await expect(options.getByText('Imported 0 new results.')).toBeVisible();
  });

  test('a file that is not an export is refused and changes nothing', async ({ ext }, testInfo) => {
    await ext.send({ type: 'PASTE_SHARE', text: wordleShare() });
    const options = await ext.openOptions();
    const bogus = testInfo.outputPath('bogus.json');
    writeFileSync(bogus, JSON.stringify({ app: 'something-else', exportVersion: 1, results: [] }));

    await options.getByLabel('Import a DillyDaily export file').setInputFiles(bogus);
    await expect(options.locator('.dd-error-text')).not.toBeEmpty();
    expect(await ext.results()).toHaveLength(1);
  });
});
