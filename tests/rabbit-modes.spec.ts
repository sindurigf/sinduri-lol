import { readFileSync } from 'node:fs';
import { expect, test } from './test';
import { NODE } from './tags';
import {
  CARD_COPIES,
  CARD_RABBIT,
  RABBIT_ART,
  lightArt,
  lightArtPath,
} from '../src/lib/rabbit-modes';

/* Build correctness: each light rabbit is its dark twin with the light-mode red (npm run rabbit-light). */
test.describe('the rabbit art in both modes', NODE, () => {
  for (const dark of RABBIT_ART) {
    test(`${lightArtPath(dark)} is redrawn from ${dark}`, () => {
      expect(
        readFileSync(lightArtPath(dark), 'utf8'),
        `${lightArtPath(dark)} is stale: run npm run rabbit-light`,
      ).toBe(lightArt(readFileSync(dark, 'utf8')));
    });
  }

  for (const { file, draw } of CARD_COPIES) {
    test(`${file} is redrawn from ${CARD_RABBIT}`, () => {
      expect(
        readFileSync(file, 'utf8'),
        `${file} is stale: run npm run rabbit-light`,
      ).toBe(draw(readFileSync(CARD_RABBIT, 'utf8')));
    });
  }
});
