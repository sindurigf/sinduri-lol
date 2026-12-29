/*
 * Curtain Call: the first time a deck reaches its last slide, the rabbit hops
 * in, a red stone with THE END on it lands on it, and the rabbit climbs on top
 * and rides away. slideshow.ts loads this file and dispatches the event on the slide.
 */
import { CURTAIN_CALL_EVENT } from '../lib/curtain-call';
import { clamp, times } from '../lib/small-world/math';
import { part, place, smiling } from '../lib/small-world/moves';
import {
  closed,
  curve,
  ink,
  oval,
  roundBox,
  shape,
  type Path,
} from '../lib/small-world/paint';
import { createRabbit } from '../lib/small-world/rabbit';
import { createWalk } from '../lib/small-world/walk';
import {
  REDUCED_MOTION,
  makeCanvas,
  playShow,
  showPoses,
  type ShowColors,
} from './show';

type G = CanvasRenderingContext2D;

/* At most 5 seconds: longer needs a pause control (SC 2.2.2). */
const SECONDS = 5;
const ENTERED = 1.5;
const FALL = 0.3;
const HIT = 1.85;
const CLIMB = 2;
const LEAVE = 4;

const TALL = 150;
/** Units of the stage: the rabbit stands 138 of them tall. */
const SIZE = 138 / TALL;
const HOP_SECONDS = 0.36;
const PACE = 430;
const REST = 5;
/** Runs the smile sooner than the walk would, so it shows before the ride. */
const SMILE_SOONER = 1.6;
/** One small giggle, in seconds since it sat down. */
const GIGGLE = { from: 0.6, long: 0.5, high: 0.3 } as const;

const STONE = { width: 340, height: 142 } as const;
const THROW = 9;
const LINE = 5;
/** Room the stone and the rabbit on it need. */
const AREA = {
  width: STONE.width + 2 * THROW,
  height: STONE.height + 138 + THROW,
} as const;
/** The rabbit's height as a share of the slide's, clamped in CSS px. */
const RABBIT_SHARE = 0.19;
const RABBIT_MIN = 48;
const RABBIT_MAX = 140;
/** Units between the stone and the slide's inner edge. */
const INSET = 34;
const WORDS = 'THE END';

type Side = 1 | -1;
interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

const overlaps = (a: Box, b: Box): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Each line of the slide's text and each picture, in CSS px from its padding box. */
const contentBoxes = (slide: HTMLElement): Box[] => {
  const origin = slide.getBoundingClientRect();
  const left = origin.left + slide.clientLeft;
  const top = origin.top + slide.clientTop;
  const range = document.createRange();
  const texts = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  const rects = [...slide.querySelectorAll('img, svg')].map((art) =>
    art.getBoundingClientRect(),
  );
  while (texts.nextNode()) {
    range.selectNodeContents(texts.currentNode);
    rects.push(...range.getClientRects());
  }
  return rects.map((rect) => ({
    left: rect.left - left,
    top: rect.top - top,
    right: rect.right - left,
    bottom: rect.bottom - top,
  }));
};

/** A bottom corner where the stone covers nothing, the right one first. */
const findSeat = (slide: HTMLElement) => {
  const { clientWidth: width, clientHeight: height } = slide;
  const scale =
    clamp(height * RABBIT_SHARE, RABBIT_MIN, RABBIT_MAX) / (TALL * SIZE);
  const floor = height - INSET * scale;
  const half = (AREA.width / 2) * scale;
  const content = contentBoxes(slide);
  const reach = half + INSET * scale;
  const side = ([1, -1] as const).find((each) => {
    const x = each > 0 ? width - reach : reach;
    const area = {
      left: x - half,
      right: x + half,
      top: floor - AREA.height * scale,
      bottom: floor,
    };
    return !content.some((box) => overlaps(area, box));
  });
  if (!side) return undefined;
  return {
    side,
    scale,
    floor,
    width,
    height,
    x: side > 0 ? width - reach : reach,
  };
};

