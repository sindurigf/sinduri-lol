/*
 * The One Ring: typing "bunny" drops a ring near the bottom of the window. The
 * rabbit jumps through and vanishes, leaves tracks across the page, comes back
 * out and pops the ring away.
 */
import { BUNNY_WORD_EVENT } from '../lib/bunny-word';
import { TAU, clamp, ease, lerp } from '../lib/small-world/math';
import { part, place, smiling, spring } from '../lib/small-world/moves';
import { closed, shape } from '../lib/small-world/paint';
import { createRabbit } from '../lib/small-world/rabbit';
import { RING, drawRing, type RingColors } from '../lib/small-world/ring';
import { createWalk, type Walk } from '../lib/small-world/walk';
import {
  REDUCED_MOTION,
  makeCanvas,
  playShow,
  showPoses,
  type ShowColors,
} from './show';

type G = CanvasRenderingContext2D;

/** The scene's own size, held to the window's bottom right corner. */
const STAGE = { width: 1280, height: 720 } as const;
const FLOOR = 700;
const RING_X = 830;
const RING_Y = FLOOR - RING.r - 3;
const YAW = 1.06;
const TALL = 150;
const PACE = 420;
/** Stage units to a unit of the walk. */
const SIZE = 176 / TALL;
const TICK = 0.005;

const walkOf = (stops: readonly (readonly [number, number])[]): Walk =>
  createWalk(
    stops.map(([x, rest]) => ({ x: x / SIZE, y: 0, rest })),
    PACE,
  );
const inWalk = walkOf([
  [1560, 0.1],
  [1380, 0.1],
  [1200, 0.1],
  [1030, 0.1],
  [650, 0.1],
  [450, 0.1],
  [250, 0.1],
]);
const outWalk = walkOf([
  [250, 0.1],
  [450, 0.1],
  [640, 0.1],
  [1030, 0.1],
  [1110, 3.6],
  [1290, 0.1],
  [1480, 0.1],
  [1670, 0.1],
]);
const when = (walk: Walk, test: (x: number) => boolean): number => {
  for (let t = 0; t < walk.total; t += TICK)
    if (test(walk.at(t).x * SIZE)) return t;
  return walk.total;
};

/** Where the tracks go: out of the ring, around the window, and back in. */
const TRACKS = [
  [655, 652],
  [540, 622],
  [425, 580],
  [310, 522],
  [218, 440],
  [196, 335],
  [272, 244],
  [395, 222],
  [505, 268],
  [572, 356],
  [600, 458],
  [640, 560],
] as const;
const TRACKS_END = [730, 610] as const;
const TRACK_EVERY = 0.21;

const ARRIVE = 0.55;
const GONE = ARRIVE + when(inWalk, (x) => x < RING_X - 90);
const FIRST_TRACK = GONE + 0.3;
const OUT_SEEN = when(outWalk, (x) => x > RING_X - 150);
const OUT = FIRST_TRACK + TRACKS.length * TRACK_EVERY + 0.1 - OUT_SEEN;
const BACK_THROUGH = OUT + when(outWalk, (x) => x > RING_X + 40);
const SETTLED = OUT + outWalk.rests.at(-1)!;
const POP = SETTLED + 0.75;
const HOT = GONE - 0.75;
const SECONDS = OUT + when(outWalk, (x) => x > STAGE.width + 100) + 0.3;

const DROP = 0.08;
const FALL = 0.55;
/** Start, length and height of each bounce, from the moment the ring drops. */
const BOUNCES = [
  [FALL, 0.5, 104],
  [FALL + 0.5, 0.3, 36],
  [FALL + 0.8, 0.17, 11],
] as const;

/* A rabbit's hop leaves two long back feet side by side, ahead of two small front feet. */
const BACK_FOOT = closed(
  [-6, 24],
  [-10, 10, -11, -6, -10, -16],
  [-9.5, -21, -5.5, -22, -5, -18],
  [-4.5, -25, -0.4, -26, 0, -20],
  [0.4, -26, 4.5, -25, 5, -18],
  [5.5, -22, 9.5, -21, 10, -16],
  [11, -6, 10, 10, 6, 24],
  [3, 30, -3, 30, -6, 24],
);
const FRONT_FOOT = closed(
  [-5.5, 6],
  [-8, 0, -7, -7, -4.5, -8],
  [-3.5, -12, -0.4, -12, 0, -9],
  [0.4, -12, 3.5, -12, 4.5, -8],
  [7, -7, 8, 0, 5.5, 6],
  [3, 10, -3, 10, -5.5, 6],
);
const FEET = [
  [BACK_FOOT, -17, -16, -0.1],
  [BACK_FOOT, 17, -16, 0.1],
  [FRONT_FOOT, -6, 33, 0],
  [FRONT_FOOT, 6, 58, 0],
] as const;

const drawTracks = (g: G, c: ShowColors, t: number): void => {
  for (const [i, [x, y]] of TRACKS.entries()) {
    const age = t - FIRST_TRACK - i * TRACK_EVERY;
    const size = (1 - ease(part(age, 1.5, 0.35))) * 0.74;
    if (age < 0 || size <= 0) continue;
    const [nextX, nextY] = TRACKS[i + 1] ?? TRACKS_END;
    const turn = Math.atan2(nextY - y, nextX - x) + Math.PI / 2;
    const grown = spring(age, 10, 17) * size;
    place(g, x, y, turn, grown, grown, () => {
      for (const [edge, color] of [
        [8, c.cream],
        [0, c.pink],
      ] as const)
        for (const [foot, dx, dy, lean] of FEET)
          place(g, dx, dy, lean, 1, 1, () =>
            shape(g, color, foot, edge, color),
          );
    });
  }
};

