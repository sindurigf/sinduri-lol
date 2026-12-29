/*
 * Set Sail: on the message sent page the letter becomes a ship's sail and the
 * ship leaves for the horizon, where it stays. Under reduced motion it is there
 * from the start. Loaded by src/scripts/on-view.ts.
 */
import { hatPeek } from '../lib/small-world/figures-sea';
import { TAU, ease, lerp, times } from '../lib/small-world/math';
import { part, place, spring } from '../lib/small-world/moves';
import {
  circle,
  clip,
  closed,
  curve,
  ink,
  oval,
  roundBox,
  shape,
  stormTones,
} from '../lib/small-world/paint';
import { playShow, type Frame, type ShowColors } from './show';

type G = CanvasRenderingContext2D;

/* At most 5 seconds: longer needs a pause control (SC 2.2.2). */
const SECONDS = 5;
/** The story's own clock: it starts and ends here, and runs faster than the page's. */
const STORY = { from: 0.9, to: 7.9 } as const;
const LIFT = 1;
const FULL = 1.75;
const CHARGE = 3;
const LEAVE = 4;
const AWAY = 5.3;

/* Units from the block's bottom right corner; the sea is its bottom edge. */
const SHIP_X = -402;
const LETTER_X = -167;
const LINE = 4;
/** Units across that the scene needs beside the text, and under it. */
const ROOM = { wide: 1224, narrow: 565 } as const;
const NARROW_SCALE = 0.62;
/* The sail and the letter share one size, so one turns into the other. */
const SAIL = { w: 148, h: 100, y: -126 } as const;
const SHIP_SCALE = 1.08;
const FAR_SCALE = 0.42;

const drawLetterShape = (g: G, c: ShowColors): void => {
  const x = SAIL.w / 2;
  const y = SAIL.h / 2;
  shape(g, c.cream, closed([-x, -y], [x, -y], [x, y], [-x, y]), LINE, c.ink);
  ink(g, c.ink, LINE, curve([-x, -y], [0, SAIL.h * 0.12], [x, -y]));
  shape(g, c.pink, circle(0, SAIL.h * 0.08, SAIL.h * 0.13), 3, c.ink);
};

const drawSunFace = (g: G, c: ShowColors): void => {
  const mane = c.isLight ? c.pink : c.cream;
  const RAYS = 12;
  times(RAYS, (i) =>
    place(g, 0, 0, (i / RAYS) * TAU, 1, 1, () => {
      const tip = i % 2 ? 40 : 47;
      shape(
        g,
        mane,
        closed(
          [-9.5, -20],
          [-6, -30, -2, -tip + 3, 0, -tip],
          [2, -tip + 3, 6, -30, 9.5, -20],
        ),
        LINE,
        c.ink,
      );
    }),
  );
  oval(g, mane, 0, 0, 26);
  oval(g, c.isLight ? c.cream : c.gold, 0, 0, 24, 24, LINE, c.ink);
  for (const x of [-9, 9]) {
    oval(g, c.ink, x, -5, 3.6, 4.8);
    oval(g, c.cream, x + 1.2, -7, 1.4);
    oval(g, c.pink, x * 1.62, 4, 3.6, 2.6);
  }
  shape(
    g,
    c.ink,
    closed(
      [-9, 3],
      [-4, 5, 4, 5, 9, 3],
      [8, 12, 4, 15, 0, 15],
      [-4, 15, -8, 12, -9, 3],
    ),
  );
  shape(
    g,
    c.pink,
    closed([-4.5, 11.5], [-2, 9, 2, 9, 4.5, 11.5], [2, 14, -2, 14, -4.5, 11.5]),
  );
};