/** Invented square marks, cut into the stone row by row. */
const MARKS: readonly Path[] = [
  (p) => {
    p.rect(-7, -7, 14, 14);
    curve([-7, 0], [7, 0])(p);
  },
  (p) => {
    curve([-7, -7], [7, -7], [7, 7])(p);
    curve([-7, 0], [1, 0], [1, 7])(p);
  },
  (p) => {
    curve([0, -8], [0, 8])(p);
    curve([-7, -3], [7, -3])(p);
    curve([-7, 7], [7, 7])(p);
  },
  (p) => {
    curve([-7, 7], [-7, -7], [7, -7], [7, 7])(p);
    curve([0, -1], [0, 7])(p);
  },
  (p) => {
    curve([-7, -7], [0, 0], [7, -7])(p);
    curve([0, 0], [0, 8])(p);
    curve([-7, 7], [-4, 7])(p);
    curve([4, 7], [7, 7])(p);
  },
  (p) => {
    curve([-7, -7], [-7, 7], [7, 7], [7, -1])(p);
    curve([-1, 1], [-1, -7], [7, -7])(p);
  },
  (p) => {
    for (const y of [-7, 0, 7]) curve([-7, y], [7, y])(p);
    curve([3, -7], [3, 0])(p);
    curve([-3, 0], [-3, 7])(p);
  },
];
const MARK_ROWS = [-120, -22] as const;
const MARKS_IN_ROW = 13;

const { width: WIDE, height: HIGH } = STONE;
const EDGE = closed(
  [-WIDE / 2 + 5, -HIGH],
  [-60, -HIGH],
  [-52, -HIGH + 5],
  [-44, -HIGH],
  [WIDE / 2 - 16, -HIGH],
  [WIDE / 2, -HIGH + 12],
  [WIDE / 2, -52],
  [WIDE / 2 - 6, -44],
  [WIDE / 2, -36],
  [WIDE / 2, 0],
  [-WIDE / 2 + 14, 0],
  [-WIDE / 2, -10],
  [-WIDE / 2, -HIGH + 8],
);

/** `sat` is seconds since the rabbit sat down, when the writing lights up. */
const drawStone = (g: G, c: ShowColors, sat: number, family: string): void => {
  place(g, THROW, THROW, 0, 1, 1, () => shape(g, c.root, EDGE));
  shape(g, c.pink, EDGE, LINE, c.ink);
  for (const [row, y] of MARK_ROWS.entries())
    times(MARKS_IN_ROW, (i) => {
      const mark = MARKS[(i * 5 + row * 3 + (i >> 2)) % MARKS.length]!;
      const lit = part(sat, 0.2 + i * 0.035 + row * 0.15, 0.15);
      place(g, (i - 6) * 24, y, 0, 0.95, 0.95, () => {
        ink(g, c.ink, 3.2, mark);
        g.globalAlpha = lit;
        if (lit > 0) ink(g, c.isLight ? c.cream : c.gold, 3.2, mark);
      });
    });
  for (const y of [-101, -40])
    ink(g, c.ink, 3, curve([-WIDE / 2 + 13, y], [WIDE / 2 - 13, y]));
  g.textAlign = 'center';
  g.font = `900 52px ${family}`;
  g.lineJoin = 'round';
  g.lineWidth = 9;
  g.strokeStyle = c.ink;
  g.strokeText(WORDS, 0, -52);
  g.fillStyle = c.cream;
  g.fillText(WORDS, 0, -52);
};

const LINK_GAP = 17;
/** Both chains, from the stone up to `top`. */
const drawChains = (
  g: G,
  c: ShowColors,
  stoneTop: number,
  top: number,
): void => {
  for (const x of [-128, 128])
    for (let y = stoneTop - 6, i = 0; y > top; y -= LINK_GAP, i += 1) {
      const wide = i % 2 ? 6 : 14;
      ink(g, c.light, 4.5, roundBox(x - wide / 2, y - 12, wide, 24, wide / 2));
    }
};

/** Walks in stage units; `side` mirrors them for the left corner. */
const walksFrom = (edge: number, side: Side) => {
  const unit = (x: number) => (side * x) / SIZE;
  const HOPS = 2;
  const PAUSE = 0.1;
  return {
    enter: createWalk(
      [
        { x: unit(edge), y: 0, rest: PAUSE },
        { x: unit(edge / HOPS), y: 0, rest: PAUSE },
        { x: 0, y: 0, rest: REST },
        { x: unit(-TALL), y: 0, rest: PAUSE },
        { x: unit(-2 * TALL), y: 0, rest: PAUSE },
      ],
      edge / SIZE / (ENTERED - HOPS * (HOP_SECONDS + PAUSE)),
    ),
    climb: createWalk(
      [
        { x: unit(6), y: 0, rest: PAUSE },
        { x: 0, y: (THROW / 2 - HIGH) / SIZE, rest: REST },
        { x: unit(-TALL), y: 0, rest: PAUSE },
        { x: unit(-2 * TALL), y: 0, rest: PAUSE },
      ],
      PACE,
    ),
  };
};

