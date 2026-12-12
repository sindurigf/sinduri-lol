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
