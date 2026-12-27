import { expect, test, type Page } from './test';
import { AA_TEXT, AAA_TEXT, PAGE_HELPERS } from './contrast';
import { gotoSettled } from './settle';
import { SAMPLED_ROUTES } from './routes';

/* A throw sampled mid-transition reads fainter than at rest; a cancelled transition has ended too. */
const transitionsDone = (page: Page) =>
  page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.finished),
    ).then(() => true),
  );

/*
 * The site's rule for red, above SC 1.4.11: every red edge or throw is
 * 4.5:1 or more on the ground it sits on in dark mode, 7:1 in light mode. On
 * gold that means ink. A `/brand` sample keeps the floor of the mode it shows.
 */
const RED_FLOOR = { dark: AA_TEXT, light: AAA_TEXT } as const;

for (const colorScheme of ['dark', 'light'] as const) {
  const floor = RED_FLOOR[colorScheme];
  test.describe(`${colorScheme} mode: every red is at least ${floor}:1 on its ground`, () => {
    test.use({ colorScheme });

    for (const route of SAMPLED_ROUTES) {
      test(route, async ({ page }) => {
        await gotoSettled(page, route);
        await transitionsDone(page);
        const { found, faint } = (await page.evaluate(`(() => {
          ${PAGE_HELPERS}
          const root = getComputedStyle(document.documentElement);
          const toRgb = (hex) => {
            const h = hex.trim().replace('#', '');
            return [0, 2, 4].map((at) => parseInt(h.slice(at, at + 2), 16)).join(',');
          };
          const reds = new Set(
            ['--color-red', '--color-light-red-text'].map((name) => toRgb(root.getPropertyValue(name))),
          );
          const floors = ${JSON.stringify(RED_FLOOR)};
          const floorFor = (el) => {
            const sample = el.closest('.mode-dark, .mode-light');
            if (!sample) return ${floor};
            return sample.classList.contains('mode-dark') ? floors.dark : floors.light;
          };
          const key = (c) => [c.r, c.g, c.b].join(',');
          const colorsIn = (value) => (value.match(/rgba?\\([^)]+\\)/g) || []).map(parse).filter((c) => c && c.a > 0);
          let found = 0;
          const faint = [];
          for (const el of document.querySelectorAll('body *')) {
            if (el.closest('.table-scroll [data-sample]')) continue;
            const box = el.getBoundingClientRect();
            if (box.width === 0 || box.height === 0) continue;
            const style = getComputedStyle(el);
            if (style.visibility === 'hidden') continue;
            const outer = style.boxShadow === 'none' ? [] : style.boxShadow.split(/,(?![^(]*\\))/);
            const marks = [
              ...outer.map((part) => ({ inset: part.includes('inset'), colors: colorsIn(part) })),
              ...['Top', 'Right', 'Bottom', 'Left']
                .filter((side) => parseFloat(style['border' + side + 'Width']) > 0)
                .map((side) => ({ inset: false, colors: colorsIn(style['border' + side + 'Color']) })),
            ];
            for (const { inset, colors } of marks) {
              for (const color of colors.filter((c) => reds.has(key(c)))) {
                const ground = effectiveBackground(inset ? el : el.parentElement);
                if (!ground) continue;
                found += 1;
                const measured = ratio(over(color, ground), ground);
                if (measured < floorFor(el)) {
                  let source = inset ? el : el.parentElement;
                  while (source && getComputedStyle(source).backgroundColor === 'rgba(0, 0, 0, 0)') source = source.parentElement;
                  faint.push(
                    [
                      describe(el) + ' ' + measured.toFixed(2),
                      'mark: ' + (inset ? style.boxShadow : style.boxShadow + ' / border ' + style.borderColor),
                      'ground: rgba(' + [ground.r, ground.g, ground.b, ground.a].join(', ') + ') from ' + (source ? describe(source) : 'none'),
                      'readyState: ' + document.readyState + ', data-theme: ' + document.documentElement.dataset.theme,
                    ].join('; '),
                  );
                }
              }
            }
          }
          return { found, faint: [...new Set(faint)] };
        })()`)) as { found: number; faint: string[] };
        if (route === '/')
          expect(found, 'no red edge or throw found on /').toBeGreaterThan(0);
        expect(
          faint,
          `red below ${floor}:1 on its ground on ${route} in ${colorScheme} mode`,
        ).toEqual([]);
      });
    }
  });
}
