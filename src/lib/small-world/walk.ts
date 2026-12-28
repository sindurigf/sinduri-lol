/*
 * The rabbit's path: hops between stops, and a long rest at each story thing
 * where it laughs. On a rest it tries to hold a giggle in, the head flies back
 * for a big "ha ha ha", it folds forward and calms down with a smile. Then it
 * leaves with a binky, the twisting leap of a happy rabbit. Times are seconds.
 */
import type { Hold, Key } from './rabbit';
import { TAU, clamp, ease, lerp, wrap } from './math';

export interface Stop {
  readonly x: number;
  readonly y: number;
  readonly rest: number;
}

export interface Step extends Hold {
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

/** The pose at each share of the leap after a laugh. */
const BINKY: readonly Key[] = [
  [0.17, 'rise'],
  [0.32, 'leap'],
  [0.48, 'twist'],
  [0.6, 'twist'],
  [0.75, 'leap'],
  [0.9, 'down'],
];
/** What it adds to a hop: seconds, and height in the world's units. */
const BINKY_LONGER = 0.36;
const BINKY_HIGHER = 46;

const MIRTH: readonly Key[] = [
  [0.22, 'land'],
  [0.62, 'lower'],
  [0.87, 'smile'],
  [1.03, 'giggle'],
  [1.09, 'giggle'],
  [1.28, 'back'],
  [2.12, 'back'],
  [2.38, 'giggle'],
  [2.86, 'giggle'],
  [3.1, 'smile'],
  [3.26, 'smile'],
  [3.4, 'lower'],
  [3.74, 'lower'],
];

const BURSTS = [
  { from: 1.2, to: 2.2, force: 1, perSecond: 4.6 },
  { from: 2.36, to: 2.96, force: 0.62, perSecond: 5.2 },
] as const;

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
  ...(long ? ([...MIRTH, [rest - 0.14, 'land']] satisfies Key[]) : []),
  [rest, 'push'],
  ...(long
    ? BINKY.map(([share, pose]): Key => [rest + hop * share, pose])
    : ([
        [rest + hop * 0.24, 'rise'],
        [rest + hop * 0.52, 'leap'],
        [rest + hop * (1 - DROP), 'down'],
      ] satisfies Key[])),
  [rest + hop, 'land'],
  [rest + hop + (long ? 0.15 : rest), 'push'],
];

/** Seconds a landing before a rest runs out, and a jump after one builds up. */
const RUN_OUT = 0.3;
const RUN_UP = 0.14;

const GATHER = 0.07;
const GATHER_LANDING = 0.05;

/** How low it gathers itself: as it lands and before the jump after a rest, or once between two hops. */
const gather = (u: number, rest: number, long: boolean): number =>
  long
    ? Math.sin(clamp(u / 0.3) * Math.PI) * GATHER_LANDING +
      Math.sin(clamp((u - rest + 0.34) / 0.34) * Math.PI) * GATHER
    : Math.sin((u / rest) * Math.PI) * GATHER;

const isRest = ({ rest }: Stop): boolean => rest > LONG_REST;

/** Seconds from one landing to the next between two short stops, and the units it covers. */
const strideOf = (a: Stop, b: Stop, pace: number) => {
  const far = Math.hypot(b.x - a.x, b.y - a.y);
  return { far, seconds: a.rest + HOP_BASE + far / pace };
};

/** Speed along the ground in a run of hops, the same in the air and on the paws. */
const runSpeed = (stops: readonly Stop[], pace: number): number => {
  const strides = stops
    .slice(0, -1)
    .flatMap((a, i) => (isRest(a) ? [] : [strideOf(a, stops[i + 1]!, pace)]));
  const sum = (of: 'far' | 'seconds'): number =>
    strides.reduce((all, stride) => all + stride[of], 0);
  return sum('far') / sum('seconds');
};

/** `pace` is units per second in the air. */
export const createWalk = (stops: readonly Stop[], pace: number): Walk => {
  const speed = runSpeed(stops, pace);
  /** Where it lands before a stop and leaves after it: the body never halts between two hops. */
  const landsAt = (stop: Stop): number =>
    stop.x - (speed * (isRest(stop) ? RUN_OUT : stop.rest)) / 2;
  const leavesAt = (stop: Stop): number =>
    stop.x + (speed * (isRest(stop) ? RUN_UP : stop.rest)) / 2;
  const onPaws = (stop: Stop, u: number): number => {
    const { x, rest } = stop;
    if (!isRest(stop)) return lerp(landsAt(stop), leavesAt(stop), u / rest);
    const landing = 1 - clamp(u / RUN_OUT);
    const leaving = clamp((u - rest + RUN_UP) / RUN_UP);
    return (
      x -
      (x - landsAt(stop)) * landing * landing +
      (leavesAt(stop) - x) * leaving * leaving
    );
  };

  let total = 0;
  const legs = stops.slice(0, -1).map((a, i) => {
    const b = stops[i + 1]!;
    const far = Math.hypot(b.x - a.x, b.y - a.y);
    const long = isRest(a);
    const hop = HOP_BASE + far / pace + (long ? BINKY_LONGER : 0);
    const leg = {
      a,
      b,
      hop,
      long,
      start: total,
      high: HOP_HEIGHT + far * HOP_REACH + (long ? BINKY_HIGHER : 0),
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
          x: lerp(leavesAt(a), landsAt(b), f),
          y: lerp(a.y, b.y, f) - 4 * f * (1 - f) * high,
          face,
          keys,
          u,
          since: null,
          squash: 0,
          ear: 0,
          ha: 0,
          glee: 0,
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
        x: onPaws(a, u),
        y: a.y,
        face,
        keys,
        u,
        since: u,
        squash: gather(u, rest, long) - ha * 0.012 + breath,
        ear: (bounce + Math.sin(t * 2.1) * 3.4 * idle) * calm,
        ha,
        glee,
      };
    },
  };
};
