import { expect, test, type Page } from './test';

/** Curtain Call on a deck's last slide (src/scripts/curtain-call.ts): decoration only. */
const DECK = '/talks/open-source-is-not-just-code/';
const DESKTOP = { width: 1280, height: 800 };
const RUN_MS = 12_000;

const open = async (page: Page, reducedMotion: 'reduce' | 'no-preference') => {
  await page.emulateMedia({ reducedMotion });
  await page.goto(DECK);
  await expect(page.locator('[data-deck-ready]')).toBeAttached();
};

const lastSlide = (page: Page) => page.locator('.slide').last();

test.describe('curtain call', () => {
  test.use({ viewport: DESKTOP, colorScheme: 'dark' });

  test('plays once on the last slide, hidden from assistive technology, and leaves', async ({
    page,
  }) => {
    await open(page, 'no-preference');
    const stage = page.locator('.curtain-call');
    await expect(stage, 'Nothing must show before the last slide.').toHaveCount(
      0,
    );
    await page.keyboard.press('End');
    await expect(stage).toHaveAttribute('aria-hidden', 'true');
    await expect(stage).toHaveCSS('pointer-events', 'none');
    await expect(stage, 'The gag must leave once it ends.').toHaveCount(0, {
      timeout: RUN_MS,
    });
    await page.keyboard.press('Home');
    await page.keyboard.press('End');
    await expect(lastSlide(page)).toHaveAttribute('data-current', '');
    await expect(
      stage,
      'A second visit to the last slide must not play it again.',
    ).toHaveCount(0);
  });

  test('deck keys still turn slides while it plays', async ({ page }) => {
    await open(page, 'no-preference');
    await page.keyboard.press('End');
    await expect(page.locator('.curtain-call')).toBeAttached();
    await page.keyboard.press('ArrowLeft');
    await expect(
      page.locator('.slide').nth(-2),
      'Previous must turn the slide during the gag.',
    ).toHaveAttribute('data-current', '');
  });

  test('reduced motion plays nothing', async ({ page }) => {
    await open(page, 'reduce');
    await page.keyboard.press('End');
    await expect(lastSlide(page)).toHaveAttribute('data-current', '');
    await page.waitForLoadState('networkidle');
    await expect(
      page.locator('.curtain-call'),
      'Reduced motion must not start the gag.',
    ).toHaveCount(0);
  });

  test('reduced motion switched on mid-run removes it', async ({ page }) => {
    await open(page, 'no-preference');
    await page.keyboard.press('End');
    await expect(page.locator('.curtain-call')).toBeAttached();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.curtain-call')).toHaveCount(0);
  });

  test('print removes it', async ({ page }) => {
    await open(page, 'no-preference');
    await page.keyboard.press('End');
    await expect(page.locator('.curtain-call')).toBeAttached();
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
    await expect(page.locator('.curtain-call')).toHaveCount(0);
  });
});
