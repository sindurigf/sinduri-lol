import sharp from 'sharp';
import { expect, type Page } from './test';
import { PAGE_HELPERS } from './contrast';

/*
 * Contrast of letters painted by `background-clip: text` or with an outline, read from pixels:
 * neither axe nor computed styles know a letter's color or what a canvas draws
 * behind it. Three captures: as shown, letters in a marker color, no letters.
 * Outlined letters are read against their outline, which must be wide enough to
 * part them from the scene (`LEAST_OUTLINE_PX`), spread over the whole letter.
 */
const MARKER = [255, 0, 255] as const;

/** Share of the letters allowed under the floor: the antialiased seam where they change color at the sun's edge. */
export const SEAM_SHARE = 0.01;

/** Least CSS pixels of an outline outside the letters: the width SC 2.4.13 asks of a ring. */
const LEAST_OUTLINE_PX = 2;

const PAINTS = {
  shown: null,
  marked: `linear-gradient(rgb(${MARKER.join(' ')}), rgb(${MARKER.join(' ')}))`,
  hidden: 'none',
} as const;

interface LetterContrast {
  /** Solid letter pixels measured, so a missing name cannot pass. */
  readonly letters: number;
  /** Share of them under `floor`, 0 to 1. */
  readonly low: number;
}

/** `selector` is the element with `background-clip: text`; the scene behind it must hold still. */
export const letterContrast = async (
  page: Page,
  selector: string,
  floor: number,
): Promise<LetterContrast> => {
  const target = page.locator(selector);
  await target.scrollIntoViewIfNeeded();
  const clip = await target.boundingBox();
  if (!clip) throw new Error(`${selector} has no box to measure.`);
  /* Half of a centered stroke lies outside the letter. */
  const outline = await target.evaluate(
    (element) =>
      parseFloat(getComputedStyle(element).webkitTextStrokeWidth) / 2,
  );
  if (outline > 0)
    expect
      .soft(outline, `the outline of ${selector} is too thin to read against`)
      .toBeGreaterThanOrEqual(LEAST_OUTLINE_PX);
  const capture = async (paint: keyof typeof PAINTS): Promise<Buffer> => {
    await target.evaluate(
      (element: HTMLElement, { name, image, marker }) => {
        const { style } = element;
        style.webkitTextStrokeWidth = '';
        style.webkitTextFillColor = '';
        const outlined =
          parseFloat(getComputedStyle(element).webkitTextStrokeWidth) > 0;
        style.backgroundImage = image ?? '';
        if (!outlined || name === 'shown') return;
        style.webkitTextFillColor = name === 'marked' ? marker : 'transparent';
        if (name === 'hidden') style.webkitTextStrokeWidth = '1em';
      },
      { name: paint, image: PAINTS[paint], marker: `rgb(${MARKER.join(' ')})` },
    );
    return sharp(await page.screenshot({ clip, scale: 'css' }))
      .removeAlpha()
      .raw()
      .toBuffer();
  };
  const shown = await capture('shown');
  const marked = await capture('marked');
  const hidden = await capture('hidden');
  await target.evaluate((element: HTMLElement) => {
    element.style.backgroundImage = '';
    element.style.webkitTextFillColor = '';
    element.style.webkitTextStrokeWidth = '';
  });

  const pairs = new Map<string, number>();
  for (let i = 0; i < marked.length; i += MARKER.length) {
    if (MARKER.some((channel, offset) => marked[i + offset] !== channel))
      continue;
    const pair = [
      ...shown.subarray(i, i + MARKER.length),
      ...hidden.subarray(i, i + MARKER.length),
    ].join(' ');
    pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
  }

  return page.evaluate(`(() => {
    ${PAGE_HELPERS}
    let letters = 0;
    let low = 0;
    for (const [pair, count] of ${JSON.stringify([...pairs])}) {
      const [r, g, b, R, G, B] = pair.split(' ').map(Number);
      letters += count;
      if (ratio({ r, g, b, a: 1 }, { r: R, g: G, b: B, a: 1 }) < ${floor}) low += count;
    }
    return { letters, low: letters === 0 ? 1 : low / letters };
  })()`);
};

export const expectLettersReadable = async (
  page: Page,
  selector: string,
  floor: number,
  when: string,
): Promise<void> => {
  const { letters, low } = await letterContrast(page, selector, floor);
  expect
    .soft(letters, `no solid letter of ${selector} was found ${when}.`)
    .toBeGreaterThan(0);
  expect
    .soft(
      low,
      `${(low * 100).toFixed(1)}% of the letters of ${selector} are under ${floor}:1 ${when}.`,
    )
    .toBeLessThanOrEqual(SEAM_SHARE);
};