const drawHull = (g: G, c: ShowColors): void => {
  /* The bowsprit, under the figurehead. */
  shape(
    g,
    c.cream,
    closed([66, -38], [104, -60], [112, -48], [74, -20]),
    LINE,
    c.ink,
  );
  const hull = closed(
    [-112, -52],
    [-70, -50],
    [-62, -28, -48, -20, -24, -20],
    [22, -20],
    [52, -20, 72, -30, 96, -44],
    [94, -8, 76, 24, 48, 40],
    [-66, 40],
    [-94, 28, -108, -6, -112, -52],
  );
  shape(g, c.pink, hull);
  clip(g, hull, () => {
    shape(
      g,
      c.cream,
      closed([-130, 14], [-60, 20, 40, 20, 110, 6], [110, 60], [-130, 60]),
      LINE,
      c.ink,
    );
    ink(
      g,
      c.ink,
      LINE,
      curve(
        [-116, -34],
        [-72, -32],
        [-62, -10, -48, -4, -24, -4],
        [22, -4],
        [52, -4, 74, -14, 100, -28],
      ),
    );
  });
  ink(g, c.ink, LINE, hull);
  for (const x of [-52, -14, 24]) oval(g, c.cream, x, 5, 7.5, 7.5, LINE, c.ink);
  shape(g, c.cream, roundBox(-120, -62, 56, 13, 5), LINE, c.ink);
};

/** `wind` is how far the sail bulges, in units. */
const drawSail = (g: G, c: ShowColors, wind: number): void => {
  const left = -SAIL.w / 2;
  const right = SAIL.w / 2;
  const top = SAIL.y - SAIL.h / 2;
  const low = SAIL.y + SAIL.h / 2;
  const mid = wind * 0.75;
  shape(
    g,
    c.cream,
    closed(
      [left, top],
      [right, top],
      [right + wind, top + 30, right + wind, low - 30, right - 4, low],
      [mid, low - wind * 0.45, left + 4, low],
      [left + wind * 0.8, low - 30, left + wind * 0.8, top + 30, left, top],
    ),
    LINE,
    c.ink,
  );
  ink(
    g,
    c.ink,
    LINE,
    curve(
      [left, top],
      [mid - 4, SAIL.y + 2, mid, SAIL.y + 2],
      [mid + 6, SAIL.y + 2, right, top],
    ),
  );
  place(g, mid, SAIL.y + 26, 0, 0.46, 0.46, () =>
    hatPeek(g, stormTones(c), { t: 0, on: 0, storm: 1, laugh: 0 }),
  );
  shape(
    g,
    c.cream,
    roundBox(left - 10, top - 8, SAIL.w + 20, 12, 5),
    LINE,
    c.ink,
  );
};

interface Ship {
  readonly x: number;
  readonly y: number;
  readonly tilt: number;
  readonly size: number;
  readonly wind: number | null;
}

const drawShip = (
  g: G,
  c: ShowColors,
  t: number,
  { x, y, tilt, size, wind }: Ship,
): void =>
  place(g, x, y, tilt, size, size, () => {
    const w = Math.sin(t * 7) * 4;
    shape(
      g,
      c.pink,
      closed(
        [0, -222],
        [-18, -230 + w, -30, -214 - w, -54, -222 + w],
        [-46, -211 + w],
        [-54, -199 + w],
        [-30, -191 - w, -18, -206 + w, 0, -198],
      ),
      LINE,
      c.ink,
    );
    shape(g, c.cream, roundBox(-6, -228, 12, 214, 5), LINE, c.ink);
    drawHull(g, c);
    if (wind !== null) drawSail(g, c, wind);
    place(g, 117, -54, 0.06, 0.95, 0.95, () => drawSunFace(g, c));
  });

