/*
 * The Word Laughs: once a page view the rabbit hops to the footer's name and
 * every letter laughs with it. The letters are drawn over the real ones, so
 * the text stays one phrase. Loaded by src/scripts/on-view.ts.
 */
import { clamp } from '../lib/small-world/math';
import { createRabbit } from '../lib/small-world/rabbit';
import { createWalk } from '../lib/small-world/walk';
import {
  REDUCED_MOTION,
  makeCanvas,
  playShow,
  showPoses,
  type Frame,
} from './show';
import { drawLetter, fontOf, lettersOf } from './show-letters';

/* At most 5 seconds: longer needs a pause control (SC 2.2.2). */
const SECONDS = 5;
/** Height the walk's hops are sized for, in its own units. */
const TALL = 150;
const ARRIVE = 1.4;
const HOP_SECONDS = 0.36;
const PAUSE = 0.1;
const HOPS = 2;
const PACE = 420;
/** Past the longest laugh in walk.ts. */
const REST = 5;
/** Room above the name, in rabbit heights. */
const HEADROOM = 2;
/** Units past the window's edge where the rabbit starts. */
const OUTSIDE = 70;
const LATER = 0.035;
const TURN = 0.06;
/** Shares of the room above the letters, and of their height, that a letter may rise. */
const ROOM_SHARE = 0.7;
const RISE_SHARE = 0.1;
/** Share of the rabbit's image under its feet: --footer-rabbit-rim in global.css. */
const RIM = 0.04;

const play = async (band: HTMLElement): Promise<void> => {
  const name = band.querySelector<HTMLElement>('.footer-name-text');
  const sticker = band.querySelector<HTMLImageElement>('.footer-rabbit');
  const blocked = (): boolean =>
    REDUCED_MOTION.matches ||
    document.querySelector('[data-fall-block]') !== null;
  if (!name || !sticker || blocked())
    return band.removeAttribute('data-on-view');
  const poses = await showPoses();
  /* Let It Fall or reduced motion ended the wait while the poses loaded. */
  if (blocked() || !band.hasAttribute('data-on-view')) return;

  const canvas = makeCanvas('word-laughs', { left: '0', zIndex: '1' });
  const pen = canvas.getContext('2d')!;
  const measure = () => {
    const box = band.getBoundingClientRect();
    const tall = sticker.offsetHeight;
    const above = tall * HEADROOM;
    const letters = lettersOf(pen, name, { x: box.left, y: box.top - above });
    const top = Math.min(...letters.map(({ baseline }) => baseline));
    const capital = pen.measureText('E').actualBoundingBoxAscent;
    /* The first line's last letter holds still: the rabbit sits on it, or beside it on a phone. */
    const seat = letters.findLastIndex(({ baseline }) => baseline - top < 1);
    const { left, right } = letters[seat]!;
    const rabbitBox = sticker.getBoundingClientRect();
    const beside = rabbitBox.left - box.left >= right;
    return {
      letters,
      seat,
      x: beside
        ? (rabbitBox.left + rabbitBox.right) / 2 - box.left
        : (left + right) / 2,
      y: beside
        ? rabbitBox.bottom - tall * RIM - (box.top - above)
        : top - capital,
      unit: tall / TALL,
      rise: Math.min(
        (top - capital - above) * ROOM_SHARE,
        capital * RISE_SHARE,
      ),
      width: document.documentElement.clientWidth - box.left,
      height: above + box.height,
    };
  };
  let at = measure();
  const far = (at.width - at.x) / at.unit + OUTSIDE;
  const pace = Math.max(PACE, far / (ARRIVE - HOPS * (HOP_SECONDS + PAUSE)));
  const walk = createWalk(
    [
      { x: far, y: 0, rest: PAUSE },
      { x: far / HOPS, y: 0, rest: PAUSE },
      { x: 0, y: 0, rest: REST },
      { x: -TALL, y: 0, rest: PAUSE },
      { x: -2 * TALL, y: 0, rest: PAUSE },
    ],
    pace,
  );
  const step = (t: number) => walk.at(clamp(t, 0, SECONDS));

  band.removeAttribute('data-on-view');
  band.setAttribute('data-laughing', '');
  band.append(canvas);
  const leave = playShow({
    canvas,
    seconds: SECONDS,
    keep: true,
    layout: (): Frame => {
      at = measure();
      canvas.style.top = `${band.clientHeight - at.height}px`;
      return { width: at.width, height: at.height, x: 0, y: 0, scale: 1 };
    },
    prepare: (colors) => {
      const rabbit = createRabbit(poses, colors);
      return (g, t) => {
        const { letters, seat, unit, rise } = at;
        if (t < SECONDS) {
          g.font = fontOf(name);
          g.fillStyle = getComputedStyle(band).color;
          for (const [i, letter] of letters.entries()) {
            const ha = i === seat ? 0 : step(t - Math.abs(seat - i) * LATER).ha;
            drawLetter(g, letter, {
              lift: Math.abs(ha) * rise,
              turn: ha * TURN * (i % 2 ? 1 : -1),
            });
          }
        }
        const hold = step(t);
        g.save();
        g.translate(at.x, at.y);
        g.scale(unit, unit);
        rabbit(g, hold.keys, hold.u, hold.x, hold.y, TALL, hold);
        g.restore();
      };
    },
    ended: () => band.setAttribute('data-laughing', 'done'),
  });
  const clear = (): void => {
    leave();
    band.removeAttribute('data-laughing');
    removeEventListener('click', onClick, { capture: true });
    removeEventListener('beforeprint', clear);
    REDUCED_MOTION.removeEventListener('change', clear);
  };
  const onClick = (event: Event): void => {
    if ((event.target as Element | null)?.closest('[data-let-it-fall]'))
      clear();
  };
  /* Capture: Let It Fall takes the page's own rabbit. */
  addEventListener('click', onClick, { capture: true });
  addEventListener('beforeprint', clear);
  REDUCED_MOTION.addEventListener('change', clear);
};

const band = document.querySelector<HTMLElement>('.footer-name[data-on-view]');
if (band)
  play(band).catch((error: unknown) => {
    band.removeAttribute('data-on-view');
    reportError(error);
  });
