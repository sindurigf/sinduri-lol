/*
 * The moving rabbit. Its drawings share the same marks (ears, eyes, paws,
 * tail). Between two drawings the marks glide along a smooth curve and every
 * line is bent to follow them (bend.ts).
 */
import { bender, pull, type Bend, type Marks, type Pair } from './bend';
import { TAU, clamp, ease } from './math';
import type { Ctx, WorldColors } from './paint';

const INKS = ['night', 'white', 'rose'] as const;
type InkName = (typeof INKS)[number];

interface Pose extends Readonly<Record<InkName, readonly number[][]>> {
  readonly at: Marks;
}

/** src/assets/hero-rabbit-poses.json: closed cubic outlines per color, the marks, and matched outline points of neighboring poses. */
export interface RabbitPoses {
  readonly poses: Readonly<Record<string, Pose>>;
  readonly ties: Readonly<
    Record<string, readonly (readonly [number, number, number, number])[]>
  >;
}

/** When a pose is held: seconds, pose name. */
export type Key = readonly [number, string];

export interface Hold {
  /** 1 faces right, -1 left. */
  readonly face: number;
  readonly squash: number;
  /** Drawing units an ear tip leans. */
  readonly ear: number;
  /** One "ha", from -1 to 1. */
  readonly ha: number;
  readonly happy: boolean;
  /** 0 open, 1 shut. */
  readonly shut: number;
}

type Four = readonly [number, number, number, number];
type Spots = Record<string, Pair>;

/** Height of the sitting rabbit in drawing units; its feet stand on y 0. */
const TALL = 300;

/** A mark that is hidden in one of two poses does not lead between them. */
const LOOSE: Readonly<Record<string, readonly string[]>> = {
  'land sit': ['toeF'],
  'sit land': ['toeF'],
};

/** Share of the way at which the next drawing takes over: the one whose parts do not touch is shown longer. */
const SWAP: Readonly<Record<string, number>> = {
  'land push': 0.44,
  'push rise': 0.6,
  'leap down': 0.36,
  'land sit': 0.42,
  'sit land': 0.58,
  'sit lower': 0.46,
  'lower sit': 0.54,
};
const HALFWAY = 0.5;

/** Cubic Hermite through four times and values, flat where two neighbors hold the same pose. */
const glide = (
  [a, b, c, d]: Four,
  [ta, tb, tc, td]: Four,
  t: number,
): number => {
  const slopeB = a === b ? 0 : (c - a) / (tc - ta);
  const slopeC = c === d ? 0 : (d - b) / (td - tb);
  const h = tc - tb;
  const u = (t - tb) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * b +
    (u3 - 2 * u2 + u) * h * slopeB +
    (3 * u2 - 2 * u3) * c +
    (u3 - u2) * h * slopeC
  );
};

/** From straight down, through left and up, so an ear lying flat never jumps a full turn. */
const earAngle = (x: number, y: number): number => {
  const angle = Math.atan2(y, x);
  return angle > Math.PI / 2 ? angle - TAU : angle;
};

/*
 * Long curves are split first: both edges of an ink line then bend alike and
 * the line keeps its width.
 */
const SHORT = 9;

const splitLine = (line: readonly number[]): number[] => {
  const out = line.slice(0, 2);
  for (let i = 2; i < line.length; i += 6) {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = line.slice(i - 2, i + 6) as [
      ...Four,
      ...Four,
    ];
    let p0: Pair = [x0, y0];
    let p1: Pair = [x1, y1];
    let p2: Pair = [x2, y2];
    const p3: Pair = [x3, y3];
    const reach =
      Math.hypot(x1 - x0, y1 - y0) +
      Math.hypot(x2 - x1, y2 - y1) +
      Math.hypot(x3 - x2, y3 - y2);
    for (let n = Math.ceil(reach / SHORT); n > 1; n -= 1) {
      const mix = (a: Pair, b: Pair): Pair => [
        a[0] + (b[0] - a[0]) / n,
        a[1] + (b[1] - a[1]) / n,
      ];
      const ab = mix(p0, p1);
      const bc = mix(p1, p2);
      const cd = mix(p2, p3);
      const abc = mix(ab, bc);
      const bcd = mix(bc, cd);
      const on = mix(abc, bcd);
      out.push(...ab, ...abc, ...on);
      [p0, p1, p2] = [on, bcd, cd];
    }
    out.push(...p1, ...p2, ...p3);
  }
  return out;
};

const EAR_SWING: readonly (readonly [string, number])[] = [
  ['earLtip', 1],
  ['earLmid', 0.45],
  ['earRtip', 0.85],
  ['earRmid', 0.35],
];
const EAR_DROP = 0.12;

const swingEars = (at: Spots, ear: number): void => {
  for (const [name, part] of EAR_SWING) {
    const mark = at[name];
    if (mark)
      at[name] = [
        mark[0] - ear * part,
        mark[1] + Math.abs(ear) * part * EAR_DROP,
      ];
  }
};

