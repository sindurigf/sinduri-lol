import { test, expect } from './test';
import { gotoSettled } from './settle';
import { builtHtml, POST_ROUTES, TALK_ROUTES } from './routes';
import { NODE } from './tags';

/*
 * The close row's eyebrow sticker sits across the row's top edge; it must never
 * cover the row's text, and its rabbit no text at all. The row's colors are
 * walked by tests/gold-surface.spec.ts.
 */

/** Every route whose page ends on a CloseRow; the census below keeps it honest. */
const CLOSE_ROW_ROUTES = [
  '/',
  '/about',
  '/blog',
  ...POST_ROUTES,
  '/brand',
  '/career',
  '/contact/sent',
  '/credits',
  '/talks',
  ...TALK_ROUTES,
];

/* Where the row's padding changes, measured on the tilted box. */
const STICKER_WIDTHS = [305, 390, 1280] as const;

test('CLOSE_ROW_ROUTES lists every built page with a close row', NODE, () => {
  const found = [...builtHtml()]
    .filter(([, html]) => html.includes('data-close-row'))
    .map(([route]) => route)
    .sort();
  expect(found).toEqual([...CLOSE_ROW_ROUTES].sort());
});

/* One scheme: light-mode.css recolors `.sticker` and changes no size, border width or position. */
test.describe("the close row's sticker", () => {
  for (const route of CLOSE_ROW_ROUTES) {
    test(`${route} keeps its sticker off the text`, async ({ page }) => {
      for (const width of STICKER_WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await gotoSettled(page, route);
        const gap = await page.evaluate(() => {
          const sticker = document.querySelector('[data-close-row]');
          const link = sticker?.parentElement?.querySelector('a');
          if (!sticker || !link) return null;
          return (
            link.getBoundingClientRect().top -
            sticker.getBoundingClientRect().bottom
          );
        });

        expect(gap, `${route} has no close row sticker`).not.toBeNull();
        expect(
          gap!,
          `the sticker on ${route} at ${width}px runs ${(-gap!).toFixed(1)}px into the text`,
        ).toBeGreaterThanOrEqual(0);

        const covered = await page.evaluate(() => {
          const sticker = document.querySelector('[data-close-row]');
          const rabbit = [...(sticker?.querySelectorAll('img') ?? [])].find(
            (img) => img.getClientRects().length > 0,
          );
          if (!rabbit) return null;
          const art = rabbit.getBoundingClientRect();
          const walker = document.createTreeWalker(
            document.querySelector('main')!,
            NodeFilter.SHOW_TEXT,
          );
          const hits: string[] = [];
          while (walker.nextNode()) {
            const text = walker.currentNode.textContent?.trim();
            /* A closed details box still reports rects for its hidden text. */
            const shown = walker.currentNode.parentElement?.checkVisibility();
            if (!text || !shown) continue;
            const range = document.createRange();
            range.selectNodeContents(walker.currentNode);
            const over = [...range.getClientRects()].some(
              (line) =>
                line.width > 1 &&
                line.left < art.right &&
                line.right > art.left &&
                line.top < art.bottom &&
                line.bottom > art.top,
            );
            if (over) hits.push(text);
          }
          return hits;
        });
        expect(covered, `${route} has no close row rabbit`).not.toBeNull();
        expect(
          covered,
          `the close row's rabbit rests on text on ${route} at ${width}px`,
        ).toEqual([]);
      }
    });
  }
});
