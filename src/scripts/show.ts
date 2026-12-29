/*
 * Runs one short drawn scene on a canvas: ARCHITECTURE.md "Shows".
 * Escape, reduced motion and print end it.
 */
import { MAX_PIXEL_RATIO } from '../lib/image-densities';
import { loadPoses } from '../lib/small-world/load-poses';
import type { RabbitPoses } from '../lib/small-world/rabbit';
import type { WorldColors } from '../lib/small-world/paint';

export const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');

const MS_PER_S = 1000;
/** The most pixels in one frame above a pixel ratio of 1. */
const MOST_PIXELS = 2_500_000;

export interface ShowColors extends WorldColors {
  readonly isLight: boolean;
  /** The same in both modes. */
  readonly ink: string;
  readonly cream: string;
}

type ColorName = Exclude<keyof ShowColors, 'isLight'>;

const DARK: Readonly<Record<ColorName, string>> = {
  night: '--color-background',
  gold: '--color-block-gold',
  rim: '--color-block-gold',
  bud: '--color-block-gold',
  story: '--color-block-gold',
  pink: '--color-red',
  accent: '--color-red',
  line: '--color-light-ink',
  light: '--color-text',
  fur: '--color-hero-fur',
  ear: '--color-hero-ear',
  root: '--color-hero-root',
  ink: '--color-light-ink',
  cream: '--color-light-ground',
};

const LIGHT: typeof DARK = {
  ...DARK,
  night: '--color-light-ground',
  gold: '--color-light-gold',
  rim: '--color-light-ink',
  bud: '--color-light-red',
  story: '--color-light-bloom',
  pink: '--color-light-red',
  accent: '--color-light-ink',
  light: '--color-light-ink',
  ear: '--color-light-red',
  root: '--color-light-bloom',
};

/** Read at the root, where every token keeps its own value; light mode swaps them on <body>. */
export const readColors = (): ShowColors => {
  const root = document.documentElement;
  const isLight = root.classList.contains('light');
  const style = getComputedStyle(root);
  const colors = Object.fromEntries(
    Object.entries(isLight ? LIGHT : DARK).map(([name, token]) => [
      name,
      style.getPropertyValue(token).trim(),
    ]),
  ) as Record<ColorName, string>;
  const missing = Object.entries(colors).filter(([, value]) => !value);
  if (missing.length)
    throw new Error(`show: no color for ${missing.map(([n]) => n).join(', ')}`);
  return { ...colors, isLight };
};

/** The rabbit's poses, from the address on <body>: a file loaded on demand cannot name an asset itself. */
export const showPoses = (): Promise<RabbitPoses> => {
  const url = document.body.dataset.rabbitPoses;
  if (!url) throw new Error('show: <body> has no data-rabbit-poses.');
  return loadPoses(url);
};

/** Canvas size, the scene's origin and its scale, all in CSS px. */
export interface Frame {
  readonly width: number;
  readonly height: number;
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

type Draw = (g: CanvasRenderingContext2D, seconds: number) => void;

interface ShowOptions {
  readonly canvas: HTMLCanvasElement;
  readonly seconds: number;
  /** Measured at the start and on every resize; `follow` measures every frame. */
  readonly layout: () => Frame;
  readonly follow?: boolean;
  /** Called again when the theme changes. */
  readonly prepare: (colors: ShowColors) => Draw;
  /** Keeps the last frame on the page, and is only that frame under reduced motion. */
  readonly keep?: boolean;
  /** After the last frame, or once the show is stopped. */
  readonly ended?: () => void;
}

export const makeCanvas = (
  name: string,
  style: Partial<CSSStyleDeclaration>,
): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.className = `${name} print:hidden`;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'absolute',
    maxWidth: 'none',
    pointerEvents: 'none',
    ...style,
  });
  return canvas;
};

/** Starts the show and returns a function that takes it off the page. */
export const playShow = ({
  canvas,
  seconds,
  layout,
  follow = false,
  prepare,
  keep = false,
  ended,
}: ShowOptions): (() => void) => {
  const g = canvas.getContext('2d');
  if (!g) throw new Error('show: the canvas has no 2D context.');
  const listening = new AbortController();
  const { signal } = listening;
  let draw = prepare(readColors());
  let frame = layout();
  let ratio = 1;
  let t = 0;
  let before = 0;
  let request = 0;
  let over = false;

  const fit = (): void => {
    frame = layout();
    const { width, height } = frame;
    ratio = Math.min(
      MAX_PIXEL_RATIO,
      devicePixelRatio || 1,
      Math.max(1, Math.sqrt(MOST_PIXELS / (width * height))),
    );
    const pixels = [width, height].map((side) =>
      Math.max(1, Math.round(side * ratio)),
    ) as [number, number];
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    /* Setting a size clears the canvas, so only when it changed. */
    if (canvas.width !== pixels[0]) canvas.width = pixels[0];
    if (canvas.height !== pixels[1]) canvas.height = pixels[1];
  };

  const show = (): void => {
    if (follow) fit();
    const { x, y, scale } = frame;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(scale * ratio, 0, 0, scale * ratio, x * ratio, y * ratio);
    draw(g, t);
  };

  const end = (): void => {
    if (over) return;
    over = true;
    cancelAnimationFrame(request);
    ended?.();
  };

  const remove = (): void => {
    listening.abort();
    end();
    canvas.remove();
  };

  const finish = (): void => {
    if (!keep) return remove();
    t = seconds;
    end();
    show();
  };

  const tick = (now: number): void => {
    /* Real time, however slow the frames: a show has to end when it says (SC 2.2.2). */
    t += Math.max(0, now - before) / MS_PER_S;
    before = now;
    if (t >= seconds) return finish();
    show();
    request = requestAnimationFrame(tick);
  };

  addEventListener(
    'resize',
    () => {
      fit();
      show();
    },
    { signal },
  );
  addEventListener(
    'keydown',
    ({ key }) => {
      if (key === 'Escape' && !over) finish();
    },
    { signal },
  );
  /* A hidden tab gets no frames: the scene goes on from where it was. */
  document.addEventListener(
    'visibilitychange',
    () => {
      before = performance.now();
    },
    { signal },
  );
  if (!keep) addEventListener('beforeprint', remove, { signal });
  REDUCED_MOTION.addEventListener(
    'change',
    () => {
      if (REDUCED_MOTION.matches && !over) finish();
    },
    { signal },
  );
  const themes = new MutationObserver(() => {
    draw = prepare(readColors());
    show();
  });
  themes.observe(document.documentElement, { attributeFilter: ['class'] });
  signal.addEventListener('abort', () => themes.disconnect());

  fit();
  if (REDUCED_MOTION.matches) finish();
  else {
    before = performance.now();
    show();
    request = requestAnimationFrame(tick);
  }
  return remove;
};
