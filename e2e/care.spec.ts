import { expect, test } from '@playwright/test';
import { addPlayers, answerNotice, startGame, tile } from './support';

test('the adults-only notice comes first, cannot be dismissed, and is asked once', async ({
  page,
}) => {
  await page.goto('/');
  const notice = page.getByRole('dialog', { name: 'Adults only' });
  await expect(notice).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(notice).toBeVisible();
  await answerNotice(page);
  await expect(notice).toBeHidden();
  await page.reload();
  await expect(page.getByRole('link', { name: 'New game' })).toBeVisible();
  await expect(notice).toBeHidden();
});

test('choosing alcohol-free leaves only alcohol-free games', async ({ page }) => {
  await page.goto('/new');
  await answerNotice(page, 'alcohol-free');
  await expect(page.getByRole('radio', { name: 'With drinks' })).toBeDisabled();
  await expect(page.getByRole('radio', { name: 'Alcohol-free' })).toBeChecked();
});

test('water is suggested at 5 sips and stopping at 10, and stopping sticks', async ({ page }) => {
  await startGame(page, 'Kings Cup');
  const takeFive = async () => {
    for (let i = 0; i < 5; i++) {
      await tile(page, 'Ana').click();
      await page.getByRole('button', { name: 'Broke a rule: give 1 sip' }).click();
      await expect(tile(page, 'Ana')).toContainText(`owes ${i + 1} sip`);
    }
    await tile(page, 'Ana').click();
    await page.getByRole('button', { name: 'Took 5 sips' }).click();
  };

  await takeFive();
  await expect(page.getByRole('dialog', { name: 'Water for Ana' })).toBeVisible();
  await page.getByRole('button', { name: 'Had some water' }).click();
  await takeFive();
  await expect(page.getByRole('dialog', { name: 'Time to stop, Ana?' })).toBeVisible();
  await page.getByRole('button', { name: 'No more sips for me' }).click();
  await expect(tile(page, 'Ana')).toContainText('no sips');
});

test('someone can play without sips from the start', async ({ page }) => {
  await page.goto('/new');
  await answerNotice(page);
  await addPlayers(page, ['Ana', 'Ben']);
  await page.getByRole('checkbox', { name: 'Ben takes sips' }).uncheck();
  await page.getByRole('button', { name: 'Start the game' }).click();
  await expect(tile(page, 'Ben')).toContainText('no sips');
});

test('the safety page can be read before answering the notice', async ({ page }) => {
  await page.goto('/safety');
  await expect(page.getByRole('heading', { name: 'Get help now if someone' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
