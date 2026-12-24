import { expect, type Page } from '@playwright/test';

export async function answerNotice(page: Page, answer: 'adults' | 'alcohol-free' = 'adults') {
  const name = answer === 'adults' ? 'We are all of legal age' : 'Play alcohol-free';
  await page.getByRole('dialog', { name: 'Adults only' }).getByRole('button', { name }).click();
}

export async function addPlayers(page: Page, names: string[]) {
  for (const name of names) {
    await page.getByLabel('Player name').fill(name);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByRole('button', { name: `Remove ${name}` })).toBeVisible();
  }
}

export async function startGame(page: Page, game: string, names = ['Ana', 'Ben', 'Cal']) {
  await page.goto('/new');
  await answerNotice(page);
  await page.getByRole('radio', { name: game }).check();
  await addPlayers(page, names);
  await page.getByRole('button', { name: 'Start the game' }).click();
  await expect(page.getByRole('button', { name: 'Draw a card' })).toBeVisible();
}

export const tile = (page: Page, name: string) =>
  page
    .getByRole('group', { name: /Players|Who is it/ })
    .getByRole('button', { name: new RegExp(`^${name}`) });

export async function giveSips(page: Page, name: string, count: number) {
  for (let i = 1; i <= count; i++) {
    await tile(page, name).click();
    await page.getByRole('button', { name: 'Broke a rule: give 1 sip' }).click();
    await expect(tile(page, name)).toContainText(`owes ${i} sip`);
  }
}

/** Plays until the game ends by itself, giving every choice to Ben. Returns the turns taken. */
export async function playToTheEnd(page: Page): Promise<number> {
  const over = page.getByRole('heading', { name: 'Game over' });
  const draw = page.getByRole('button', { name: 'Draw a card' });
  const endTurn = page.getByRole('button', { name: /is next$|Finish the game/ });
  const settle = page.getByRole('button', { name: 'Everyone took theirs' });
  const care = page.getByRole('dialog', { name: /Water for|Time to stop/ });
  await page.addLocatorHandler(care, () => care.getByRole('button').first().click(), {
    noWaitAfter: true,
  });

  for (let turns = 1; turns <= 60; turns++) {
    await draw.click();
    await expect(endTurn).toBeVisible();
    if (await page.getByRole('group', { name: 'Who is it?' }).isVisible()) {
      const ben = tile(page, 'Ben');
      if (await ben.isEnabled()) await ben.click();
    }
    await endTurn.click();
    await expect(over.or(draw)).toBeVisible();
    if (await over.isVisible()) return turns;
    if (turns % 3 === 0 && (await settle.isVisible())) await settle.click();
  }
  throw new Error('The game never ended');
}
