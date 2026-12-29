import { expect, test, type Page } from './test';
import { gotoSettled } from './settle';
import { DESKTOP_VIEWPORT } from './wcag';

const LOGO = 'header .logo-link';
const TILE = 'header .logo-tile';
const SHOW = '.hare-laughs';
/* ms: the 4.7 second laugh, with room for a slow machine. */
const SHOW_MS = 12_000;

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

  test('at 390px the laugh is hidden from assistive technology, does not widen the page and leaves the logo as it was', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 390, height: 800 });
    await gotoSettled(page, '/');
    await pressThrice(page);
    const show = page.locator(SHOW);
    await expect(show, 'Three presses on "/" play nothing.').toHaveCount(1);
    await expect(show).toHaveAttribute('aria-hidden', 'true');
    await expect(show).toHaveCSS('pointer-events', 'none');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      'The laugh makes the page scroll sideways (SC 1.4.10).',
    ).toBeLessThanOrEqual(390);
    await expect(show, 'The laugh must leave.').toHaveCount(0, {
      timeout: SHOW_MS,
    });
    expect(
      await page
        .locator(`${TILE}, ${TILE} .logo-rabbit, ${LOGO} .meta`)
        .evaluateAll((parts) =>
          parts.map((part) => {
            const { transform, color } = (part as HTMLElement).style;
            return transform + color;
          }),
        ),
      'The laugh left the logo or its name changed.',
    ).toEqual(['', '', '']);
  });

  test('under reduced motion nothing plays', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoSettled(page, '/');
    await pressThrice(page);
    await page.waitForLoadState('networkidle');
    await expect(page.locator(SHOW)).toHaveCount(0);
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