const drawScene = (g: G, c: ShowColors, t: number, wide: number): void => {
  const lift = part(t, LIFT, 0.75);
  const charge = part(t, CHARGE, 0.9);
  const gone = Math.max(0, t - LEAVE);
  const fly = gone * gone;
  const bob = Math.sin(t * 2.4) * 7 * (1 - part(t, CHARGE + 0.8, 0.3));
  const x =
    SHIP_X - charge * 34 + 34 * part(t, LEAVE, 0.1) + fly * 520 + gone * 90;
  const y = -58 + bob + charge * 8 - Math.min(fly * 130, 150) - gone * 26;
  const rock = Math.sin(t * 2.4 + 0.8);

  /* The wake runs after the ship along the crest. */
  const wake = (px: number): number =>
    gone > 0 && gone < 1.6
      ? Math.exp(-((px - SHIP_X - gone * 330) ** 2) / 5200) *
        46 *
        (1 - gone / 1.6)
      : 0;
  const wave = (base: number, speed: number, color: string, high: number) => {
    const STEP = 6;
    const crest = times(Math.ceil(wide / STEP) + 12, (i): [number, number] => {
      const px = -wide - 30 + i * STEP;
      return [px, base + Math.sin(px * 0.036 + t * speed) * high - wake(px)];
    });
    shape(
      g,
      color,
      closed([-wide - 30, 20], ...crest, [40, 20]),
      LINE,
      c.cream,
    );
  };

  const away = t - AWAY;
  if (away > 0) {
    const share = 1 - (1 - part(away, 0, 2.6)) ** 2;
    drawShip(g, c, t, {
      x: lerp(60, -140, share),
      y: -68 + Math.sin(t * 2.4) * 2.5,
      tilt: rock * 0.05,
      size: FAR_SCALE,
      wind: 20,
    });
  }
  wave(-50, 1.5, c.ink, 6);
  if (t > CHARGE + 0.1 && gone < 1.3) {
    const PUFFS = 13;
    const flying = gone > 0;
    const back = flying ? 170 : 46;
    const puffs = times(PUFFS, (i) => {
      const p = (t * 1.3 + i / PUFFS) % 1;
      return [
        x - 104 - p * back,
        y - 6 + p * (flying ? 62 : 8) + Math.sin(i * 2.4) * 13 * p,
        (flying ? 25 : 12) * Math.sin(Math.PI * (0.22 + p * 0.74)),
      ] as const;
    });
    for (const [px, py, r] of puffs) oval(g, c.ink, px, py, r + 4);
    for (const [px, py, r] of puffs) oval(g, c.cream, px, py, r);
  }
  if (away < 0)
    drawShip(g, c, t, {
      x,
      y,
      tilt: rock * 0.045 - charge * 0.1 - 0.22 * part(t, LEAVE, 0.35),
      size: SHIP_SCALE,
      wind: lift < 1 ? null : 20 * spring(t - FULL, 4, 10) + charge * 10,
    });
  if (lift < 1) {
    const e = ease(lift);
    const size = lerp(0.8, SHIP_SCALE, e);
    place(
      g,
      lerp(LETTER_X, x, e),
      lerp(-62 + Math.sin(t * 2.4 + 2) * 6, y + SAIL.y * SHIP_SCALE, e) -
        Math.sin(e * Math.PI) * 60,
      Math.sin(t * 2) * 0.08 * (1 - e) + e * TAU,
      size,
      size,
      () => drawLetterShape(g, c),
    );
  }
  wave(-26, -1.9, c.isLight ? c.story : c.ink, 7);
};

const canvas = document.querySelector<HTMLCanvasElement>('.set-sail');
const block = canvas?.parentElement;
const besideText = matchMedia('(width >= 64rem)');

if (canvas && block) {
  let wide = 0;
  playShow({
    canvas,
    seconds: SECONDS,
    keep: true,
    layout: (): Frame => {
      /* Whole pixels past a fractional edge, which the block's own fill would show. */
      const box = block.getBoundingClientRect();
      const width = Math.ceil(box.width) - 2 * block.clientLeft;
      const height = Math.ceil(box.height) - 2 * block.clientTop;
      const scale = besideText.matches
        ? Math.min(1, width / ROOM.wide)
        : Math.min(NARROW_SCALE, width / ROOM.narrow);
      wide = width / scale;
      return { width, height, x: width, y: height, scale };
    },
    prepare: (colors) => (g, t) =>
      drawScene(g, colors, lerp(STORY.from, STORY.to, t / SECONDS), wide),
  });
}
