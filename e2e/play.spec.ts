import { expect, test } from '@playwright/test';
import { answerNotice, giveSips, playToTheEnd, startGame, tile } from './support';

test.describe('a whole game, start to finish', () => {
  for (const [game, least, most] of [
    ['Kings Cup', 4, 52],
    ['Never Have I Ever', 48, 48],
    ['Custom Deck', 14, 14],
  ] as const) {
    test(game, async ({ page }) => {
      test.setTimeout(90_000);
      await startGame(page, game);
      const turns = await playToTheEnd(page);
      expect(turns).toBeGreaterThanOrEqual(least);
      expect(turns).toBeLessThanOrEqual(most);

      await expect(page.getByRole('listitem').filter({ hasText: 'Ana' }).first()).toBeVisible();
      await page.goto('/past');
      await expect(page.getByRole('heading', { name: game })).toBeVisible();
    });
  }
});

test('a game survives closing the tab', async ({ page, context }) => {
  await startGame(page, 'Kings Cup');
  await page.getByRole('button', { name: 'Draw a card' }).click();
  const card = await page.getByRole('article').innerText();
  await page.close();

  const reopened = await context.newPage();
  await reopened.goto('/');
  await reopened.getByRole('link', { name: 'Back to Kings Cup' }).click();
  await expect(reopened.getByRole('article')).toHaveText(card, { useInnerText: true });
});

test('a sip can be given, taken, passed on and undone', async ({ page }) => {
  await startGame(page, 'Kings Cup');
  const give = async () => {
    await tile(page, 'Ana').click();
    await page.getByRole('button', { name: 'Broke a rule: give 1 sip' }).click();
  };
  await give();
  await give();
  await expect(tile(page, 'Ana')).toContainText('owes 2 sips');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(tile(page, 'Ana')).toContainText('owes 1 sip');
  await tile(page, 'Ana').click();
  await page.getByRole('button', { name: 'Pass on it' }).click();
  await expect(tile(page, 'Ana')).not.toContainText('owes');
});

test('people can join and leave part way', async ({ page }) => {
  await startGame(page, 'Never Have I Ever');
  await page.getByRole('button', { name: 'Game menu' }).click();
  await page.getByLabel('Player name').fill('Dee');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(tile(page, 'Dee')).toBeVisible();

  await tile(page, 'Ana').click();
  await page.getByRole('button', { name: 'Leave the game' }).click();
  await expect(tile(page, 'Ana')).toHaveCount(0);
  await expect(page.getByText('Ben, it is your turn')).toBeVisible();
});

test('playing again starts with who was at the table, as they were', async ({ page }) => {
  await startGame(page, 'Kings Cup');
  await tile(page, 'Ana').click();
  await page.getByRole('button', { name: 'Leave the game' }).click();
  await tile(page, 'Ben').click();
  await page.getByRole('button', { name: 'Play on without sips' }).click();
  await page.getByRole('button', { name: 'Game menu' }).click();
  await page.getByRole('button', { name: 'End the game' }).click();
  await page.getByRole('link', { name: 'Play again' }).click();
  await expect(page.getByRole('checkbox', { name: 'Ben takes sips' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Cal takes sips' })).toBeChecked();
  await expect(page.getByRole('checkbox')).toHaveCount(2);
});

test('a second tab follows along and does not cost the first its undo', async ({
  page,
  context,
}) => {
  await startGame(page, 'Kings Cup');
  const second = await context.newPage();
  await second.goto('/play');
  await giveSips(page, 'Ana', 1);
  await expect(tile(second, 'Ana')).toContainText('owes 1 sip');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(tile(page, 'Ana')).toContainText('all clear');
  await expect(tile(second, 'Ana')).toContainText('all clear');
});

test('the custom deck can be changed and is dealt', async ({ page }) => {
  await page.goto('/deck');
  await answerNotice(page);
  await page.getByRole('button', { name: 'Add a card' }).click();
  await page.getByRole('button', { name: 'Save card' }).click();
  await expect(page.getByText('Write what the card says.')).toBeVisible();
  await page.getByLabel('What the card says').fill('Hop on one foot');
  await page.getByLabel('Who takes the sips').selectOption({ label: 'Nobody, just for fun' });
  await page.getByRole('button', { name: 'Save card' }).click();
  await page.getByRole('button', { name: 'Hop on one foot' }).click();
  await page.getByLabel('What the card says').fill('Hop on both feet');
  await page.getByRole('button', { name: 'Save card' }).click();

  await page.getByRole('button', { name: 'Swap seats' }).click();
  await page.getByRole('button', { name: 'Delete card' }).click();
  await expect(page.getByText('Swap seats')).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('Hop on both feet')).toBeVisible();
});

test('starting needs two players with different names', async ({ page }) => {
  await page.goto('/new');
  await answerNotice(page);
  const start = page.getByRole('button', { name: 'Start the game' });
  await expect(start).toBeDisabled();
  const name = page.getByLabel('Player name');
  await name.fill('Ana');
  await name.press('Enter');
  await name.fill('ana');
  await name.press('Enter');
  await expect(page.getByRole('alert').filter({ hasText: 'already playing' })).toBeVisible();
  await expect(start).toBeDisabled();
  await name.fill('Ben');
  await name.press('Enter');
  await expect(start).toBeEnabled();
});