/** The head nods around the neck, the mouth opens and closes, shoulders and paws jump along. */
const HEAD = /^(ear|top|eye|nose|mouth|cheek|chin|jaw)/;
const BUST: Readonly<Record<string, number>> = {
  shoulder: 0.5,
  arm: 0.8,
  pawN: 1,
  pawF: 1,
  pawNone: 1,
  pawNtwo: 1,
  pawFone: 1,
  pawFtwo: 1,
  chest: 0.6,
  back: 0.3,
};
const NOD = 0.05;
const NOD_LIFT = 3;
const BUST_LIFT = 5;
const GAPE = 0.34;
/** The mouth has its whole range once a "ha" is past one over this. */
const GAPE_SOON = 4;

const chuckle = (at: Spots, ha: number): void => {
  const { chin, cheekL, mouth, mouthlow } = at;
  if (!chin || !cheekL) return;
  const neckX = (chin[0] + cheekL[0]) / 2;
  const neckY = chin[1];
  const cos = Math.cos(-ha * NOD);
  const sin = Math.sin(-ha * NOD);
  if (mouthlow && mouth) {
    const shutBy =
      GAPE * (1 - ha) * 0.5 * Math.min(1, Math.abs(ha) * GAPE_SOON);
    at['mouthlow'] = [
      mouthlow[0] + (mouth[0] - mouthlow[0]) * shutBy,
      mouthlow[1] + (mouth[1] - mouthlow[1]) * shutBy,
    ];
  }
  for (const [name, [px, py]] of Object.entries(at)) {
    const lift = BUST[name];
    if (HEAD.test(name)) {
      const x = px - neckX;
      const y = py - neckY;
      at[name] = [
        neckX + x * cos - y * sin,
        neckY + x * sin + y * cos - ha * NOD_LIFT,
      ];
    } else if (lift) {
      at[name] = [px, py - ha * BUST_LIFT * lift];
    }
  }
};

/** Mark, half width, half height, turn. */
const EYES = [
  ['eyeL', 19.5, 21.5, 0],
  ['eyeR', 12.8, 19.6, -0.24],
] as const;
const LID_WIDTH = 4.6;
const SMILE_WIDTH = 2;

/** A half shut eye looks cross, so a blink goes straight from open to shut. */
const drawLids = (
  g: Ctx,
  at: Spots,
  { night, fur }: WorldColors,
  happy: boolean,
): void => {
  for (const [name, a, b, turn] of EYES) {
    const mark = at[name];
    if (!mark) continue;
    g.save();
    g.translate(...mark);
    g.rotate(turn);
    g.beginPath();
    g.ellipse(0, 0, a, b, 0, 0, TAU);
    g.fillStyle = fur;
    g.fill();
    g.beginPath();
    g.fillStyle = night;
    g.strokeStyle = night;
    if (happy) {
      g.moveTo(-a * 0.9, b * 0.36);
      g.quadraticCurveTo(-a * 0.55, -b * 0.62, a * 0.12, -b * 0.5);
      g.quadraticCurveTo(a * 0.6, -b * 0.42, a * 0.95, b * 0.05);
      g.quadraticCurveTo(a * 0.3, -b * 0.3, -a * 0.1, -b * 0.16);
      g.quadraticCurveTo(-a * 0.55, -b * 0.02, -a * 0.72, b * 0.42);
      g.closePath();
      g.fill();
      g.lineWidth = SMILE_WIDTH;
      g.lineJoin = 'round';
    } else {
      const low = b * 0.1;
      g.moveTo(-a * 0.86, low);
      g.quadraticCurveTo(0, low + b * 0.75, a * 0.86, low);
      g.lineWidth = LID_WIDTH;
      g.lineCap = 'round';
    }
    g.stroke();
    g.restore();
  }
};

interface Moment {
  readonly from: string;
  readonly to: string;
  readonly share: number;
  readonly at: Spots;
}

export type DrawRabbit = (
  g: Ctx,
  keys: readonly Key[],
  t: number,
  x: number,
  y: number,
  tall: number,
  hold: Hold,
) => void;

