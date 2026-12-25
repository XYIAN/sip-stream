import { expect, test, type Page } from '@playwright/test';
import { playToTheEnd, startGame, tile } from './support';

test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'Only Chromium lets a test cut the network under a service worker'
);

async function readyForOffline(page: Page) {
  await page.goto('/');
  await page.evaluate(async () => {
    const { active } = await navigator.serviceWorker.ready;
    if (active?.state === 'activated') return;
    await new Promise(resolve =>
      active?.addEventListener('statechange', () => active.state === 'activated' && resolve(null))
    );
  });
}

test('every screen opens with no network, even ones never visited', async ({ page, context }) => {
  await readyForOffline(page);
  await context.setOffline(true);
  const reachable = await page.evaluate(() =>
    fetch('/sitemap.xml', { cache: 'no-store' }).then(
      () => true,
      () => false
    )
  );
  expect(reachable, 'the network must really be off').toBe(false);

  for (const [path, title] of [
    ['/new', 'New game'],
    ['/play', 'Play'],
    ['/deck', 'Your cards'],
    ['/past', 'Past games'],
    ['/safety', 'Playing safely'],
    ['/', 'SipStream'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  }
  const icons = await page.evaluate(() => document.fonts.load('16px primeicons'));
  expect(icons).toHaveLength(1);
});

test('a whole game can be played with no network', async ({ page, context }) => {
  test.setTimeout(90_000);
  await readyForOffline(page);
  await context.setOffline(true);
  await startGame(page, 'Custom Deck');
  await expect(tile(page, 'Ana')).toBeVisible();
  expect(await playToTheEnd(page)).toBe(14);
  await page.getByRole('link', { name: 'Home' }).click();
  await page.getByRole('link', { name: 'Past games' }).click();
  await expect(page.getByRole('heading', { name: 'Custom Deck' })).toBeVisible();
});

test('links still open when the connection stalls', async ({ page, context }) => {
  await readyForOffline(page);
  let stalled = 0;
  await context.route(/_rsc=|\/past$/, () => void stalled++);
  await page.reload();
  await page.getByRole('button', { name: 'We are all of legal age' }).click();
  await page.getByRole('link', { name: 'Past games' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Past games' })).toBeVisible({
    timeout: 10_000,
  });
  expect(stalled).toBeGreaterThan(0);
});

test('it can be installed', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'SipStream', display: 'standalone', start_url: '/' });
  for (const { src } of manifest.icons) expect((await request.get(src)).status()).toBe(200);
});

test('a new version waits to be accepted, then clears out the old one', async ({ page }) => {
  await readyForOffline(page);
  await page.reload();
  await page.getByRole('button', { name: 'We are all of legal age' }).click();
  const inCharge = () => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL);
  await page.evaluate(() => caches.open('sipstream-old'));

  // A different address makes the browser treat the same script as a newer version.
  await page.evaluate(() => navigator.serviceWorker.register('/sw.js?newer'));
  const update = page.getByRole('button', { name: 'Update now' });
  await expect(update).toBeVisible();
  expect(await inCharge()).toMatch(/sw\.js$/);

  // Accepting reloads the page once the new version has taken over.
  await Promise.all([page.waitForEvent('load'), update.click()]);
  await expect.poll(inCharge).toMatch(/newer$/);
  expect(await page.evaluate(() => caches.keys())).not.toContain('sipstream-old');
});

test('an update accepted in one tab can still be accepted in another', async ({
  page,
  context,
}) => {
  await readyForOffline(page);
  await page.reload();
  await page.getByRole('button', { name: 'We are all of legal age' }).click();
  const second = await context.newPage();
  await second.goto('/');
  await page.evaluate(() => navigator.serviceWorker.register('/sw.js?newer'));
  const update = (tab: Page) => tab.getByRole('button', { name: 'Update now' });
  await expect(update(second)).toBeVisible();
  await Promise.all([page.waitForEvent('load'), update(page).click()]);
  await Promise.all([second.waitForEvent('load'), update(second).click()]);
});
