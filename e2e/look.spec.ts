import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { answerNotice, giveSips, startGame, tile } from './support';

async function expectNoViolations(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const found = violations.map(({ id, nodes }) => `${screen}: ${id} at ${nodes[0].target}`);
  expect.soft(found).toEqual([]);
}

test.describe('axe finds nothing', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`in the ${colorScheme} theme`, async ({ page }) => {
      test.setTimeout(60_000);
      await page.emulateMedia({ colorScheme });
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
      await expect(page.getByRole('dialog', { name: 'Adults only' })).toBeVisible();
      await expectNoViolations(page, 'notice');
      await startGame(page, 'Kings Cup');
      await expectNoViolations(page, 'table');
      await page.getByRole('button', { name: 'Draw a card' }).click();
      await expectNoViolations(page, 'card');
      await tile(page, 'Ana').first().scrollIntoViewIfNeeded();
      await page.getByRole('button', { name: 'Game menu' }).click();
      await expectNoViolations(page, 'menu');
      await page.getByRole('button', { name: 'End the game' }).click();
      await expect(page.getByRole('heading', { name: 'Game over' })).toBeFocused();
      await expectNoViolations(page, 'game over');
      for (const path of ['/', '/new', '/deck', '/past', '/safety', '/nowhere']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expectNoViolations(page, path);
      }
      await page.goto('/deck');
      await page.getByRole('button', { name: 'Add a card' }).click();
      await expectNoViolations(page, 'card form');
    });
  }
});

test('a turn can be played with the keyboard alone', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari tabs to buttons only when the user turns that on');
  await startGame(page, 'Never Have I Ever');
  const draw = page.getByRole('button', { name: 'Draw a card' });
  await draw.focus();
  await page.keyboard.press('Enter');
  const done = page.getByRole('button', { name: 'Done. Ben is next' });
  await expect(done).toBeFocused();

  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+Tab');
  await expect(tile(page, 'Ana')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(tile(page, 'Ana')).toHaveAttribute('aria-pressed', 'true');
  await done.focus();
  await page.keyboard.press('Enter');
  await expect(tile(page, 'Ana')).toContainText('owes 1 sip');
});

test('closing a sheet gives focus back to what opened it', async ({ page }) => {
  await startGame(page, 'Kings Cup');
  await tile(page, 'Ben').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Ben' }).getByRole('button').first()).toBeFocused();
  // PrimeReact listens for Escape a moment after it moves the focus, so one press can be too early.
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 500 });
  }).toPass({ timeout: 5_000 });
  await expect(tile(page, 'Ben')).toBeFocused();
});

test('focus moves to the main button when what held it is gone', async ({ page }) => {
  await startGame(page, 'Kings Cup');
  const draw = page.getByRole('button', { name: 'Draw a card' });
  await tile(page, 'Cal').click();
  await page.getByRole('button', { name: 'Leave the game' }).click();
  await expect(draw).toBeFocused();

  await giveSips(page, 'Ana', 5);
  await page.getByRole('button', { name: 'Everyone took theirs' }).click();
  await expect(page.getByRole('button', { name: 'Had some water' })).toBeFocused();
  await page.getByRole('button', { name: 'Had some water' }).click();
  await expect(draw).toBeFocused();
});

test('every screen has its own title', async ({ page }) => {
  for (const [path, title] of [
    ['/', 'SipStream'],
    ['/new', 'New game | SipStream'],
    ['/play', 'Play | SipStream'],
    ['/deck', 'Your cards | SipStream'],
    ['/past', 'Past games | SipStream'],
    ['/safety', 'Playing safely | SipStream'],
  ]) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
  }
});

test('the auto theme follows the system in the middle of a game', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await startGame(page, 'Kings Cup');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('every target is at least 44 by 44, and nothing scrolls sideways', async ({ page }) => {
  const check = async (screen: string) => {
    const problems = await page.evaluate(() => {
      const small = [...document.querySelectorAll('button, a, summary, label:has(input)')]
        .filter(element => {
          const { width, height } = element.getBoundingClientRect();
          return width > 0 && (width < 44 || height < 44);
        })
        .map(element => element.textContent);
      const { scrollWidth, clientWidth } = document.documentElement;
      return scrollWidth > clientWidth ? [...small, 'scrolls sideways'] : small;
    });
    expect.soft(problems, screen).toEqual([]);
  };

  await page.goto('/');
  await expect(page.getByRole('dialog', { name: 'Adults only' })).toBeVisible();
  await check('notice');
  await startGame(page, 'Custom Deck', ['Ana', 'Ben', 'Bartholomew Long']);
  for (const path of ['/', '/new', '/play', '/deck', '/safety']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await check(path);
  }
  await page.goto('/play');
  await page.getByRole('button', { name: 'Draw a card' }).click();
  await page.getByRole('button', { name: 'Game menu' }).click();
  await check('menu');
  await page.getByRole('button', { name: 'End the game' }).click();
  await expect(page.getByRole('heading', { name: 'Game over' })).toBeVisible();
  await check('game over');
});

test('the main button stays within reach of a thumb', async ({ page }) => {
  await startGame(page, 'Kings Cup', ['Ana', 'Ben', 'Cal', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal']);
  const box = await page.getByRole('button', { name: 'Draw a card' }).boundingBox();
  const { height } = page.viewportSize()!;
  expect(box!.y).toBeGreaterThan(height * 0.75);
  expect(box!.y + box!.height).toBeLessThanOrEqual(height);
});

test('theme and motion choices are remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await answerNotice(page);
  await page.getByText('Light', { exact: true }).click();
  await page.getByText('Off', { exact: true }).click();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(html).toHaveAttribute('data-motion', 'off');
});

test('cards are dealt with motion, and not when motion is off or reduced', async ({ page }) => {
  const animation = () =>
    page.getByRole('article').evaluate(card => getComputedStyle(card).animationName);
  await startGame(page, 'Kings Cup');
  await page.getByRole('button', { name: 'Draw a card' }).click();
  expect(await animation()).toBe('deal');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await animation()).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('html').evaluate(html => (html.dataset.motion = 'off'));
  expect(await animation()).toBe('none');
});
