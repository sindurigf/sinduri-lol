/*
 * The Beacons Are Lit: at the end of a post the rabbit carries a torch from
 * peak to peak, lights five beacons and sits down below the last. Under reduced
 * motion they burn from the start. Loaded by src/scripts/on-view.ts.
 */
import { clamp, ease, lerp, times } from '../lib/small-world/math';
import { part, place, spring } from '../lib/small-world/moves';
import {
  circle,
  clip,
  closed,
  curve,
  ink,
  roundBox,
  shape,
} from '../lib/small-world/paint';
import {
  createRabbit,
  type Key,
  type RabbitPoses,
} from '../lib/small-world/rabbit';
import { playShow, showPoses, type Frame, type ShowColors } from './show';

type G = CanvasRenderingContext2D;

/* At most 5 seconds: longer needs a pause control (SC 2.2.2). */
const SECONDS = 5;
/** The scene in its own units; beacons.css gives the block the same shape. */
const STAGE = { width: 648, height: 410 } as const;
/** CSS px the scene may reach past the text column. */
const OUTDENT = 24;
const LINE = 4;
const THIN = 3;

interface Peak {
  readonly x: number;
  readonly high: number;
  readonly half: number;
  readonly isFar: boolean;
  readonly fire: number;
}
const PEAKS: readonly Peak[] = [
  { x: 108, high: 126, half: 120, isFar: false, fire: 1 },
  { x: 218, high: 204, half: 130, isFar: true, fire: 0.92 },
  { x: 330, high: 156, half: 116, isFar: false, fire: 0.86 },
  { x: 440, high: 242, half: 134, isFar: true, fire: 0.78 },
  { x: 546, high: 184, half: 112, isFar: false, fire: 0.72 },
];

const TALL = 112;
/** `tall` for createRabbit that draws one drawing unit as one unit. */
const TALL_UNITS = 300;
/** Drawing units per curve piece: 9 at the hero's size, and this rabbit is drawn at under a third of it. */
const CURVE_PIECE = 27;

/* Seconds: before the first hop, on its paws between two, and in the air. */
const START = 0.45;
const REST = 0.12;
const HOP = 0.5;
const STRIDE = REST + HOP;
const FIRST_LANDING = START + HOP;
const LIT = PEAKS.map((_, i) => FIRST_LANDING + i * STRIDE + 0.07);
const LAST_LIT = LIT.at(-1)!;
const SEATED = FIRST_LANDING + PEAKS.length * STRIDE;
const ARC = 46;
const LAST_ARC = 34;
const GATHER = 0.08;
const GATHER_LANDING = 0.1;

type Spot = readonly [number, number];
const SPOTS: readonly Spot[] = [
  [6, -30],
  ...PEAKS.map(({ x, high }): Spot => [x - 4, -high - 10]),
  [584, -16],
];

const hopKeys = (rest: number): readonly Key[] => [
  [-0.2 * HOP, 'down'],
  [0, 'land'],
  [rest, 'push'],
  [rest + HOP * 0.24, 'rise'],
  [rest + HOP * 0.52, 'leap'],
  [rest + HOP * 0.8, 'down'],
  [rest + HOP, 'land'],
  [rest + HOP + REST, 'push'],
];
const SIT: readonly Key[] = [
  [-0.2 * HOP, 'down'],
  [0, 'land'],
  [0.1, 'land'],
  [0.36, 'lower'],
  [0.66, 'smile'],
  [SECONDS, 'smile'],
];

interface Colors extends ShowColors {
  readonly rim: string;
  readonly rock: string;
  readonly rockShade: string;
  readonly snowShade: string;
  readonly litSnow: string;
  readonly litShade: string;
  readonly core: string;
  readonly heart: string;
  readonly hill: string;
  readonly wood: string;
}

const mix = (color: string, percent: number, into: string): string =>
  `color-mix(in srgb, ${color} ${percent}%, ${into})`;

const sceneColors = (c: ShowColors): Colors =>
  c.isLight
    ? {
        ...c,
        rim: c.ink,
        rock: c.gold,
        rockShade: c.story,
        snowShade: c.gold,
        litSnow: c.cream,
        litShade: c.pink,
        core: c.cream,
        heart: c.gold,
        hill: c.story,
        wood: c.cream,
      }
    : {
        ...c,
        rim: c.cream,
        rock: mix(c.cream, 28, c.ink),
        rockShade: mix(c.cream, 17, c.ink),
        snowShade: mix(c.cream, 80, c.ink),
        litSnow: c.gold,
        litShade: c.root,
        core: c.gold,
        heart: c.cream,
        hill: c.gold,
        wood: c.root,
      };

const drawPyre = (g: G, c: Colors): void => {
  shape(
    g,
    c.rockShade,
    closed([-30, 14], [-25, 2], [25, 2], [30, 14]),
    THIN,
    c.ink,
  );
  for (const side of [-1, 1]) {
    const log = curve([23 * side, 1], [-21 * side, -13]);
    ink(g, c.ink, 13, log);
    ink(g, c.wood, 7, log);
  }
};

