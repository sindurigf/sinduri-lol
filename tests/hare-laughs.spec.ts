import { expect, test, type Page } from './test';
import { gotoSettled } from './settle';
import { DESKTOP_VIEWPORT } from './wcag';

const LOGO = 'header .logo-link';
const TILE = 'header .logo-tile';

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

  test('at 390px the rolling tile stays in the viewport and ends where it started', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await gotoSettled(page, '/');
    const tile = page.locator(TILE);
    const rest = await tile.boundingBox();
    if (!rest) throw new Error('The tile has no box.');
    await pressThrice(page);
    await expect
      .poll(
        () =>
          tile.evaluate(
            (el) =>
              el.getAnimations().filter((a) => !(a instanceof CSSTransition))
                .length,
          ),
        { message: 'Three presses on "/" do not roll the tile.' },
      )
      .toBe(1);
    const widest = await tile.evaluate((el) => {
      const [roll] = el
        .getAnimations()
        .filter((a) => !(a instanceof CSSTransition));
      if (!roll) throw new Error('The tile has no roll animation.');
      const duration = Number(roll.effect?.getTiming().duration);
      roll.pause();
      let right = 0;
      for (let t = 0; t <= duration; t += duration / 50) {
        roll.currentTime = t;
        right = Math.max(right, el.getBoundingClientRect().right);
      }
      roll.finish();
      return right;
    });
    expect(
      widest,
      'The rolling tile leaves the 390px viewport.',
    ).toBeLessThanOrEqual(390);
    await expect
      .poll(() => tile.evaluate((el) => el.getAnimations().length))
      .toBe(0);
    await page.mouse.move(0, 799);
    await page.locator(LOGO).blur();
    await expect
      .poll(() => tile.boundingBox(), {
        message: 'The tile does not return to its place.',
      })
      .toEqual(rest);
    await expect(page.locator(LOGO)).toHaveAccessibleName('sinduri.lol');
  });

  test('under reduced motion the tile does not move', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoSettled(page, '/');
    await pressThrice(page);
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
