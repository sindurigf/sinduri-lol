/*
 * The rabbit art is drawn in the dark-mode red and ink; each piece has a light copy
 * in the light-mode ones, swapped by `data-theme` (src/styles/light-mode.css).
 */
import { cssColorToken } from './css-token.ts';

export const RABBIT_ART = [
  'src/assets/roundel-rabbit.svg',
  'src/assets/bunny-footer.svg',
  'src/assets/lepus-rabbit.svg',
  'src/assets/hero-rabbit.svg',
] as const;

const DARK_ART_RED = '--color-red';
const LIGHT_ART_RED = '--color-light-red-text';
const DARK_ART_INK = '--color-block-ink';
const LIGHT_ART_INK = '--color-light-ink';

/* The inner ear keeps its own red: #560000 inside the art reads as black. */
const EAR_MARK = 'data-ear';

export const lightArtPath = (dark: string): string =>
  dark.replace(/\.svg$/, '-light.svg');

export const lightArt = (svg: string): string => {
  const dark = cssColorToken(DARK_ART_RED);
  if (!svg.includes(dark))
    throw new Error(`rabbit-modes: the art has no ${dark}; was it redrawn?`);
  const light = cssColorToken(LIGHT_ART_RED);
  return svg
    .replaceAll(cssColorToken(DARK_ART_INK), cssColorToken(LIGHT_ART_INK))
    .replace(/<[^>]+>/g, (tag) =>
      tag.includes(EAR_MARK) ? tag : tag.replaceAll(dark, light),
    );
};
