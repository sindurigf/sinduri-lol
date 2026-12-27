/*
 * The rabbit's path: hops between stops, and a long rest at each story thing
 * where it laughs. On a rest it tries to hold a giggle in, the head flies back
 * for a big "ha ha ha", it folds forward, calms down with a smile, puts its
 * paws down and opens its eyes. Times are seconds.
 */
import type { Hold, Key } from './rabbit';
import { TAU, clamp, ease, lerp, wrap } from './math';

export interface Stop {
  readonly x: number;
  readonly y: number;
  readonly rest: number;
}

export interface Step extends Omit<Hold, 'shut'> {
  readonly x: number;
  readonly y: number;
  readonly keys: readonly Key[];
  /** Seconds into the current leg. */
  readonly u: number;
  /** Seconds since it landed; null in the air. */
  readonly since: number | null;
  /** How much of a burst of laughter it is in, 0 to 1. */
  readonly glee: number;
}

export interface Walk {
  readonly total: number;
  /** When each long rest starts. */
  readonly rests: readonly number[];
  at(t: number): Step;
}

/** A stop longer than this is a rest with a laugh, not a pause between hops. */
const LONG_REST = 2;

const HOP_BASE = 0.36;
const HOP_HEIGHT = 24;
/** Height of a hop per unit of its length. */
const HOP_REACH = 0.42;
/** Share of a hop spent coming down. */
const DROP = 0.2;

const MIRTH: readonly Key[] = [
  [0.58, 'sit'],
  [0.73, 'lower'],
  [0.87, 'smile'],
  [1.03, 'giggle'],
  [1.09, 'giggle'],
  [1.28, 'back'],
  [2.12, 'back'],
  [2.38, 'giggle'],
  [2.86, 'giggle'],
  [3.1, 'smile'],
  [3.26, 'smile'],
  [3.46, 'lower'],
  [3.64, 'sit'],
];

const BURSTS = [
  { from: 1.2, to: 2.2, force: 1, perSecond: 4.6 },
  { from: 2.36, to: 2.96, force: 0.62, perSecond: 5.2 },
] as const;
const EYES_CLOSED = { from: 0.5, to: 3.66 } as const;

const mirth = (u: number): Pick<Step, 'ha' | 'glee'> => {
  const burst = BURSTS.find(({ from, to }) => u > from && u < to);
  if (!burst) return { ha: 0, glee: 0 };
  const { from, to, force, perSecond } = burst;
  const glee = force * ease((u - from) / 0.12) * ease((to - u) / 0.22);
  return { ha: Math.sin((u - from) * perSecond * TAU - 0.9) * glee, glee };
};

/** Stretched while rising, level at the top, front paws first on the way down. */
const posesFor = (rest: number, hop: number, long: boolean): readonly Key[] => [
  [-DROP * hop, 'down'],
  [0, 'land'],
  ...(long
    ? ([
        [0.3, 'sit'],
        ...MIRTH,
        [rest - 0.4, 'sit'],
        [rest - 0.14, 'land'],
      ] satisfies Key[])
    : []),
  [rest, 'push'],
  [rest + hop * 0.24, 'rise'],
  [rest + hop * 0.52, 'leap'],
  [rest + hop * (1 - DROP), 'down'],
  [rest + hop, 'land'],
  [rest + hop + (long ? 0.15 : rest), 'push'],
];

const GATHER = 0.07;
const GATHER_LANDING = 0.05;

/** How low it gathers itself: as it lands and before the jump after a rest, or once between two hops. */
const gather = (u: number, rest: number, long: boolean): number =>
  long
    ? Math.sin(clamp(u / 0.3) * Math.PI) * GATHER_LANDING +
      Math.sin(clamp((u - rest + 0.34) / 0.34) * Math.PI) * GATHER
    : Math.sin((u / rest) * Math.PI) * GATHER;

/** `pace` is units per second in the air. */
export const createWalk = (stops: readonly Stop[], pace: number): Walk => {
  let total = 0;
  const legs = stops.slice(0, -1).map((a, i) => {
    const b = stops[i + 1]!;
    const far = Math.hypot(b.x - a.x, b.y - a.y);
    const hop = HOP_BASE + far / pace;
    const long = a.rest > LONG_REST;
    const leg = {
      a,
      b,
      hop,
      long,
      start: total,
      high: HOP_HEIGHT + far * HOP_REACH,
      keys: posesFor(a.rest, hop, long),
    };
    total += a.rest + hop;
    return leg;
  });

  return {
    total,
    rests: legs.filter(({ long }) => long).map(({ start }) => start),
    at: (t) => {
      const now = wrap(t, total);
      const leg = legs.findLast(({ start }) => now >= start) ?? legs[0]!;
      const { a, b, hop, long, high, keys, start } = leg;
      const { rest } = a;
      const u = now - start;
      const face = b.x >= a.x ? 1 : -1;
      if (u >= rest) {
        const f = (u - rest) / hop;
        return {
          x: lerp(a.x, b.x, f),
          y: lerp(a.y, b.y, f) - 4 * f * (1 - f) * high,
          face,
          keys,
          u,
          since: null,
          squash: 0,
          ear: 0,
          ha: 0,
          glee: 0,
          happy: false,
        };
      }
      const calm = ease(u / 0.1) * ease((rest - u) / 0.12);
      const idle = long
        ? ease((u - 0.3) / 0.3) * ease((rest - 0.3 - u) / 0.3)
        : 0;
      const { ha, glee } = long ? mirth(u) : { ha: 0, glee: 0 };
      const breath = Math.sin(t * 2.6) * 0.007 * idle;
      const bounce = -Math.sin(u * 13) * Math.exp(-u * 4) * 16;
      return {
        x: a.x,
        y: a.y,
        face,
        keys,
        u,
        since: u,
        squash: gather(u, rest, long) - ha * 0.012 + breath,
        ear: (bounce + Math.sin(t * 2.1) * 3.4 * idle) * calm,
        ha,
        glee,
        happy: long && u > EYES_CLOSED.from && u < EYES_CLOSED.to,
      };
    },
  };
};
