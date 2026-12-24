import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { answerNotice, startGame, tile } from './support';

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

test('every target is at least 44 by 44, and nothing scrolls sideways', async ({ page }) => {
  await startGame(page, 'Kings Cup', ['Ana', 'Ben', 'Bartholomew Long']);
  for (const path of ['/', '/new', '/play', '/deck', '/safety']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const problems = await page.evaluate(() => {
      const small = [...document.querySelectorAll('button, a.button, a.icon-button, label.segment')]
        .filter(element => {
          const { width, height } = element.getBoundingClientRect();
          return width > 0 && (width < 44 || height < 44);
        })
        .map(element => element.textContent);
      const { scrollWidth, clientWidth } = document.documentElement;
      return scrollWidth > clientWidth ? [...small, 'scrolls sideways'] : small;
    });
    expect.soft(problems, path).toEqual([]);
  }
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
