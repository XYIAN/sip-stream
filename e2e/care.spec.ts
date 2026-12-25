import { expect, test } from '@playwright/test';
import { addPlayers, answerNotice, giveSips, startGame, tile } from './support';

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
    await giveSips(page, 'Ana', 5);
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

test('a double tap on one prompt does not answer the next', async ({ page }) => {
  await startGame(page, 'Kings Cup');
  await giveSips(page, 'Ana', 5);
  await giveSips(page, 'Ben', 5);
  await page.getByRole('button', { name: 'Everyone took theirs' }).click();
  await expect(page.getByRole('dialog', { name: 'Water for Ana' })).toBeVisible();
  await page.getByRole('button', { name: 'Had some water' }).dblclick();
  await page.waitForTimeout(600);
  await expect(page.getByRole('dialog', { name: 'Water for Ben' })).toBeVisible();
});

test('an alcohol-free game says so on the table', async ({ page }) => {
  await startGame(page, 'Kings Cup');
  await expect(page.getByText('Alcohol-free:')).toHaveCount(0);
  await page.getByRole('button', { name: 'Game menu' }).click();
  await page.getByRole('button', { name: 'Go alcohol-free' }).click();
  await expect(page.getByText('Alcohol-free: a sip is a sip of your soft drink.')).toBeVisible();
});

test('someone can play without sips from the start', async ({ page }) => {
  await page.goto('/new');
  await answerNotice(page);
  await addPlayers(page, ['Ana', 'Ben']);
  await page.getByRole('checkbox', { name: 'Ben takes sips' }).uncheck();
  await page.getByRole('button', { name: 'Start the game' }).click();
  await expect(tile(page, 'Ben')).toContainText('no sips');
});

test('the notice leads to the safety page and back', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /Playing safely/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Get help now if someone' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole('dialog', { name: 'Adults only' })).toBeVisible();
});

test('the safety page can be read before answering the notice', async ({ page }) => {
  await page.goto('/safety');
  await expect(page.getByRole('heading', { name: 'Get help now if someone' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
