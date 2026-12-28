import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from './test';
import { NODE } from './tags';
import { DIST_DIR } from './routes';
import { slideCountLabel } from '../src/lib/slides';

const TALKS_INDEX = join(DIST_DIR, 'talks', 'index.html');
const CARD = /<li class="card[^"]*">[\s\S]*?<\/li>/g;
/* A card's meta lines; the slide count is the last, after an optional event line. */
const META_LINE = /<span class="meta[^"]*">([^<]*)<\/span>/g;
const COUNT_LABEL = /^\d+ slides?$/;

test.describe('talk slide count label', NODE, () => {
  test('uses the singular for one slide and the plural otherwise', () => {
    expect(slideCountLabel(1), 'one slide reads "1 slide"').toBe('1 slide');
    expect(slideCountLabel(2), 'two slides read "2 slides"').toBe('2 slides');
    expect(slideCountLabel(0), 'zero slides read "0 slides"').toBe('0 slides');
  });
});

test.describe('talk index built HTML', NODE, () => {
  test('shows a slide count on every talk card', () => {
    expect(
      existsSync(TALKS_INDEX),
      `${TALKS_INDEX} is missing; run npm run build`,
    ).toBe(true);
    const html = readFileSync(TALKS_INDEX, 'utf8');
    const labels = [...html.matchAll(CARD)].map((card) =>
      ([...card[0].matchAll(META_LINE)].at(-1)?.[1] ?? '').trim(),
    );
    expect(labels.length, 'the talks index lists no cards').toBeGreaterThan(0);
    for (const label of labels) {
      expect(label, `card label "${label}" lacks a slide count`).toMatch(
        COUNT_LABEL,
      );
    }
  });
});

const TALKS_SOURCE = join('src', 'content', 'talks');
const DECK_FILE = 'slides.md';

/* The first plain line under the cover's `#` title, as written in the deck. */
const sourceSubtitle = (deck: string): string | undefined => {
  const cover = readFileSync(join(TALKS_SOURCE, deck, DECK_FILE), 'utf8')
    .split(/^---$/m)
    .slice(2, 3)
    .join('');
  const afterTitle = cover.split(/^# .*$/m)[1] ?? '';
  return afterTitle
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line !== '');
};

test.describe('talk index subtitle', NODE, () => {
  test("every talk card shows its deck's own subtitle", () => {
    const html = readFileSync(TALKS_INDEX, 'utf8');
    const decks = readdirSync(TALKS_SOURCE, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    expect(decks.length, 'no talk decks were found').toBeGreaterThan(0);
    const withSubtitle = decks.flatMap((deck) => {
      const subtitle = sourceSubtitle(deck);
      return subtitle === undefined ? [] : [{ deck, subtitle }];
    });
    expect(withSubtitle.length, 'no deck has a cover subtitle').toBeGreaterThan(
      0,
    );
    for (const { deck, subtitle } of withSubtitle) {
      const card = new RegExp(
        `<li class="card[^"]*">(?:(?!</li>)[\\s\\S])*href="/talks/${deck}/"(?:(?!</li>)[\\s\\S])*</li>`,
      ).exec(html)?.[0];
      expect(card, `/talks has no card for ${deck}`).toBeDefined();
      expect(
        card,
        `the ${deck} card lacks its subtitle "${subtitle}"`,
      ).toContain(`>${subtitle}</p>`);
    }
  });
});
