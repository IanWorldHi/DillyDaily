// The arcade: a run played with simulated keys ends in a stored high score.

import { expect, test } from './support/extension';

test('a finished run records the high score', async ({ ext }) => {
  await ext.send({ type: 'COMPLETE_ONBOARDING' });
  const popup = await ext.openPopup();
  await popup.bringToFront(); // the game pauses when its page loses focus
  await popup.getByRole('tab', { name: 'Arcade' }).click();

  const stage = popup.getByRole('application', { name: 'Dilly Run game' });
  await expect(stage).toBeVisible();
  await stage.focus();
  await popup.keyboard.press('Space');
  await expect(popup.getByText(/^Running\./)).toBeAttached();

  // Never jump: the runner hits the first obstacle and the run ends by itself.
  const over = popup.getByText(/Game over\. Score [\d,]+\./);
  await expect(over).toBeAttached({ timeout: 20_000 });
  const score = Number(
    (/Score ([\d,]+)/.exec((await over.textContent()) ?? '')?.[1] ?? '').replace(/,/g, ''),
  );
  expect(score).toBeGreaterThan(0);

  await expect.poll(() => ext.arcade()).toEqual({ high: score, plays: 1 });
  await expect(popup.getByText(`New best! ${score}`)).toBeVisible();
});