let played = false;

const run = async (slide: HTMLElement): Promise<void> => {
  if (played || REDUCED_MOTION.matches) return;
  played = true;
  const poses = await showPoses();
  const seat = findSeat(slide);
  if (REDUCED_MOTION.matches || !seat || !slide.hasAttribute('data-current'))
    return;
  const { side, scale, floor, width, height, x } = seat;
  const edge = (side > 0 ? width - x : x) / scale + 70;
  const { enter, climb } = walksFrom(edge, side);
  const seated = CLIMB + climb.rests[0]!;
  const roof = -floor / scale;
  /** Units the stone travels to be out of the slide with the rabbit on it. */
  const out = -roof + AREA.height;
  const family = getComputedStyle(document.body).fontFamily;

  /* Beside the slide, not in it: its children are content that must clear the full-screen controls. */
  const frame = slide.getBoundingClientRect();
  const canvas = makeCanvas('curtain-call', {
    position: 'fixed',
    left: `${frame.left + slide.clientLeft}px`,
    top: `${frame.top + slide.clientTop}px`,
    zIndex: '1',
  });
  slide.after(canvas);

  const listening = new AbortController();
  const { signal } = listening;
  const stop = playShow({
    canvas,
    seconds: SECONDS,
    layout: () => ({ width, height, x, y: floor, scale }),
    prepare: (colors) => {
      const rabbit = createRabbit(poses, colors);
      return (g, t) => {
        const fall = part(t, HIT - FALL, FALL);
        const after = t - HIT;
        const sat = t - seated;
        const bump =
          after > 0 ? Math.exp(-after * 7) * Math.cos(after * 19) : 0;
        const dip = sat > 0 ? Math.exp(-sat * 6) * Math.sin(sat * 18) * 7 : 0;
        const lift = part(t, LEAVE, SECONDS - LEAVE) ** 3 * out;
        const dy = -out * (1 - fall * fall) - lift + dip;
        const tilt =
          t > LEAVE ? Math.sin((t - LEAVE) * 5) * 0.025 : bump * 0.02;
        if (fall > 0) drawChains(g, colors, dy - HIGH, roof);

        const climbing = t > CLIMB;
        if (climbing || after < 0.1) {
          const hold = smiling(
            climbing
              ? climb.at(Math.min(t - CLIMB, climb.rests[0]! + 3))
              : enter.at(Math.min(t, enter.rests[0]! + 1)),
          );
          const giggle = part(sat, GIGGLE.from, GIGGLE.long);
          const ha =
            Math.sin(giggle * Math.PI) *
            Math.sin(giggle * Math.PI * 4) *
            GIGGLE.high;
          const u = sat > 0 ? hold.u * SMILE_SOONER : hold.u;
          place(
            g,
            hold.x * SIZE,
            hold.y * SIZE + (sat > 0 ? dip - lift : 0),
            0,
            SIZE,
            SIZE,
            () => rabbit(g, hold.keys, u, 0, 0, TALL, { ...hold, ha }),
          );
        }
        if (fall > 0)
          place(g, 0, dy, tilt, 1 + bump * 0.035, 1 - bump * 0.07, () =>
            drawStone(g, colors, sat, family),
          );
        const dust = part(after, 0, 0.45);
        if (dust > 0 && dust < 1)
          for (const way of [-1, 1])
            times(3, (j) =>
              oval(
                g,
                colors.light,
                way * (WIDE / 2 + 14 + after * (90 + j * 50)),
                -6 - j * after * 27,
                9 * (1 - dust),
              ),
            );
      };
    },
    ended: () => listening.abort(),
  });

  const leave = new MutationObserver(() => {
    if (!slide.hasAttribute('data-current')) stop();
  });
  leave.observe(slide, { attributeFilter: ['data-current'] });
  signal.addEventListener('abort', () => leave.disconnect());
  /* Sizes are measured once, so a new frame size ends the run. */
  slide.addEventListener('scroll', stop, { signal });
  addEventListener('resize', stop, { signal });
  document.addEventListener('fullscreenchange', stop, { signal });
};

document.addEventListener(CURTAIN_CALL_EVENT, (event) => {
  if (event.target instanceof HTMLElement) run(event.target).catch(reportError);
});