/** `calm` goes from 1, flickering, to 0, still. */
const drawFire = (g: G, c: Colors, since: number, calm: number): void => {
  if (since <= 0) return;
  const w = Math.sin(since * 10) * 5 * calm;
  const v = Math.sin(since * 15 + 1) * 4 * calm;
  const burst = part(since, 0, 0.75);
  if (burst < 1)
    ink(g, c.pink, 5 * (1 - burst) + 1, (p) =>
      times(9, (i) => {
        const turn = (i / 8 - 0.5) * Math.PI * 1.2;
        const near = 40 + ease(burst) * 40;
        const far = near + 22 * (1 - burst);
        curve(
          [Math.sin(turn) * near, -34 - Math.cos(turn) * near],
          [Math.sin(turn) * far, -34 - Math.cos(turn) * far],
        )(p);
      }),
    );
  const grown = spring(since, 5, 11);
  const breath = 1 + 0.05 * Math.sin(since * 13) * calm;
  place(g, 0, -8, 0, grown, grown * breath, () => {
    shape(
      g,
      c.pink,
      closed(
        [-20, 2],
        [-40, -14, -34, -36, -25 + v, -54],
        [-20 + v, -44, -16, -40, -12, -40],
        [-14, -58, -4, -72, 4 + w, -88],
        [6 + w, -70, 20, -62, 20, -44],
        [24, -46, 26 - v, -52, 27 - v, -58],
        [38, -38, 38, -12, 20, 2],
      ),
      THIN,
      c.ink,
    );
    shape(
      g,
      c.core,
      closed(
        [-13, 0],
        [-24, -14, -14, -28, -8, -34],
        [-7, -28, -4, -26, -2, -28],
        [-3, -40, 1, -48, 4 + w * 0.6, -56],
        [6, -42, 14, -36, 15, -24],
        [20, -12, 18, -4, 12, 0],
      ),
    );
    shape(
      g,
      c.heart,
      closed(
        [-6, 0],
        [-12, -9, -4, -16, 1 + w * 0.3, -26],
        [4, -16, 12, -9, 6, 0],
      ),
    );
  });
};

const drawPeak = (
  g: G,
  c: Colors,
  { x, high: h, half: w, fire }: Peak,
  lean: number,
  since: number,
  calm: number,
): void => {
  const body = closed(
    [-w - 6, 8],
    [-w * 0.66, -h * 0.36],
    [-w * 0.54, -h * 0.4],
    [-w * 0.2, -h * 0.86],
    [-14, -h],
    [14, -h],
    [w * 0.27, -h * 0.72],
    [w * 0.36, -h * 0.7],
    [w * 0.66, -h * 0.3],
    [w * 0.74, -h * 0.28],
    [w + 6, 8],
  );
  const shade = closed(
    [4, -h],
    [-6 * lean, -h * 0.78],
    [12 * lean, -h * 0.56],
    [-8 * lean, -h * 0.3],
    [10 * lean, 10],
    [w + 20, 10],
    [w + 20, -h - 6],
    [4, -h - 6],
  );
  const snowLine = [
    [-w * 0.22, -h * 0.69],
    [-w * 0.12, -h * 0.52],
    [0, -h * 0.64],
    [w * 0.12, -h * 0.55],
    [w * 0.22, -h * 0.66],
    [w * 0.42, -h * 0.56],
  ] as const;
  const snowStart = [-w * 0.36, -h * 0.6] as const;
  const snow = closed([-60, -h - 8], snowStart, ...snowLine, [60, -h - 8]);
  const drawSnow = (sunny: string, shaded: string): void =>
    clip(g, snow, () => {
      shape(g, sunny, snow);
      shape(g, shaded, shade);
    });

  place(g, x, 0, 0, 1, 1, () => {
    clip(g, body, () => {
      shape(g, c.rock, body);
      shape(g, c.rockShade, shade);
      drawSnow(c.cream, c.snowShade);
      const glow = since > 0 ? h * 0.62 * spring(since, 4, 6) : 0;
      if (glow > 0)
        clip(g, circle(0, -h - 6, glow), () => drawSnow(c.litSnow, c.litShade));
      ink(g, c.ink, THIN, curve(snowStart, ...snowLine));
    });
    ink(g, c.rim, LINE, body);
    place(g, 0, -h - 2, 0, fire, fire, () => {
      drawPyre(g, c);
      drawFire(g, c, since, calm);
    });
  });
};

const drawTorch = (g: G, c: Colors, t: number): void =>
  place(g, 0, 0, 0.5, 1, 1, () => {
    shape(g, c.wood, roundBox(-5, -34, 9, 50, 4), THIN, c.ink);
    place(g, 0, -28, -0.75, 0.5, 0.5, () => {
      const w = Math.sin(t * 13) * 6;
      shape(
        g,
        c.pink,
        closed(
          [-20, 2],
          [-38, -16, -30, -38, -20 + w, -54],
          [-16, -44, -12, -42, -10, -44],
          [-10, -60, 0, -72, 4 + w, -84],
          [10, -66, 22, -58, 24, -40],
          [36, -24, 34, -6, 20, 2],
        ),
        5,
        c.ink,
      );
      shape(
        g,
        c.core,
        closed(
          [-12, 0],
          [-22, -16, -8, -30, w * 0.5, -48],
          [8, -32, 22, -18, 12, 0],
        ),
      );
    });
  });

