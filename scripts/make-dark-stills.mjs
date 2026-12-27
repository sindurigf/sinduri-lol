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

/* CSS px at the largest size: --logo-rabbit-*, --size-footer-rabbit, and Roundel.astro's box with its bleed. */
const STILLS = [
  { from: 'rabbit-paper', to: 'logo-rabbit-paper', width: 47, height: 64 },
  { from: 'rabbit-paper', to: 'bunny-footer-paper', width: 117, height: 160 },
  { from: 'rabbit-patch', to: 'roundel-rabbit-patch', width: 160, height: 160 },
];

for (const { from, to, width, height } of STILLS)
  for (const { scale, suffix } of DENSITIES) {
    const file = `src/assets/${to}${suffix}.webp`;
    const { size } = await sharp(`artwork/${from}.webp`)
      .resize(width * scale, height * scale, { fit: 'fill' })
      .webp(WEBP)
      .toFile(file);
    console.log(`make-dark-stills: wrote ${file}, ${size} bytes`);
  }
