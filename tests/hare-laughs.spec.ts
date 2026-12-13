import { expect, test, type Page } from './test';
import { gotoSettled } from './settle';
import { DESKTOP_VIEWPORT } from './wcag';

const LOGO = 'header .logo-link';
const TILE = 'header .logo-tile';
const BUBBLE = 'header .hare-bubble';

const pressThrice = async (page: Page) => {
  /* Raw mouse clicks: a locator click waits for the pressed tile to settle, past the 1s window. */
  const box = await page.locator(LOGO).boundingBox();
  if (!box) throw new Error('The logo link has no box.');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < 3; i++)
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};

test.describe('the hare laughs', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(DESKTOP_VIEWPORT);
  });

  test('the bubble is hidden from assistive technology and takes no pointer', async ({
    page,
  }) => {
    await gotoSettled(page, '/');
    await pressThrice(page);
    const bubble = page.locator(BUBBLE);
    await expect(bubble, 'Three presses on "/" show no bubble.').toHaveCount(1);
    await expect(bubble).toHaveAttribute('aria-hidden', 'true');
    expect(
      await bubble.evaluate((el) => getComputedStyle(el).pointerEvents),
      'The bubble catches the pointer.',
    ).toBe('none');
    await expect(page.locator(LOGO)).toHaveAccessibleName('sinduri.lol');
  });

  test('at 390px the bubble rests clear of the report link and the logo rabbit', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await gotoSettled(page, '/');
    await pressThrice(page);
    const bubble = await page.locator(BUBBLE).boundingBox();
    if (!bubble) throw new Error('The bubble has no box.');
    const report = page.getByRole('link', {
      name: /Report an Accessibility Problem/,
    });
    for (const other of [report, page.locator('header .logo-rabbit')]) {
      const box = await other.boundingBox();
      if (!box) throw new Error('A checked element has no box.');
      const apart =
        bubble.x >= box.x + box.width ||
        box.x >= bubble.x + bubble.width ||
        bubble.y >= box.y + box.height ||
        box.y >= bubble.y + bubble.height;
      expect(
        apart,
        'The bubble rests on the report link or the logo rabbit.',
      ).toBe(true);
    }
  });

  test('under reduced motion the tile does not move', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoSettled(page, '/');
    await pressThrice(page);
    await expect(page.locator(BUBBLE)).toHaveCount(1);
    expect(
      await page.locator(TILE).evaluate((el) => el.getAnimations().length),
      'The tile animates under reduced motion.',
    ).toBe(0);
  });

  test('away from "/" the first press still goes home', async ({ page }) => {
    await gotoSettled(page, '/blog/');
    await page.locator(LOGO).click();
    await expect(page).toHaveURL(/\/$/);
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('a press on "/" keeps focus on the logo and returns to the top', async ({
    page,
  }) => {
    await gotoSettled(page, '/');
    await page.evaluate(() => window.scrollTo(0, 400));
    await page.locator(LOGO).focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator(LOGO)).toBeFocused();
  });
});
