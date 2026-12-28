import { expect, test } from './test';
import { AA_TEXT, PAGE_HELPERS } from './contrast';
import { gotoSettled } from './settle';
import { CONTENTS_POST_ROUTE, TALK_ROUTES } from './routes';
import { CHROMIUM_ONLY } from './tags';

/** A4 at 96 dpi, the page the talk prints on in tests; any page size behaves the same. */
const A4 = { width: 794, height: 1123 } as const;
/** A PDF page object; `/Type /Pages` is the tree root, not a page. */
const PDF_PAGE = /\/Type\s*\/Page(?!s)/g;

test.use({ viewport: A4 });

/* SC 1.3.2: each slide is one printed page, the cover included, with nothing spilled onto a blank one. */
for (const route of TALK_ROUTES) {
  test(`${route} prints one slide per page`, async ({ page }) => {
    await gotoSettled(page, route);
    await page.emulateMedia({ media: 'print' });
    const slides = await page.evaluate(() =>
      [...document.querySelectorAll('.slide')].map((slide) => {
        const box = slide.getBoundingClientRect();
        return { top: box.top + scrollY, left: box.left, height: box.height };
      }),
    );
    expect(slides.length, `${route} has no slides`).toBeGreaterThan(0);
    slides.forEach((slide, index) => {
      expect(
        slide.top,
        `slide ${index + 1} does not start at its page's top`,
      ).toBeCloseTo(index * A4.height, 0);
      expect(
        slide.height,
        `slide ${index + 1} is not one page tall`,
      ).toBeCloseTo(A4.height, 0);
      expect(
        slide.left,
        `slide ${index + 1} is moved off its page's edge`,
      ).toBeGreaterThanOrEqual(0);
    });
  });

  test(
    `${route} prints no page that holds no slide`,
    CHROMIUM_ONLY,
    async ({ page }) => {
      await gotoSettled(page, route);
      const slides = await page.locator('.slide').count();
      const pdf = (
        await page.pdf({ width: `${A4.width}px`, height: `${A4.height}px` })
      ).toString('latin1');
      expect(
        pdf.match(PDF_PAGE)?.length,
        `${route} prints a page that holds no slide`,
      ).toBe(slides);
    },
  );
}

/* SC 1.3.1: a printed post keeps its contents list; a closed disclosure would print only its summary. */
test('a post prints its In This Post list open', async ({ page }) => {
  await gotoSettled(page, CONTENTS_POST_ROUTE);
  await page.emulateMedia({ media: 'print' });
  const contents = page.locator('details[data-post-contents]');
  await expect(contents, 'the contents are closed on paper').toHaveAttribute(
    'open',
    '',
  );
  await expect(
    contents.getByRole('link').first(),
    'the contents links do not print',
  ).toBeVisible();
});

/** The post that holds the pillar wall (`.pillar-wall` in prose.css). */
const PILLAR_POST = '/blog/open-source-is-not-just-code/';

/* SC 1.3.2: a raised brick splits across pages, so print lays the wall flat, without its throw. */
test('a pillar wall prints flat, with text and no split bricks', async ({
  page,
}) => {
  await gotoSettled(page, PILLAR_POST);
  await page.emulateMedia({ media: 'print' });
  const wall = await page.locator('.pillar-wall').evaluate((list) => ({
    throws: [...list.children].filter(
      (brick) => getComputedStyle(brick).boxShadow !== 'none',
    ).length,
    bricks: [...list.children].map((brick) => {
      const style = getComputedStyle(brick);
      return { translate: style.translate, breakInside: style.breakInside };
    }),
  }));
  expect(wall.throws, 'a brick keeps its throw on paper').toBe(0);
  expect(wall.bricks.length, 'the wall has no bricks').toBeGreaterThan(0);
  for (const brick of wall.bricks) {
    expect(brick.translate, 'a brick stays raised on paper').toBe('none');
    expect(brick.breakInside, 'a brick can split across pages').toBe('avoid');
  }
});

/* Browsers drop backgrounds on paper, so letters painted by one would print as nothing. */
test("dark mode's homepage name prints as letters, not as a clipped background", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await gotoSettled(page, '/');
  const nameFill = () =>
    page
      .getByRole('heading', { level: 1 })
      .evaluate((name) =>
        getComputedStyle(name).getPropertyValue('-webkit-text-fill-color'),
      );
  expect(await nameFill(), 'the name has no clipped background').toBe(
    'rgba(0, 0, 0, 0)',
  );
  await page.emulateMedia({ media: 'print' });
  expect(await nameFill(), 'the name prints transparent').not.toBe(
    'rgba(0, 0, 0, 0)',
  );
});

for (const colorScheme of ['dark', 'light'] as const)
  test(`the homepage name prints in ink that reads in ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await gotoSettled(page, '/');
    await page.emulateMedia({ colorScheme, media: 'print' });
    const ratios = await page.evaluate<Record<string, number>>(`(() => {
    ${PAGE_HELPERS}
    const paint = (selector, property) =>
      parse(getComputedStyle(document.querySelector(selector))[property]);
    /* Firefox prints in light mode, where the window and sun have no fill. */
    const paper = { r: 255, g: 255, b: 255, a: 1 };
    const name = paint('.hero-plate span:last-child', 'webkitTextFillColor');
    return {
      paper: ratio(name, paper),
      window: ratio(name, over(paint('.hero-window', 'backgroundColor'), paper)),
      sun: ratio(name, over(paint('.hero-sun', 'backgroundColor'), paper)),
    };
  })()`);
    for (const [ground, value] of Object.entries(ratios)) {
      expect(
        value,
        `the printed name is too faint on the ${ground}`,
      ).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

/* A printer drops fills unless told to keep them, and light words then stand on white paper. */
for (const route of ['/', '/career'])
  test(`${route} keeps the fill under words too light for paper in light mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await gotoSettled(page, route);
    await page.emulateMedia({ colorScheme: 'light', media: 'print' });
    const words = await page.evaluate<
      { text: string; ratio: number; keepsFill: boolean }[]
    >(`(() => {
    ${PAGE_HELPERS}
    const paper = { r: 255, g: 255, b: 255 };
    return [...document.querySelectorAll('main *')]
      .filter((el) =>
        el.checkVisibility() &&
        [...el.childNodes].some((node) => node.nodeType === 3 && node.data.trim()))
      .map((el) => {
        const style = getComputedStyle(el);
        return {
          text: el.textContent.trim().slice(0, 40),
          ratio: ratio(parse(style.color), paper),
          keepsFill: style.printColorAdjust === 'exact',
        };
      });
  })()`);
    expect(words.length, `no words found on ${route}`).toBeGreaterThan(0);
    expect(
      words.filter((word) => word.ratio < AA_TEXT && !word.keepsFill),
      'light words lose the dark fill under them in print',
    ).toEqual([]);
  });
