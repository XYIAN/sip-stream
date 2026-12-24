import { expect, test } from '@playwright/test';
import { startGame } from './support';

test('the app talks to nobody but its own site', async ({ page, baseURL }) => {
  const elsewhere: string[] = [];
  page.on('request', request => {
    const { origin, protocol } = new URL(request.url());
    if (protocol.startsWith('http') && origin !== baseURL) elsewhere.push(request.url());
  });
  page.on('websocket', socket => elsewhere.push(socket.url()));

  await startGame(page, 'Kings Cup');
  for (const path of ['/', '/deck', '/past', '/safety']) {
    await page.goto(path);
    await expect(page.getByText('Connection failed')).toHaveCount(0);
  }
  expect(elsewhere).toEqual([]);
});

test('old addresses lead somewhere useful', async ({ page }) => {
  for (const [from, to] of [
    ['/create', '/new'],
    ['/login', '/'],
    ['/friends', '/'],
    ['/notifications', '/'],
    ['/abc-123/dashboard', '/play'],
    ['/abc-123/history', '/past'],
  ]) {
    await page.goto(from);
    expect(new URL(page.url()).pathname).toBe(to);
  }
});

test('unreadable saved data does not break the app', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sipstream:data', '{broken'));
  await page.goto('/');
  await expect(page.getByRole('dialog', { name: 'Adults only' })).toBeVisible();
});

test('play goes on, with a warning, when the browser refuses to save', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
  });
  await startGame(page, 'Kings Cup');
  await expect(page.getByText('will not let SipStream save')).toBeVisible();
  await page.getByRole('button', { name: 'Draw a card' }).click();
  await expect(page.getByRole('article')).toBeVisible();
});
