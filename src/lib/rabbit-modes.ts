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

export const lightArtPath = (dark: string): string =>
  dark.replace(/\.svg$/, '-light.svg');

/** The art's ink, reds and ear in light mode's colors. */
export const inLightColors = (svg: string): string =>
  svg
    .replaceAll(cssColorToken(DARK_ART_INK), cssColorToken(LIGHT_ART_INK))
    .replaceAll(cssColorToken(ART_EAR), cssColorToken(LIGHT_ART_RED))
    .replaceAll(cssColorToken(DARK_ART_RED), cssColorToken(LIGHT_ART_RED));

export const lightArt = (svg: string): string => {
  const reds = [DARK_ART_RED, ART_EAR].map((token) => cssColorToken(token));
  if (!reds.some((red) => svg.includes(red)))
    throw new Error(
      `rabbit-modes: the art has no ${reds.join(' or ')}; was it redrawn?`,
    );
  return inLightColors(svg);
};