export const createRabbit = (
  { poses, ties }: RabbitPoses,
  colors: WorldColors,
): DrawRabbit => {
  const pose = (name: string): Pose => {
    const found = poses[name];
    if (!found) throw new Error(`The hero rabbit has no pose "${name}".`);
    return found;
  };
  const fills: Readonly<Record<InkName, string>> = {
    night: colors.night,
    white: colors.fur,
    rose: colors.ear,
  };
  const outlines = new Map(
    Object.entries(poses).map(([name, drawn]) => [
      name,
      INKS.map((color) => ({
        fill: fills[color],
        lines: drawn[color].map(splitLine),
      })),
    ]),
  );

  /** Where the marks are at time `t`. */
  const momentAt = (keys: readonly Key[], t: number): Moment => {
    const passed = keys.findLastIndex(([when]) => when <= t);
    const i = clamp(passed, 0, keys.length - 2);
    const [tb, from] = keys[i]!;
    const [tc, to] = keys[i + 1]!;
    const [ta, before] = keys[i - 1] ?? [tb - 1, from];
    const [td, after] = keys[i + 2] ?? [tc + 1, to];
    const share = clamp((t - tb) / (tc - tb));
    const now = tb + share * (tc - tb);
    const clock: Four = [ta, tb, tc, td];
    const [A, B, C, D] = [
      pose(before).at,
      pose(from).at,
      pose(to).at,
      pose(after).at,
    ];
    const loose = LOOSE[`${from} ${to}`] ?? [];
    const at: Spots = {};

    for (const [name, b] of Object.entries(B)) {
      const c = C[name];
      if (!b || !c || loose.includes(name)) continue;
      const known = A[name] && D[name];
      const tips = [
        (known && A[name]) || b,
        b,
        c,
        (known && D[name]) || c,
      ] as const;
      const along = (of: (step: 0 | 1 | 2 | 3) => number): number =>
        glide([of(0), of(1), of(2), of(3)], clock, now);

      /* An ear turns around the place where it grows; everything else travels. */
      const base = `${name.slice(0, 4)}base`;
      const roots = [A[base], B[base], C[base], D[base]] as const;
      if (name.startsWith('ear') && name !== base && roots.every(Boolean)) {
        const root = (step: 0 | 1 | 2 | 3): Pair => roots[step]!;
        const turn = along((s) =>
          earAngle(tips[s][0] - root(s)[0], tips[s][1] - root(s)[1]),
        );
        const reach = along((s) =>
          Math.hypot(tips[s][0] - root(s)[0], tips[s][1] - root(s)[1]),
        );
        at[name] = [
          along((s) => root(s)[0]) + Math.cos(turn) * reach,
          along((s) => root(s)[1]) + Math.sin(turn) * reach,
        ];
      } else {
        at[name] = [along((s) => tips[s][0]), along((s) => tips[s][1])];
      }
    }
    return { from, to, share, at };
  };

  /*
   * Both drawings of a pair are pulled onto one shared outline that travels
   * from the first to the second, so the change of drawing cannot be seen.
   */
  const shared = (
    { from, to, share, at }: Moment,
    late: boolean,
  ): Bend | undefined => {
    const forward = ties[`${from} ${to}`];
    const pairs = forward ?? ties[`${to} ${from}`];
    if (!pairs) return undefined;
    const bendFrom = bender(pose(from).at, at);
    const bendTo = bender(pose(to).at, at);
    const u = ease(share);
    return pull(
      pairs.flatMap(([x0, y0, x1, y1]) => {
        const p = forward ? bendFrom(x0, y0) : bendFrom(x1, y1);
        const q = forward ? bendTo(x1, y1) : bendTo(x0, y0);
        const own = late ? q : p;
        return [
          own[0],
          own[1],
          p[0] + (q[0] - p[0]) * u - own[0],
          p[1] + (q[1] - p[1]) * u - own[1],
        ];
      }),
    );
  };

  const drawPose = (
    g: Ctx,
    name: string,
    at: Spots,
    tug: Bend | undefined,
  ): void => {
    const first = bender(pose(name).at, at);
    const bend: Bend = tug ? (x, y) => tug(...first(x, y)) : first;
    for (const { fill, lines } of outlines.get(name) ?? []) {
      g.beginPath();
      for (const l of lines) {
        g.moveTo(...bend(l[0]!, l[1]!));
        for (let i = 2; i < l.length; i += 6)
          g.bezierCurveTo(
            ...bend(l[i]!, l[i + 1]!),
            ...bend(l[i + 2]!, l[i + 3]!),
            ...bend(l[i + 4]!, l[i + 5]!),
          );
        g.closePath();
      }
      g.fillStyle = fill;
      g.fill('evenodd');
    }
  };

  return (g, keys, t, x, y, tall, { face, squash, ear, ha, happy, shut }) => {
    const moment = momentAt(keys, t);
    const { from, to, share, at } = moment;
    const late = share >= (SWAP[`${from} ${to}`] ?? HALFWAY);
    const shown = late ? to : from;
    swingEars(at, ear);
    if (ha) chuckle(at, ha);
    const tug = from === to ? undefined : shared(moment, late);
    const scale = tall / TALL;
    g.save();
    g.translate(x, y);
    g.scale(face * scale * (1 + squash * 0.5), scale * (1 - squash));
    drawPose(g, shown, at, tug);
    if (shown === 'sit' && (happy || shut > HALFWAY))
      drawLids(g, at, colors, happy);
    g.restore();
  };
};
