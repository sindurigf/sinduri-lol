/*
 * The rabbit art is drawn in the dark-mode red and ink; each piece has a light copy
 * in the light-mode ones, swapped by `data-theme` (src/styles/light-mode.css).
 */
import { cssColorToken } from './css-token.ts';

export const RABBIT_ART = [
  'src/assets/roundel-rabbit-leap.svg',
  'src/assets/bunny-footer-leap.svg',
  'src/assets/lepus-rabbit.svg',
  'src/assets/hero-rabbit.svg',
  'src/assets/logo-rabbit-open.svg',
  'src/assets/logo-rabbit-moving.svg',
] as const;

const DARK_ART_RED = '--color-red';
const LIGHT_ART_RED = '--color-light-red';
const DARK_ART_INK = '--color-block-ink';
const LIGHT_ART_INK = '--color-light-ink';

const ART_EAR = '--color-ear';
const DARK_ART_TILE = '--color-block-gold';
const LIGHT_ART_TILE = '--color-light-gold';
const LIGHT_BLOCK_THROW = '--color-light-gold';
const PAPER_THROW = '--color-paper-red';

export const lightArtPath = (dark: string): string =>
  dark.replace(/\.svg$/, '-light.svg');

/** The art's ink, reds, ear and tile in light mode's colors; `throwToken` is the back face. */
export const inLightColors = (
  svg: string,
  throwToken = LIGHT_ART_RED,
): string =>
  svg
    .replaceAll(cssColorToken(DARK_ART_INK), cssColorToken(LIGHT_ART_INK))
    .replaceAll(cssColorToken(ART_EAR), cssColorToken(LIGHT_ART_RED))
    .replaceAll(cssColorToken(DARK_ART_TILE), cssColorToken(LIGHT_ART_TILE))
    .replaceAll(cssColorToken(DARK_ART_RED), cssColorToken(throwToken));

export const lightArt = (svg: string): string => {
  const reds = [DARK_ART_RED, ART_EAR].map((token) => cssColorToken(token));
  if (!reds.some((red) => svg.includes(red)))
    throw new Error(
      `rabbit-modes: the art has no ${reds.join(' or ')}; was it redrawn?`,
    );
  return inLightColors(svg);
};

/** The sticker rabbit on a card (404.astro), where each mode's red is under 4.5:1. */
export const CARD_RABBIT = 'src/assets/bunny-footer.svg';
export const CARD_COPIES = [
  {
    /* Dark mode's light card. */
    file: 'src/assets/bunny-footer-paper.svg',
    draw: (svg: string): string =>
      svg.replaceAll(cssColorToken(DARK_ART_RED), cssColorToken(PAPER_THROW)),
  },
  {
    /* Light mode's dark card. */
    file: 'src/assets/bunny-footer-block.svg',
    draw: (svg: string): string => inLightColors(svg, LIGHT_BLOCK_THROW),
  },
] as const;
