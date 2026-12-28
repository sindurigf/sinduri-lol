import posesUrl from '../assets/hero-rabbit-poses.json?url';
import { MAX_PIXEL_RATIO } from '../lib/image-densities';
import {
  createRabbit,
  type DrawRabbit,
  type RabbitPoses,
} from '../lib/small-world/rabbit';
import { createWorld, type World } from '../lib/small-world/world';
import { readColors, whenIdle, type CreateHeroScene } from './hero-scene';
import { requiredElementIn } from './required-element';

/** Height of the drawing in its own units: `--hero-tall` in home-dark.css. */
const TALL = { large: 676, small: 634 } as const;
/** `sm`, where home-dark.css changes the layout. */
const LARGE = '(width >= 40rem)';

/** The most pixels in one frame above a pixel ratio of 1, so a large sharp screen keeps a steady pace. */
const MOST_PIXELS = 3_400_000;

/** A faster screen gains nothing here and costs battery. */
const MAX_FRAME_RATE = 60;

/** Air in drawing units between the text and the nearest leaf. */
const TEXT_AIR = { large: 20, small: 31 } as const;

const HIDDEN = { scale: 0, shake: 0 };

/** Least CSS pixels between the name and LEPUS or RIDET, which tilt. */
const STICKER_AIR = 8;

/** Whether a sticker, centered on its own `top` and `left`, would cover `text`. */
const covers = (sticker: HTMLElement, text: DOMRect, host: DOMRect): boolean =>
  host.left + sticker.offsetLeft - sticker.offsetWidth / 2 <
    text.right + STICKER_AIR &&
  host.top + sticker.offsetTop - sticker.offsetHeight / 2 < text.bottom;

const required = requiredElementIn('hero-world');

const isRabbitPoses = (value: unknown): value is RabbitPoses =>
  typeof value === 'object' &&
  value !== null &&
  'poses' in value &&
  'ties' in value;

const loadPoses = async (): Promise<RabbitPoses> => {
  const response = await fetch(posesUrl);
  if (!response.ok) throw new Error(`${posesUrl}: ${response.status}`);
  const poses: unknown = await response.json();
  if (!isRabbitPoses(poses)) throw new Error(`${posesUrl} has no poses.`);
  return poses;
};

export const createScene: CreateHeroScene = ({ host, canvas }) => {
  const colors = readColors(host, {
    night: '--color-background',
    gold: '--color-block-gold',
    rim: '--color-hero-rim',
    bud: '--color-hero-bud',
    pink: '--color-red',
    accent: '--color-hero-accent',
    skyAccent: '--color-hero-sky-accent',
    ridge: '--color-hero-ridge',
    line: '--color-hero-line',
    light: '--color-hero-figure',
    fur: '--color-hero-fur',
    ear: '--color-hero-ear',
  });
  if (!colors) return null;
  if (!canvas.getContext('2d')) {
    console.error('Hero not drawn: the canvas has no 2D context.');
    return null;
  }
  const sun = required(document, '.hero-sun', HTMLElement);
  const name = required(document, '.hero-plate', HTMLElement);
  const lastLine = required(name, 'span:last-child', HTMLElement);
  const roles = required(document, '.home-tags', HTMLElement);
  const stickers = [
    ...document.querySelectorAll<HTMLElement>('.hero-marks > .hero-sticker'),
  ];
  const large = window.matchMedia(LARGE);

  let world: World | null = null;
  let rabbit: DrawRabbit | null = null;
  let nameWatch: ResizeObserver | null = null;
  /** A reader's own text spacing can widen the name into the stickers (SC 1.4.12). */
  let crowded = false;
  /** Canvas pixels per drawing unit. */
  let scale = 1;

  return {
    still: () => world?.still ?? 0,
    maxFrameRate: MAX_FRAME_RATE,
    layout: (width, height) => {
      const size = large.matches ? 'large' : 'small';
      const unit = height / TALL[size];
      const ratio = Math.min(
        MAX_PIXEL_RATIO,
        window.devicePixelRatio || 1,
        Math.max(1, Math.sqrt(MOST_PIXELS / (width * height))),
      );
      const origin = host.getBoundingClientRect();
      const line = lastLine.getBoundingClientRect();
      crowded = stickers.some((sticker) => covers(sticker, line, origin));
      const x = (px: number): number => (px - origin.left) / unit;
      const y = (px: number): number => (px - origin.top) / unit;
      const disc = sun.getBoundingClientRect();
      const nameBox = name.getBoundingClientRect();
      const textBottom =
        size === 'large'
          ? roles.getBoundingClientRect().bottom
          : nameBox.bottom;
      const r = disc.width / unit / 2;
      world = createWorld(
        {
          large: size === 'large',
          width: width / unit,
          height: TALL[size],
          sun: { x: x(disc.left) + r, y: y(disc.top) + r, r },
          text: {
            right: x(nameBox.right),
            bottom: y(textBottom) + TEXT_AIR[size],
          },
        },
        colors,
      );
      scale = unit * ratio;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
    },
    draw: (seconds) => {
      const g = canvas.getContext('2d');
      if (!g || !world) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(scale, 0, 0, scale, 0, 0);
      world.draw(g, seconds, rabbit);
      const pops = crowded ? [] : world.pops(seconds);
      for (const [i, { style }] of stickers.entries()) {
        const { scale: size, shake } = pops[i] ?? HIDDEN;
        style.setProperty('--pop', size.toFixed(3));
        style.setProperty('--shake', shake.toFixed(3));
      }
    },
    leave: () => {
      nameWatch?.disconnect();
      for (const { style } of stickers) {
        style.removeProperty('--pop');
        style.removeProperty('--shake');
      }
    },
    loadRabbit: (relayout) => {
      /* Not debounced: the letters' dark part must stay on the sun while a window is dragged. */
      nameWatch = new ResizeObserver(relayout);
      nameWatch.observe(name);
      whenIdle(() => {
        loadPoses()
          .then((poses) => {
            rabbit = createRabbit(poses, colors);
            relayout();
          })
          .catch((error: unknown) => {
            console.error('The hero rabbit did not load.', error);
          });
      });
    },
  };
};
