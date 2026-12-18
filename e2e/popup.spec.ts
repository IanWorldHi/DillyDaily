// Popup journeys: paste fallback, undo, theme persistence. The popup is opened as a tab at its
// real size (360×560); the toolbar-anchored window itself can't be scripted.

import type { Locator } from '@playwright/test';
import { expect, test } from './support/extension';

// Cards in the fanned hand overlap, so pick one the way a keyboard user does: focus + Enter.
async function selectCard(card: Locator): Promise<void> {
  await card.focus();
  await card.press('Enter');
  await expect(card).toHaveAttribute('aria-selected', 'true');
}
import { wordleShare } from './support/shares';

test.beforeEach(async ({ ext }) => {
  await ext.send({ type: 'COMPLETE_ONBOARDING' });
});

test('first run: the popup asks the user to set up', async ({ ext }) => {
  await ext.send({ type: 'DELETE_ALL_DATA' }); // back to a never-onboarded profile
  const popup = await ext.openPopup();
  await expect(popup.getByRole('heading', { name: 'Welcome to DillyDaily' })).toBeVisible();
  await expect(popup.getByRole('button', { name: 'Set up' })).toBeVisible();
});

test('paste fallback saves a result and flips its card', async ({ ext }) => {
  const popup = await ext.openPopup();
  const wordleCard = popup.getByRole('tab', { name: /^Wordle:/ });
  await expect(wordleCard).toHaveAccessibleName('Wordle: not played yet');

  await popup.getByText('Paste a result').click();
  await popup.getByLabel('Share text').fill(wordleShare());
  await popup.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(popup.getByText('Saved Wordle: 4/6')).toBeVisible();
  await expect(wordleCard).toHaveAccessibleName('Wordle: played, 4/6');
  await expect(popup.getByLabel(/1 of 7 cleared today/)).toBeVisible();
  const [result] = await ext.results();
  expect(result).toMatchObject({ gameId: 'wordle', source: 'paste', display: '4/6' });
  await expect.poll(() => ext.badge(), { timeout: 10_000 }).toBe('6');

  // Pasting it again is recognised as a duplicate, not stored twice.
  await popup.getByLabel('Share text').fill(wordleShare());
  await popup.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(popup.getByText('Wordle 4/6 was already saved.')).toBeVisible();
  expect(await ext.results()).toHaveLength(1);
});

test('text that is not a share is rejected with a message', async ({ ext }) => {
  const popup = await ext.openPopup();
  await popup.getByText('Paste a result').click();
  await popup.getByLabel('Share text').fill('hello, this is not a game result');
  await popup.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(popup.locator('.dd-paste .dd-error-text')).not.toBeEmpty();
  expect(await ext.results()).toEqual([]);
});

test("undo removes today's result", async ({ ext }) => {
  await ext.send({ type: 'PASTE_SHARE', text: wordleShare() });
  const popup = await ext.openPopup();
  const wordleCard = popup.getByRole('tab', { name: /^Wordle:/ });
  await expect(wordleCard).toHaveAccessibleName('Wordle: played, 4/6');

  await selectCard(wordleCard);
  await popup.getByRole('button', { name: 'Undo today' }).click();

  await expect(popup.getByText("Removed today's Wordle result.")).toBeVisible();
  await expect(wordleCard).toHaveAccessibleName('Wordle: not played yet');
  expect(await ext.results()).toEqual([]);
  await expect.poll(() => ext.badge(), { timeout: 10_000 }).toBe('7');
});

test('mark done, then undo from the toast', async ({ ext }) => {
  const popup = await ext.openPopup();
  // Strands has no score to type in: a plain "Mark done" button. Add it to the list first.
  await ext.send({ type: 'ADD_DAILY', gameId: 'strands' });
  const card = popup.getByRole('tab', { name: /^Strands:/ });
  await selectCard(card);
  await popup.getByRole('button', { name: 'Mark done' }).click();
  await expect(popup.getByText('Strands marked done.')).toBeVisible();
  await expect(card).toHaveAccessibleName(/^Strands: played/);

  await popup.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(card).toHaveAccessibleName('Strands: not played yet');
  expect(await ext.results()).toEqual([]);
});

test('theme choice persists across popup reloads', async ({ ext }) => {
  const options = await ext.openOptions();
  // A controlled radio: it reflects storage, so click it and wait for the round trip.
  const midnight = options.getByRole('radio', { name: /Midnight table/ });
  await midnight.click({ force: true });
  await expect(midnight).toBeChecked();
  await expect.poll(async () => (await ext.settings())?.theme).toBe('midnight');

  const popup = await ext.openPopup();
  await expect(popup.locator('html')).toHaveAttribute('data-theme', 'midnight');
  await popup.reload();
  await expect(popup.locator('html')).toHaveAttribute('data-theme', 'midnight');
  await popup.close();
  const again = await ext.openPopup();
  await expect(again.locator('html')).toHaveAttribute('data-theme', 'midnight');
});
