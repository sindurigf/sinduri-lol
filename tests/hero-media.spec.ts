import sharp from 'sharp';
import { expect, test, type Page } from './test';
import { gotoSettled } from './settle';
import { NO_WEBKIT } from './tags';

/* The hero canvas follows forced colors switched on and off, a media change that resizes nothing. */
const HERO_ROUTE = '/';
const VIEWPORT = { width: 1280, height: 720 } as const;

test.describe('the hero after a media change', () => {
  test.use({ viewport: VIEWPORT, reducedMotion: 'reduce' });

  test('is hidden in forced colors and shown again after them', async ({
    page,
  }) => {
    await gotoSettled(page, HERO_ROUTE);
    const field = page.locator('.hero-field');

    await page.emulateMedia({ forcedColors: 'active' });
    await expect(field, 'a canvas cannot follow forced colors').toBeHidden();

    await page.emulateMedia({ forcedColors: 'none' });
    await expect(field).toBeVisible();
  });
});

/** Grey levels, of 255, that tell a letter from its ground. */
const INK = 128;
/** CSS pixels: the two lines hold different letters. */
const LETTER_TOLERANCE = 2;

/** Height in CSS pixels of the letters of each line of the name, read from pixels. */
const letterHeights = async (page: Page): Promise<readonly number[]> => {
  const heights: number[] = [];
  for (const line of await page.locator('.hero-plate span').all()) {
    const { data, info } = await sharp(await line.screenshot({ scale: 'css' }))
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const ground = data[0] ?? 0;
    const inked = Array.from({ length: info.height }, (_, row) =>
      data
        .subarray(row * info.width, (row + 1) * info.width)
        .some((value) => Math.abs(value - ground) > INK),
    );
    heights.push(inked.lastIndexOf(true) - inked.indexOf(true) + 1);
  }
  return heights;
};
/* Forced colors paint an opaque plate behind each line of text, which can cover the line above. */
test.describe('the name in forced colors', NO_WEBKIT, () => {
  test.use({ viewport: VIEWPORT, forcedColors: 'active' });

  for (const theme of ['dark', 'light'] as const)
    test(`shows both lines whole in ${theme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await gotoSettled(page, HERO_ROUTE);
      const [first = 0, last = 0] = await letterHeights(page);
      expect(first, 'the first line has no letters').toBeGreaterThan(0);
      expect(
        Math.abs(first - last),
        `the first line's letters are ${first}px tall and the last line's ${last}px`,
      ).toBeLessThanOrEqual(LETTER_TOLERANCE);
    });
});