interface Moment {
  readonly x: number;
  readonly y: number;
  readonly keys: readonly Key[];
  readonly u: number;
  readonly squash: number;
  readonly ear: number;
}

const rabbitAt = (t: number): Moment => {
  if (t >= SEATED) {
    const u = t - SEATED;
    const [x, y] = SPOTS.at(-1)!;
    return {
      x,
      y,
      keys: SIT,
      u,
      squash: Math.sin(part(u, 0, 0.25) * Math.PI) * GATHER_LANDING,
      ear: -Math.sin(u * 13) * Math.exp(-u * 4) * 16,
    };
  }
  const hop =
    t < FIRST_LANDING ? 0 : Math.floor((t - FIRST_LANDING) / STRIDE) + 1;
  const rest = hop ? REST : START;
  const u = hop ? t - FIRST_LANDING - (hop - 1) * STRIDE : t;
  const f = part(u, rest, HOP);
  const [fromX, fromY] = SPOTS[hop]!;
  const [toX, toY] = SPOTS[hop + 1]!;
  const arc = hop === PEAKS.length ? LAST_ARC : ARC;
  return {
    x: lerp(fromX, toX, f),
    y: lerp(fromY, toY, f) - 4 * f * (1 - f) * arc,
    keys: hopKeys(rest),
    u,
    squash:
      u < rest
        ? Math.sin(
            part(u, Math.max(0, rest - 0.3), Math.min(rest, 0.3)) * Math.PI,
          ) * GATHER
        : 0,
    ear: 0,
  };
};

/** Where the mouth is between two poses, in drawing units. */
const mouthAt = (
  { poses }: RabbitPoses,
  { keys, u }: Pick<Moment, 'keys' | 'u'>,
): Spot => {
  const i = clamp(
    keys.findLastIndex(([when]) => when <= u),
    0,
    keys.length - 2,
  );
  const [from, before] = keys[i]!;
  const [to, after] = keys[i + 1]!;
  const share = ease(part(u, from, to - from));
  const a = poses[before]?.at['mouth'];
  const b = poses[after]?.at['mouth'];
  if (!a || !b) throw new Error(`beacons: no mouth in ${before} or ${after}.`);
  return [lerp(a[0], b[0], share), lerp(a[1], b[1], share)];
};

/** `left` and `right` are the block's edges in units. */
const drawHill = (g: G, c: Colors, left: number, right: number): void =>
  shape(
    g,
    c.hill,
    closed(
      [left - 12, 20],
      [left - 12, -14],
      [left * 0.5, -34, 0, -40, 60, -28],
      [150, -10, 220, -30, 300, -26],
      [400, -20, 480, -40, right + 12, -18],
      [right + 12, 20],
    ),
    LINE,
    c.ink,
  );

const canvas = document.querySelector<HTMLCanvasElement>('.beacons-scene');
const block = canvas?.parentElement;
const column = document.querySelector('.post-layout');

const start = async (): Promise<void> => {
  if (!canvas || !block || !column) return;
  const poses = await showPoses();
  let edges = { left: 0, right: 0 };

  playShow({
    canvas,
    seconds: SECONDS,
    keep: true,
    layout: (): Frame => {
      const { width, height } = block.getBoundingClientRect();
      const scale = height / STAGE.height;
      const end = Math.min(
        width,
        column.getBoundingClientRect().right + OUTDENT,
      );
      const x = end - STAGE.width * scale;
      edges = { left: -x / scale, right: (width - x) / scale };
      return { width, height, x, y: height, scale };
    },
    prepare: (shown) => {
      const c = sceneColors(shown);
      const rabbit = createRabbit(poses, shown, CURVE_PIECE);
      return (g, t) => {
        const calm = clamp(SECONDS - t);
        for (const isFar of [true, false])
          for (const [i, peak] of PEAKS.entries())
            if (peak.isFar === isFar)
              drawPeak(g, c, peak, i % 2 ? 1 : -1, t - LIT[i]!, calm);
        drawHill(g, c, edges.left, edges.right);
        const now = rabbitAt(t);
        const { x, y, keys, u, squash, ear } = now;
        rabbit(g, keys, u, x, y, TALL, { face: 1, squash, ear, ha: 0 });
        if (t >= LAST_LIT) return;
        const [mouthX, mouthY] = mouthAt(poses, now);
        const size = TALL / TALL_UNITS;
        place(
          g,
          x + mouthX * size * (1 + squash * 0.5),
          y + mouthY * size * (1 - squash),
          0,
          1,
          1,
          () => drawTorch(g, c, t),
        );
      };
    },
  });
};

start().catch(reportError);
