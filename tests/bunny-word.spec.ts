import { expect, test, type Page } from './test';
import { DESKTOP_VIEWPORT, MIN_TARGET } from './wcag';
import { BUNNY_WORD } from '../src/lib/bunny-word';

/** Keyboard Surprises (src/scripts/bunny-word.ts): a character key shortcut with an off switch, SC 2.1.4. */
const ROUTE = '/';
const FORM_ROUTE = '/contact';
const SWITCH_NAME = 'Keyboard Surprises';
/* ms: longer than the latest launch delay, so a fountain that started would have shown. */
const SETTLE_MS = 1_200;
/* The fountain's 12 rabbits and 24 confetti pieces (src/scripts/bunny-word-run.ts). */
const FOUNTAIN_PIECES = 36;

const openMenu = async (page: Page) => {
  await page.locator('.theme-switch[popovertarget="theme-menu"]').click();
  await expect(page.locator('#theme-menu')).toBeVisible();
};

const rabbits = (page: Page) => page.locator('.bunny-word');

test.describe('keyboard surprises', () => {
  test.use({ viewport: DESKTOP_VIEWPORT, colorScheme: 'dark' });

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('the switch is labelled, on by default, reached by keyboard and remembered', async ({
    page,
  }) => {
    await page.goto(ROUTE);
    await openMenu(page);
    const toggle = page
      .locator('#theme-menu')
      .getByRole('checkbox', { name: SWITCH_NAME });
    await expect(toggle, 'Keyboard Surprises starts on.').toBeChecked();
    await expect(page.getByRole('radio', { name: 'System' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(
      toggle,
      'Tab from the theme radios must reach the switch.',
    ).toBeFocused();
    const row = await page
      .locator('#theme-menu .keyboard-surprises')
      .boundingBox();
    expect(
      row?.height,
      'The switch row is a 44px target.',
    ).toBeGreaterThanOrEqual(MIN_TARGET);
    await page.keyboard.press('Space');
    await expect(toggle).not.toBeChecked();
    await page.reload();
    await expect(
      page.locator('#theme-menu [data-bunny-word]'),
      'The off choice must survive a reload.',
    ).not.toBeChecked();
  });

  test('typing bunny sends a fountain hidden from assistive technology that take no pointer', async ({
    page,
  }) => {
    await page.goto(ROUTE);
    await page.keyboard.type(BUNNY_WORD);
    await expect(rabbits(page).first()).toBeAttached();
    for (const rabbit of await rabbits(page).all()) {
      await expect(rabbit).toHaveAttribute('aria-hidden', 'true');
      await expect(rabbit).toHaveCSS('pointer-events', 'none');
    }
    await expect(
      rabbits(page),
      'Every piece must leave once the fountain ends.',
    ).toHaveCount(0, { timeout: 5_000 });
  });

  test('typing bunny again mid-fountain starts no second one', async ({
    page,
  }) => {
    await page.goto(ROUTE);
    await page.keyboard.type(BUNNY_WORD);
    await expect(rabbits(page)).toHaveCount(FOUNTAIN_PIECES);
    await page.keyboard.type(BUNNY_WORD);
    await expect(
      rabbits(page),
      'A second word during a fountain must not add pieces.',
    ).toHaveCount(FOUNTAIN_PIECES);
    await expect(rabbits(page)).toHaveCount(0, { timeout: 5_000 });
  });

  test('with the switch off, typing bunny sends nothing', async ({ page }) => {
    await page.goto(ROUTE);
    await openMenu(page);
    await page
      .locator('#theme-menu')
      .getByRole('checkbox', { name: SWITCH_NAME })
      .uncheck();
    await page.keyboard.press('Escape');
    await page.keyboard.type(BUNNY_WORD);
    await page.waitForTimeout(SETTLE_MS);
    await expect(
      rabbits(page),
      'Switched off, the word must do nothing.',
    ).toHaveCount(0);
  });

  test('typing bunny in a form field sends nothing', async ({ page }) => {
    await page.goto(FORM_ROUTE);
    const field = page.locator('main input:not([type="hidden"])').first();
    await field.click();
    await page.keyboard.type(BUNNY_WORD);
    await expect(field).toHaveValue(BUNNY_WORD);
    await page.waitForTimeout(SETTLE_MS);
    await expect(
      rabbits(page),
      'Text typed in a field must not count as the word.',
    ).toHaveCount(0);
  });

  test('nothing starts under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(ROUTE);
    await page.keyboard.type(BUNNY_WORD);
    await page.waitForTimeout(SETTLE_MS);
    await expect(
      rabbits(page),
      'Reduced motion must not start the fountain.',
    ).toHaveCount(0);
  });
});