const ringColors = (c: ShowColors): RingColors => ({
  band: c.isLight ? c.pink : c.gold,
  inner: c.isLight ? c.ink : c.root,
  face: c.cream,
  rune: c.isLight ? c.cream : c.pink,
  runeInside: c.isLight ? c.pink : c.gold,
  ink: c.ink,
  flash: c.pink,
});

/** Where the ring is and how it leans, from its drop to the pop. */
const ringAt = (t: number) => {
  const since = t - DROP;
  const leave = part(t, POP, 0.5);
  const turning = 1 - part(since, 0, 1.75);
  const bounce = BOUNCES.reduce((high, [from, long, top]) => {
    const u = (since - from) / long;
    return u > 0 && u < 1 ? 4 * u * (1 - u) * top : high;
  }, 0);
  const shake = (at: number, high: number, fast: number, soft: number) =>
    t > at ? Math.sin((t - at) * fast) * high * Math.exp(-(t - at) * soft) : 0;
  return {
    shown: since > 0,
    y:
      lerp(-420, RING_Y, part(since, 0, FALL) ** 2) -
      bounce -
      Math.sin(leave * Math.PI) * 70,
    yaw: YAW - 3.3 * turning * turning - ease(leave) * 1.6,
    lean:
      BOUNCES.reduce(
        (sum, [from], i) =>
          sum + shake(DROP + from, ((i % 2 ? -1 : 1) * 0.05) / (i + 1), 13, 4),
        0,
      ) +
      shake(GONE, 0.06, 24, 5) +
      shake(BACK_THROUGH, 0.06, 24, 5),
    size: 1 - ease(leave),
  };
};

let running = false;

const run = async (): Promise<void> => {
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
  const canvas = makeCanvas('bunny-word', {
    position: 'fixed',
    inset: '0',
    zIndex: '50',
  });
  document.body.append(canvas);

  playShow({
    canvas,
    seconds: SECONDS,
    layout: () => {
      const { clientWidth: width, clientHeight: height } =
        document.documentElement;
      const scale = Math.min(width / STAGE.width, height / STAGE.height);
      return {
        width,
        height,
        scale,
        x: width - STAGE.width * scale,
        y: height - STAGE.height * scale,
      };
    },
    prepare: (colors) => {
      const rabbit = createRabbit(poses, colors);
      const ring = ringColors(colors);
      const runner = (g: G, walk: Walk, t: number): void => {
        const hold = smiling(walk.at(t));
        const x = hold.x * SIZE;
        const near = Math.exp(-(((x - RING_X) / 150) ** 2));
        /* Through the ring it flies at the height of the hole. */
        const y =
          hold.since === null ? lerp(hold.y * SIZE, -112, near) : hold.y * SIZE;
        place(g, x, FLOOR + y, 0, SIZE, SIZE, () =>
          rabbit(g, hold.keys, hold.u, 0, 0, TALL, hold),
        );
      };
      return (g, t) => {
        drawTracks(g, colors, t);
        const { shown, y, yaw, lean, size } = ringAt(t);
        const hot = ease(part(t, HOT, 0.3)) * (1 - ease(part(t, SETTLED, 0.5)));
        const sweep = part(t, HOT, 0.7) * 1.3;
        const flashing = part(t, GONE - 0.06, 0.51);
        const drawHalf = (half: 'far' | 'near'): void => {
          if (!shown || size <= 0) return;
          place(g, RING_X, y + RING.r, lean, size, size, () => {
            g.translate(0, -RING.r);
            drawRing(g, ring, half, {
              yaw,
              lit: (around) => hot * clamp((sweep - around) * 6),
              flash: flashing > 0 ? 1 - flashing : 0,
            });
          });
        };
        drawHalf('far');
        const leaving = t - ARRIVE;
        const coming = t - OUT;
        const back = coming > OUT_SEEN - 0.2;
        if (back || (leaving > 0 && t < GONE + 0.6)) {
          /* Seen only on the right of the ring or through its hole. */
          const edge = RING_X + 10;
          const { width, height } = STAGE;
          g.save();
          g.beginPath();
          g.moveTo(edge, 0);
          g.lineTo(width, 0);
          g.lineTo(width, height);
          g.lineTo(edge, height);
          g.lineTo(edge, RING_Y + RING.r);
          g.ellipse(
            edge,
            RING_Y,
            RING.r * Math.cos(YAW),
            RING.r,
            0,
            TAU / 4,
            (TAU * 3) / 4,
          );
          g.closePath();
          g.clip();
          if (back) runner(g, outWalk, Math.min(coming, outWalk.total - TICK));
          else runner(g, inWalk, leaving);
          g.restore();
        }
        drawHalf('near');
      };
    },
    ended: () => {
      running = false;
    },
  });
};

addEventListener(BUNNY_WORD_EVENT, () => {
  run().catch(reportError);
});
