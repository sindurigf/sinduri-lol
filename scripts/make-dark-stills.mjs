#!/usr/bin/env node
/*
 * Writes dark mode's still rabbits for 1x and 2x screens. Not `getImage`:
 * /contact/send/ renders the header and footer in the Worker, which has no
 * image service.
 *
 *   npm run dark-stills
 */

import sharp from 'sharp';

const DENSITIES = [
  { scale: 1, suffix: '' },
  { scale: 2, suffix: '-2x' },
];
const WEBP = { quality: 88, alphaQuality: 90, effort: 6 };

/*
 * CSS px at the largest size: --logo-dark-width, --size-footer-rabbit, and
 * Roundel.astro's box with its bleed. The rabbit is as wide as its box and
 * stands `below` px over its bottom edge; the logo's animations count on that
 * gap (FOOT_MARGIN in src/scripts/pancake-run.ts).
 */
const STILLS = [
  {
    from: 'rabbit-paper',
    to: 'logo-rabbit-paper',
    width: 61,
    height: 83,
    below: 8,
  },
  {
    from: 'rabbit-paper',
    to: 'bunny-footer-paper',
    width: 146,
    height: 160,
    below: 0,
  },
  {
    from: 'rabbit-patch',
    to: 'roundel-rabbit-patch',
    width: 160,
    height: 160,
    below: 12,
  },
];

const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

for (const { from, to, width, height, below } of STILLS)
  for (const { scale, suffix } of DENSITIES) {
    const file = `src/assets/${to}${suffix}.webp`;
    const rabbit = await sharp(`artwork/${from}.webp`)
      .resize({ width: width * scale })
      .toBuffer({ resolveWithObject: true });
    const { size } = await sharp(rabbit.data)
      .extend({
        top: (height - below) * scale - rabbit.info.height,
        bottom: below * scale,
        background: CLEAR,
      })
      .webp(WEBP)
      .toFile(file);
    console.log(`make-dark-stills: wrote ${file}, ${size} bytes`);
  }
