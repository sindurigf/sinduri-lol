/*
 * LOL: three presses on the logo within a second, and the rabbit and the "lol"
 * of the name laugh. Loaded on demand from the logo on `/` only.
 */
import { clamp, lerp } from '../lib/small-world/math';
import { part, place, spring } from '../lib/small-world/moves';
import { createRabbit } from '../lib/small-world/rabbit';
import { createWalk } from '../lib/small-world/walk';
import { REDUCED_MOTION, makeCanvas, playShow, showPoses } from './show';
import { drawLetter, fontOf, lettersOf } from './show-letters';

const PRESSES = 3;
const WINDOW_MS = 1000;

const SECONDS = 4.7;
const DUCK = 0.05;
const UP = 0.3;
const DOWN = 3.6;
const HOME = DOWN + 0.3;
/** Letters at the end of the name that laugh. */
const LOL = 3;

const PACE = 420;
const REST = 5;
/** Where the laugh starts and ends in the walk's rest. */
const LAUGH = [0.62, 3.2] as const;

/* CSS px on the full-size tile. */
const TILE = 48;
const RABBIT_TALL = 92;
const RABBIT_FEET = 57;
/** How far the logo's own rabbit sinks to be out of sight. */
const SUNK = 74;
/** Below this the rabbit is cut to the tile, above it it may lean out. */
const SHOULDER = 9;
const REACH = 70;
const ABOVE = 110;
/** Room around the tile and the name for all of it. */
const MARGIN = 24;

const link = document.querySelector<HTMLAnchorElement>(
  'header .logo-link[data-on-demand]',
);
const header = link?.closest<HTMLElement>('.site-header');
const tile = link?.querySelector<HTMLElement>('.logo-tile');
const still = tile?.querySelector<HTMLElement>('.logo-rabbit');
const name = link?.querySelector<HTMLElement>('.meta');

const walk = createWalk(
  [
    { x: 200, y: 0, rest: 0.1 },
    { x: 100, y: 0, rest: 0.1 },
    { x: 0, y: 0, rest: REST },
    { x: 100, y: 0, rest: 0.1 },
    { x: 200, y: 0, rest: 0.1 },
  ],
  PACE,
);
const laughAt = (t: number) =>
  walk.at(walk.rests[0]! + clamp(t - UP + LAUGH[0], ...LAUGH));

let running = false;

const laugh = async (): Promise<void> => {
  if (!header || !tile || !still || !name) return;
  if (running || REDUCED_MOTION.matches) return;
  running = true;
  const poses = await showPoses().catch((error: unknown) => {
    running = false;
    throw error;
  });
  if (REDUCED_MOTION.matches) {
    running = false;
    return;
  }
  const canvas = makeCanvas('hare-laughs', { zIndex: '1' });
  const pen = canvas.getContext('2d')!;
  /* A phone has the name for screen readers only. */
  const named = name.offsetWidth > 1;
  const measure = () => {
    const page = header.getBoundingClientRect();
    const box = tile.getBoundingClientRect();
    const words = name.getBoundingClientRect();
    const size = Number(getComputedStyle(tile).scale) || 1;
    const middle = {
      x: (box.left + box.right) / 2,
      y: (box.top + box.bottom) / 2,
    };
    const left = Math.max(0, middle.x - REACH);
    const top = middle.y - ABOVE - MARGIN;
    const right = named ? words.right + MARGIN : middle.x + REACH;
    return {
      size,
      tile: { x: middle.x - left, y: middle.y - top },
      letters: named ? lettersOf(pen, name, { x: left, y: top }) : [],
      width: right - left,
      height: ABOVE + 2 * MARGIN + TILE,
      left: left - page.left,
      top: top - page.top,
    };
  };
  let at = measure();
  header.append(canvas);
  if (named) name.style.color = 'transparent';

  playShow({
    canvas,
    seconds: SECONDS,
    follow: true,
    layout: () => {
      /* The laugh turns the tile, which would move its measured middle. */
      tile.style.transform = '';
      at = measure();
      canvas.style.left = `${at.left}px`;
      canvas.style.top = `${at.top}px`;
      return { width: at.width, height: at.height, x: 0, y: 0, scale: 1 };
    },
    prepare: (colors) => {
      const rabbit = createRabbit(poses, colors);
      return (g, t) => {
        const hold = laughAt(t);
        const on = t > UP && t < HOME;
        const glee = on ? hold.glee : 0;
        const ha = on ? Math.max(0, hold.ha) : 0;
        const lean = Math.sin(t * 13) * 0.07 * glee;
        tile.style.transform = `translateY(${-ha * 4}px) rotate(${lean}rad)`;

        const sunk =
          t < UP ? part(t, DUCK, 0.22) ** 2 : 1 - spring(t - HOME, 8, 14);
        still.style.transform = `translateY(${on ? SUNK : lerp(0, SUNK, sunk)}px)`;

        if (named) {
          g.font = fontOf(name);
          g.fillStyle =
            getComputedStyle(name).getPropertyValue('--color-gold-text');
          for (const [i, letter] of at.letters.entries()) {
            const last = i - (at.letters.length - LOL);
            if (last < 0) drawLetter(g, letter, { lift: ha * 1.2 * glee });
            else
              drawLetter(g, letter, {
                lift: Math.abs(Math.sin(t * 13 + last * 1.1)) * 11 * glee,
                turn: Math.sin(t * 13 + i) * 0.22 * glee,
                scale: 1 + 0.42 * glee,
              });
          }
        }
        if (!on) return;
        const half = TILE / 2;
        const tilt =
          (parseFloat(getComputedStyle(tile).rotate) * Math.PI) / 180;
        place(
          g,
          at.tile.x,
          at.tile.y - ha * 4,
          tilt + lean,
          at.size,
          at.size,
          () => {
            const radius = parseFloat(getComputedStyle(tile).borderRadius);
            g.beginPath();
            g.rect(-REACH, -ABOVE, 2 * REACH, ABOVE + SHOULDER);
            g.roundRect(-half, 0, TILE, half, [0, 0, radius, radius]);
            g.clip();
            const rise =
              90 * (1 - spring(t - UP, 8, 15)) + 100 * part(t, DOWN, 0.28) ** 2;
            rabbit(
              g,
              hold.keys,
              hold.u,
              0,
              RABBIT_FEET + rise,
              RABBIT_TALL,
              hold,
            );
          },
        );
      };
    },
    ended: () => {
      running = false;
      tile.style.transform = '';
      still.style.transform = '';
      name.style.color = '';
    },
  });
};

if (link) {
  let presses: number[] = [];
  link.addEventListener('on-demand', () => {
    const now = performance.now();
    presses = [...presses.filter((at) => now - at < WINDOW_MS), now];
    if (presses.length < PRESSES) return;
    presses = [];
    laugh().catch(reportError);
  });
}
